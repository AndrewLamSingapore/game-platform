-- Living Worlds Tabletop Mode P3: additive, solo-only state isolation.
-- Do not apply to an existing hosted project until a staged install, RLS review,
-- and rollback rehearsal have passed. This migration never touches narrative data.

create schema if not exists private;

create table public.tabletop_sessions (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  initial_request_id uuid not null,
  scenario_id text not null check (scenario_id = 'ashen-gate-broken-seal'),
  ruleset_version text not null check (ruleset_version = 'tabletop-rules-v1'),
  content_version text not null check (content_version = 'ashen-gate-content-v1'),
  status text not null check (status in ('active','won','lost')),
  revision integer not null default 0 check (revision >= 0),
  attempt integer not null default 1 check (attempt >= 1),
  day integer not null check (day between 1 and 3),
  public_state jsonb not null check (jsonb_typeof(public_state) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, owner_id, initial_request_id)
);
create unique index tabletop_one_active_session_per_player
  on public.tabletop_sessions(campaign_id, owner_id) where status = 'active';
create index tabletop_sessions_owner_updated_idx
  on public.tabletop_sessions(owner_id, updated_at desc);

-- Private hand/deck order is never in a public Data API table.
create table private.tabletop_player_state (
  session_id uuid primary key references public.tabletop_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  state jsonb not null check (jsonb_typeof(state) = 'object' and octet_length(state::text) <= 65536),
  updated_at timestamptz not null default now()
);

-- Auditable, public-only outcomes. No card-instance IDs or hidden deck order.
create table public.tabletop_events (
  session_id uuid not null references public.tabletop_sessions(id) on delete cascade,
  revision integer not null check (revision >= 0),
  client_request_id uuid not null,
  actor_id uuid not null references auth.users(id) on delete cascade,
  action_type text not null check (action_type in ('START','MOVE','PLAY_CARD','END_TURN','RESTART')),
  public_payload jsonb not null default '{}'::jsonb check (jsonb_typeof(public_payload) = 'object'),
  created_at timestamptz not null default now(),
  primary key (session_id, revision),
  unique (session_id, client_request_id)
);
create index tabletop_events_actor_idx on public.tabletop_events(actor_id, created_at desc);

-- Exact private reply for duplicate request IDs, including after later turns.
create table private.tabletop_receipts (
  session_id uuid not null references public.tabletop_sessions(id) on delete cascade,
  client_request_id uuid not null,
  response jsonb not null check (jsonb_typeof(response) = 'object'),
  created_at timestamptz not null default now(),
  primary key (session_id, client_request_id)
);

alter table public.tabletop_sessions enable row level security;
alter table public.tabletop_sessions force row level security;
alter table public.tabletop_events enable row level security;
alter table public.tabletop_events force row level security;
alter table private.tabletop_player_state enable row level security;
alter table private.tabletop_player_state force row level security;
alter table private.tabletop_receipts enable row level security;
alter table private.tabletop_receipts force row level security;

-- Strict grants are deliberate even if the hosted project has broad defaults.
revoke all on public.tabletop_sessions, public.tabletop_events from public, anon, authenticated;
revoke all on private.tabletop_player_state, private.tabletop_receipts from public, anon, authenticated;
grant select on public.tabletop_sessions, public.tabletop_events to authenticated;
grant all on public.tabletop_sessions, public.tabletop_events to service_role;
grant all on private.tabletop_player_state, private.tabletop_receipts to service_role;
grant select on public.campaign_members to service_role;
grant usage on schema private to service_role;

create policy tabletop_sessions_member_read on public.tabletop_sessions
  for select to authenticated using (private.is_campaign_member(campaign_id));
create policy tabletop_events_member_read on public.tabletop_events
  for select to authenticated using (
    exists (select 1 from public.tabletop_sessions s
      where s.id = session_id and private.is_campaign_member(s.campaign_id))
  );

-- These RPCs are restricted to service_role. The Edge function verifies the
-- user's JWT; the RPC rechecks current campaign membership + sole ownership.
-- No client may submit an arbitrary next-state JSON to a callable public RPC.
create function public.tabletop_start_session(
  p_campaign_id uuid, p_actor_id uuid, p_request_id uuid, p_initial_state jsonb
) returns jsonb language plpgsql security invoker
set search_path = '' as $$
declare
  v_role text;
  v_id uuid;
  v_response jsonb;
