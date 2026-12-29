begin;
set local lock_timeout='3s';
set local statement_timeout='15s';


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
  id, round_id, season_id, home_team_id, away_team_id, course_id, date, time, status, notes, public_slug
) values (
  'preparation-test-match', 'preparation-test-round', 'summer-team-clash-2026',
  'dark-knights', 'ninjas', 'castle-hayne-park', '2099-08-01', '09:00', 'Scheduled', '', 'potluck-test-stable-link'
);

insert into public.launch_match_attendance(match_id, team_id, player_id, status, updated_by)
values ('preparation-test-match', 'dark-knights', 'preparation-test-player', 'Playing', 'preparation-profile-commissioner');

insert into public.launch_match_round_availability(
  match_id, team_id, player_id, singles_available, doubles_available, updated_by
) values (
  'preparation-test-match', 'dark-knights', 'preparation-test-player', true, false, 'preparation-profile-commissioner'
);


do $$ begin
 if exists(select 1 from private.launch_app_release) or exists(select 1 from private.launch_preparation_pilot_teams) then raise exception 'Existing release gates must remain disabled'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
do $$ begin
 if public.get_standalone_potluck('preparation-test-match') is not null then raise exception 'Disabled data leak'; end if;
 begin perform public.save_standalone_potluck_contribution('preparation-test-match','preparation-test-player','none','[]'); raise exception 'Disabled write'; exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into private.launch_match_standalone_potluck(match_id,home_team_id) values ('preparation-test-match','dark-knights');
set local role anon;
do $$ begin
 begin perform public.get_standalone_potluck('preparation-test-match'); raise exception 'Anonymous access'; exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
do $$ declare r jsonb; begin
 r:=public.get_standalone_potluck('preparation-test-match');
 if r#>>'{personal,status}' is distinct from 'Playing' or r#>>'{menu,0,playerId}' is distinct from 'anonymous-unanswered-1' then raise exception 'Initial state or privacy failed'; end if;
 perform public.save_standalone_potluck_contribution('preparation-test-match','preparation-test-player','bringing','[{"category":"main","item":" BBQ ","quantity":""},{"category":"side","item":"Beans","quantity":"2 trays"}]');
 r:=public.get_standalone_potluck('preparation-test-match');
 if r#>>'{personal,items,0,item}' is distinct from 'BBQ' or r#>>'{personal,items,0,quantity}' is distinct from '' or jsonb_array_length(r#>'{menu,0,items}') is distinct from 2 then raise exception 'Items missing'; end if;
 begin perform public.save_standalone_potluck_needs('preparation-test-match','["Ice"]'); raise exception 'Player managed needs'; exception when insufficient_privilege then null; end;
 begin perform public.save_standalone_potluck_contribution('preparation-test-match','some-other-player','none','[]'); raise exception 'Forged player write'; exception when insufficient_privilege then null; end;
 begin perform public.save_standalone_potluck_contribution('preparation-test-match','preparation-test-player','unanswered','[]'); raise exception 'Player cleared response'; exception when insufficient_privilege then null; end;
 perform public.save_standalone_potluck_contribution('preparation-test-match','preparation-test-player','none','[]');
 r:=public.get_standalone_potluck('preparation-test-match');
 if r#>>'{menu,0,playerId}' is distinct from 'anonymous-none-1' or r#>>'{personal,category}' is distinct from 'none' then raise exception 'None privacy failed'; end if;
 if public.get_matchday_preparation('preparation-test-match') is not null then raise exception 'Preparation gate changed'; end if;
end $$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000003',true);
do $$ begin
 if public.get_standalone_potluck('preparation-test-match') is not null then raise exception 'Opponent leak'; end if;
 begin perform public.save_standalone_potluck_contribution('preparation-test-match','preparation-test-player','none','[]'); raise exception 'Opponent write'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000002',true);
do $$ begin
 if public.get_standalone_potluck('preparation-test-match')#>>'{menu,0,playerId}' is distinct from 'preparation-test-player' then raise exception 'Captain cannot see player'; end if;
 perform public.save_standalone_potluck_needs('preparation-test-match','["Ice","Napkins"]');
 perform public.save_standalone_potluck_contribution('preparation-test-match','preparation-test-player','bringing','[{"category":"drink","item":"Water","quantity":""}]');
 if public.get_standalone_potluck('preparation-test-match')#>>'{needs,0}' is distinct from 'Ice' then raise exception 'Needs missing'; end if;
