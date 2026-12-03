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
-- Only synthetic accounts. No real rating or account data is modified.
set local role anon;
do $test$ begin
 begin perform public.self_delete_launch_account('DELETE');raise exception 'Guest deletion allowed';exception when insufficient_privilege then null;end;
 begin perform public.prepare_clash_rating_correction('synthetic-event');raise exception 'Guest correction allowed';exception when insufficient_privilege then null;end;
end $test$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000011',true);
do $test$ begin
 begin perform public.self_delete_launch_account(null);raise exception 'Null confirmation accepted';exception when invalid_parameter_value then null;end;
 begin perform public.self_delete_launch_account('delete');raise exception 'Wrong confirmation accepted';exception when invalid_parameter_value then null;end;
 begin perform public.commissioner_delete_launch_account('organization-profile-opponent');raise exception 'Player deleted another account';exception when insufficient_privilege then null;end;
 begin perform public.prepare_clash_rating_correction('synthetic-event');raise exception 'Player correction allowed';exception when insufficient_privilege then null;end;
 begin perform public.finalize_clash_rating_event('synthetic-season','synthetic-event',0,'Synthetic','invalid','[]','[]');raise exception 'Player finalize allowed';exception when insufficient_privilege then null;end;
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000012',true);
do $test$ begin
 begin perform public.commissioner_delete_launch_account('organization-profile-opponent');raise exception 'Captain deletion allowed';exception when insufficient_privilege then null;end;
 begin perform public.prepare_clash_rating_correction('synthetic-event');raise exception 'Captain correction allowed';exception when insufficient_privilege then null;end;
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000014',true);
do $test$ begin
 begin perform public.commissioner_delete_launch_account('organization-profile-commissioner');raise exception 'Commissioner self-delete via admin allowed';exception when insufficient_privilege then null;end;
 begin perform public.prepare_clash_rating_correction('synthetic-event');raise exception 'Missing event correction accepted';exception when no_data_found then null;end;
 begin perform public.finalize_clash_rating_event('synthetic-season','synthetic-event',0,'Synthetic','invalid','[]','[]');raise exception 'Invalid event finalized';exception when check_violation then null;end;
end $test$;
reset role;
insert into public.launch_push_subscriptions(profile_id,endpoint,p256dh,auth_secret,enabled) values('organization-profile-player','https://fcm.googleapis.com/fcm/send/synthetic-delete','B'||repeat('A',86),repeat('A',22),true);
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000011',true);
do $test$ begin
 if public.self_delete_launch_account('DELETE') is distinct from 'organization-profile-player' then raise exception 'Confirmed self deletion failed';end if;
end $test$;
reset role;
do $test$ begin
 if exists(select 1 from auth.users where id='30000000-0000-0000-0000-000000000011') then raise exception 'Synthetic login remains';end if;
 if exists(select 1 from public.launch_push_subscriptions where profile_id='organization-profile-player') then raise exception 'Deleted account retains subscription';end if;
 if not exists(select 1 from public.launch_players where id='organization-test-player') then raise exception 'League player history removed';end if;
 if not exists(select 1 from public.launch_profiles where id='organization-profile-player' and user_id is null and account_deleted_at is not null) then raise exception 'Anonymization missing';end if;
end $test$;
select 'ok - account confirmation, scoped deletion, notification cleanup, commissioner-only rating functions' as tap;
rollback;