begin
  -- Serialize competing START requests for one actor/campaign without taking
  -- UPDATE privileges on the existing campaign membership table.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_campaign_id::text || ':' || p_actor_id::text, 0));
  select role into v_role from public.campaign_members
    where campaign_id = p_campaign_id and user_id = p_actor_id and status = 'ACTIVE';
  if v_role is null or v_role not in ('OWNER','GM','PLAYER') then
    raise exception 'tabletop_forbidden';
  end if;
  if p_initial_state is null or jsonb_typeof(p_initial_state) <> 'object'
     or octet_length(p_initial_state::text) > 65536
     or coalesce(p_initial_state->>'scenarioId','') <> 'ashen-gate-broken-seal'
     or coalesce(p_initial_state->>'rulesetVersion','') <> 'tabletop-rules-v1'
     or coalesce(p_initial_state->>'contentVersion','') <> 'ashen-gate-content-v1'
     or coalesce(p_initial_state->>'status','') <> 'active'
     or coalesce(p_initial_state->>'revision','') <> '0'
     or coalesce(p_initial_state->>'attempt','') <> '1'
     or coalesce(p_initial_state->>'day','') <> '1'
     or coalesce(p_initial_state #>> '{history,0,type}','') <> 'START' then
    raise exception 'tabletop_invalid_state';
  end if;
  select s.id into v_id from public.tabletop_sessions s
    where s.campaign_id = p_campaign_id and s.owner_id = p_actor_id
      and s.initial_request_id = p_request_id;
  if v_id is not null then
    select r.response into v_response from private.tabletop_receipts r
      where r.session_id = v_id and r.client_request_id = p_request_id;
    if v_response is null then raise exception 'tabletop_receipt_missing'; end if;
    return v_response;
  end if;
  if exists(select 1 from public.tabletop_sessions s
    where s.campaign_id=p_campaign_id and s.owner_id=p_actor_id and s.status='active') then
    raise exception 'tabletop_active_session_exists';
  end if;

  insert into public.tabletop_sessions (
    campaign_id, owner_id, initial_request_id, scenario_id, ruleset_version,
    content_version, status, revision, attempt, day, public_state
  ) values (
    p_campaign_id, p_actor_id, p_request_id, 'ashen-gate-broken-seal',
    'tabletop-rules-v1', 'ashen-gate-content-v1', 'active', 0, 1, 1,
    pg_catalog.jsonb_build_object('day',1,'location','gatehouse',
      'status','active','objectives',p_initial_state->'objectives',
      'events',p_initial_state->'events','health',p_initial_state->'health',
      'action_points',p_initial_state->'actionPoints')
  ) returning id into v_id;
  insert into private.tabletop_player_state(session_id,user_id,state)
    values(v_id,p_actor_id,p_initial_state);
  insert into public.tabletop_events(session_id,revision,client_request_id,actor_id,action_type,public_payload)
    values(v_id,0,p_request_id,p_actor_id,'START',
      pg_catalog.jsonb_build_object('detail','ashen-gate-broken-seal'));
  v_response := pg_catalog.jsonb_build_object('session_id',v_id,'revision',0,
    'state',p_initial_state,'event',p_initial_state->'history'->0);
  insert into private.tabletop_receipts(session_id,client_request_id,response)
    values(v_id,p_request_id,v_response);
  return v_response;
end;
$$;

create function public.tabletop_session_read(
  p_session_id uuid, p_actor_id uuid, p_request_id uuid default null
) returns jsonb language plpgsql security invoker
set search_path = '' as $$
declare
  v_owner uuid;
  v_campaign uuid;
  v_revision integer;
  v_state jsonb;
  v_receipt jsonb;
begin
  select s.owner_id,s.campaign_id,s.revision,p.state
    into v_owner,v_campaign,v_revision,v_state
    from public.tabletop_sessions s
    join private.tabletop_player_state p on p.session_id=s.id and p.user_id=s.owner_id
    where s.id=p_session_id;
  if v_owner is null or v_owner <> p_actor_id or not exists (
    select 1 from public.campaign_members m where m.campaign_id=v_campaign
      and m.user_id=p_actor_id and m.status='ACTIVE' and m.role in ('OWNER','GM','PLAYER')
  ) then raise exception 'tabletop_not_found'; end if;
  if p_request_id is not null then
    select r.response into v_receipt from private.tabletop_receipts r
      where r.session_id=p_session_id and r.client_request_id=p_request_id;
    if v_receipt is not null then
      return pg_catalog.jsonb_build_object('receipt',v_receipt);
    end if;
  end if;
  return pg_catalog.jsonb_build_object('session_id',p_session_id,
    'revision',v_revision,'state',v_state);
end;
$$;

create function public.tabletop_commit_action(
  p_session_id uuid, p_actor_id uuid, p_request_id uuid,
  p_expected_revision integer, p_action_type text, p_next_state jsonb
) returns jsonb language plpgsql security invoker
set search_path = '' as $$
declare
  v_session public.tabletop_sessions%rowtype;
  v_old_state jsonb;
  v_event jsonb;
  v_response jsonb;
begin
  select * into v_session from public.tabletop_sessions
    where id=p_session_id for update;
  if v_session.id is null or v_session.owner_id <> p_actor_id or not exists (
    select 1 from public.campaign_members m where m.campaign_id=v_session.campaign_id
      and m.user_id=p_actor_id and m.status='ACTIVE'
      and m.role in ('OWNER','GM','PLAYER')
  ) then raise exception 'tabletop_not_found'; end if;

  select r.response into v_response from private.tabletop_receipts r
    where r.session_id=p_session_id and r.client_request_id=p_request_id;
  if v_response is not null then return v_response; end if;
  if v_session.revision <> p_expected_revision then
    raise exception 'tabletop_stale_revision';
  end if;
  if p_action_type not in ('MOVE','PLAY_CARD','END_TURN','RESTART')
     or p_next_state is null or jsonb_typeof(p_next_state) <> 'object'
     or octet_length(p_next_state::text) > 65536
     or coalesce(p_next_state->>'scenarioId','') <> v_session.scenario_id
     or coalesce(p_next_state->>'rulesetVersion','') <> v_session.ruleset_version
     or coalesce(p_next_state->>'contentVersion','') <> v_session.content_version
     or coalesce(p_next_state->>'revision','') <> (v_session.revision+1)::text
     or coalesce((p_next_state->>'attempt')::integer,0) not between 1 and 10000
     or coalesce((p_next_state->>'day')::integer,0) not between 1 and 3
     or coalesce(p_next_state->>'status','') not in ('active','won','lost') then
    raise exception 'tabletop_invalid_state';
  end if;
  select state into v_old_state from private.tabletop_player_state
    where session_id=p_session_id and user_id=p_actor_id for update;
  if v_old_state is null or v_old_state->>'revision' <> v_session.revision::text then
    raise exception 'tabletop_invalid_state';
  end if;
  if (v_session.status = 'active' and p_action_type = 'RESTART')
     or (v_session.status <> 'active' and p_action_type <> 'RESTART')
     or (p_action_type='RESTART' and (p_next_state->>'attempt')::integer <> v_session.attempt+1)
     or (p_action_type<>'RESTART' and (p_next_state->>'attempt')::integer <> v_session.attempt) then
    raise exception 'tabletop_invalid_transition';
  end if;
  if p_action_type = 'RESTART' and exists (
    select 1 from public.tabletop_sessions s
    where s.campaign_id=v_session.campaign_id and s.owner_id=p_actor_id
      and s.id<>p_session_id and s.status='active'
  ) then raise exception 'tabletop_active_session_exists'; end if;
  v_event := p_next_state->'history'->-1;
  if v_event is null or coalesce(v_event->>'type','') <> p_action_type
     or coalesce(v_event->>'revision','') <> (v_session.revision+1)::text
     or coalesce(v_event->>'attempt','') <> p_next_state->>'attempt' then
    raise exception 'tabletop_invalid_event';
  end if;

  update public.tabletop_sessions set
    revision=v_session.revision+1, status=p_next_state->>'status',
    attempt=(p_next_state->>'attempt')::integer,
    day=(p_next_state->>'day')::integer,
    public_state=pg_catalog.jsonb_build_object(
      'day',p_next_state->'day','location',p_next_state->'location',
      'status',p_next_state->'status','objectives',p_next_state->'objectives',
      'events',p_next_state->'events','health',p_next_state->'health',
      'action_points',p_next_state->'actionPoints'),updated_at=now()
    where id=p_session_id;
  update private.tabletop_player_state set state=p_next_state,updated_at=now()
    where session_id=p_session_id and user_id=p_actor_id;
  insert into public.tabletop_events(session_id,revision,client_request_id,actor_id,action_type,public_payload)
    values(p_session_id,v_session.revision+1,p_request_id,p_actor_id,p_action_type,
      pg_catalog.jsonb_build_object('detail',v_event->'detail'));
  v_response := pg_catalog.jsonb_build_object('session_id',p_session_id,
    'revision',v_session.revision+1,'state',p_next_state,'event',v_event);
  insert into private.tabletop_receipts(session_id,client_request_id,response)
    values(p_session_id,p_request_id,v_response);
  return v_response;
end;
$$;

revoke all on function public.tabletop_start_session(uuid,uuid,uuid,jsonb) from public, anon, authenticated;
revoke all on function public.tabletop_session_read(uuid,uuid,uuid) from public, anon, authenticated;
revoke all on function public.tabletop_commit_action(uuid,uuid,uuid,integer,text,jsonb) from public, anon, authenticated;
grant execute on function public.tabletop_start_session(uuid,uuid,uuid,jsonb) to service_role;
grant execute on function public.tabletop_session_read(uuid,uuid,uuid) to service_role;
grant execute on function public.tabletop_commit_action(uuid,uuid,uuid,integer,text,jsonb) to service_role;