end $$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000004',true);
do $$ begin
 if public.get_standalone_potluck('preparation-test-match')#>>'{canManage}' is distinct from 'true' then raise exception 'Commissioner missing'; end if;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from public.launch_match_attendance where match_id='preparation-test-match' and status='Playing') or not exists(select 1 from public.launch_match_round_availability where match_id='preparation-test-match' and singles_available and not doubles_available) then raise exception 'Attendance changed'; end if;
 if exists(select 1 from private.launch_app_release) or exists(select 1 from private.launch_preparation_pilot_teams) then raise exception 'Attendance gates changed'; end if;
end $$;
-- No response corresponds to no attendance row. A valid own food response must
-- confirm attendance atomically; an invalid one cannot add an attendance record.
delete from public.launch_match_round_availability where match_id='preparation-test-match';
delete from public.launch_match_attendance where match_id='preparation-test-match';
-- Manual captain entry is a separate authorized workflow.
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
do $$ begin
 if public.get_standalone_potluck('preparation-test-match')->'managerPlayers' is distinct from '[]'::jsonb then raise exception 'Manager roster leaked'; end if;
 begin perform public.save_standalone_potluck_captain_contribution('preparation-test-match','preparation-test-player','bringing','[{"category":"main","item":"Chili","quantity":""}]'); raise exception 'Player used captain writer'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000003',true);
do $$ begin
 begin perform public.save_standalone_potluck_captain_contribution('preparation-test-match','preparation-test-player','bringing','[{"category":"main","item":"Chili","quantity":""}]'); raise exception 'Opponent used captain writer'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000002',true);
do $$ declare r jsonb; begin
 r:=public.get_standalone_potluck('preparation-test-match');
 if not exists(select 1 from jsonb_array_elements(r->'managerPlayers') p where p->>'playerId'='preparation-test-player' and p->>'status'='Unconfirmed') or jsonb_array_length(r->'menu')<>0 then raise exception 'Captain picker or shared inventory incorrect'; end if;
 begin perform public.save_standalone_potluck_captain_contribution('preparation-test-match','preparation-test-player','bringing','[]'); raise exception 'Invalid captain pledge accepted'; exception when invalid_parameter_value then null; end;
 begin perform public.save_standalone_potluck_captain_contribution('preparation-test-match','preparation-test-player','none','[]'); raise exception 'Captain no-food response confirmed attendance'; exception when invalid_parameter_value then null; end;
 begin perform public.save_standalone_potluck_captain_contribution('preparation-test-match','some-other-player','bringing','[{"category":"main","item":"Chili","quantity":""}]'); raise exception 'Captain edited non-team player'; exception when insufficient_privilege then null; end;
 r:=public.get_standalone_potluck('preparation-test-match');
 if jsonb_array_length(r->'menu')<>0 then raise exception 'Invalid captain pledge changed attendance'; end if;
 perform public.save_standalone_potluck_captain_contribution('preparation-test-match','preparation-test-player','bringing','[{"category":"main","item":"Chili","quantity":""},{"category":"side","item":"Rolls","quantity":""}]');
 r:=public.get_standalone_potluck('preparation-test-match');
 if not exists(select 1 from jsonb_array_elements(r->'managerPlayers') p where p->>'playerId'='preparation-test-player' and p->>'status'='Playing') or r#>>'{menu,0,items,0,item}' is distinct from 'Chili' or jsonb_array_length(r#>'{menu,0,items}')<>2 then raise exception 'Captain meal or attendance not saved'; end if;
end $$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
do $$ declare r jsonb; begin
 r:=public.get_standalone_potluck('preparation-test-match');
 if r#>>'{personal,status}' is distinct from 'Playing' or r#>>'{personal,items,1,item}' is distinct from 'Rolls' then raise exception 'Captain meal not readable by player'; end if;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from public.launch_match_attendance where match_id='preparation-test-match' and status='Playing' and updated_by='preparation-profile-captain') then raise exception 'Captain attendance audit missing'; end if;
 if exists(select 1 from public.launch_match_round_availability where match_id='preparation-test-match') or exists(select 1 from public.launch_match_rosters where match_id='preparation-test-match') or exists(select 1 from public.launch_match_roster_snapshots where match_id='preparation-test-match') then raise exception 'Captain meal altered official roster'; end if;
