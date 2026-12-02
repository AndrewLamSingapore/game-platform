-- Isolated synthetic integration fixture, never a live migration.
create table character_memory_candidate.outcome_sources (
 campaign_id uuid not null, outcome_id text not null, source_revision text not null, input jsonb not null,
 primary key(campaign_id,outcome_id)
);
create table character_memory_candidate.authorized_receipts (
 campaign_id uuid not null, request_id uuid not null, actor_id uuid not null, outcome_id text not null,
 expected_revision integer not null, receipt jsonb not null, primary key(campaign_id,request_id)
);
create function character_memory_candidate.load_authorized(p_actor uuid,p_campaign uuid,p_outcome text,p_request uuid)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,character_memory_candidate as $$
declare s outcome_sources%rowtype; r authorized_receipts%rowtype; member_role text; n integer;
begin
 select role::text into member_role from public.campaign_members where campaign_id=p_campaign and user_id=p_actor and status='ACTIVE';
 if member_role is null or member_role not in ('OWNER','GM') then return null; end if;
 select * into s from outcome_sources where campaign_id=p_campaign and outcome_id=p_outcome;
 if not found then return null; end if;
 select coalesce((select revision from streams where campaign_id=p_campaign),0) into n;
 select * into r from authorized_receipts where campaign_id=p_campaign and request_id=p_request;
 return jsonb_build_object('actorId',p_actor,'campaignId',p_campaign,'outcomeId',p_outcome,'active',true,'role',member_role,
 'sourceRevision',s.source_revision,'currentRevision',n,'input',s.input,
 'replay',case when r.request_id is not null then jsonb_build_object('actorId',r.actor_id,'campaignId',p_campaign,'outcomeId',r.outcome_id,'requestId',r.request_id,'expectedRevision',r.expected_revision,'receipt',r.receipt) else null end);
end $$;
create function character_memory_candidate.commit_authorized(p_actor uuid,p_campaign uuid,p_outcome text,p_request uuid,p_expected integer,p_source text,p_input jsonb,p_result jsonb)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,character_memory_candidate as $$
declare s outcome_sources%rowtype; r authorized_receipts%rowtype; member_role text; v jsonb; receipt jsonb;
begin
 select role::text into member_role from public.campaign_members where campaign_id=p_campaign and user_id=p_actor and status='ACTIVE' for update;
 if member_role is null or member_role not in ('OWNER','GM') then return '{"kind":"denied"}'; end if;
 select * into s from outcome_sources where campaign_id=p_campaign and outcome_id=p_outcome for update;
 if not found then return '{"kind":"denied"}'; end if;
 -- Serialize all authorized writes for this campaign, including different outcomes.
 perform pg_advisory_xact_lock(hashtextextended(p_campaign::text,0));
 select * into r from authorized_receipts where campaign_id=p_campaign and request_id=p_request;
 if found then
  if r.actor_id<>p_actor or r.outcome_id<>p_outcome or r.expected_revision<>p_expected then return '{"kind":"conflict"}'; end if;
  return jsonb_build_object('kind','committed','receipt',r.receipt);
 end if;
 if s.source_revision is distinct from p_source or s.input is distinct from p_input then return '{"kind":"conflict"}'; end if;
 begin
   v:=character_memory_candidate.append_projection(p_campaign,p_expected,s.input,p_result);
 exception when raise_exception then
   if sqlerrm in ('stale_character_revision','relationship_snapshot_conflict','nonascending_character_turn','duplicate_outcome_reference','conflicting_character_replay') then return '{"kind":"conflict"}'; end if;
   raise;
 end;
 receipt:=v||jsonb_build_object('requestId',p_request,'outcomeId',p_outcome);
 insert into authorized_receipts values(p_campaign,p_request,p_actor,p_outcome,p_expected,receipt);
 return jsonb_build_object('kind','committed','receipt',receipt);
end $$;
revoke all on all tables in schema character_memory_candidate from public,anon,authenticated;
revoke all on all functions in schema character_memory_candidate from public,anon,authenticated;
