-- Test-only private projection receipt ledger. NOT a Supabase migration.
create schema character_memory_candidate;
revoke all on schema character_memory_candidate from public,anon,authenticated;
create table character_memory_candidate.streams (
 campaign_id uuid primary key, revision integer not null default 0 check(revision>=0),
 last_turn bigint not null default 0 check(last_turn>=0), relationships jsonb not null default '[]'::jsonb
);
create table character_memory_candidate.receipts (
 campaign_id uuid not null references character_memory_candidate.streams(campaign_id),
 revision integer not null, receipt_id text not null, turn_no bigint not null,
 outcome_ref text not null, expected_revision integer not null, request jsonb not null, reply jsonb not null,
 primary key(campaign_id,revision), unique(campaign_id,receipt_id), unique(campaign_id,turn_no), unique(campaign_id,outcome_ref)
);
create function character_memory_candidate.append_projection(p_campaign uuid,p_expected integer,p_request jsonb,p_projection jsonb)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,character_memory_candidate as $$
declare s character_memory_candidate.streams%rowtype; r character_memory_candidate.receipts%rowtype;
 ev jsonb; rid text; trn bigint; ref text; nextrels jsonb; reply jsonb;
begin
 if p_campaign is null or p_expected is null or p_expected<0 or jsonb_typeof(p_request) is distinct from 'object'
 or jsonb_typeof(p_projection) is distinct from 'object' or p_request->>'mode' is distinct from 'synthetic_fixture'
 or p_projection->>'mode' is distinct from 'synthetic_fixture' or p_projection->>'kind' is distinct from 'projection'
 or p_projection->>'revision' is distinct from 'witnessed-memory-v0.1.0'
 or p_request->>'campaignId' is distinct from p_campaign::text or p_projection->>'campaignId' is distinct from p_campaign::text
 or jsonb_typeof(p_request->'events') is distinct from 'array' or jsonb_typeof(p_request->'relationships') is distinct from 'array'
 or jsonb_typeof(p_projection->'relationshipUpdates') is distinct from 'array' or jsonb_typeof(p_projection->'memories') is distinct from 'array'
 or jsonb_typeof(p_projection->'receiptIds') is distinct from 'array'
 or length(p_request::text)>262144 or length(p_projection::text)>262144 then raise exception 'invalid_projection_receipt'; end if;
 if jsonb_array_length(p_request->'events')<>1 or jsonb_array_length(p_projection->'receiptIds')<>1 then raise exception 'invalid_projection_receipt'; end if;
 ev:=p_request->'events'->0; rid:=ev->>'id'; ref:=ev->>'outcomeReference'; trn:=(ev->>'turn_no')::bigint;
 if rid is null or length(rid) not between 1 and 128 or ref is null or length(ref) not between 1 and 128 or trn is null or trn<1
 or ev->>'campaign_id' is distinct from p_campaign::text or ev->'committedAsserted' is distinct from 'true'::jsonb
 or p_projection->'receiptIds'->>0 is distinct from rid
 or exists(select 1 from jsonb_array_elements(p_projection->'memories') m where m->>'campaign_id' is distinct from p_campaign::text or m#>>'{metadata,receipt_id}' is distinct from rid)
 or exists(select 1 from jsonb_array_elements(p_projection->'relationshipUpdates') u where u->>'campaign_id' is distinct from p_campaign::text or u->>'target_type' is distinct from 'PLAYER' or u->>'target_id' is distinct from ev->>'player_id')
 then raise exception 'invalid_projection_receipt'; end if;
 insert into character_memory_candidate.streams(campaign_id) values(p_campaign) on conflict do nothing;
 select * into s from character_memory_candidate.streams where campaign_id=p_campaign for update;
 select * into r from character_memory_candidate.receipts where campaign_id=p_campaign and receipt_id=rid;
 if found then
  if r.request is distinct from p_request or r.expected_revision<>p_expected or r.reply->'projection' is distinct from p_projection then raise exception 'conflicting_character_replay'; end if;
  return r.reply;
 end if;
 if s.revision<>p_expected then raise exception 'stale_character_revision'; end if;
 if trn<=s.last_turn then raise exception 'nonascending_character_turn'; end if;
 if s.relationships is distinct from p_request->'relationships' then raise exception 'relationship_snapshot_conflict'; end if;
 if exists(select 1 from character_memory_candidate.receipts where campaign_id=p_campaign and outcome_ref=ref) then raise exception 'duplicate_outcome_reference'; end if;
 -- Preserve untouched relationships and replace the affected NPC/player pair only.
 select coalesce(jsonb_agg(v order by v->>'npc_id',v->>'target_id'),'[]'::jsonb) into nextrels from (
  select x as v from jsonb_array_elements(s.relationships) x where not exists(
   select 1 from jsonb_array_elements(p_projection->'relationshipUpdates') u where u->>'npc_id'=x->>'npc_id' and u->>'target_id'=x->>'target_id')
  union all select u from jsonb_array_elements(p_projection->'relationshipUpdates') u
 ) q;
 reply:=jsonb_build_object('revision',s.revision+1,'projection',p_projection,'relationships',nextrels);
 insert into character_memory_candidate.receipts values(p_campaign,s.revision+1,rid,trn,ref,p_expected,p_request,reply);
 update character_memory_candidate.streams set revision=s.revision+1,last_turn=trn,relationships=nextrels where campaign_id=p_campaign;
 return reply;
end $$;
revoke all on all tables in schema character_memory_candidate from public,anon,authenticated;
revoke all on all functions in schema character_memory_candidate from public,anon,authenticated;
