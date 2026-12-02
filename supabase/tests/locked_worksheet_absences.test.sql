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



insert into public.launch_players(id,name,gender,pdga_number,current_team_id,active) values
('prep-home-absent','Home Absence','Male','','dark-knights',true),
('prep-away-absent','Away Absence','Male','','ninjas',true),
('prep-unconfirmed','No Response','Male','','ninjas',true);
insert into public.launch_season_teams(season_id,team_id,added_by) values ('summer-team-clash-2026','ninjas','preparation-profile-commissioner') on conflict do nothing;
insert into public.launch_season_roster_memberships(season_id,team_id,player_id,roster_category,status,added_by)
select 'summer-team-clash-2026',current_team_id,id,'Men','Active','preparation-profile-commissioner' from public.launch_players where id in ('prep-home-absent','prep-away-absent','prep-unconfirmed');
insert into private.launch_preparation_pilot_teams values ('dark-knights');
insert into public.launch_match_attendance(match_id,team_id,player_id,status,updated_by) values
('preparation-test-match','dark-knights','prep-home-absent','NotPlaying','preparation-profile-commissioner'),
('preparation-test-match','ninjas','prep-away-absent','NotPlaying','preparation-profile-commissioner');
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000002',true);
do $test$ begin
begin perform public.get_locked_match_roster_absences('preparation-test-match');raise exception 'Unlocked worksheet accepted';
exception when insufficient_privilege then null; end;
end $test$;
reset role;
update public.launch_schedule_matches set date='2026-07-04' where id='preparation-test-match';
insert into public.launch_match_roster_snapshots(match_id,team_id,team_name_snapshot,needs_commissioner_review,updated_by,updated_at)
values ('preparation-test-match','dark-knights','Dark Knights',false,null,now());
set local role authenticated;
do $test$ begin
begin perform public.get_locked_match_roster_absences('preparation-test-match');raise exception 'Partial manifest accepted';
exception when insufficient_privilege then null; end;
end $test$;
reset role;
insert into public.launch_match_roster_snapshots(match_id,team_id,team_name_snapshot,needs_commissioner_review,updated_by,updated_at)
values ('preparation-test-match','ninjas','Ninjas',false,null,now());
insert into public.launch_match_roster_snapshot_players(match_id,team_id,team_name_snapshot,player_id,player_name_snapshot,updated_by,updated_at)
values ('preparation-test-match','dark-knights','Dark Knights','preparation-test-player','Official Player',null,now());
update public.launch_match_attendance set status='NotPlaying' where match_id='preparation-test-match' and player_id='preparation-test-player';
set local role authenticated;
do $test$ declare result jsonb; begin
result:=public.get_locked_match_roster_absences('preparation-test-match');
if jsonb_array_length(result)<>2 or not result @> '[{"team_id":"dark-knights","player_id":"prep-home-absent"},{"team_id":"ninjas","player_id":"prep-away-absent"}]'::jsonb then raise exception 'Wrong nonattendees: %',result; end if;
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000003',true);
do $test$ begin if jsonb_array_length(public.get_locked_match_roster_absences('preparation-test-match'))<>2 then raise exception 'Away captain denied';end if;end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000004',true);
do $test$ begin if jsonb_array_length(public.get_locked_match_roster_absences('preparation-test-match'))<>2 then raise exception 'Commissioner denied';end if;end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
do $test$ begin
begin perform public.get_locked_match_roster_absences('preparation-test-match');raise exception 'Ordinary player accepted';
exception when insufficient_privilege then null; end;
end $test$;
reset role;
set local role anon;
do $test$ begin
begin perform public.get_locked_match_roster_absences('preparation-test-match');raise exception 'Anonymous accepted';
exception when insufficient_privilege then null; end;
end $test$;
reset role;
select 'ok 1 - locked worksheet authorization, complete manifests, two-team absences, exclusion of unconfirmed and locked players' as tap;
rollback;