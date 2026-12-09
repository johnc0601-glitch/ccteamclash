-- Staging release candidate: exact independent field allowlist, not inferred from live table schemas.
begin;
create function ai_stats_private.privacy_errors(p_data jsonb) returns jsonb
language plpgsql immutable security invoker set search_path=pg_catalog
as $privacy$
declare
  allowed constant jsonb := '{"seasons":["id","name","year","start_date","end_date","active","archived"],"teams":["id","name","short_name","active"],"schedule":["id","season_id","round_id","round_number","home_team_id","away_team_id","course_id","date","time","status","public_slug"],"results":["match_id","home_score","away_score","published_at"],"contests":["id","match_id","format","position","home_outcome","away_outcome","home_score","away_score"],"contest_players":["contest_id","player_id","team_id","side","slot","player_name","team_name"],"structural_points":["match_id","awarded_team_id","category","points"],"historical_matches":["id","season_id","event_order","event_month","event_label","away_team_name","home_team_name","away_score","home_score","ci_venue","played_on"],"history":["deduplication_key","season_id","historical_team_match_id","event_order","event_month","event_label","match_format","player_id","player_name","player_team_id","player_team_name","partner_player_id","partner_player_name","opponent_one_player_id","opponent_one_player_name","opponent_two_player_id","opponent_two_player_name","opponent_team_id","opponent_team_name","outcome","player_side","home_away_validated"],"players":["id","name","gender","pdga_rating","pdga_rating_effective_date","current_team_id","active","clash_index","clash_index_provisional"],"courses":["id","name","city","state","home_team_id","active"],"ci_facts":["contest_id","match_id","player_id","team_id","side","format","outcome","clash_index_before","opponent_effective_ci","win_probability","actual_points","expected_points","performance_vs_expected","ci_delta","algorithm_version","venue"],"historical_ci_facts":["matchup_deduplication_key","contest_id","historical_team_match_id","season_id","player_id","team_id","opponent_team_id","side","venue","format","outcome","clash_index_before","opponent_effective_ci","win_probability","actual_points","expected_points","performance_vs_expected","ci_delta","algorithm_version"],"season_ci":["season_id","player_id","rating","rated_results","provisional","start_source","algorithm_version"],"season_rollovers":["season_id","player_id","prior_season_id","prior_final_ci","pdga_rating","pdga_rating_effective_date","starting_ci","rule_version"]}'::jsonb;
  resource text;
  row_data jsonb;
  field_name text;
  field_value jsonb;
  expected jsonb;
begin
  if p_data is null or jsonb_typeof(p_data) is distinct from 'object' then return '["invalid_snapshot"]'::jsonb; end if;
  if exists(select 1 from jsonb_object_keys(p_data) k where k<>'schema_version' and not (allowed ? k)) then return '["unexpected_resource"]'::jsonb;end if;
  for resource,expected in select key,value from jsonb_each(allowed) loop
    if jsonb_typeof(p_data->resource) is distinct from 'array' then return jsonb_build_array('invalid_resource:'||resource);end if;
    for row_data in select value from jsonb_array_elements(p_data->resource) loop
      if jsonb_typeof(row_data) is distinct from 'object' then return jsonb_build_array('invalid_row:'||resource);end if;
      if not (row_data ?& array(select jsonb_array_elements_text(expected))) then return jsonb_build_array('missing_field:'||resource);end if;
      for field_name,field_value in select key,value from jsonb_each(row_data) loop
        if not (expected ? field_name) then return jsonb_build_array('unexpected_field:'||resource);end if;
        if jsonb_typeof(field_value) in ('array','object') then return jsonb_build_array('nested_value:'||resource);end if;
        if jsonb_typeof(field_value)='string' and (field_value #>> '{}') ~* '[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}' then return jsonb_build_array('contact_like_value:'||resource);end if;
      end loop;
    end loop;
  end loop;
  return '[]'::jsonb;
end;
$privacy$;
revoke all on function ai_stats_private.privacy_errors(jsonb) from public,anon,authenticated,service_role;

-- Validate before refreshing or importing any snapshot, including previous fallback.
create function ai_stats_private.enforce_snapshot_privacy() returns trigger
language plpgsql security invoker set search_path=pg_catalog as $guard$
declare e jsonb;
begin
  if new.current_data is not null and (tg_op='INSERT' or new.current_data is distinct from old.current_data) then
    e:=ai_stats_private.privacy_errors(new.current_data);
    if e<>'[]'::jsonb then raise exception 'Snapshot privacy validation failed: %',e;end if;
  end if;
  if new.previous_data is not null and (tg_op='INSERT' or new.previous_data is distinct from old.previous_data) then
    e:=ai_stats_private.privacy_errors(new.previous_data);
    if e<>'[]'::jsonb then raise exception 'Previous snapshot privacy validation failed: %',e;end if;
  end if;
  if new.release_ready and (tg_op='INSERT' or not old.release_ready) then
    if new.current_data is null or ai_stats_private.privacy_errors(new.current_data)<>'[]'::jsonb then raise exception 'Release requires privacy-validated snapshot';end if;
    if new.previous_data is not null and ai_stats_private.privacy_errors(new.previous_data)<>'[]'::jsonb then raise exception 'Release requires privacy-validated previous snapshot';end if;
  end if;
  return new;
end;
$guard$;
revoke all on function ai_stats_private.enforce_snapshot_privacy() from public,anon,authenticated,service_role;
create trigger enforce_snapshot_privacy before insert or update of current_data,previous_data,release_ready on ai_stats_private.snapshot_state for each row execute function ai_stats_private.enforce_snapshot_privacy();
commit;
