-- Staging only. Run after private-sync, snapshot-reader, and gateway-controls.
begin;
set local statement_timeout='90s';
do $test$
declare v jsonb; r text;
begin
  if has_function_privilege('anon','public.manage_ai_stats_v1(text)','EXECUTE')
     or has_function_privilege('authenticated','public.manage_ai_stats_v1(text)','EXECUTE')
     or has_function_privilege('anon','public.read_ai_stats_v1(text,jsonb,integer,integer,text,text)','EXECUTE')
     or has_function_privilege('authenticated','public.read_ai_stats_v1(text,jsonb,integer,integer,text,text)','EXECUTE')
     or has_function_privilege('service_role','ai_stats_private.read_ai_stats_v1(text,jsonb,integer,integer,text)','EXECUTE') then
    raise exception 'Unexpected gateway grant';
  end if;
  perform public.manage_ai_stats_v1('disable_all');
  update ai_stats_private.snapshot_state set release_ready=false where singleton;
  if public.manage_ai_stats_v1('enable_api')->>'status'<>'not_ready' then raise exception 'Release gate failed';end if;
  if public.read_ai_stats_v1('directory')->>'status'<>'disabled' then raise exception 'Disabled read failed';end if;
  perform public.manage_ai_stats_v1('refresh');
  update ai_stats_private.snapshot_state set release_ready=true where singleton;
  perform public.manage_ai_stats_v1('enable_api');
  if public.read_ai_stats_v1('directory',p_channel=>'mcp')->>'status'<>'disabled' then raise exception 'MCP separation failed';end if;
  perform public.manage_ai_stats_v1('enable_mcp');
  update ai_stats_private.gateway_budget set day_utc=(clock_timestamp() at time zone 'UTC')::date,
    minute_utc=date_trunc('minute',clock_timestamp()),day_requests=0,minute_requests=0,
    api_requests=0,mcp_requests=0,response_bytes=0,daily_limit=2,minute_limit=30,byte_limit=50000000 where singleton;
  if public.read_ai_stats_v1('directory')->>'status'<>'ok' then raise exception 'API read failed';end if;
  if public.read_ai_stats_v1('directory',p_channel=>'mcp')->>'status'<>'ok' then raise exception 'MCP read failed';end if;
  if public.read_ai_stats_v1('directory')->>'status'<>'rate_limited' then raise exception 'Shared budget failed';end if;
  v:=public.manage_ai_stats_v1('status');
  if (v->>'requests')::int<>2 or (v->>'api_requests')::int<>1 or (v->>'mcp_requests')::int<>1 or (v->>'bytes')::bigint<=0 then raise exception 'Counter mismatch';end if;
  perform public.manage_ai_stats_v1('disable_all');
  if public.read_ai_stats_v1('directory')->>'status'<>'disabled' then raise exception 'Emergency disable failed';end if;
  raise notice 'Gateway control checks passed';
end;
$test$;
rollback;
