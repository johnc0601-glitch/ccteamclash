-- CI 2.0: atomic, audited replay of the 2026-27 season only.
-- Execute in a single transaction. No official scores, outcomes, roster entries, or prior-season facts are changed.
-- Requires the 11 published matches validated in the December 7 study.
SET LOCAL lock_timeout = '8s';
LOCK TABLE public.launch_players, public.launch_schedule_matches, public.launch_match_results, public.launch_result_contests, public.clash_match_publications, public.clash_match_rating_snapshots, public.clash_contest_rating_facts IN SHARE ROW EXCLUSIVE MODE;
CREATE TEMP TABLE ci2_scope ON COMMIT DROP AS
SELECT DISTINCT f.match_id, m.date
FROM public.clash_contest_rating_facts f
JOIN public.launch_schedule_matches m ON m.id=f.match_id
JOIN public.launch_seasons s ON s.id=m.season_id
WHERE s.name='Coastal Clash 2026-2027' AND s.active AND s.published;
DO $$
BEGIN
  IF (SELECT count(*) FROM ci2_scope) <> 11 OR
     (SELECT count(*) FROM public.clash_contest_rating_facts WHERE match_id IN (SELECT match_id FROM ci2_scope)) <> 762 OR
     (SELECT count(distinct player_id) FROM public.clash_contest_rating_facts WHERE match_id IN (SELECT match_id FROM ci2_scope)) <> 202 OR
     EXISTS (SELECT 1 FROM public.clash_contest_rating_facts WHERE match_id IN (SELECT match_id FROM ci2_scope) AND algorithm_version <> '2026-27-v1-d100-exp1.8-move2-28-home15-doubles80-20-move50-neutral') OR
     EXISTS (SELECT 1 FROM ci2_scope m LEFT JOIN public.clash_match_publications p ON p.match_id=m.match_id WHERE p.match_id IS NULL) THEN
    RAISE EXCEPTION 'CI 2.0 replay scope changed; revalidate the season before proceeding.';
  END IF;
  IF EXISTS (
    WITH ledger AS (
      SELECT f.player_id,f.match_id,m.date,min(f.clash_index_before) before_ci,max(f.clash_index_before) max_ci,sum(f.ci_delta) delta
      FROM public.clash_contest_rating_facts f JOIN ci2_scope m ON m.match_id=f.match_id GROUP BY 1,2,3
    ), chain AS (
      SELECT *,lag(before_ci+delta) OVER(PARTITION BY player_id ORDER BY date,match_id) prior_end,
      row_number() OVER(PARTITION BY player_id ORDER BY date DESC,match_id DESC) last_rn FROM ledger
    )
    SELECT 1 FROM chain c JOIN public.launch_players p ON p.id=c.player_id
    WHERE before_ci<>max_ci OR (prior_end IS NOT NULL AND before_ci<>prior_end)
       OR (last_rn=1 AND p.clash_index IS DISTINCT FROM before_ci+delta)
  ) THEN RAISE EXCEPTION 'Existing CI ledger does not reconcile; refusing rebuild.'; END IF;
END $$;
CREATE TABLE IF NOT EXISTS private.clash_ci2_rebuild_backup (
  rebuild_id text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  payload jsonb NOT NULL
);
ALTER TABLE private.clash_ci2_rebuild_backup ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.clash_ci2_rebuild_backup FROM public, anon, authenticated;
INSERT INTO private.clash_ci2_rebuild_backup(rebuild_id,payload)
SELECT '2026-27-ci2-rebuild',jsonb_build_object(
  'facts',(SELECT jsonb_agg(to_jsonb(f)) FROM public.clash_contest_rating_facts f JOIN ci2_scope m ON m.match_id=f.match_id),
  'snapshots',(SELECT jsonb_agg(to_jsonb(s)) FROM public.clash_match_rating_snapshots s JOIN public.launch_schedule_matches m ON m.id=s.match_id JOIN public.launch_seasons season ON season.id=m.season_id WHERE season.name='Coastal Clash 2026-2027'),
  'publications',(SELECT jsonb_agg(to_jsonb(p)) FROM public.clash_match_publications p JOIN ci2_scope m ON m.match_id=p.match_id),
  'playerRatings',(SELECT jsonb_agg(jsonb_build_object('id',p.id,'ci',p.clash_index,'provisional',p.clash_index_provisional,'updatedAt',p.updated_at)) FROM public.launch_players p WHERE EXISTS(SELECT 1 FROM public.clash_contest_rating_facts f JOIN ci2_scope m ON m.match_id=f.match_id WHERE f.player_id=p.id)),
  'functionDefinitions',(SELECT jsonb_object_agg(n.nspname||'.'||p.proname,pg_get_functiondef(p.oid)) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE (n.nspname,p.proname) IN (('public','finalize_clash_match_result'),('private','publish_clash_match_ratings'),('private','capture_clash_rating_snapshot_from_roster_player'),('private','current_clash_algorithm_version'),('public','captain_list_borrowable_females'),('public','captain_list_launch_free_agents')))
);
-- Decimal ratings and movements are preserved internally; display rounding is a client concern.
ALTER TABLE public.launch_players ALTER COLUMN clash_index TYPE numeric(18,8);
ALTER TABLE public.clash_match_rating_snapshots ALTER COLUMN clash_index_before TYPE numeric(18,8);
ALTER TABLE public.clash_contest_rating_facts ALTER COLUMN clash_index_before TYPE numeric(18,8), ALTER COLUMN ci_delta TYPE numeric(18,8);
ALTER TABLE public.clash_contest_rating_facts DROP CONSTRAINT clash_contest_rating_facts_actual_points_check;
ALTER TABLE public.clash_contest_rating_facts ADD CONSTRAINT clash_contest_rating_facts_actual_points_check CHECK (
  actual_points IN (0,0.5,1) OR (format='Doubles' AND ((outcome='W' AND actual_points=0.75) OR (outcome='L' AND actual_points=0.25)))
);

