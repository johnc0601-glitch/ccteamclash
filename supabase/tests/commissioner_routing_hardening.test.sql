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
-- An empty synthetic team avoids modifying actual rosters or their category caps.
insert into public.launch_teams(id,name,short_name) values('security-routing-team','Synthetic Routing Team','SRT');
insert into public.launch_season_teams(season_id,team_id,added_by) values(current_setting('test.clubhouse_season'),'security-routing-team','organization-profile-commissioner');
insert into public.launch_players(id,name,gender,pdga_number,current_team_id,active) values('security-routing-unclaimed','Synthetic Unclaimed','Male','',null,true);
set local role anon;
do $test$ begin
 begin perform public.commissioner_add_unclaimed_player_to_active_season('security-routing-unclaimed','security-routing-team','Male');raise exception 'Guest assignment allowed';exception when insufficient_privilege then null;end;
end $test$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000011',true);
do $test$ begin
 begin perform public.commissioner_add_unclaimed_player_to_active_season('security-routing-unclaimed','security-routing-team','Male');raise exception 'Player assignment allowed';exception when insufficient_privilege then null;end;
 begin perform public.commissioner_route_player_to_captain('organization-profile-player','security-routing-team','Adult','Male');raise exception 'Player routing allowed';exception when insufficient_privilege then null;end;
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000012',true);
do $test$ begin
 begin perform public.commissioner_route_player_to_captain('organization-profile-player','security-routing-team','Adult','Male');raise exception 'Captain routing allowed';exception when insufficient_privilege then null;end;
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000014',true);
do $test$ declare a uuid; b uuid; begin
 begin perform public.commissioner_route_player_to_captain('organization-profile-player','security-routing-team',null,'Male');raise exception 'Missing type allowed';exception when check_violation then null;end;
 begin perform public.commissioner_route_player_to_captain('organization-profile-player','security-routing-team','Adult',null);raise exception 'Missing division allowed';exception when check_violation then null;end;
 begin perform public.commissioner_add_unclaimed_player_to_active_season('organization-test-player','security-routing-team','Male');raise exception 'Linked player accepted by unclaimed workflow';exception when check_violation then null;end;
 begin perform public.commissioner_add_unclaimed_player_to_active_season('security-routing-unclaimed','security-routing-team','Female');raise exception 'Incorrect division accepted';exception when check_violation then null;end;
 a:=public.commissioner_add_unclaimed_player_to_active_season('security-routing-unclaimed','security-routing-team','Male');
 b:=public.commissioner_add_unclaimed_player_to_active_season('security-routing-unclaimed','security-routing-team','Male');
 if a is null or a is distinct from b then raise exception 'Repeat roster assignment not idempotent';end if;
 begin perform public.commissioner_add_unclaimed_player_to_active_season('security-routing-unclaimed','ninjas','Male');raise exception 'Unclaimed workflow transferred an active member';exception when check_violation then null;end;
end $test$;
reset role;
do $test$ begin
 if (select count(*) from public.launch_season_roster_memberships where season_id=current_setting('test.clubhouse_season') and player_id='security-routing-unclaimed' and team_id='security-routing-team' and status='Active')<>1 then raise exception 'Expected exactly one roster membership';end if;
 if not exists(select 1 from public.launch_players where id='security-routing-unclaimed' and current_team_id='security-routing-team') then raise exception 'Directory mismatch';end if;
end $test$;
select 'ok - commissioner authorization, input checks, linked account isolation, idempotent roster assignment and transfer protection' as tap;
rollback;
