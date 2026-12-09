begin;
set local statement_timeout='60s';
do $test$
declare s ai_stats_private.snapshot_state%rowtype; directory jsonb; page jsonb; archive jsonb; bytes bytea:=''::bytea; n int; i int;
begin
  select * into strict s from ai_stats_private.snapshot_state where singleton;
  if s.release_ready or s.api_enabled or s.mcp_enabled or s.enabled then raise exception 'Staging must be closed';end if;
  if exists(select 1 from ai_stats_private.player_disclosure_approvals) then raise exception 'Expected unapproved test snapshot';end if;
  if public.read_ai_stats_v1('directory')->>'status'<>'disabled' then raise exception 'Release gate bypassed';end if;
  perform ai_stats_private.refresh_snapshot(true);
  update ai_stats_private.snapshot_state set release_ready=true,api_enabled=true,mcp_enabled=true where singleton;
  select * into strict s from ai_stats_private.snapshot_state where singleton;
  update ai_stats_private.gateway_budget set day_utc=(clock_timestamp() at time zone 'UTC')::date,minute_utc=date_trunc('minute',clock_timestamp()),day_requests=0,minute_requests=0,api_requests=0,mcp_requests=0,response_bytes=0 where singleton;
  directory:=public.read_ai_stats_v1('directory');
  if directory->>'status'<>'ok' or (directory->'counts'->>'teams')::int<>8 or (directory->'counts'->>'players')::int<>0 or (directory->'counts'->>'history')::int<>0 then raise exception 'Wrong directory counts';end if;
  page:=public.read_ai_stats_v1('teams','{}',3,0,s.current_revision,'mcp');
  if page->>'status'<>'ok' or jsonb_array_length(page->'data')<>3 or (page->>'next_offset')::int<>3 then raise exception 'MCP pagination failed';end if;
  page:=public.read_ai_stats_v1('teams','{}',3,3,s.current_revision,'mcp');
  if page->>'status'<>'ok' or jsonb_array_length(page->'data')<>3 then raise exception 'MCP next page failed';end if;
  page:=public.read_ai_stats_v1('results','{}',100,0,s.current_revision,'api');
  if page->>'status'<>'ok' or page->'data'<>s.current_data->'results' then raise exception 'Published score retrieval failed';end if;
  page:=public.read_ai_stats_v1('historical_matches','{}',100,0,s.current_revision,'api');
  if page->>'status'<>'ok' or page->'data'<>s.current_data->'historical_matches' then raise exception 'Historical scores failed';end if;
  page:=public.read_ai_stats_v1('players','{}',100,0,s.current_revision,'api');
  if page->>'status'<>'ok' or jsonb_array_length(page->'data')<>0 then raise exception 'Unapproved player leaked';end if;
  archive:=public.read_ai_stats_v1('archive','{}',1,0,null,'api');
  if archive->>'status'<>'ok' then raise exception 'Archive unavailable';end if;
  n:=(archive->>'chunk_count')::int;
  for i in 0..n-1 loop
    if i>0 then archive:=public.read_ai_stats_v1('archive','{}',1,i,s.current_revision,'api');end if;
    if archive->>'status'<>'ok' or archive->>'revision'<>s.current_revision then raise exception 'Archive revision mismatch';end if;
    bytes:=bytes||decode(archive->>'chunk','base64');
  end loop;
  if encode(sha256(bytes),'hex')<>s.current_revision or convert_from(bytes,'UTF8')::jsonb<>s.current_data then raise exception 'Archive integrity failure';end if;
  -- An approval-list change must invalidate all transports in the same transaction.
  delete from ai_stats_private.player_disclosure_approvals where false;
  if public.read_ai_stats_v1('directory')->>'status'<>'disabled' or public.read_ai_stats_v1('teams','{}',3,0,s.current_revision,'mcp')->>'status'<>'disabled' or public.read_ai_stats_v1('archive','{}',1,0,s.current_revision,'api')->>'status'<>'disabled' then raise exception 'Old revision still accessible';end if;
  if exists(select 1 from ai_stats_private.snapshot_state where current_data is not null or previous_data is not null or release_ready or api_enabled or mcp_enabled or enabled) then raise exception 'Snapshot not invalidated';end if;
end;
$test$;
rollback;