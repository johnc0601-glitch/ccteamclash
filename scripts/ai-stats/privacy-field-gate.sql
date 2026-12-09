-- Install after archive-chunks.sql. Does not approve or activate release.
begin;
create or replace function ai_stats_private.validation_errors(p_data jsonb) returns jsonb
language plpgsql immutable security invoker set search_path = pg_catalog
as $validation$
declare
  required_keys constant text[] := array['seasons','teams','schedule','results','contests','contest_players','structural_points','historical_matches','history','players','courses','ci_facts','historical_ci_facts','season_ci','season_rollovers'];
  allowed_fields constant jsonb := '{"teams":["active","id","name","short_name"],"courses":["active","city","home_team_id","id","name","state"],"history":["deduplication_key","event_label","event_month","event_order","historical_team_match_id","home_away_validated","match_format","opponent_one_player_id","opponent_one_player_name","opponent_team_id","opponent_team_name","opponent_two_player_id","opponent_two_player_name","outcome","partner_player_id","partner_player_name","player_id","player_name","player_side","player_team_id","player_team_name","season_id"],"players":["active","clash_index","clash_index_provisional","current_team_id","gender","id","name","pdga_rating","pdga_rating_effective_date"],"results":["away_score","home_score","match_id","published_at"],"seasons":["active","archived","end_date","id","name","start_date","year"],"ci_facts":["actual_points","algorithm_version","ci_delta","clash_index_before","contest_id","expected_points","format","match_id","opponent_effective_ci","outcome","performance_vs_expected","player_id","side","team_id","venue","win_probability"],"contests":["away_outcome","away_score","format","home_outcome","home_score","id","match_id","position"],"schedule":["away_team_id","course_id","date","home_team_id","id","public_slug","round_id","round_number","season_id","status","time"],"season_ci":["algorithm_version","player_id","provisional","rated_results","rating","season_id","start_source"],"contest_players":["contest_id","player_id","player_name","side","slot","team_id","team_name"],"season_rollovers":["pdga_rating","pdga_rating_effective_date","player_id","prior_final_ci","prior_season_id","rule_version","season_id","starting_ci"],"structural_points":["awarded_team_id","category","match_id","points"],"historical_matches":["away_score","away_team_name","ci_venue","event_label","event_month","event_order","home_score","home_team_name","id","played_on","season_id"],"historical_ci_facts":["actual_points","algorithm_version","ci_delta","clash_index_before","contest_id","expected_points","format","historical_team_match_id","matchup_deduplication_key","opponent_effective_ci","opponent_team_id","outcome","performance_vs_expected","player_id","season_id","side","team_id","venue","win_probability"]}'::jsonb;
  k text;
  errors jsonb;
