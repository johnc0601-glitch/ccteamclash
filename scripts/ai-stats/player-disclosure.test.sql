-- Rollback-only tests: entirely synthetic participants, no player approvals persisted.
begin;
do $test$
declare
  source jsonb := '{
  "schema_version":1,
  "players":[{"id":"a","name":"Approved A"},{"id":"b","name":"Approved B"},{"id":"c","name":"Withheld C"},{"id":"d","name":"No results D"}],
  "contests":[{"id":"one"},{"id":"two"}],
  "contest_players":[{"contest_id":"one","player_id":"a","slot":1},{"contest_id":"one","player_id":"b","slot":2},{"contest_id":"two","player_id":"a","slot":1},{"contest_id":"two","player_id":"c","slot":2}],
  "history":[{"deduplication_key":"good","player_id":"a","match_format":"Singles","opponent_one_player_id":"b"},{"deduplication_key":"bad","player_id":"a","match_format":"Singles","opponent_one_player_id":"c"},{"deduplication_key":"unknown","player_id":"a","match_format":"Singles","opponent_one_player_name":"Unknown"}],
  "ci_facts":[{"contest_id":"one","player_id":"a"},{"contest_id":"two","player_id":"a"},{"contest_id":"two","player_id":"c"}],
  "historical_ci_facts":[{"matchup_deduplication_key":"good","player_id":"a"},{"matchup_deduplication_key":"bad","player_id":"a"}],
  "season_ci":[{"season_id":"season","player_id":"c"},{"season_id":"season","player_id":"d"},{"season_id":"season","player_id":"a"}],
  "season_rollovers":[{"season_id":"season","player_id":"c"},{"season_id":"season","player_id":"a"}],
  "results":[{"match_id":"match","home_score":18,"away_score":18}],
  "historical_matches":[{"id":1}]
  }'::jsonb;
  out_data jsonb;
  sample_player text;
begin
  out_data:=ai_stats_private.filter_player_disclosure(source,array['a','b','d']);
  if jsonb_array_length(out_data->'players')<>2 or jsonb_array_length(out_data->'contests')<>1 or jsonb_array_length(out_data->'contest_players')<>2
    or jsonb_array_length(out_data->'history')<>1 or jsonb_array_length(out_data->'ci_facts')<>1 or jsonb_array_length(out_data->'historical_ci_facts')<>1
    or jsonb_array_length(out_data->'season_ci')<>1 or jsonb_array_length(out_data->'season_rollovers')<>1 then raise exception 'Disclosure filtering failed';end if;
  if out_data->'results'<>source->'results' or out_data->'historical_matches'<>source->'historical_matches' then raise exception 'Team scores changed';end if;
  if out_data::text ~ 'Withheld C|No results D|Unknown' then raise exception 'Identity leaked';end if;
  out_data:=ai_stats_private.filter_player_disclosure(source,array[]::text[]);
  if jsonb_array_length(out_data->'players')<>0 or jsonb_array_length(out_data->'contests')<>0 or jsonb_array_length(out_data->'history')<>0 or out_data->'results'<>source->'results' then raise exception 'Default deny failed';end if;
  if has_table_privilege('anon','ai_stats_private.player_disclosure_approvals','SELECT') or has_table_privilege('authenticated','ai_stats_private.player_disclosure_approvals','INSERT') or has_table_privilege('service_role','ai_stats_private.player_disclosure_approvals','INSERT') then raise exception 'Approval table exposed';end if;
  select id into sample_player from public.launch_players order by id limit 1;
  insert into ai_stats_private.player_disclosure_approvals(player_id,review_basis) values(sample_player,'adult_reviewed');
  if exists(select 1 from ai_stats_private.snapshot_state where current_data is not null or previous_data is not null or release_ready or api_enabled or mcp_enabled or enabled) then raise exception 'Approval change did not invalidate snapshots';end if;
  perform ai_stats_private.refresh_snapshot(true);
  delete from ai_stats_private.player_disclosure_approvals where player_id=sample_player;
  if exists(select 1 from ai_stats_private.snapshot_state where current_data is not null or previous_data is not null or release_ready or api_enabled or mcp_enabled or enabled) then raise exception 'Withdrawal did not invalidate snapshots';end if;
end;
$test$;
rollback;