-- STAGING RELEASE CANDIDATE ONLY. Not an automatic migration.
begin;
create schema ai_stats_private;
revoke all on schema ai_stats_private from public, anon, authenticated, service_role;
create table ai_stats_private.snapshot_state (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false,
  current_revision text, current_data jsonb, current_generated_at timestamptz,
  previous_revision text, previous_data jsonb, previous_generated_at timestamptz,
  last_checked_at timestamptz,
  check ((current_revision is null) = (current_data is null)),
  check ((previous_revision is null) = (previous_data is null))
);
alter table ai_stats_private.snapshot_state enable row level security;
revoke all on table ai_stats_private.snapshot_state from public, anon, authenticated, service_role;
insert into ai_stats_private.snapshot_state(singleton) values(true);

create function ai_stats_private.extract_dataset() returns jsonb
language sql stable security invoker set search_path = pg_catalog
as $extract$
-- Public statistics export; explicit projections only. No write operations.
WITH seasons as (
  select id,name,year,start_date,end_date,active,archived from public.launch_seasons where published
),
teams as (
  select id,name,short_name,active from public.launch_teams
),
schedule as (
  select m.id,m.season_id,m.round_id,r.number as round_number,m.home_team_id,m.away_team_id,m.course_id,m.date,m.time,m.status,m.public_slug from public.launch_schedule_matches m join public.launch_rounds r on r.id=m.round_id and r.published join seasons s on s.id=m.season_id
),
results as (
  select r.match_id,r.home_score,r.away_score,r.published_at from public.launch_match_results r join schedule s on s.id=r.match_id where r.status='Published'
),
contests as (
  select c.id,c.match_id,c.format,c.position,c.home_outcome,c.away_outcome,c.home_score,c.away_score from public.launch_result_contests c join results r on r.match_id=c.match_id
),
contest_players as (
  select p.contest_id,p.player_id,p.team_id,p.side,p.slot,p.player_name,p.team_name from public.launch_result_contest_players p join contests c on c.id=p.contest_id
),
structural_points as (
  select p.match_id,p.awarded_team_id,p.category,p.points from public.launch_match_structural_points p join results r on r.match_id=p.match_id
),
historical_matches as (
  select h.id,s.id as season_id,h.event_order,h.event_month,h.event_label,h.away_team_name,h.home_team_name,h.away_score,h.home_score,h.ci_venue,h.played_on from public.historical_team_matches h join seasons s on s.id='coastal-clash-' || h.season_name
),
history as (
  select h.deduplication_key,h.season_id,h.historical_team_match_id,h.event_order,h.event_month,h.event_label,h.match_format,h.player_id,h.player_name,h.player_team_id,h.player_team_name,h.partner_player_id,h.partner_player_name,h.opponent_one_player_id,h.opponent_one_player_name,h.opponent_two_player_id,h.opponent_two_player_name,h.opponent_team_id,h.opponent_team_name,h.outcome,h.player_side,h.home_away_validated from public.historical_player_matchups h join historical_matches m on m.id=h.historical_team_match_id and m.season_id=h.season_id
),
players as (
  select id,name,gender,pdga_rating,pdga_rating_effective_date,current_team_id,active,clash_index,clash_index_provisional from public.launch_players where active or id in (select player_id from history) or id in (select player_id from contest_players)
),
courses as (
  select id,name,city,state,home_team_id,active from public.launch_courses where active or id in (select course_id from schedule)
),
ci_facts as (
  select f.contest_id,f.match_id,f.player_id,f.team_id,f.side,f.format,f.outcome,f.clash_index_before,f.opponent_effective_ci,f.win_probability,f.actual_points,f.expected_points,f.performance_vs_expected,f.ci_delta,f.algorithm_version,f.venue from public.clash_contest_rating_facts f join contests c on c.id=f.contest_id and c.match_id=f.match_id join public.clash_match_publications p on p.match_id=f.match_id
),
historical_ci_facts as (
  select f.matchup_deduplication_key,f.contest_id,f.historical_team_match_id,f.season_id,f.player_id,f.team_id,f.opponent_team_id,f.side,f.venue,f.format,f.outcome,f.clash_index_before,f.opponent_effective_ci,f.win_probability,f.actual_points,f.expected_points,f.performance_vs_expected,f.ci_delta,f.algorithm_version from public.historical_clash_contest_rating_facts f join history h on h.deduplication_key=f.matchup_deduplication_key
),
season_ci as (
  select f.season_id,f.player_id,f.rating,f.rated_results,f.provisional,f.start_source,f.algorithm_version from public.clash_rating_season_snapshots f join seasons s on s.id=f.season_id where s.archived
),
season_rollovers as (
  select f.season_id,f.player_id,f.prior_season_id,f.prior_final_ci,f.pdga_rating,f.pdga_rating_effective_date,f.starting_ci,f.rule_version from public.clash_season_rollovers f join seasons s on s.id=f.season_id
)
SELECT jsonb_build_object(
  'schema_version', 1,
  'seasons', (select coalesce(jsonb_agg(to_jsonb(t) order by id), '[]'::jsonb) from seasons t),
  'teams', (select coalesce(jsonb_agg(to_jsonb(t) order by id), '[]'::jsonb) from teams t),
  'schedule', (select coalesce(jsonb_agg(to_jsonb(t) order by id), '[]'::jsonb) from schedule t),
  'results', (select coalesce(jsonb_agg(to_jsonb(t) order by match_id), '[]'::jsonb) from results t),
  'contests', (select coalesce(jsonb_agg(to_jsonb(t) order by id), '[]'::jsonb) from contests t),
  'contest_players', (select coalesce(jsonb_agg(to_jsonb(t) order by contest_id,side,slot), '[]'::jsonb) from contest_players t),
  'structural_points', (select coalesce(jsonb_agg(to_jsonb(t) order by match_id,awarded_team_id,category,points), '[]'::jsonb) from structural_points t),
  'historical_matches', (select coalesce(jsonb_agg(to_jsonb(t) order by id), '[]'::jsonb) from historical_matches t),
  'history', (select coalesce(jsonb_agg(to_jsonb(t) order by deduplication_key), '[]'::jsonb) from history t),
  'players', (select coalesce(jsonb_agg(to_jsonb(t) order by id), '[]'::jsonb) from players t),
  'courses', (select coalesce(jsonb_agg(to_jsonb(t) order by id), '[]'::jsonb) from courses t),
  'ci_facts', (select coalesce(jsonb_agg(to_jsonb(t) order by contest_id,player_id), '[]'::jsonb) from ci_facts t),
  'historical_ci_facts', (select coalesce(jsonb_agg(to_jsonb(t) order by matchup_deduplication_key), '[]'::jsonb) from historical_ci_facts t),
  'season_ci', (select coalesce(jsonb_agg(to_jsonb(t) order by season_id,player_id), '[]'::jsonb) from season_ci t),
  'season_rollovers', (select coalesce(jsonb_agg(to_jsonb(t) order by season_id,player_id), '[]'::jsonb) from season_rollovers t)
) AS dataset;
$extract$;
revoke all on function ai_stats_private.extract_dataset() from public, anon, authenticated, service_role;

