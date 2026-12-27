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


-- Default denial, then enable a single team for this transaction only.
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
do $test$ begin
  if public.get_matchday_preparation('preparation-test-match') is not null then raise exception 'Disabled pilot returned data'; end if;
  begin
    perform public.save_own_matchday_preparation('preparation-test-match','Playing',true,true,'none','',false);
    raise exception 'Disabled pilot accepted write';
  exception when insufficient_privilege then null; end;
end $test$;
reset role;
insert into private.launch_preparation_pilot_teams values ('dark-knights');

set local role anon;
do $test$ begin
  if exists(select 1 from public.launch_match_attendance where match_id='preparation-test-match') then raise exception 'Anonymous attendance leak'; end if;
  if public.get_match_attendance_counts('preparation-test-match')->>'privateAttendance' is distinct from 'true' then raise exception 'Missing aggregate privacy flag'; end if;
  if not exists(select 1 from jsonb_array_elements(public.get_match_attendance_counts('preparation-test-match')->'teams') t where t->>'teamId'='dark-knights' and t->>'yes'='1') then raise exception 'Wrong public count'; end if;
  begin
    perform public.get_matchday_preparation('preparation-test-match');
    raise exception 'Anonymous preparation read accepted';
  exception when insufficient_privilege then null; end;
end $test$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
do $test$ declare response jsonb; begin
  begin
    perform public.save_own_matchday_preparation('preparation-test-match','Playing',false,false,'none','',false);
    raise exception 'Both rounds false accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.save_own_matchday_preparation('preparation-test-match','Playing',true,true,null,'',false);
    raise exception 'Missing category accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.save_own_matchday_preparation('preparation-test-match','Playing',true,true,'main',' ',false);
    raise exception 'Blank item accepted';
  exception when invalid_parameter_value then null; end;
  perform public.save_own_matchday_preparation('preparation-test-match','Playing',true,false,'main',' Chili ',false);
  response:=public.get_matchday_preparation('preparation-test-match');
  if response#>>'{personal,item}' is distinct from 'Chili' or response#>>'{personal,doublesAvailable}' is distinct from 'false' then raise exception 'Atomic response read failed'; end if;
  perform public.save_own_matchday_preparation('preparation-test-match','Playing',false,true,'none','',true);
  response:=public.get_matchday_preparation('preparation-test-match');
  if response#>>'{personal,singlesAvailable}' is distinct from 'true' or response#>>'{personal,doublesAvailable}' is distinct from 'false' or response#>>'{personal,category}' is distinct from 'none' then raise exception 'Menu-only changed availability'; end if;
  if not exists(select 1 from jsonb_array_elements(response->'menu') t where t->>'category'='none' and t->>'playerName'='') then raise exception 'None not anonymized'; end if;
  update public.launch_match_attendance set status='NotPlaying' where match_id='preparation-test-match';
  if found then raise exception 'Legacy player update bypass'; end if;
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000003',true);
do $test$ begin
  if public.get_matchday_preparation('preparation-test-match') is not null then raise exception 'Opposing captain can read menu'; end if;
  if exists(select 1 from public.launch_match_attendance where match_id='preparation-test-match') then raise exception 'Opposing captain sees private attendance'; end if;
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000002',true);
do $test$ begin
  if not exists(select 1 from jsonb_array_elements(public.get_matchday_preparation('preparation-test-match')->'menu') t where t->>'category'='none' and t->>'playerId'='preparation-test-player') then raise exception 'Home captain missing named None response'; end if;
end $test$;
reset role;

-- Inventory v2: player saves multiple items; legacy attendance read remains compatible.
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
do $test$ declare response jsonb; begin
 perform public.save_own_potluck_inventory('preparation-test-match','Playing',true,false,'main','[{"category":"main","item":"BBQ","quantity":"2 trays"},{"category":"side","item":"Beans","quantity":""}]'::jsonb,false);
 response:=public.get_matchday_potluck_inventory('preparation-test-match');
 if jsonb_array_length(response#>'{personal,items}') is distinct from 2 or response#>>'{personal,items,0,quantity}' is distinct from '2 trays' or response#>>'{personal,doublesAvailable}' is distinct from 'false' then raise exception 'Multi-item save failed'; end if;
 if response#>>'{menu,0,items,0,quantity}' is distinct from '2 trays' then raise exception 'Menu missing quantity'; end if;
 begin
  perform public.manage_potluck_needs('preparation-test-match','["Ice"]');
  raise exception 'Player can manage needs';
 exception when insufficient_privilege then null; end;
 begin
  perform public.save_own_potluck_inventory('preparation-test-match','Playing',true,false,'main','[{"category":"main","item":"BBQ","quantity":3}]'::jsonb,false);
  raise exception 'Invalid quantity accepted';
 exception when invalid_parameter_value then null; end;
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000003',true);
do $test$ begin
 if public.get_matchday_potluck_inventory('preparation-test-match') is not null then raise exception 'Opponent inventory leak'; end if;
 begin
  perform public.manage_potluck_contribution('preparation-test-match','preparation-test-player','none','[]');
  raise exception 'Opponent can manage contributions';
 exception when insufficient_privilege then null; end;
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000002',true);
do $test$ begin
 perform public.manage_potluck_needs('preparation-test-match','["Ice","Napkins"]');
 perform public.manage_potluck_contribution('preparation-test-match','preparation-test-player','bringing','[{"category":"drink","item":"Water","quantity":"24 bottles"},{"category":"supplies","item":"Plates","quantity":"40"}]');
 if public.get_matchday_potluck_inventory('preparation-test-match')#>>'{needs,0}' is distinct from 'Ice' then raise exception 'Needs not saved'; end if;
 if jsonb_array_length(public.get_matchday_potluck_inventory('preparation-test-match')#>'{menu,0,items}') is distinct from 2 then raise exception 'Captain items not saved'; end if;
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
do $test$ declare response jsonb; begin
 response:=public.get_matchday_potluck_inventory('preparation-test-match');
 if response#>>'{personal,doublesAvailable}' is distinct from 'false' or response#>>'{personal,status}' is distinct from 'Playing' or response#>>'{personal,items,0,item}' is distinct from 'Water' then raise exception 'Captain write affected attendance/rounds or missing item';end if;
end $test$;
reset role;
update public.launch_schedule_matches set date='2020-01-04' where id='preparation-test-match';
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
do $test$ begin
 perform public.save_own_potluck_inventory('preparation-test-match','Playing',false,true,'side','[{"category":"side","item":"Salad","quantity":"1 bowl"},{"category":"dessert","item":"Cookies","quantity":"12"}]',true);
 if public.get_matchday_potluck_inventory('preparation-test-match')#>>'{personal,doublesAvailable}' is distinct from 'false' then raise exception 'Post-lock potluck changed rounds'; end if;
end $test$;
reset role;
update public.launch_match_attendance set status='NotPlaying' where match_id='preparation-test-match';
do $test$ begin
  if exists(select 1 from private.launch_match_potluck where match_id='preparation-test-match') or exists(select 1 from public.launch_match_round_availability where match_id='preparation-test-match') then raise exception 'Attendance change did not clean preparation'; end if;
  if private.launch_player_attendance_lock_at(date '2026-12-05') <> timestamptz '2026-12-04 17:00:00+00' or private.launch_player_attendance_lock_at(date '2027-07-03') <> timestamptz '2027-07-02 16:00:00+00' then raise exception 'Noon Eastern DST calculation failed'; end if;
end $test$;
select '1..1' as tap;
select 'ok 1 - preparation and v2 inventory validation, captain controls, privacy, counts and cleanup' as tap;
rollback;
