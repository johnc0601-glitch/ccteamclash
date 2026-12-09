-- Requires private-sync.sql and snapshot-reader.sql; staging only.
begin;
set local statement_timeout='90s';
do $test$
declare
  v jsonb;
  v_rev text;
  v_role text;
begin
  foreach v_role in array array['anon','authenticated'] loop
    if has_function_privilege(v_role,'public.read_ai_stats_v1(text,jsonb,integer,integer,text)','EXECUTE') then
      raise exception 'Unexpected RPC grant to %',v_role;
    end if;
  end loop;
  if not has_function_privilege('service_role','public.read_ai_stats_v1(text,jsonb,integer,integer,text)','EXECUTE') then
    raise exception 'Missing server-only RPC grant';
  end if;
  update ai_stats_private.snapshot_state set api_enabled=false where singleton;
  if public.read_ai_stats_v1('directory')->>'status' <> 'disabled' then raise exception 'Exposure gate failed'; end if;
  perform ai_stats_private.refresh_snapshot(true);
  update ai_stats_private.snapshot_state set api_enabled=true where singleton;
  v:=public.read_ai_stats_v1('directory');
  if v->>'status'<>'ok' or not (v->'resources' ? 'history') then raise exception 'Invalid directory'; end if;
  v_rev:=v->>'revision';
  v:=public.read_ai_stats_v1('teams','{}',1,0,v_rev);
  if v->>'status'<>'ok' or jsonb_array_length(v->'data')<>1 then raise exception 'Page limit failed'; end if;
  if public.read_ai_stats_v1('history','{}',100,0,repeat('0',64))->>'status'<>'revision_changed' then raise exception 'Revision protection failed'; end if;
  if public.read_ai_stats_v1('profiles')->>'status'<>'invalid' then raise exception 'Resource restriction failed'; end if;
  if public.read_ai_stats_v1('players','{"email":"test"}')->>'status'<>'invalid' then raise exception 'Filter restriction failed'; end if;
  if public.read_ai_stats_v1('players','{}',501)->>'status'<>'invalid' then raise exception 'Page cap failed'; end if;
  if public.read_ai_stats_v1('players','{"q":"nonexistent-player-test-91c5"}')->>'total'<>'0' then raise exception 'Search did not filter'; end if;
  update ai_stats_private.snapshot_state set api_enabled=false where singleton;
  if public.read_ai_stats_v1('directory')->>'status'<>'disabled' then raise exception 'Disable switch failed'; end if;
  raise notice 'Snapshot reader smoke checks passed';
end;
$test$;
rollback;