create function ai_stats_private.validation_errors(p_data jsonb) returns jsonb
language plpgsql immutable security invoker set search_path = pg_catalog
as $validation$
declare
  required_keys constant text[] := array['seasons','teams','schedule','results','contests','contest_players','structural_points','historical_matches','history','players','courses','ci_facts','historical_ci_facts','season_ci','season_rollovers'];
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

create function ai_stats_private.refresh_snapshot(p_manual boolean default false) returns text
language plpgsql security invoker set search_path = pg_catalog
as $refresh$
declare
  v_state ai_stats_private.snapshot_state%rowtype;
  v_data jsonb;
  v_revision text;
  v_errors jsonb;
begin
  if not pg_try_advisory_xact_lock(621314, 20261209) then return 'busy'; end if;
  select * into strict v_state from ai_stats_private.snapshot_state where singleton for update;
  if not v_state.enabled and not p_manual then return 'disabled'; end if;
  v_data := ai_stats_private.extract_dataset();
  v_errors := ai_stats_private.validation_errors(v_data);
  if v_errors <> '[]'::jsonb then raise exception 'Stats dataset rejected: %', v_errors; end if;
  v_revision := encode(sha256(convert_to(v_data::text,'UTF8')), 'hex');
  if v_revision = v_state.current_revision then
    update ai_stats_private.snapshot_state set last_checked_at=clock_timestamp() where singleton;
    return 'unchanged';
  end if;
  update ai_stats_private.snapshot_state set
    previous_revision=current_revision, previous_data=current_data,
    previous_generated_at=current_generated_at,
    current_revision=v_revision, current_data=v_data, current_generated_at=clock_timestamp(),
    last_checked_at=clock_timestamp()
  where singleton;
  return 'refreshed';
end;
$refresh$;
revoke all on function ai_stats_private.refresh_snapshot(boolean) from public, anon, authenticated, service_role;
commit;
-- Installation does not schedule or enable refresh. No public access.
