-- Staging release candidate. Install after snapshot-reader.sql.
begin;
alter table ai_stats_private.snapshot_state
  add column release_ready boolean not null default false,
  add column mcp_enabled boolean not null default false;
-- Usage counters are deliberately aggregate only (no IP addresses or user details).
create table ai_stats_private.gateway_budget (
  singleton boolean primary key default true check(singleton),
  day_utc date not null default (now() at time zone 'UTC')::date,
  minute_utc timestamptz not null default date_trunc('minute',now()),
  day_requests integer not null default 0,
  minute_requests integer not null default 0,
  api_requests integer not null default 0,
  mcp_requests integer not null default 0,
  response_bytes bigint not null default 0,
  daily_limit integer not null default 500 check(daily_limit between 1 and 5000),
  minute_limit integer not null default 30 check(minute_limit between 1 and 60),
  byte_limit bigint not null default 50000000 check(byte_limit between 1000000 and 250000000)
);
alter table ai_stats_private.gateway_budget enable row level security;
revoke all on ai_stats_private.gateway_budget from public, anon, authenticated, service_role;
insert into ai_stats_private.gateway_budget(singleton) values(true);
alter function public.read_ai_stats_v1(text,jsonb,integer,integer,text) set schema ai_stats_private;
revoke all on function ai_stats_private.read_ai_stats_v1(text,jsonb,integer,integer,text) from public, anon, authenticated, service_role;

create function public.read_ai_stats_v1(
  p_resource text,p_filters jsonb default '{}'::jsonb,p_limit integer default 100,
  p_offset integer default 0,p_revision text default null,p_channel text default 'api'
) returns jsonb language plpgsql security definer set search_path=pg_catalog as $read$
declare
  b ai_stats_private.gateway_budget%rowtype;
  d date := (clock_timestamp() at time zone 'UTC')::date;
  m timestamptz := date_trunc('minute',clock_timestamp());
  payload jsonb;
  n bigint;
begin
  if p_channel is null or p_channel not in ('api','mcp') then return jsonb_build_object('status','invalid'); end if;
  if not exists(select 1 from ai_stats_private.snapshot_state where singleton and release_ready and api_enabled and (p_channel='api' or mcp_enabled)) then
    return jsonb_build_object('status','disabled');
  end if;
  select * into strict b from ai_stats_private.gateway_budget where singleton for update;
  d:=(clock_timestamp() at time zone 'UTC')::date;
  m:=date_trunc('minute',clock_timestamp());
  if b.day_utc<>d then
    b.day_utc:=d;b.day_requests:=0;b.api_requests:=0;b.mcp_requests:=0;b.response_bytes:=0;
  end if;
  if b.minute_utc<>m then b.minute_utc:=m;b.minute_requests:=0;end if;
  if b.day_requests>=b.daily_limit or b.minute_requests>=b.minute_limit or b.response_bytes>=b.byte_limit then
    return jsonb_build_object('status','rate_limited');
  end if;
  -- Serialize budget accounting with the read. Recheck exposure after acquiring the lock.
  if not exists(select 1 from ai_stats_private.snapshot_state where singleton and release_ready and api_enabled and (p_channel='api' or mcp_enabled)) then
    return jsonb_build_object('status','disabled');
  end if;
  payload:=ai_stats_private.read_ai_stats_v1(p_resource,p_filters,p_limit,p_offset,p_revision);
  n:=octet_length(payload::text);
  if b.response_bytes+n>b.byte_limit then
    payload:=jsonb_build_object('status','rate_limited');n:=0;
    -- Exhaust remaining budget instead of allowing repeated expensive attempts.
    b.response_bytes:=b.byte_limit;
  end if;
  update ai_stats_private.gateway_budget set
    day_utc=b.day_utc,minute_utc=b.minute_utc,day_requests=b.day_requests+1,
    minute_requests=b.minute_requests+1,api_requests=b.api_requests+case when p_channel='api' then 1 else 0 end,
    mcp_requests=b.mcp_requests+case when p_channel='mcp' then 1 else 0 end,
    response_bytes=b.response_bytes+n where singleton;
  return payload;
end;
$read$;
revoke all on function public.read_ai_stats_v1(text,jsonb,integer,integer,text,text) from public, anon, authenticated;
grant execute on function public.read_ai_stats_v1(text,jsonb,integer,integer,text,text) to service_role;

create function public.manage_ai_stats_v1(p_action text default 'status')
returns jsonb language plpgsql security definer set search_path=pg_catalog as $manage$
declare s ai_stats_private.snapshot_state%rowtype; b ai_stats_private.gateway_budget%rowtype; result text:='ok';
begin
  if p_action is null or p_action not in ('status','refresh','enable_refresh','disable_refresh','enable_api','disable_api','enable_mcp','disable_mcp','disable_all') then
    return jsonb_build_object('status','invalid');
  end if;
  if p_action='refresh' then
    result:=ai_stats_private.refresh_snapshot(true);
  elsif p_action<>'status' then
    -- Same lock ordering as reader: budget first, then state.
    perform 1 from ai_stats_private.gateway_budget where singleton for update;
    select * into strict s from ai_stats_private.snapshot_state where singleton for update;
    case p_action
      when 'enable_refresh' then update ai_stats_private.snapshot_state set enabled=true where singleton;
      when 'disable_refresh' then update ai_stats_private.snapshot_state set enabled=false where singleton;
      when 'enable_api' then
        if not s.release_ready or s.current_data is null then result:='not_ready';
        else update ai_stats_private.snapshot_state set api_enabled=true where singleton; end if;
      when 'disable_api' then update ai_stats_private.snapshot_state set api_enabled=false,mcp_enabled=false where singleton;
      when 'enable_mcp' then
        if not s.release_ready or not s.api_enabled or s.current_data is null then result:='not_ready';
        else update ai_stats_private.snapshot_state set mcp_enabled=true where singleton; end if;
      when 'disable_mcp' then update ai_stats_private.snapshot_state set mcp_enabled=false where singleton;
      when 'disable_all' then update ai_stats_private.snapshot_state set api_enabled=false,mcp_enabled=false,enabled=false where singleton;
      else null;
    end case;
  end if;
  select * into strict s from ai_stats_private.snapshot_state where singleton;
  select * into strict b from ai_stats_private.gateway_budget where singleton;
  return jsonb_build_object('status',result,'release_ready',s.release_ready,
    'refresh_enabled',s.enabled,'api_enabled',s.api_enabled,'mcp_enabled',s.mcp_enabled,
    'revision',s.current_revision,'previous_revision',s.previous_revision,
    'generated_at',s.current_generated_at,'last_checked_at',s.last_checked_at,
    'usage_day',(now() at time zone 'UTC')::date,
    'requests',case when b.day_utc=(now() at time zone 'UTC')::date then b.day_requests else 0 end,
    'api_requests',case when b.day_utc=(now() at time zone 'UTC')::date then b.api_requests else 0 end,
    'mcp_requests',case when b.day_utc=(now() at time zone 'UTC')::date then b.mcp_requests else 0 end,
    'bytes',case when b.day_utc=(now() at time zone 'UTC')::date then b.response_bytes else 0 end,
    'daily_limit',b.daily_limit,'minute_limit',b.minute_limit,'byte_limit',b.byte_limit);
end;
$manage$;
revoke all on function public.manage_ai_stats_v1(text) from public, anon, authenticated;
grant execute on function public.manage_ai_stats_v1(text) to service_role;
commit;
-- release_ready deliberately has no web mutation. Owner approval only after launch checks.
