begin;
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
) values
  ('00000000-0000-0000-0000-000000000000', '30000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'preparation-player@example.test', '', now(), now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '30000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'preparation-captain@example.test', '', now(), now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '30000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'preparation-opponent@example.test', '', now(), now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '30000000-0000-0000-0000-000000000004', 'authenticated', 'authenticated', 'preparation-commissioner@example.test', '', now(), now(), now(), '', '', '', '');

insert into public.launch_players(id, name, gender, pdga_number, current_team_id, active)
values ('preparation-test-player', 'Round Availability Player', 'Male', '', 'dark-knights', true);

insert into public.launch_profiles(id, user_id, display_name, role, status, player_id, captain_team_id)
values
  ('preparation-profile-player', '30000000-0000-0000-0000-000000000001', 'Round Player', 'Player', 'Approved', 'preparation-test-player', null),
  ('preparation-profile-captain', '30000000-0000-0000-0000-000000000002', 'Round Captain', 'Captain', 'Approved', null, 'dark-knights'),
  ('preparation-profile-opponent', '30000000-0000-0000-0000-000000000003', 'Round Opponent', 'Captain', 'Approved', null, 'ninjas'),
  ('preparation-profile-commissioner', '30000000-0000-0000-0000-000000000004', 'Round Commissioner', 'Commissioner', 'Approved', null, null);

insert into public.launch_season_teams(season_id, team_id, added_by)
values ('summer-team-clash-2026', 'dark-knights', 'preparation-profile-commissioner')
on conflict (season_id, team_id) do nothing;

insert into public.launch_season_roster_memberships(
  season_id, team_id, player_id, roster_category, status, added_by
) values (
  'summer-team-clash-2026', 'dark-knights', 'preparation-test-player',
  'Men', 'Active', 'preparation-profile-commissioner'
);

insert into public.launch_rounds(id, schedule_id, season_id, number, name, date, published)
values ('preparation-test-round', 'summer-2026-championship', 'summer-team-clash-2026', 997, 'Preparation Test', '2099-08-01', true);

insert into public.launch_schedule_matches(
  id, round_id, season_id, home_team_id, away_team_id, course_id, date, time, status, notes
) values (
  'preparation-test-match', 'preparation-test-round', 'summer-team-clash-2026',
  'dark-knights', 'ninjas', 'castle-hayne-park', '2099-08-01', '09:00', 'Scheduled', ''
);

insert into public.launch_match_attendance(match_id, team_id, player_id, status, updated_by)
values ('preparation-test-match', 'dark-knights', 'preparation-test-player', 'Playing', 'preparation-profile-commissioner');

insert into public.launch_match_round_availability(
  match_id, team_id, player_id, singles_available, doubles_available, updated_by
) values (
  'preparation-test-match', 'dark-knights', 'preparation-test-player', true, false, 'preparation-profile-commissioner'
);



insert into public.launch_season_roster_memberships(season_id,team_id,player_id,roster_category,status,added_by)
select id,'dark-knights','preparation-test-player','Men','Active','preparation-profile-commissioner'
from public.launch_seasons where active and published and not archived;
insert into private.launch_notification_pilot_isolation values (true) on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
do $test$ begin
if public.get_notification_pilot_access() then raise exception 'Empty allowlist accepted'; end if;
begin
insert into public.launch_notification_preferences(profile_id) values ('preparation-profile-player');
raise exception 'Direct nonpilot preference write accepted';
exception when insufficient_privilege then null; end;
end $test$;
reset role;
insert into private.launch_preparation_pilot_teams values ('dark-knights');
set local role anon;
do $test$ begin
begin perform public.get_notification_pilot_access(); raise exception 'Anonymous access accepted';
exception when insufficient_privilege then null; end;
end $test$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
do $test$ begin
if not public.get_notification_pilot_access() then raise exception 'Pilot player denied'; end if;
begin
insert into public.launch_push_subscriptions(profile_id,endpoint,p256dh,auth_secret,enabled)
values ('preparation-profile-player','https://fcm.googleapis.com/fcm/send/synthetic-pilot-test','B'||repeat('A',86),repeat('A',22),false);
raise exception 'Registration accepted while delivery disabled';
exception when insufficient_privilege then null; end;
end $test$;
insert into public.launch_notification_preferences(profile_id) values ('preparation-profile-player');
reset role;
update public.launch_push_config set enabled=true where id='default';
set local role authenticated;
do $test$ begin
begin
insert into public.launch_push_subscriptions(profile_id,endpoint,p256dh,auth_secret,enabled)
values ('preparation-profile-player','https://invalid.example/test','B'||repeat('A',86),repeat('A',22),false);
raise exception 'Unapproved endpoint accepted';
exception when insufficient_privilege then null; end;
end $test$;
insert into public.launch_push_subscriptions(profile_id,endpoint,p256dh,auth_secret,enabled)
values ('preparation-profile-player','https://fcm.googleapis.com/fcm/send/synthetic-pilot-test','B'||repeat('A',86),repeat('A',22),false);
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000003',true);
do $test$ begin
if public.get_notification_pilot_access() then raise exception 'Opposing captain accepted'; end if;
if exists(select 1 from public.launch_push_subscriptions where endpoint='https://fcm.googleapis.com/fcm/send/synthetic-pilot-test') then raise exception 'Subscription read leak'; end if;
begin
insert into public.launch_notification_preferences(profile_id) values ('preparation-profile-opponent');
raise exception 'Direct opposing preference write accepted';
exception when insufficient_privilege then null; end;
begin
insert into public.launch_push_subscriptions(profile_id,endpoint,p256dh,auth_secret,enabled)
values ('preparation-profile-opponent','https://fcm.googleapis.com/fcm/send/synthetic-pilot-test','B'||repeat('A',86),repeat('A',22),false)
on conflict(endpoint) do update set profile_id=excluded.profile_id;
raise exception 'Endpoint takeover allowed';
exception when insufficient_privilege or unique_violation then null; end;
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
delete from public.launch_push_subscriptions where endpoint='https://fcm.googleapis.com/fcm/send/synthetic-pilot-test';
do $test$ begin if exists(select 1 from public.launch_push_subscriptions where endpoint='https://fcm.googleapis.com/fcm/send/synthetic-pilot-test') then raise exception 'Own subscription could not be removed'; end if; end $test$;
reset role;
select 'ok 1 - notification pilot isolation, direct-write denial, endpoint validation and ownership' as tap;
rollback;