CREATE OR REPLACE FUNCTION private.clash_ci_actual_score_v2(outcome text, contest_format text, details jsonb)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  select case
    when outcome = 'T' then 0.5::numeric
    when contest_format = 'Doubles' and coalesce(details->>'resultText','') ~* '(HPO|playoff|tie.?break)'
      then case when outcome = 'W' then 0.75::numeric else 0.25::numeric end
    when outcome = 'W' then 1::numeric
    else 0::numeric end
$$;
CREATE OR REPLACE FUNCTION private.clash_ci_delta_v2(actual numeric, expected numeric, contest_format text)
RETURNS numeric LANGUAGE plpgsql IMMUTABLE SET search_path TO '' AS $$
begin
  if expected is null or expected not between 0 and 1 then
    raise exception 'Expected points must be between zero and one.' using errcode = '22023';
  end if;
  return round((case when contest_format = 'Doubles' then 6 else 16 end) * (actual - expected), 8);
end;
$$;
REVOKE ALL ON FUNCTION private.clash_ci_actual_score_v2(text,text,jsonb) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION private.clash_ci_delta_v2(numeric,numeric,text) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION private.current_clash_algorithm_version()
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select '2026-27-v2-elo16-6-d95-80-home15-10-doubles75-25-playoff75-25'::text
$function$;

CREATE OR REPLACE FUNCTION private.capture_clash_rating_snapshot_from_roster_player()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  scheduled_home_team_id text;
  scheduled_away_team_id text;
  course_home_team_id text;
  player_row public.launch_players%rowtype;
  resolved_ci numeric;
  resolved_source text;
  resolved_side text;
  resolved_venue text;