end $$;
delete from public.launch_match_attendance where match_id='preparation-test-match';

set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
do $$ declare r jsonb; begin
 r:=public.get_standalone_potluck('preparation-test-match');
 if r#>>'{personal,status}' is distinct from 'Unconfirmed' or r#>>'{attendanceOpen}' is distinct from 'true' then raise exception 'Unconfirmed self cannot contribute'; end if;
 begin perform public.save_standalone_potluck_contribution('preparation-test-match','preparation-test-player','bringing','[]'); raise exception 'Invalid empty pledge saved'; exception when invalid_parameter_value then null; end;
 if public.get_standalone_potluck('preparation-test-match')#>>'{personal,status}' is distinct from 'Unconfirmed' then raise exception 'Invalid pledge changed attendance'; end if;
 perform public.save_standalone_potluck_contribution('preparation-test-match','preparation-test-player','bringing','[{"category":"main","item":"BBQ","quantity":""}]');
 r:=public.get_standalone_potluck('preparation-test-match');
 if r#>>'{personal,status}' is distinct from 'Playing' or r#>>'{personal,items,0,item}' is distinct from 'BBQ' or jsonb_array_length(r->'menu')<>1 then raise exception 'Bringing did not confirm attendance and inventory'; end if;
end $$;
reset role;
do $$ begin
 if not exists(select 1 from public.launch_match_attendance where match_id='preparation-test-match' and status='Playing' and updated_by='preparation-profile-player') then raise exception 'Attendance audit missing'; end if;
 if exists(select 1 from public.launch_match_round_availability where match_id='preparation-test-match') then raise exception 'Unexpected round restrictions'; end if;
 if exists(select 1 from public.launch_match_rosters where match_id='preparation-test-match') or exists(select 1 from public.launch_match_roster_snapshots where match_id='preparation-test-match') then raise exception 'Official roster created by potluck'; end if;
end $$;
update public.launch_match_attendance set status='NotPlaying' where match_id='preparation-test-match';
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000002',true);
do $$ begin
 begin perform public.save_standalone_potluck_contribution('preparation-test-match','preparation-test-player','none','[]'); raise exception 'Captain food edit changed another player attendance'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
do $$ declare r jsonb; begin
 r:=public.get_standalone_potluck('preparation-test-match');
 if r#>>'{personal,status}' is distinct from 'NotPlaying' or r#>>'{attendanceOpen}' is distinct from 'true' then raise exception 'No cannot change while attendance open'; end if;
 perform public.save_standalone_potluck_contribution('preparation-test-match','preparation-test-player','none','[]');
 r:=public.get_standalone_potluck('preparation-test-match');
 if r#>>'{personal,status}' is distinct from 'Playing' or r#>>'{personal,category}' is distinct from 'none' then raise exception 'Coming without food did not confirm attendance'; end if;
end $$;
reset role;
update public.launch_schedule_matches set date='2020-01-04' where id='preparation-test-match';
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000002',true);
select public.save_standalone_potluck_captain_contribution('preparation-test-match','preparation-test-player','bringing','[{"category":"drink","item":"Tea","quantity":""}]');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
select public.save_standalone_potluck_contribution('preparation-test-match','preparation-test-player','bringing','[{"category":"dessert","item":"Cookies","quantity":""}]');
reset role;
update public.launch_match_attendance set status='NotPlaying' where match_id='preparation-test-match';
do $$ begin
 if exists(select 1 from private.launch_match_potluck where match_id='preparation-test-match') then raise exception 'Stale food pledge'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
do $$ begin
 if public.get_standalone_potluck('preparation-test-match')#>>'{attendanceOpen}' is distinct from 'false' then raise exception 'Read ignored attendance cutoff'; end if;
 begin perform public.save_standalone_potluck_contribution('preparation-test-match','preparation-test-player','none','[]'); raise exception 'Nonattendee wrote'; exception when insufficient_privilege then null; end;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000002',true);
