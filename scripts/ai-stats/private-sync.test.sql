-- Staging only. Rolls back test state; requires installed private-sync.sql.
begin;
set local statement_timeout = '90s';
do $test$
declare
  v_data jsonb;
  v_revision text;
  v_previous text;
  v_generated timestamptz;
  v_role text;
  v_result text;
begin
  foreach v_role in array array['anon','authenticated','service_role'] loop
    if has_schema_privilege(v_role, 'ai_stats_private', 'USAGE')
      or has_table_privilege(v_role, 'ai_stats_private.snapshot_state', 'SELECT')
      or has_function_privilege(v_role, 'ai_stats_private.refresh_snapshot(boolean)', 'EXECUTE')
      or has_function_privilege(v_role, 'ai_stats_private.extract_dataset()', 'EXECUTE')
      or has_function_privilege(v_role, 'ai_stats_private.validation_errors(jsonb)', 'EXECUTE')
    then raise exception 'Unexpected gateway privilege for %', v_role; end if;
  end loop;

  update ai_stats_private.snapshot_state set
    enabled=false,current_revision=null,current_data=null,current_generated_at=null,
    previous_revision=null,previous_data=null,previous_generated_at=null,last_checked_at=null
  where singleton;
  if ai_stats_private.refresh_snapshot(false) <> 'disabled' then
    raise exception 'Disabled refresh should be a no-op';
  end if;
  if ai_stats_private.refresh_snapshot(true) <> 'refreshed' then
    raise exception 'Initial manual refresh failed';
  end if;
  select current_data,current_revision,current_generated_at into strict v_data,v_revision,v_generated
    from ai_stats_private.snapshot_state where singleton;
  if v_revision is null or ai_stats_private.validation_errors(v_data) <> '[]'::jsonb then
    raise exception 'Invalid initial snapshot';
  end if;
  if ai_stats_private.refresh_snapshot(true) <> 'unchanged' then
    raise exception 'Identical dataset should not change revision';
  end if;
  if not exists(select 1 from ai_stats_private.snapshot_state where singleton and current_generated_at=v_generated and current_revision=v_revision and previous_revision is null) then
    raise exception 'Unchanged snapshot was replaced';
  end if;

  if ai_stats_private.validation_errors(v_data - 'players') <> '["missing_or_invalid_dataset:players"]'::jsonb then
    raise exception 'Missing dataset was not rejected';
  end if;
  if jsonb_array_length(v_data->'ci_facts')>0 and not (ai_stats_private.validation_errors(jsonb_set(v_data,'{ci_facts}',(v_data->'ci_facts')||jsonb_build_array(v_data->'ci_facts'->0))) ? 'ci_facts.unique') then
    raise exception 'Duplicate CI record was not rejected';
  end if;
  -- Simulate a changed prior revision without editing league source rows.
  update ai_stats_private.snapshot_state set current_revision='test-old-revision' where singleton;
  v_result:=ai_stats_private.refresh_snapshot(true);
  select previous_revision into strict v_previous from ai_stats_private.snapshot_state where singleton;
  if v_result <> 'refreshed' or v_previous <> 'test-old-revision' then
    raise exception 'Last-good retention failed';
  end if;
  raise notice 'Private synchronization smoke checks passed';
end;
$test$;
rollback;