begin
  select match_row.home_team_id, match_row.away_team_id, course.home_team_id
    into scheduled_home_team_id, scheduled_away_team_id, course_home_team_id
  from public.launch_schedule_matches match_row
  left join public.launch_courses course on course.id = match_row.course_id
  where match_row.id = new.match_id;

  if scheduled_home_team_id is null or scheduled_away_team_id is null then
    raise exception 'Cannot freeze Clash Index before both scheduled teams are assigned.'
      using errcode = '23514';
  end if;

  resolved_side := case
    when new.team_id = scheduled_home_team_id then 'Home'
    when new.team_id = scheduled_away_team_id then 'Away'
    else null
  end;

  if resolved_side is null then
    raise exception 'Official roster team does not match the scheduled Matchday teams.'
      using errcode = '23514';
  end if;

  select * into player_row
  from public.launch_players
  where id = new.player_id;

  if player_row.id is null then
    raise exception 'Official roster player does not exist.'
      using errcode = '23503';
  end if;

  resolved_ci := coalesce(
    player_row.clash_index,
    player_row.pdga_rating,
    case player_row.gender
      when 'Female' then 700
      when 'Male' then 825
      else null
    end
  );

  if resolved_ci is null or resolved_ci <= 0 then
    raise exception 'Official roster player % has no usable Clash Index seed.', new.player_id
      using errcode = '23514';
  end if;

  resolved_source := case
    when player_row.clash_index is null or player_row.clash_index_provisional then 'GhostAverage'
    else 'Established'
  end;

  resolved_venue := case
    when course_home_team_id is not null and course_home_team_id = scheduled_home_team_id then 'Home'
    else 'Neutral'
  end;

  insert into public.clash_match_rating_snapshots (
    match_id,
    player_id,
    team_id,
    player_name,
    team_name,
    side,
    venue,
    clash_index_before,
    ci_source_before,
    algorithm_version,
    captured_at
  )
  values (
    new.match_id,
    new.player_id,
    new.team_id,
    new.player_name_snapshot,
    new.team_name_snapshot,
    resolved_side,
    resolved_venue,
    resolved_ci,
    resolved_source,
    private.current_clash_algorithm_version(),
    coalesce(new.created_at, now())
  )
  on conflict (match_id, player_id) do nothing;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.finalize_clash_match_result(p_match_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  result_row public.launch_match_results%rowtype;
  match_row public.launch_schedule_matches%rowtype;
  v_now timestamptz := now();
  v_algorithm_version text := private.current_clash_algorithm_version();
  v_venue text;
  v_snapshot_count integer;
  v_fact_count integer;
  v_player_update_count integer;
  v_contest_home_points numeric := 0;
  v_contest_away_points numeric := 0;
  v_structural_home_points numeric := 0;
  v_structural_away_points numeric := 0;
  v_expected_home_score numeric := 0;
  v_expected_away_score numeric := 0;
  v_automatic_home_points numeric := 0;
  v_automatic_away_points numeric := 0;
begin
  if current_user not in ('postgres', 'service_role') then
    if auth.uid() is null or not private.is_launch_commissioner() then
      raise exception 'Approved commissioner access is required.'
        using errcode = '42501';
    end if;
  end if;

  if p_match_id is null or btrim(p_match_id) = '' then
    raise exception 'A match id is required.'
      using errcode = '22023';
  end if;

  select * into result_row
  from public.launch_match_results
  where match_id = p_match_id
  for update;

  if result_row.match_id is null then
    raise exception 'Save the result as a draft before finalizing.'
      using errcode = '23503';
  end if;

  if result_row.status <> 'Draft' then
    raise exception 'Only a draft result can be finalized.'
      using errcode = '55000';
  end if;

  if result_row.home_score is null or result_row.away_score is null then
    raise exception 'Both official team scores are required before finalizing.'
      using errcode = '23514';
  end if;

  if exists (
    select 1 from public.clash_match_publications
    where match_id = p_match_id
  ) then
    raise exception 'This Matchday has already updated Clash Index.'
      using errcode = '23505';
  end if;

  select * into match_row
  from public.launch_schedule_matches
  where id = p_match_id;

  if match_row.id is null or match_row.home_team_id is null or match_row.away_team_id is null then
    raise exception 'The scheduled Matchday is incomplete.'
      using errcode = '23514';
  end if;

  select count(*), min(venue)
    into v_snapshot_count, v_venue
  from public.clash_match_rating_snapshots
  where match_id = p_match_id
    and algorithm_version = v_algorithm_version;

  if v_snapshot_count = 0 then
    raise exception 'No frozen pre-match Clash Index snapshot exists for this Matchday.'
      using errcode = '23514';
  end if;

  if (
    select count(distinct venue)
    from public.clash_match_rating_snapshots
    where match_id = p_match_id
      and algorithm_version = v_algorithm_version
  ) <> 1 then
    raise exception 'The frozen Matchday snapshot contains mixed venue classifications.'
      using errcode = '23514';
  end if;

  if exists (
    select 1
    from public.launch_result_contests contest
    left join public.launch_result_contest_players player on player.contest_id = contest.id
    where contest.match_id = p_match_id
    group by contest.id
    having count(player.player_id) = 0
  ) then
    raise exception 'Every recorded contest needs at least one assigned player. Remove unused contest rows before finalizing.'
      using errcode = '23514';
  end if;

  if exists (
    select 1
    from public.launch_result_contests contest
    join public.launch_result_contest_players player on player.contest_id = contest.id
    left join public.clash_match_rating_snapshots snapshot
      on snapshot.match_id = p_match_id
     and snapshot.player_id = player.player_id
     and snapshot.algorithm_version = v_algorithm_version
    where contest.match_id = p_match_id
      and snapshot.player_id is null
  ) then
    raise exception 'At least one result player is missing the frozen pre-match Clash Index snapshot.'
      using errcode = '23514';
  end if;

  if exists (
    select 1
    from public.launch_result_contests contest
    join public.launch_result_contest_players player on player.contest_id = contest.id
    where contest.match_id = p_match_id
      and (
        (player.side = 'Home' and player.team_id <> match_row.home_team_id)
        or (player.side = 'Away' and player.team_id <> match_row.away_team_id)
      )
  ) then
    raise exception 'A result player is assigned to the wrong scheduled team.'
      using errcode = '23514';
  end if;

  select
    coalesce(sum(
      case
        when home_outcome = 'W' then case when format = 'Singles' then 1 else 2 end
        when home_outcome = 'T' then case when format = 'Singles' then 0.5 else 1 end
        else 0
      end
    ), 0),
    coalesce(sum(
      case
        when away_outcome = 'W' then case when format = 'Singles' then 1 else 2 end
        when away_outcome = 'T' then case when format = 'Singles' then 0.5 else 1 end
        else 0
      end
    ), 0)
    into v_contest_home_points, v_contest_away_points
  from public.launch_result_contests
  where match_id = p_match_id;

  select
    coalesce(sum(points) filter (where awarded_team_id = match_row.home_team_id), 0),
    coalesce(sum(points) filter (where awarded_team_id = match_row.away_team_id), 0)
    into v_structural_home_points, v_structural_away_points
  from public.launch_match_structural_points
  where match_id = p_match_id;

  select
    coalesce(sum(
      greatest(
        (case when contest.format = 'Singles' then 1 else 2 end)
        - counts.away_players,
        0
      )
    ), 0),
    coalesce(sum(
      greatest(
        (case when contest.format = 'Singles' then 1 else 2 end)
        - counts.home_players,
        0
      )
    ), 0)
    into v_automatic_home_points, v_automatic_away_points
  from public.launch_result_contests contest
  join lateral (
    select
      count(*) filter (where player.side = 'Home')::integer as home_players,
      count(*) filter (where player.side = 'Away')::integer as away_players
    from public.launch_result_contest_players player
    where player.contest_id = contest.id
  ) counts on true
  where contest.match_id = p_match_id;

  v_expected_home_score := v_contest_home_points + v_structural_home_points;
  v_expected_away_score := v_contest_away_points + v_structural_away_points;

  if result_row.home_score <> v_expected_home_score
     or result_row.away_score <> v_expected_away_score then
    raise exception
      'Score audit failed. Matchups + reviewed adjustments produce %-% but the official score is %-%.',
      v_expected_home_score,
      v_expected_away_score,
      result_row.home_score,
      result_row.away_score
      using errcode = '23514';
  end if;

  create temporary table if not exists pg_temp.finalize_clash_facts (
    contest_id text,
    player_id text,
    team_id text,
    player_name text,
    team_name text,
    side text,
    venue text,
    format text,
    outcome text,
    clash_index_before numeric,
    opponent_effective_ci numeric,
    win_probability numeric,
    actual_points numeric,
    expected_points numeric,
    performance_vs_expected numeric,
    ci_delta numeric
  ) on commit drop;

  truncate pg_temp.finalize_clash_facts;

  insert into pg_temp.finalize_clash_facts (
    contest_id,
    player_id,
    team_id,
    player_name,
    team_name,
    side,
    venue,
    format,
    outcome,
    clash_index_before,
    opponent_effective_ci,
    win_probability,
    actual_points,
    expected_points,
    performance_vs_expected,
    ci_delta
  )
  with contest_counts as (
    select
      contest.id as contest_id,
      contest.format,
      count(player.player_id) filter (where player.side = 'Home') as home_players,
      count(player.player_id) filter (where player.side = 'Away') as away_players
    from public.launch_result_contests contest
    left join public.launch_result_contest_players player on player.contest_id = contest.id
    where contest.match_id = p_match_id
    group by contest.id, contest.format
  ),
  rated_contests as (
    select contest.*
    from public.launch_result_contests contest
    join contest_counts counts on counts.contest_id = contest.id
    where contest.match_id = p_match_id
      and (
        (contest.format = 'Singles' and counts.home_players = 1 and counts.away_players = 1)
        or
        (contest.format = 'Doubles' and counts.home_players = 2 and counts.away_players = 2)
      )
  ),
  side_strength as (
    select
      contest.id as contest_id,
      contest.format,
      player.side,
      case
        when contest.format = 'Singles' then max(snapshot.clash_index_before)::numeric
        else
          0.75 * max(snapshot.clash_index_before)::numeric
          + 0.25 * min(snapshot.clash_index_before)::numeric
      end as base_ci
    from rated_contests contest
    join public.launch_result_contest_players player on player.contest_id = contest.id
    join public.clash_match_rating_snapshots snapshot
      on snapshot.match_id = p_match_id
     and snapshot.player_id = player.player_id
     and snapshot.algorithm_version = v_algorithm_version
    group by contest.id, contest.format, player.side
  ),
  contest_probability as (
    select
      contest.id as contest_id,
      contest.format,
      home_strength.base_ci as home_base_ci,
      away_strength.base_ci as away_base_ci,
      case
        when v_venue = 'Home'
          then home_strength.base_ci + case when contest.format = 'Singles' then 15 else 10 end
        else home_strength.base_ci
      end as home_effective_ci,
      away_strength.base_ci as away_effective_ci
    from rated_contests contest
    join side_strength home_strength
      on home_strength.contest_id = contest.id and home_strength.side = 'Home'
    join side_strength away_strength
      on away_strength.contest_id = contest.id and away_strength.side = 'Away'
  ),
  expanded as (
    select
      contest.id as contest_id,
      player.player_id,
      player.team_id,
      snapshot.player_name,
      snapshot.team_name,
      player.side,
      v_venue as venue,
      contest.format,
      case when player.side = 'Home' then contest.home_outcome else contest.away_outcome end as outcome,
      snapshot.clash_index_before,
      contest.source_details,
      case
        when player.side = 'Home' then probability.away_effective_ci
        else probability.home_effective_ci
      end as opponent_effective_ci,
      case
        when player.side = 'Home' then
          1 / (1 + power(10::numeric, ((probability.away_effective_ci - probability.home_effective_ci) / (case when contest.format = 'Singles' then 95 else 80 end))::numeric))
        else
          1 - (1 / (1 + power(10::numeric, ((probability.away_effective_ci - probability.home_effective_ci) / (case when contest.format = 'Singles' then 95 else 80 end))::numeric)))
      end as win_probability
    from rated_contests contest
    join contest_probability probability on probability.contest_id = contest.id
    join public.launch_result_contest_players player on player.contest_id = contest.id
    join public.clash_match_rating_snapshots snapshot
      on snapshot.match_id = p_match_id
     and snapshot.player_id = player.player_id
     and snapshot.algorithm_version = v_algorithm_version
  ),
  scored as (
    select
      expanded.*,
      private.clash_ci_actual_score_v2(expanded.outcome, expanded.format, expanded.source_details) as actual_points
    from expanded
  )
  select
    scored.contest_id,
    scored.player_id,
    scored.team_id,
    scored.player_name,
    scored.team_name,
    scored.side,
    scored.venue,
    scored.format,
    scored.outcome,
    scored.clash_index_before,
    scored.opponent_effective_ci,
    scored.win_probability,
    scored.actual_points,
    scored.win_probability,
    scored.actual_points - scored.win_probability,
    private.clash_ci_delta_v2(scored.actual_points, scored.win_probability, scored.format)
  from scored;

  select count(*) into v_fact_count
  from pg_temp.finalize_clash_facts;

  if v_fact_count = 0 then
    raise exception 'No complete CI-rated singles or doubles contests were found.'
      using errcode = '23514';
  end if;

  if exists (
    select 1
    from (
      select distinct fact.player_id, fact.clash_index_before
      from pg_temp.finalize_clash_facts fact
    ) fact
    join public.launch_players player on player.id = fact.player_id
    where player.clash_index is not null
      and player.clash_index <> fact.clash_index_before
  ) then
    raise exception 'A player Clash Index changed after the frozen Matchday snapshot. Use the correction workflow before finalizing.'
      using errcode = '40001';
  end if;

  update public.launch_match_results
  set status = 'Published',
      published_at = v_now,
      updated_at = v_now
  where match_id = p_match_id;

  insert into public.clash_contest_rating_facts (
    contest_id,
    match_id,
    player_id,
    team_id,
    player_name,
    team_name,
    side,
    venue,
    format,
    outcome,
    clash_index_before,
    opponent_effective_ci,
    win_probability,
    actual_points,
    expected_points,
    performance_vs_expected,
    ci_delta,
    algorithm_version,
    calculated_at
  )
  select
    fact.contest_id,
    p_match_id,
    fact.player_id,
    fact.team_id,
    fact.player_name,
    fact.team_name,
    fact.side,
    fact.venue,
    fact.format,
    fact.outcome,
    fact.clash_index_before,
    fact.opponent_effective_ci,
    fact.win_probability,
    fact.actual_points,
    fact.expected_points,
    fact.performance_vs_expected,
    fact.ci_delta,
    v_algorithm_version,
    v_now
  from pg_temp.finalize_clash_facts fact;

  perform set_config('app.clash_rating_engine_write', 'on', true);

  with totals as (
    select
      player_id,
      min(clash_index_before) as clash_index_before,
      sum(ci_delta) as total_delta
    from pg_temp.finalize_clash_facts
    group by player_id
  ),
  sources as (
    select player_id, ci_source_before
    from public.clash_match_rating_snapshots
    where match_id = p_match_id
      and algorithm_version = v_algorithm_version
  )
  update public.launch_players player
  set clash_index = totals.clash_index_before + totals.total_delta,
      clash_index_provisional = (sources.ci_source_before = 'GhostAverage'),
      updated_at = v_now
  from totals
  join sources on sources.player_id = totals.player_id
  where player.id = totals.player_id;

  perform set_config('app.clash_rating_engine_write', 'off', true);

  select count(distinct player_id)
    into v_player_update_count
  from pg_temp.finalize_clash_facts;

  insert into public.clash_match_publications (
    match_id,
    algorithm_version,
    snapshot_count,
    fact_count,
    player_update_count,
    published_at
  )
  values (
    p_match_id,
    v_algorithm_version,
    v_snapshot_count,
    v_fact_count,
    v_player_update_count,
    v_now
  );

  return jsonb_build_object(
    'matchId', p_match_id,
    'algorithmVersion', v_algorithm_version,
    'snapshots', v_snapshot_count,
    'facts', v_fact_count,
    'playersUpdated', v_player_update_count,
    'contestHomePoints', v_contest_home_points,
    'contestAwayPoints', v_contest_away_points,
    'automaticHomePoints', v_automatic_home_points,
    'automaticAwayPoints', v_automatic_away_points,
    'structuralHomePoints', v_structural_home_points,
    'structuralAwayPoints', v_structural_away_points,
    'homeScore', result_row.home_score,
    'awayScore', result_row.away_score,
    'publishedAt', v_now,
    'clashPulseReady', true
  );
exception when others then
  perform set_config('app.clash_rating_engine_write', 'off', true);
  raise;
end;
$function$;

CREATE OR REPLACE FUNCTION private.publish_clash_match_ratings(p_match_id text, p_algorithm_version text, p_facts jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
declare
  v_status text;
  v_snapshot_count integer;
  v_fact_count integer;
  v_player_count integer;
  v_bad_count integer;
  v_now timestamptz := now();
begin
  if current_user not in ('postgres', 'service_role') then
    raise exception 'Clash rating publication requires the server rating service.' using errcode = '42501';
  end if;

  if p_match_id is null or btrim(p_match_id) = ''
     or p_algorithm_version is null or btrim(p_algorithm_version) = '' then
    raise exception 'match_id and algorithm_version are required.' using errcode = '22023';
  end if;

  if p_algorithm_version <> private.current_clash_algorithm_version() then
    raise exception 'CI publication requires the current rating model.' using errcode = '22023';
  end if;

  if p_facts is null or jsonb_typeof(p_facts) <> 'array' or jsonb_array_length(p_facts) = 0 then
    raise exception 'At least one contest rating fact is required.' using errcode = '22023';
  end if;

  select status into v_status
  from public.launch_match_results
  where match_id = p_match_id
  for update;

  if v_status is null then
    raise exception 'Matchday result does not exist.' using errcode = '23503';
  end if;
  if v_status <> 'Published' then
    raise exception 'Matchday result must be Published before CI publication.' using errcode = '23514';
  end if;

  if exists (select 1 from public.clash_match_publications where match_id = p_match_id) then
    raise exception 'CI has already been published for this Matchday.' using errcode = '23505';
  end if;

  create temporary table if not exists pg_temp.clash_publish_facts (
    contest_id text,
    player_id text,
    team_id text,
    side text,
    format text,
    outcome text,
    clash_index_before numeric,
    opponent_effective_ci numeric,
    win_probability numeric,
    actual_points numeric,
    expected_points numeric,
    performance_vs_expected numeric,
    ci_delta numeric
  ) on commit drop;
  truncate pg_temp.clash_publish_facts;

  insert into pg_temp.clash_publish_facts
  select
    x.contest_id, x.player_id, x.team_id, x.side, x.format, x.outcome,
    x.clash_index_before, x.opponent_effective_ci, x.win_probability,
    x.actual_points, x.expected_points, x.performance_vs_expected, x.ci_delta
  from jsonb_to_recordset(p_facts) as x(
    contest_id text, player_id text, team_id text, side text, format text, outcome text,
    clash_index_before numeric, opponent_effective_ci numeric, win_probability numeric,
    actual_points numeric, expected_points numeric, performance_vs_expected numeric, ci_delta numeric
  );

  select count(*) into v_fact_count from pg_temp.clash_publish_facts;
  if v_fact_count <> jsonb_array_length(p_facts) then
    raise exception 'Rating fact payload could not be parsed completely.' using errcode = '22023';
  end if;

  if exists (select 1 from pg_temp.clash_publish_facts group by contest_id, player_id having count(*) <> 1) then
    raise exception 'Duplicate contest/player rating fact.' using errcode = '23505';
  end if;

  select count(*) into v_bad_count
  from pg_temp.clash_publish_facts f
  left join public.launch_result_contests c on c.id = f.contest_id and c.match_id = p_match_id
  left join public.launch_result_contest_players cp on cp.contest_id = f.contest_id and cp.player_id = f.player_id
  where c.id is null or cp.player_id is null or cp.team_id <> f.team_id or cp.side <> f.side
     or c.format <> f.format
     or (case when f.side = 'Home' then c.home_outcome else c.away_outcome end) <> f.outcome
     or f.win_probability not between 0 and 1 or f.expected_points not between 0 and 1
     or f.actual_points <> private.clash_ci_actual_score_v2(f.outcome, f.format, c.source_details)
     or f.ci_delta <> private.clash_ci_delta_v2(f.actual_points, f.expected_points, f.format)
     or f.performance_vs_expected <> f.actual_points - f.expected_points;
  if v_bad_count > 0 then
    raise exception 'Rating facts do not match the published Matchday result.' using errcode = '23514';
  end if;

  select count(*) into v_bad_count
  from public.launch_result_contests c
  join public.launch_result_contest_players cp on cp.contest_id = c.id
  left join pg_temp.clash_publish_facts f on f.contest_id = c.id and f.player_id = cp.player_id
  where c.match_id = p_match_id and f.player_id is null;
  if v_bad_count > 0 then
    raise exception 'CI publication is missing one or more Matchday participants.' using errcode = '23514';
  end if;

  if exists (
    select 1 from pg_temp.clash_publish_facts f
    left join public.clash_match_rating_snapshots s on s.match_id = p_match_id and s.player_id = f.player_id
    where s.player_id is null or s.algorithm_version <> p_algorithm_version
       or s.clash_index_before <> f.clash_index_before or s.team_id <> f.team_id or s.side <> f.side
  ) then
    raise exception 'Rating facts do not match the frozen Matchday CI snapshot.' using errcode = '23514';
  end if;

  select count(*) into v_snapshot_count
  from public.clash_match_rating_snapshots
  where match_id = p_match_id and algorithm_version = p_algorithm_version;
  select count(distinct player_id) into v_player_count from pg_temp.clash_publish_facts;
  if v_snapshot_count <> v_player_count then
    raise exception 'Frozen snapshot and rated-player counts differ.' using errcode = '23514';
  end if;

  perform 1
  from public.launch_players p
  join (select distinct player_id from pg_temp.clash_publish_facts) f on f.player_id = p.id
  order by p.id
  for update of p;

  if exists (
    select 1
    from (select distinct player_id, clash_index_before from pg_temp.clash_publish_facts) f
    join public.launch_players p on p.id = f.player_id
    where p.clash_index is distinct from f.clash_index_before
  ) then
    raise exception 'A player CI changed after this Matchday snapshot; rebuild before publishing.' using errcode = '40001';
  end if;

  insert into public.clash_contest_rating_facts (
    contest_id, match_id, player_id, team_id, player_name, team_name, side, venue, format,
    outcome, clash_index_before, opponent_effective_ci, win_probability,
    actual_points, expected_points, performance_vs_expected, ci_delta, algorithm_version, calculated_at
  )
  select
    f.contest_id, p_match_id, f.player_id, f.team_id, p.name, t.name, f.side, s.venue, f.format,
    f.outcome, f.clash_index_before, f.opponent_effective_ci, f.win_probability,
    f.actual_points, f.expected_points, f.performance_vs_expected, f.ci_delta, p_algorithm_version, v_now
  from pg_temp.clash_publish_facts f
  join public.launch_players p on p.id = f.player_id
  join public.launch_teams t on t.id = f.team_id
  join public.clash_match_rating_snapshots s on s.match_id = p_match_id and s.player_id = f.player_id;

  perform set_config('app.clash_rating_engine_write', 'on', true);
  with totals as (
    select player_id, min(clash_index_before) as clash_index_before, sum(ci_delta) as total_delta
    from pg_temp.clash_publish_facts group by player_id
  ), sources as (
    select player_id, ci_source_before
    from public.clash_match_rating_snapshots
    where match_id = p_match_id
  )
  update public.launch_players p
  set clash_index = totals.clash_index_before + totals.total_delta,
      clash_index_provisional = (sources.ci_source_before = 'GhostAverage'),
      updated_at = v_now
  from totals
  join sources on sources.player_id = totals.player_id
  where p.id = totals.player_id;
  perform set_config('app.clash_rating_engine_write', 'off', true);

  insert into public.clash_match_publications (
    match_id, algorithm_version, snapshot_count, fact_count, player_update_count, published_at
  ) values (p_match_id, p_algorithm_version, v_snapshot_count, v_fact_count, v_player_count, v_now);

  return jsonb_build_object(
    'matchId', p_match_id, 'algorithmVersion', p_algorithm_version,
    'facts', v_fact_count, 'playersUpdated', v_player_count, 'publishedAt', v_now
  );
exception when others then
  perform set_config('app.clash_rating_engine_write', 'off', true);
  raise;
end;
$function$;

CREATE OR REPLACE FUNCTION public.captain_list_borrowable_females(target_match_id text, target_team_id text)
 RETURNS TABLE(player_id text, player_name text, original_team_id text, original_team_name text, clash_index integer, availability_status text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor_profile_id text;
  target_match record;
begin
  select profile.id into actor_profile_id
  from public.launch_profiles profile
  where profile.user_id = (select auth.uid())
    and profile.status = 'Approved'
    and (
      profile.role = 'Commissioner'
      or (profile.role = 'Captain' and profile.captain_team_id = target_team_id)
    )
  limit 1;

  select match.id, match.season_id, match.date, match.home_team_id, match.away_team_id, match.status
  into target_match
  from public.launch_schedule_matches match
  where match.id = target_match_id;

  if actor_profile_id is null
     or target_match.id is null
     or target_match.status not in ('Scheduled', 'Postponed', 'Rain Delay')
     or target_team_id not in (target_match.home_team_id, target_match.away_team_id)
     or not private.is_launch_match_published(target_match_id)
     or not (
       private.is_launch_match_attendance_open(target_match_id)
       or exists (
         select 1
         from public.launch_match_roster_unlocks unlock
         where unlock.match_id = target_match_id
           and unlock.team_id = target_team_id
           and unlock.relocked_at is null
       )
     )
  then
    raise exception 'Borrowed player management is not available.' using errcode = '42501';
  end if;

  return query
  select
    membership.player_id,
    player.name,
    membership.team_id,
    team.name,
    round(player.clash_index)::integer,
    case
      when own_match.id is null then 'No match'
      when own_attendance.status = 'NotPlaying' then 'Not playing'
      when own_attendance.status = 'Playing' then 'Playing'
      else 'Unconfirmed'
    end
  from public.launch_season_roster_memberships membership
  join public.launch_players player
    on player.id = membership.player_id
   and player.active = true
   and player.gender = 'Female'
  join public.launch_teams team on team.id = membership.team_id
  left join lateral (
    select match.id
    from public.launch_schedule_matches match
    where match.date = target_match.date
      and match.id <> target_match_id
      and membership.team_id in (match.home_team_id, match.away_team_id)
      and match.status in ('Scheduled', 'Postponed', 'Rain Delay')
    limit 1
  ) own_match on true
  left join public.launch_match_attendance own_attendance
    on own_attendance.match_id = own_match.id
   and own_attendance.player_id = membership.player_id
  where membership.season_id = target_match.season_id
    and membership.status = 'Active'
    and membership.team_id <> target_team_id
    and membership.team_id <> target_match.home_team_id
    and membership.team_id <> target_match.away_team_id
    and (own_match.id is null or own_attendance.status = 'NotPlaying')
    and not exists (
      select 1
      from public.launch_match_roster_loans loan
      join public.launch_schedule_matches loan_match on loan_match.id = loan.match_id
      where loan.player_id = membership.player_id
        and loan.removed_at is null
        and loan_match.date = target_match.date
    )
    and not exists (
      select 1
      from public.launch_match_attendance attendance
      join public.launch_schedule_matches attendance_match on attendance_match.id = attendance.match_id
      where attendance.player_id = membership.player_id
        and attendance.status = 'Playing'
        and attendance_match.date = target_match.date
    )
  order by team.name, player.name;
end;
$function$;

CREATE OR REPLACE FUNCTION public.captain_list_launch_free_agents()
 RETURNS TABLE(application_id uuid, season_id text, player_id text, display_name text, player_name text, contact_email text, player_type text, gender text, pdga_number text, pdga_rating integer, clash_index integer, home_area text, created_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not exists (
    select 1
    from public.launch_profiles profile
    where profile.user_id = (select auth.uid())
      and profile.status = 'Approved'
      and profile.role in ('Captain', 'Commissioner')
  ) then
    raise exception 'Approved Captain or Commissioner access is required.' using errcode = '42501';
  end if;

  return query
  select application.id,
         application.season_id,
         linked_player.id,
         profile.display_name,
         coalesce(nullif(linked_player.name, ''), nullif(profile.display_name, ''), nullif(pdga_player.name, ''), 'Free Agent'),
         coalesce(auth_user.email::text, ''),
         application.player_type,
         application.gender,
         coalesce(
           nullif(linked_player.pdga_number, ''),
           nullif(pdga_player.pdga_number, ''),
           nullif(application.submitted_pdga_number, ''),
           ''
         ),
         coalesce(linked_player.pdga_rating, pdga_player.pdga_rating, application.submitted_pdga_rating),
         round(coalesce(linked_player.clash_index, pdga_player.clash_index))::integer,
         coalesce(nullif(linked_player.home_area, ''), nullif(pdga_player.home_area, ''), ''),
         application.created_at
  from public.launch_player_applications application
  join public.launch_profiles profile on profile.id = application.profile_id
  left join auth.users auth_user on auth_user.id = profile.user_id
  left join public.launch_players linked_player on linked_player.id = profile.player_id
  left join public.launch_players pdga_player
    on profile.player_id is null
   and nullif(btrim(application.submitted_pdga_number), '') is not null
   and btrim(pdga_player.pdga_number) = btrim(application.submitted_pdga_number)
  join public.launch_seasons season on season.id = application.season_id
  where application.status = 'Pending'
    and application.requested_team_id is null
    and profile.status in ('Pending', 'Approved')
    and season.active = true
    and season.published = true
    and season.archived = false
  order by application.created_at asc,
           coalesce(nullif(linked_player.name, ''), nullif(profile.display_name, ''), nullif(pdga_player.name, ''), 'Free Agent') asc;
end;
$function$;

-- Seed each player from the first actual rated contest, never from their already-adjusted current CI.
CREATE TEMP TABLE ci2_ratings ON COMMIT DROP AS
SELECT DISTINCT ON (f.player_id) f.player_id,f.clash_index_before::numeric(18,8) rating,f.clash_index_before::numeric(18,8) seed,false played
FROM public.clash_contest_rating_facts f JOIN ci2_scope m ON m.match_id=f.match_id
ORDER BY f.player_id,m.date,m.match_id,f.contest_id;
CREATE UNIQUE INDEX ON ci2_ratings(player_id);
DO $$
DECLARE event record;
BEGIN
  FOR event IN SELECT * FROM ci2_scope ORDER BY date,match_id LOOP
    -- Freeze each match's pre-match ratings for rated participants and anyone already rated this season.
    UPDATE public.clash_match_rating_snapshots s SET clash_index_before=r.rating
      FROM ci2_ratings r
      WHERE s.match_id=event.match_id AND s.player_id=r.player_id
      AND (r.played OR EXISTS(SELECT 1 FROM public.clash_contest_rating_facts f WHERE f.match_id=event.match_id AND f.player_id=s.player_id));
    UPDATE public.clash_match_rating_snapshots SET algorithm_version='2026-27-v2-elo16-6-d95-80-home15-10-doubles75-25-playoff75-25' WHERE match_id=event.match_id;
    WITH strength AS (
      SELECT f.contest_id,f.side,f.format,f.venue,
        CASE WHEN f.format='Singles' THEN max(r.rating) ELSE 0.75*max(r.rating)+0.25*min(r.rating) END
        + CASE WHEN f.side='Home' AND f.venue='Home' THEN CASE WHEN f.format='Singles' THEN 15 ELSE 10 END ELSE 0 END AS effective
      FROM public.clash_contest_rating_facts f JOIN ci2_ratings r ON r.player_id=f.player_id
      WHERE f.match_id=event.match_id GROUP BY 1,2,3,4
    ), probabilities AS (
      SELECT h.contest_id,h.effective home_ci,a.effective away_ci,
        1/(1+power(10::numeric,(a.effective-h.effective)/(case when h.format='Singles' then 95 else 80 end))) AS home_p
      FROM strength h JOIN strength a ON a.contest_id=h.contest_id AND a.side='Away' WHERE h.side='Home'
    ), scored AS (
      SELECT f.contest_id,f.player_id,r.rating before_ci,
        CASE WHEN f.side='Home' THEN p.away_ci ELSE p.home_ci END opponent_ci,
        CASE WHEN f.side='Home' THEN p.home_p ELSE 1-p.home_p END expected,
        private.clash_ci_actual_score_v2(f.outcome,f.format,c.source_details) actual
      FROM public.clash_contest_rating_facts f
      JOIN ci2_ratings r ON r.player_id=f.player_id JOIN probabilities p ON p.contest_id=f.contest_id
      JOIN public.launch_result_contests c ON c.id=f.contest_id
      WHERE f.match_id=event.match_id
    )
    UPDATE public.clash_contest_rating_facts f SET
      clash_index_before=s.before_ci,opponent_effective_ci=s.opponent_ci,
      win_probability=s.expected,expected_points=s.expected,actual_points=s.actual,
      performance_vs_expected=s.actual-s.expected,
      ci_delta=private.clash_ci_delta_v2(s.actual,s.expected,f.format),
      algorithm_version='2026-27-v2-elo16-6-d95-80-home15-10-doubles75-25-playoff75-25',calculated_at=now()
    FROM scored s WHERE f.contest_id=s.contest_id AND f.player_id=s.player_id;
    IF EXISTS(SELECT 1 FROM public.clash_contest_rating_facts WHERE match_id=event.match_id GROUP BY contest_id HAVING sum(ci_delta)<>0)
       OR EXISTS(SELECT 1 FROM public.clash_contest_rating_facts WHERE match_id=event.match_id AND algorithm_version<>'2026-27-v2-elo16-6-d95-80-home15-10-doubles75-25-playoff75-25') THEN
      RAISE EXCEPTION 'CI 2.0 contest replay failed zero-sum/version check for %', event.match_id;
    END IF;
    UPDATE ci2_ratings r SET rating=r.rating+d.delta,played=true
    FROM (SELECT player_id,sum(ci_delta) delta FROM public.clash_contest_rating_facts WHERE match_id=event.match_id GROUP BY player_id) d
    WHERE r.player_id=d.player_id;
    UPDATE public.clash_match_publications SET algorithm_version='2026-27-v2-elo16-6-d95-80-home15-10-doubles75-25-playoff75-25' WHERE match_id=event.match_id;
  END LOOP;
  PERFORM set_config('app.clash_rating_engine_write','on',true);
  UPDATE public.launch_players p SET clash_index=r.rating,updated_at=now() FROM ci2_ratings r WHERE p.id=r.player_id;
  PERFORM set_config('app.clash_rating_engine_write','off',true);
  -- Refresh only unpublished frozen snapshots; when the postponed match is played, standard finalization checks still apply.
  UPDATE public.clash_match_rating_snapshots s SET clash_index_before=coalesce(p.clash_index,s.clash_index_before),algorithm_version='2026-27-v2-elo16-6-d95-80-home15-10-doubles75-25-playoff75-25'
  FROM public.launch_players p,public.launch_schedule_matches m,public.launch_seasons season
  WHERE s.player_id=p.id AND m.id=s.match_id AND season.id=m.season_id AND season.name='Coastal Clash 2026-2027'
    AND NOT EXISTS(SELECT 1 FROM public.clash_match_publications pub WHERE pub.match_id=s.match_id);
  IF (SELECT sum(rating-seed) FROM ci2_ratings)<>0
     OR (SELECT count(*) FROM public.clash_contest_rating_facts f JOIN ci2_scope m ON m.match_id=f.match_id WHERE f.algorithm_version='2026-27-v2-elo16-6-d95-80-home15-10-doubles75-25-playoff75-25')<>762
     OR (SELECT count(DISTINCT f.contest_id) FROM public.clash_contest_rating_facts f JOIN ci2_scope m ON m.match_id=f.match_id WHERE f.actual_points IN (0.25,0.75))<>5
     OR EXISTS(SELECT 1 FROM ci2_ratings r JOIN public.launch_players p ON p.id=r.player_id WHERE p.clash_index<>r.rating)
     OR EXISTS(SELECT 1 FROM public.clash_contest_rating_facts f JOIN ci2_scope m ON m.match_id=f.match_id JOIN public.clash_match_rating_snapshots s ON s.match_id=f.match_id AND s.player_id=f.player_id WHERE f.clash_index_before<>s.clash_index_before OR f.algorithm_version<>s.algorithm_version) THEN
    RAISE EXCEPTION 'CI 2.0 verification failed; rollback the entire rebuild.';
  END IF;
  IF EXISTS(SELECT 1 FROM ci2_ratings r JOIN public.launch_players p ON p.id=r.player_id JOIN (VALUES ('Drew Massey',941.86::numeric),('Chad Sullivan',967.93),('Craig A Smith',819.65),('John Carroll',942.86)) expected(name,ci) ON p.name=expected.name WHERE abs(r.rating-expected.ci)>0.011) THEN
    RAISE EXCEPTION 'CI 2.0 differs from the approved preview; rollback.';
  END IF;
END $$;
-- Run deferred pulse invalidation inside this transaction so any failure also rolls back.
SET CONSTRAINTS ALL IMMEDIATE;