do $$ begin
 if exists(select 1 from jsonb_array_elements(public.get_standalone_potluck('preparation-test-match')->'managerPlayers') p where p->>'playerId'='preparation-test-player') then raise exception 'Late captain picker includes nonattendee'; end if;
 begin perform public.save_standalone_potluck_captain_contribution('preparation-test-match','preparation-test-player','bringing','[{"category":"drink","item":"Tea","quantity":""}]'); raise exception 'Captain confirmed attendance after cutoff'; exception when insufficient_privilege then null; end;
end $$;
reset role;
-- Completed and undated matches remain readable to eligible members only.
update public.launch_schedule_matches set status='Scheduled',date='2099-08-01' where id='preparation-test-match';
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
select public.save_standalone_potluck_contribution('preparation-test-match','preparation-test-player','bringing','[{"category":"main","item":"Chili","quantity":""}]');
reset role;
update public.launch_schedule_matches set status='Completed' where id='preparation-test-match';
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
do $$ declare r jsonb; begin
 r:=public.get_standalone_potluck('preparation-test-match');
 if r->>'readOnly' is distinct from 'true' or r->>'attendanceOpen' is distinct from 'false' or r->>'publicSlug' is distinct from 'potluck-test-stable-link' or r#>>'{personal,items,0,item}' is distinct from 'Chili' then raise exception 'Completed inventory missing'; end if;
 begin perform public.save_standalone_potluck_contribution('preparation-test-match','preparation-test-player','none','[]'); raise exception 'Completed match accepted food edit'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000002',true);
do $$ begin
 if public.get_standalone_potluck('preparation-test-match')->>'readOnly' is distinct from 'true' then raise exception 'Captain cannot read final inventory'; end if;
 begin perform public.save_standalone_potluck_needs('preparation-test-match','["Ice"]'); raise exception 'Completed match accepted captain edit'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000003',true);
do $$ begin
 if public.get_standalone_potluck('preparation-test-match') is not null then raise exception 'Opponent can read closed inventory'; end if;
end $$;
reset role;
update public.launch_schedule_matches set status='Postponed',date=null where id='preparation-test-match';
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
do $$ begin
 if public.get_standalone_potluck('preparation-test-match')->>'readOnly' is distinct from 'true' then raise exception 'Undated postponement missing'; end if;
 begin perform public.save_standalone_potluck_contribution('preparation-test-match','preparation-test-player','none','[]'); raise exception 'Undated match accepted contribution'; exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.launch_schedule_matches set status='Scheduled',date='2099-08-08' where id='preparation-test-match';
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
do $$ begin
 if public.get_standalone_potluck('preparation-test-match')->>'readOnly' is distinct from 'false' or public.get_standalone_potluck('preparation-test-match')->>'publicSlug' is distinct from 'potluck-test-stable-link' then raise exception 'Rescheduled link not preserved'; end if;
 perform public.save_standalone_potluck_contribution('preparation-test-match','preparation-test-player','none','[]');
end $$;
reset role;
-- Actual league publishing often leaves the schedule status Scheduled.
insert into public.launch_match_results(match_id,home_score,away_score,status,published_at,home_base_points_available,away_base_points_available,home_gender_bonus_available,away_gender_bonus_available,home_points_available,away_points_available)
values ('preparation-test-match',20,16,'Published',now(),36,36,0,0,36,36);
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000001',true);
do $$ declare r jsonb; begin
 r:=public.get_standalone_potluck('preparation-test-match');
 if r->>'readOnly' is distinct from 'true' or r->>'attendanceOpen' is distinct from 'false' or r#>>'{personal,category}' is distinct from 'none' then raise exception 'Published result did not preserve and close inventory'; end if;
 begin perform public.save_standalone_potluck_contribution('preparation-test-match','preparation-test-player','bringing','[{"category":"main","item":"Pizza","quantity":""}]'); raise exception 'Published result accepted food edit'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000002',true);
do $$ begin
 if public.get_standalone_potluck('preparation-test-match')->>'readOnly' is distinct from 'true' then raise exception 'Captain cannot read published inventory'; end if;
 begin perform public.save_standalone_potluck_needs('preparation-test-match','["Ice"]'); raise exception 'Published result accepted captain edit'; exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'ok - manual captain meals, lifecycle, published result safeguard, stable reference, closed reads and write denial, standalone gate, roles, optional amount, multi-item, privacy, captain, post-lock, attendance unchanged, atomic self-confirmation, rollback, captain safeguards, roster separation, cleanup' as tap;
rollback;
