-- Install after gateway-controls.sql. Existing shared budget and release switches remain authoritative.
begin;
create function ai_stats_private.read_archive_chunk_v1(p_index integer,p_revision text)
returns jsonb language plpgsql stable security invoker set search_path=pg_catalog as $archive$
declare
  s ai_stats_private.snapshot_state%rowtype;
  bytes bytea;
  total integer;
  chunk_size constant integer:=750000;
  count_chunks integer;
begin
  if p_index is null or p_index not between 0 and 33 or
    (p_revision is not null and p_revision !~ '^[0-9a-f]{64}$') or
    (p_index>0 and p_revision is null) then
    return jsonb_build_object('status','invalid');
  end if;
  select * into s from ai_stats_private.snapshot_state where singleton;
  if not found or not s.release_ready or not s.api_enabled then return jsonb_build_object('status','disabled');end if;
  if s.current_data is null then return jsonb_build_object('status','unavailable');end if;
  if p_revision is not null and p_revision<>s.current_revision then
    return jsonb_build_object('status','revision_changed','revision',s.current_revision);
  end if;
  bytes:=convert_to(s.current_data::text,'UTF8');
  total:=octet_length(bytes);
  if total>25000000 then return jsonb_build_object('status','too_large');end if;
  count_chunks:=(total+chunk_size-1)/chunk_size;
  if p_index>=count_chunks then return jsonb_build_object('status','invalid');end if;
  return jsonb_build_object('status','ok','schema_version',1,'revision',s.current_revision,
    'generated_at',s.current_generated_at,'index',p_index,'chunk_count',count_chunks,
    'total_bytes',total,'chunk_size',chunk_size,
    'encoding','base64','chunk',replace(encode(substring(bytes from p_index*chunk_size+1 for chunk_size),'base64'),chr(10),''));
end;
$archive$;
revoke all on function ai_stats_private.read_archive_chunk_v1(integer,text) from public, anon, authenticated, service_role;

create or replace function public.read_ai_stats_v1(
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
  if p_resource='archive' then
    if p_channel<>'api' or p_filters is distinct from '{}'::jsonb or p_limit is distinct from 1 then
      payload:=jsonb_build_object('status','invalid');
    else
      payload:=ai_stats_private.read_archive_chunk_v1(p_offset,p_revision);
    end if;
  else
    payload:=ai_stats_private.read_ai_stats_v1(p_resource,p_filters,p_limit,p_offset,p_revision);
  end if;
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


commit;
