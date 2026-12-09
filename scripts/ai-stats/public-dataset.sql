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
