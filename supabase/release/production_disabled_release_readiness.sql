-- Read-only production release readiness check, feature flags OFF.
-- Checks object presence and selected permissions, not functional/authenticated readiness.
-- Do not apply as a migration. Do not run against an unprepared database.
with required_rpc(signature) as (
 values ('public.commissioner_assign_player_to_active_season(text,text)'),
 ('public.commissioner_add_unclaimed_player_to_active_season(text,text,text)'),
 ('public.commissioner_route_player_to_captain(text,text,text,text)'),
 ('public.approve_launch_player_setup_claim(text,text)'),
 ('public.commissioner_delete_launch_account(text)'),
 ('public.request_launch_player_setup(boolean,text)'),
 ('public.launch_player_gender_locked(text)'),
 ('public.submit_launch_free_agent_application(text,text,text)'),
 ('public.submit_launch_free_agent_application(text,text,text,text,integer)'),
 ('public.submit_launch_player_application(text,text,text,text,boolean)'),
 ('public.cancel_launch_player_application(uuid)'),
 ('public.change_launch_player_application_requested_team(uuid,text)'),
 ('public.save_own_matchday_preparation(text,text,boolean,boolean,text,text,boolean)'),
 ('public.get_matchday_preparation(text)'),
 ('public.get_match_attendance_counts(text)'),
 ('public.get_locked_match_roster_absences(text)'),
 ('public.get_clubhouse_organization(text,text)'),
 ('public.mutate_clubhouse_organization(text,text,text,jsonb)'),
 ('public.finalize_clash_match_result(text)'),
 ('public.captain_review_launch_player_application(uuid,text,text,text)'),
 ('public.claim_captain_reminder_send(text)')
), required_relation(name) as (
 values ('launch_profiles'),('launch_players'),('launch_seasons'),('launch_player_claims'),
 ('launch_player_applications'),('launch_season_teams'),('launch_teams'),('launch_match_attendance'),
 ('launch_clubhouse_posts'),('launch_clubhouse_comments'),('launch_clubhouse_post_reactions'),
 ('launch_schedule_matches'),('launch_season_roster_memberships'),('launch_courses'),
 ('launch_match_roster_snapshot_players'),('launch_match_structural_points'),('clash_match_publications'),
 ('launch_match_results'),('launch_result_contests'),('clash_contest_rating_facts'),
 ('launch_result_contest_players'),('launch_events'),('launch_event_rosters'),
 ('launch_event_roster_players'),('launch_event_posts')
), protected_rpc(signature) as (
 values ('public.request_launch_player_setup(boolean,text)'),
 ('public.approve_launch_player_setup_claim(text,text)'),
 ('public.save_own_matchday_preparation(text,text,boolean,boolean,text,text,boolean)'),
 ('public.get_matchday_preparation(text)'),
 ('public.get_locked_match_roster_absences(text)'),
 ('public.get_clubhouse_organization(text,text)'),
 ('public.mutate_clubhouse_organization(text,text,text,jsonb)'),
 ('public.claim_captain_reminder_send(text)'),
 ('public.commissioner_route_player_to_captain(text,text,text,text)'),
 ('public.commissioner_add_unclaimed_player_to_active_season(text,text,text)'),
 ('public.captain_review_launch_player_application(uuid,text,text,text)'),
 ('public.submit_launch_player_application(text,text,text,text,boolean)'),
 ('public.cancel_launch_player_application(uuid)')
), checks as (
 select 'rpc:'||signature as check_name,to_regprocedure(signature) is not null as passed from required_rpc
 union all select 'relation:public.'||name,to_regclass('public.'||name) is not null from required_relation
 union all select 'permissions:'||signature,coalesce((select not p.prosecdef and
 not has_function_privilege('anon',p.oid,'EXECUTE') and has_function_privilege('authenticated',p.oid,'EXECUTE')
 from pg_proc p where p.oid=to_regprocedure(signature)),false) from protected_rpc
 union all select 'release switch off',not exists(select 1 from private.launch_app_release)
 union all select 'no enabled teams',not exists(select 1 from private.launch_enabled_app_teams)
 union all select 'CI publication unchanged',md5(pg_get_functiondef('private.publish_clash_match_ratings(text,text,jsonb)'::regprocedure))='f81d32769b87424a6b20b90de565f8e8'
 union all select 'Friday roster lock unchanged',md5(pg_get_functiondef('private.launch_match_lock_at(date)'::regprocedure))='9a7ee11833fe4264cfcd0d30a19b6765'
 union all select 'Friday attendance lock unchanged',md5(pg_get_functiondef('private.launch_player_attendance_lock_at(date)'::regprocedure))='8bafce5d04a4ced3418ce0c5a97d5b8b'
)
select count(*) as checks,count(*) filter(where passed) as passed,
 coalesce(jsonb_agg(check_name order by check_name) filter(where passed is distinct from true),'[]'::jsonb) as failed
from checks;
