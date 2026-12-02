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
-- The old fixture uses an inactive historical season; move only synthetic rows into the active season.
update public.launch_rounds set season_id=(select id from public.launch_seasons where active and published and not archived limit 1),
schedule_id=(select id from public.launch_schedules where season_id=(select id from public.launch_seasons where active and published and not archived limit 1) limit 1)
where id='preparation-test-round';
update public.launch_schedule_matches set season_id=(select id from public.launch_seasons where active and published and not archived limit 1) where id='preparation-test-match';
insert into private.launch_notification_pilot_isolation values(true) on conflict do nothing;
insert into private.launch_preparation_pilot_teams values('dark-knights');
delete from public.launch_match_attendance where match_id='preparation-test-match';
insert into public.launch_notification_preferences(profile_id,match_reminders,roster_deadline)
values('preparation-profile-player',false,true);
insert into public.launch_push_subscriptions(profile_id,endpoint,p256dh,auth_secret,enabled)
values('preparation-profile-player','https://fcm.googleapis.com/fcm/send/synthetic-reminder','B'||repeat('A',86),repeat('A',22),true);
do $test$ declare
  reminder timestamptz:=private.launch_player_attendance_lock_at('2099-08-01')-interval '3 hours';
  deadline timestamptz:=private.launch_player_attendance_lock_at('2099-08-01');
begin
  if public.queue_due_team_clash_notifications(reminder)<>0 then raise exception 'Disabled configuration queued notification'; end if;
  update public.launch_push_config set enabled=true where id='default';
  if (reminder at time zone 'America/New_York')::time<>time '09:00' then raise exception 'Wrong reminder hour'; end if;
  if public.queue_due_team_clash_notifications(reminder-interval '1 second')<>0 then raise exception 'Early reminder'; end if;
  if public.queue_due_team_clash_notifications(deadline)<>0 then raise exception 'Late reminder'; end if;
  update public.launch_notification_preferences set roster_deadline=false where profile_id='preparation-profile-player';
  if public.queue_due_team_clash_notifications(reminder)<>0 then raise exception 'Opt-out ignored'; end if;
  update public.launch_notification_preferences set roster_deadline=true where profile_id='preparation-profile-player';
  insert into public.launch_match_attendance(match_id,team_id,player_id,status,updated_by) values('preparation-test-match','dark-knights','preparation-test-player','NotPlaying','preparation-profile-commissioner');
  if public.queue_due_team_clash_notifications(reminder)<>0 then raise exception 'Already answered player notified'; end if;
  delete from public.launch_match_attendance where match_id='preparation-test-match';
  if public.queue_due_team_clash_notifications(reminder)<>1 then raise exception 'Expected one reminder'; end if;
  if public.queue_due_team_clash_notifications(reminder+interval '5 minutes')<>0 then raise exception 'Duplicate reminder'; end if;
  if not exists(select 1 from public.launch_notification_outbox where profile_id='preparation-profile-player' and category='roster_deadline' and url='/matches/preparation-test-match/preparation' and expires_at=deadline) then raise exception 'Incorrect payload'; end if;
end $test$;
select 'ok 1 - Friday 9 AM Eastern, opt-out, answered-player exclusion, delivery gate and deduplication' as tap;
rollback;
