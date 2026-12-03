begin;
-- All records and allowlist changes are synthetic and rolled back.
select set_config('test.clubhouse_season',(select id from public.launch_seasons where active and published and not archived order by year desc limit 1),true);
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change) values
('00000000-0000-0000-0000-000000000000','30000000-0000-0000-0000-000000000011','authenticated','authenticated','organization-player@example.test','',now(),now(),now(),'','','',''),
('00000000-0000-0000-0000-000000000000','30000000-0000-0000-0000-000000000012','authenticated','authenticated','organization-captain@example.test','',now(),now(),now(),'','','',''),
('00000000-0000-0000-0000-000000000000','30000000-0000-0000-0000-000000000013','authenticated','authenticated','organization-opponent@example.test','',now(),now(),now(),'','','',''),
('00000000-0000-0000-0000-000000000000','30000000-0000-0000-0000-000000000014','authenticated','authenticated','organization-commissioner@example.test','',now(),now(),now(),'','','','');
insert into public.launch_players(id,name,gender,pdga_number,current_team_id,active) values
('organization-test-player','Synthetic Voter','Male','','dark-knights',true),
('organization-test-captain','Synthetic Captain','Male','','dark-knights',true),
('organization-test-opponent','Synthetic Opponent','Male','','ninjas',true);
insert into public.launch_profiles(id,user_id,display_name,role,status,player_id,captain_team_id) values
('organization-profile-player','30000000-0000-0000-0000-000000000011','Synthetic Player','Player','Approved','organization-test-player',null),
('organization-profile-captain','30000000-0000-0000-0000-000000000012','Synthetic Captain','Captain','Approved','organization-test-captain','dark-knights'),
('organization-profile-opponent','30000000-0000-0000-0000-000000000013','Synthetic Opponent','Captain','Approved','organization-test-opponent','ninjas'),
('organization-profile-commissioner','30000000-0000-0000-0000-000000000014','Synthetic Commissioner','Commissioner','Approved',null,null);
insert into public.launch_season_teams(season_id,team_id,added_by)
select current_setting('test.clubhouse_season'),tid,'organization-profile-commissioner' from unnest(array['dark-knights','ninjas']) tid on conflict do nothing;
insert into public.launch_season_roster_memberships(season_id,team_id,player_id,roster_category,status,added_by) values
(current_setting('test.clubhouse_season'),'dark-knights','organization-test-player','Men','Active','organization-profile-commissioner'),
(current_setting('test.clubhouse_season'),'dark-knights','organization-test-captain','Men','Active','organization-profile-commissioner'),
(current_setting('test.clubhouse_season'),'ninjas','organization-test-opponent','Men','Active','organization-profile-commissioner');
-- A new account may enter Free Agency without an existing player record.
update public.launch_profiles set player_id=null,status='Pending',played_before=null where id='organization-profile-player';
set local role anon;
do $test$ begin
 begin perform public.submit_launch_free_agent_application(current_setting('test.clubhouse_season'),'Adult','Male','',null);raise exception 'Guest registration allowed';exception when insufficient_privilege then null;end;
end $test$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000011',true);
do $test$ declare a uuid; b uuid; begin
 begin perform public.submit_launch_free_agent_application(current_setting('test.clubhouse_season'),null,'Male','',null);raise exception 'Missing player type accepted';exception when check_violation then null;end;
 begin perform public.submit_launch_free_agent_application(current_setting('test.clubhouse_season'),'Adult',null,'',null);raise exception 'Missing division accepted';exception when check_violation then null;end;
 begin perform public.submit_launch_free_agent_application(current_setting('test.clubhouse_season'),null,'Male');raise exception 'Legacy missing type accepted';exception when check_violation then null;end;
 a:=public.submit_launch_free_agent_application(current_setting('test.clubhouse_season'),'Adult','Male','1234567890',950);
 b:=public.submit_launch_free_agent_application(current_setting('test.clubhouse_season'),'Adult','Male','1234567890',950);
 if a is null or a is distinct from b then raise exception 'Repeated registration created duplicate application';end if;
 perform set_config('test.registration_app',a::text,true);
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000013',true);
do $test$ begin
 begin perform public.cancel_launch_player_application(current_setting('test.registration_app')::uuid);raise exception 'Other account cancellation accepted';exception when insufficient_privilege then null;end;
 begin perform public.change_launch_player_application_requested_team(current_setting('test.registration_app')::uuid,'ninjas');raise exception 'Other account team change accepted';exception when insufficient_privilege then null;end;
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000011',true);
do $test$ begin
 if public.change_launch_player_application_requested_team(current_setting('test.registration_app')::uuid,'dark-knights') is distinct from current_setting('test.registration_app')::uuid then raise exception 'Valid team change failed';end if;
end $test$;
reset role;
update public.launch_seasons set registration_open=false where id=current_setting('test.clubhouse_season');
set local role authenticated;
do $test$ begin
 begin perform public.change_launch_player_application_requested_team(current_setting('test.registration_app')::uuid,'ninjas');raise exception 'Closed registration team change allowed';exception when check_violation then null;end;
 if public.cancel_launch_player_application(current_setting('test.registration_app')::uuid) is distinct from current_setting('test.registration_app')::uuid then raise exception 'Own cancellation failed';end if;
end $test$;
reset role;
do $test$ begin
 if not exists(select 1 from public.launch_player_applications where id=current_setting('test.registration_app')::uuid and status='Cancelled' and requested_team_id='dark-knights') then raise exception 'Application state incorrect';end if;
end $test$;
select 'ok - registration ownership, valid free agency, duplicate prevention, null checks and closed season' as tap;
rollback;
