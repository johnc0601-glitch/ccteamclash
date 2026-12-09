begin;
set local statement_timeout='60s';
do $test$
declare
  s ai_stats_private.snapshot_state%rowtype;
  p jsonb; b bytea:=''::bytea; i integer:=0; n integer;
begin
  if has_function_privilege('anon','ai_stats_private.read_archive_chunk_v1(integer,text)','EXECUTE')
    or has_function_privilege('authenticated','ai_stats_private.read_archive_chunk_v1(integer,text)','EXECUTE')
    or has_function_privilege('service_role','ai_stats_private.read_archive_chunk_v1(integer,text)','EXECUTE') then
    raise exception 'Archive direct access granted';
  end if;
  if public.read_ai_stats_v1('archive','{}',1,0,null,'api')->>'status'<>'disabled' then raise exception 'Disabled archive access';end if;
  update ai_stats_private.snapshot_state set release_ready=true,api_enabled=true,mcp_enabled=true where singleton;
  select * into strict s from ai_stats_private.snapshot_state where singleton;
  update ai_stats_private.gateway_budget set day_utc=(clock_timestamp() at time zone 'UTC')::date,minute_utc=date_trunc('minute',clock_timestamp()),day_requests=0,minute_requests=0,api_requests=0,mcp_requests=0,response_bytes=0 where singleton;
  p:=public.read_ai_stats_v1('archive','{}',1,0,null,'api');
  if p->>'status'<>'ok' then raise exception 'First archive chunk failed: %',p->>'status';end if;
  n:=(p->>'chunk_count')::int;
  loop
    if p->>'status'<>'ok' or p->>'revision'<>s.current_revision or (p->>'index')::int<>i then raise exception 'Invalid chunk';end if;
    b:=b||decode(p->>'chunk','base64');
    i:=i+1;exit when i=n;
    p:=public.read_ai_stats_v1('archive','{}',1,i,s.current_revision,'api');
  end loop;
  if encode(sha256(b),'hex')<>s.current_revision or convert_from(b,'UTF8')::jsonb<>s.current_data then raise exception 'Archive checksum mismatch';end if;
  if public.read_ai_stats_v1('archive','{}',1,0,repeat('0',64),'api')->>'status'<>'revision_changed' then raise exception 'Revision gate failed';end if;
  if public.read_ai_stats_v1('archive','{}',1,0,null,'mcp')->>'status'<>'invalid' then raise exception 'MCP archive allowed';end if;
  if public.read_ai_stats_v1('archive','{}',1,1,null,'api')->>'status'<>'invalid' then raise exception 'Missing revision accepted';end if;
  if (select day_requests from ai_stats_private.gateway_budget where singleton)<>n+3 then raise exception 'Budget not charged';end if;
  if public.read_ai_stats_v1('directory')->>'status'<>'ok' then raise exception 'Original API broken';end if;
end;
$test$;
rollback;
