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
-- Synthetic records only. Verify setup without granting any team membership.
insert into public.launch_players(id,name,gender,active,clash_index) values('setup-test-historical','Synthetic Returning History','Male',true,940);
update public.launch_profiles set player_id=null,status='Pending',played_before=null,display_name='Synthetic First Time Setup' where id='organization-profile-player';
update public.launch_profiles set player_id=null,status='Pending',played_before=null,role='Player',captain_team_id=null,display_name='Synthetic Returning Request' where id='organization-profile-opponent';
set local role anon;
do $test$ begin
 begin perform public.request_launch_player_setup(false,null);raise exception 'Guest setup allowed';exception when insufficient_privilege then null;end;
end $test$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000011',true);
do $test$ begin
 begin perform public.request_launch_player_setup(null,null);raise exception 'Missing confirmation allowed';exception when invalid_parameter_value then null;end;
 if public.request_launch_player_setup(false,null)<>'connected' then raise exception 'New player setup failed';end if;
 if public.request_launch_player_setup(false,null)<>'connected' then raise exception 'Repeated setup failed';end if;
 begin perform public.request_launch_player_setup(true,'setup-test-historical');raise exception 'Existing identity reassignment allowed';exception when insufficient_privilege then null;end;
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000013',true);
do $test$ begin
 if public.request_launch_player_setup(true,'setup-test-historical')<>'claim_pending' then raise exception 'Returning claim failed';end if;
 if public.request_launch_player_setup(true,'setup-test-historical')<>'claim_pending' then raise exception 'Repeated claim failed';end if;
 begin perform public.request_launch_player_setup(false,null);raise exception 'Pending claim bypassed';exception when check_violation then null;end;
end $test$;
reset role;
do $test$ begin
 if (select count(*) from public.launch_players where name='Synthetic First Time Setup')<>1 then raise exception 'Duplicate new player';end if;
 if not exists(select 1 from public.launch_profiles p join public.launch_players pl on pl.id=p.player_id where p.id='organization-profile-player' and p.status='Approved' and p.played_before=false and pl.current_team_id is null and pl.clash_index is null) then raise exception 'New unrostered player incorrect';end if;
 if (select count(*) from public.launch_player_claims where profile_id='organization-profile-opponent' and status='Pending')<>1 then raise exception 'Duplicate claim';end if;
 if exists(select 1 from public.launch_profiles where id='organization-profile-opponent' and player_id is not null) then raise exception 'Returning player auto linked';end if;
end $test$;
select set_config('test.setup_claim',(select id from public.launch_player_claims where profile_id='organization-profile-opponent' and status='Pending'),true);
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000013',true);
do $test$ begin
 begin perform public.approve_launch_player_setup_claim(current_setting('test.setup_claim'),'setup-test-historical');raise exception 'Self-approval allowed';exception when insufficient_privilege then null;end;
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000014',true);
do $test$ begin
 if public.approve_launch_player_setup_claim(current_setting('test.setup_claim'),'setup-test-historical') is distinct from current_setting('test.setup_claim') then raise exception 'Commissioner approval failed';end if;
end $test$;
reset role;
do $test$ begin
 if not exists(select 1 from public.launch_profiles where id='organization-profile-opponent' and player_id='setup-test-historical' and played_before and status='Approved') then raise exception 'Approved link missing';end if;
 if not exists(select 1 from public.launch_players where id='setup-test-historical' and name='Synthetic Returning History' and clash_index=940) then raise exception 'Historical player modified';end if;
end $test$;
-- Complete the handoff from setup to the existing captain approval flow.
insert into public.launch_teams(id,name,short_name) values('setup-test-team','Synthetic Setup Team','SST');
insert into public.launch_season_teams(season_id,team_id,added_by) values(current_setting('test.clubhouse_season'),'setup-test-team','organization-profile-commissioner');
update public.launch_profiles set captain_team_id='setup-test-team' where id='organization-profile-captain';
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000011',true);
select set_config('test.new_application',public.submit_launch_player_application(current_setting('test.clubhouse_season'),'setup-test-team','Adult','Male',false)::text,true);
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000013',true);
select set_config('test.return_application',public.submit_launch_player_application(current_setting('test.clubhouse_season'),'setup-test-team','Adult','Male',true)::text,true);
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000012',true);
select public.captain_review_launch_player_application(current_setting('test.new_application')::uuid,'Approved','Male','Adult');
select public.captain_review_launch_player_application(current_setting('test.return_application')::uuid,'Approved','Male','Adult');
reset role;
do $test$ begin
 if (select count(*) from public.launch_player_applications where id in(current_setting('test.new_application')::uuid,current_setting('test.return_application')::uuid) and status='Approved')<>2 then raise exception 'Captain approval missing';end if;
 if (select count(*) from public.launch_season_roster_memberships m join public.launch_profiles p on p.player_id=m.player_id where m.season_id=current_setting('test.clubhouse_season') and m.team_id='setup-test-team' and m.status='Active' and p.id in ('organization-profile-player','organization-profile-opponent'))<>2 then raise exception 'Expected both approved roster members';end if;
 if not exists(select 1 from public.launch_players where id='setup-test-historical' and clash_index=940) then raise exception 'CI changed in registration';end if;
end $test$;
select 'ok - new and returning setup, commissioner claim approval, captain season approval and preserved CI' as tap;

rollback;
