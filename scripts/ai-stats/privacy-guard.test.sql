begin;
set local statement_timeout='60s';
do $test$
declare p jsonb; failed boolean:=false;
begin
  select current_data into strict p from ai_stats_private.snapshot_state where singleton;
  if ai_stats_private.privacy_errors(p)<>'[]'::jsonb then raise exception 'Existing private snapshot rejected';end if;
  if ai_stats_private.privacy_errors(jsonb_set(p,'{players,0,email}','"test@example.invalid"')) <> '["unexpected_field:players"]'::jsonb then raise exception 'Unexpected field not rejected';end if;
  if ai_stats_private.privacy_errors(jsonb_set(p,'{players,0,name}','{"secret":"test"}')) <> '["nested_value:players"]'::jsonb then raise exception 'Nested data not rejected';end if;
  if ai_stats_private.privacy_errors(jsonb_set(p,'{players,0,name}','"test@example.invalid"')) <> '["contact_like_value:players"]'::jsonb then raise exception 'Email-like value not rejected';end if;
  if ai_stats_private.privacy_errors(jsonb_set(p,'{players,0}',(p->'players'->0)-'name')) <> '["missing_field:players"]'::jsonb then raise exception 'Missing field not rejected';end if;
  begin
    update ai_stats_private.snapshot_state set current_data=jsonb_set(p,'{players,0,email}','"test@example.invalid"') where singleton;
  exception when others then
    if sqlerrm not like 'Snapshot privacy validation failed:%' then raise;end if;
    failed:=true;
  end;
  if not failed then raise exception 'Snapshot write guard failed';end if;
  if ai_stats_private.refresh_snapshot(true) not in ('unchanged','refreshed') then raise exception 'Refresh failed';end if;
  if exists(select 1 from ai_stats_private.snapshot_state where release_ready or api_enabled or mcp_enabled) then raise exception 'Release unexpectedly enabled';end if;
end;
$test$;
rollback;