begin
  if p_data is null or jsonb_typeof(p_data) is distinct from 'object' or p_data->>'schema_version' is distinct from '1' then
    return '["schema_version"]'::jsonb;
  end if;
  if exists(select 1 from jsonb_object_keys(p_data) x(key) where x.key <> 'schema_version' and not (x.key=any(required_keys))) then
    return '["unexpected_dataset"]'::jsonb;
  end if;
  foreach k in array required_keys loop
    if jsonb_typeof(p_data->k) is distinct from 'array' then
      return jsonb_build_array('missing_or_invalid_dataset:'||k);
    end if;
    if exists(select 1 from jsonb_array_elements(p_data->k) row_data where jsonb_typeof(row_data) is distinct from 'object') then
      return jsonb_build_array('invalid_row:'||k);
    end if;
  end loop;
  -- Never permit an unreviewed field, nested value or contact-like string.
  foreach k in array required_keys loop
    if exists(select 1 from jsonb_array_elements(p_data->k) r(row_data)
      cross join lateral jsonb_each(r.row_data) f
      where not ((allowed_fields->k) ? f.key)
      or jsonb_typeof(f.value) in ('object','array')
      or (jsonb_typeof(f.value)='string' and (f.value#>>'{}') ~* '[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}')
    ) then return jsonb_build_array('unapproved_field_or_value:'||k);end if;
  end loop;
  if exists(select 1 from jsonb_array_elements(p_data->'season_ci') r
    where r->>'start_source' is not null and r->>'start_source' not in
      ('CURRENT_PDGA_FALLBACK','OPEN_PROVISIONAL','PRIOR_CLASH','RETURNING_50_50','RETURNING_60_40','WOMEN_PROVISIONAL','Y1_GHOST','Y1_PDGA','Y2_GHOST','Y2_PDGA'))
    then return '["unapproved_seed_source"]'::jsonb;end if;
  if jsonb_array_length(p_data->'seasons')=0 or jsonb_array_length(p_data->'teams')=0 then
    return '["empty_core_dataset"]'::jsonb;
  end if;
  select coalesce(jsonb_agg(check_name order by check_name) filter(where failures>0),'[]'::jsonb) into errors from (
    select 'schedule.season_id' as check_name, count(*) as failures from jsonb_array_elements(p_data->'schedule') r where not exists(select 1 from jsonb_array_elements(p_data->'seasons') t where t->>'id'=r->>'season_id')
    union all
    select 'schedule.home_team_id' as check_name, count(*) as failures from jsonb_array_elements(p_data->'schedule') r where not exists(select 1 from jsonb_array_elements(p_data->'teams') t where t->>'id'=r->>'home_team_id')
    union all
    select 'schedule.away_team_id' as check_name, count(*) as failures from jsonb_array_elements(p_data->'schedule') r where not exists(select 1 from jsonb_array_elements(p_data->'teams') t where t->>'id'=r->>'away_team_id')
    union all
    select 'results.match_id' as check_name, count(*) as failures from jsonb_array_elements(p_data->'results') r where not exists(select 1 from jsonb_array_elements(p_data->'schedule') t where t->>'id'=r->>'match_id')
    union all
    select 'contests.match_id' as check_name, count(*) as failures from jsonb_array_elements(p_data->'contests') r where not exists(select 1 from jsonb_array_elements(p_data->'results') t where t->>'match_id'=r->>'match_id')
    union all
    select 'contest_players.contest_id' as check_name, count(*) as failures from jsonb_array_elements(p_data->'contest_players') r where not exists(select 1 from jsonb_array_elements(p_data->'contests') t where t->>'id'=r->>'contest_id')
    union all
    select 'contest_players.player_id' as check_name, count(*) as failures from jsonb_array_elements(p_data->'contest_players') r where r->>'player_id' is not null and not exists(select 1 from jsonb_array_elements(p_data->'players') t where t->>'id'=r->>'player_id')
    union all
    select 'structural_points.match_id' as check_name, count(*) as failures from jsonb_array_elements(p_data->'structural_points') r where not exists(select 1 from jsonb_array_elements(p_data->'results') t where t->>'match_id'=r->>'match_id')
    union all
    select 'historical_matches.season_id' as check_name, count(*) as failures from jsonb_array_elements(p_data->'historical_matches') r where not exists(select 1 from jsonb_array_elements(p_data->'seasons') t where t->>'id'=r->>'season_id')
    union all
    select 'history.historical_team_match_id' as check_name, count(*) as failures from jsonb_array_elements(p_data->'history') r where not exists(select 1 from jsonb_array_elements(p_data->'historical_matches') t where t->>'id'=r->>'historical_team_match_id')
    union all
    select 'history.player_id' as check_name, count(*) as failures from jsonb_array_elements(p_data->'history') r where not exists(select 1 from jsonb_array_elements(p_data->'players') t where t->>'id'=r->>'player_id')
    union all
    select 'ci_facts.contest_id' as check_name, count(*) as failures from jsonb_array_elements(p_data->'ci_facts') r where not exists(select 1 from jsonb_array_elements(p_data->'contests') t where t->>'id'=r->>'contest_id')
    union all
    select 'historical_ci_facts.matchup_deduplication_key' as check_name, count(*) as failures from jsonb_array_elements(p_data->'historical_ci_facts') r where not exists(select 1 from jsonb_array_elements(p_data->'history') t where t->>'deduplication_key'=r->>'matchup_deduplication_key')
    union all
    select 'season_ci.season_id' as check_name, count(*) as failures from jsonb_array_elements(p_data->'season_ci') r where not exists(select 1 from jsonb_array_elements(p_data->'seasons') t where t->>'id'=r->>'season_id')
    union all
    select 'season_rollovers.season_id' as check_name, count(*) as failures from jsonb_array_elements(p_data->'season_rollovers') r where not exists(select 1 from jsonb_array_elements(p_data->'seasons') t where t->>'id'=r->>'season_id')
    union all
    select 'seasons.unique' as check_name, count(*) as failures from (select r->>'id' from jsonb_array_elements(p_data->'seasons') r group by 1 having count(*)>1 or coalesce(r->>'id','')='') bad
    union all
    select 'teams.unique' as check_name, count(*) as failures from (select r->>'id' from jsonb_array_elements(p_data->'teams') r group by 1 having count(*)>1 or coalesce(r->>'id','')='') bad
    union all
    select 'players.unique' as check_name, count(*) as failures from (select r->>'id' from jsonb_array_elements(p_data->'players') r group by 1 having count(*)>1 or coalesce(r->>'id','')='') bad
    union all
    select 'schedule.unique' as check_name, count(*) as failures from (select r->>'id' from jsonb_array_elements(p_data->'schedule') r group by 1 having count(*)>1 or coalesce(r->>'id','')='') bad
    union all
    select 'results.unique' as check_name, count(*) as failures from (select r->>'match_id' from jsonb_array_elements(p_data->'results') r group by 1 having count(*)>1 or coalesce(r->>'match_id','')='') bad
    union all
    select 'contests.unique' as check_name, count(*) as failures from (select r->>'id' from jsonb_array_elements(p_data->'contests') r group by 1 having count(*)>1 or coalesce(r->>'id','')='') bad
    union all
    select 'historical_matches.unique' as check_name, count(*) as failures from (select r->>'id' from jsonb_array_elements(p_data->'historical_matches') r group by 1 having count(*)>1 or coalesce(r->>'id','')='') bad
    union all
    select 'history.unique' as check_name, count(*) as failures from (select r->>'deduplication_key' from jsonb_array_elements(p_data->'history') r group by 1 having count(*)>1 or coalesce(r->>'deduplication_key','')='') bad
    union all
    select 'ci_facts.unique' as check_name, count(*) as failures from (select r->>'contest_id',r->>'player_id' from jsonb_array_elements(p_data->'ci_facts') r group by 1,2 having count(*)>1 or coalesce(r->>'contest_id','')='' or coalesce(r->>'player_id','')='') bad
    union all
    select 'historical_ci_facts.unique' as check_name, count(*) as failures from (select r->>'matchup_deduplication_key' from jsonb_array_elements(p_data->'historical_ci_facts') r group by 1 having count(*)>1 or coalesce(r->>'matchup_deduplication_key','')='') bad
    union all
    select 'contest_players.unique' as check_name, count(*) as failures from (select r->>'contest_id',r->>'side',r->>'slot' from jsonb_array_elements(p_data->'contest_players') r group by 1,2,3 having count(*)>1 or coalesce(r->>'contest_id','')='' or coalesce(r->>'side','')='' or coalesce(r->>'slot','')='') bad
    union all
    select 'empty_contest', count(*) from jsonb_array_elements(p_data->'contests') c where not exists(select 1 from jsonb_array_elements(p_data->'contest_players') p where p->>'contest_id'=c->>'id')
    union all
    select 'ci_match_mismatch', count(*) from jsonb_array_elements(p_data->'ci_facts') f where not exists(select 1 from jsonb_array_elements(p_data->'contests') c where c->>'id'=f->>'contest_id' and c->>'match_id'=f->>'match_id')
    union all
    select 'historical_ci_season_mismatch', count(*) from jsonb_array_elements(p_data->'historical_ci_facts') f where not exists(select 1 from jsonb_array_elements(p_data->'history') h where h->>'deduplication_key'=f->>'matchup_deduplication_key' and h->>'season_id'=f->>'season_id')
  ) checks;
  return errors;
end;
$validation$;
revoke all on function ai_stats_private.validation_errors(jsonb) from public, anon, authenticated, service_role;
-- Recheck existing private snapshot before an owner can approve public release.
do $gate$
begin
  if exists(select 1 from ai_stats_private.snapshot_state where current_data is not null and ai_stats_private.validation_errors(current_data)<>'[]'::jsonb) then
    raise exception 'Existing snapshot failed updated field review';
  end if;
end;
$gate$;
commit;
