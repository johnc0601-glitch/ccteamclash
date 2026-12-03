begin;
-- Synthetic accounts and teams only. All writes roll back.
select set_config('test.transfer_season',(select id from public.launch_seasons where active and published and registration_open and not archived order by year desc limit 1),true);
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change) values
('00000000-0000-0000-0000-000000000000','30000000-0000-0000-0000-000000000081','authenticated','authenticated','transfer-player@example.test','',now(),now(),now(),'','','',''),
('00000000-0000-0000-0000-000000000000','30000000-0000-0000-0000-000000000082','authenticated','authenticated','transfer-captain@example.test','',now(),now(),now(),'','','',''),
('00000000-0000-0000-0000-000000000000','30000000-0000-0000-0000-000000000083','authenticated','authenticated','transfer-commissioner@example.test','',now(),now(),now(),'','','',''),
('00000000-0000-0000-0000-000000000000','30000000-0000-0000-0000-000000000084','authenticated','authenticated','transfer-old-captain@example.test','',now(),now(),now(),'','','','');
insert into public.launch_teams(id,name,short_name) values('test-transfer-a','Synthetic Transfer A','STA'),('test-transfer-b','Synthetic Transfer B','STB');
insert into public.launch_players(id,name,gender,pdga_number,current_team_id,active,clash_index) values('test-transfer-player','Synthetic Transfer Player','Male','','test-transfer-a',true,937);
insert into public.launch_profiles(id,user_id,display_name,role,status,player_id,captain_team_id,played_before) values
('test-transfer-profile','30000000-0000-0000-0000-000000000081','Synthetic Transfer Player','Player','Approved','test-transfer-player',null,true),
('test-transfer-captain','30000000-0000-0000-0000-000000000082','Synthetic Transfer Captain','Captain','Approved',null,'test-transfer-b',null),
('test-transfer-commissioner','30000000-0000-0000-0000-000000000083','Synthetic Transfer Commissioner','Commissioner','Approved',null,null,null),
('test-transfer-old-captain','30000000-0000-0000-0000-000000000084','Synthetic Old Captain','Captain','Approved',null,'test-transfer-a',null);
insert into public.launch_season_teams(season_id,team_id,added_by) select current_setting('test.transfer_season'),tid,'test-transfer-commissioner' from unnest(array['test-transfer-a','test-transfer-b']) tid;
insert into public.launch_season_roster_memberships(season_id,team_id,player_id,roster_category,status,added_by) values(current_setting('test.transfer_season'),'test-transfer-a','test-transfer-player','Men','Active','test-transfer-commissioner');
select set_config('test.transfer_membership',(select id::text from public.launch_season_roster_memberships where player_id='test-transfer-player'),true);
-- Account-only Free Agency; no linked player setup is required.
update public.launch_profiles set player_id=null,status='Pending',played_before=null where id='test-transfer-profile';
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000081',true);
select set_config('test.free_agent_application',public.submit_launch_free_agent_application(current_setting('test.transfer_season'),'Adult','Male','',null)::text,true);
do $test$ begin
 begin perform public.captain_list_launch_free_agents();raise exception 'Ordinary player accessed free agent directory';exception when insufficient_privilege then null;end;
 begin perform public.captain_claim_launch_free_agent(current_setting('test.free_agent_application')::uuid);raise exception 'Ordinary player claimed free agent';exception when insufficient_privilege then null;end;
end $test$;
reset role;
update public.launch_profiles set status='Rejected' where id='test-transfer-profile';
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000082',true);
do $test$ begin
 if exists(select 1 from public.captain_list_launch_free_agents() where application_id=current_setting('test.free_agent_application')::uuid) then raise exception 'Rejected profile listed';end if;
 begin perform public.captain_claim_launch_free_agent(current_setting('test.free_agent_application')::uuid);raise exception 'Rejected profile claimed by stale application link';exception when check_violation then null;end;
end $test$;
reset role;
update public.launch_profiles set status='Pending' where id='test-transfer-profile';
set local role authenticated;
do $test$ begin
 if not exists(select 1 from public.captain_list_launch_free_agents() where application_id=current_setting('test.free_agent_application')::uuid and contact_email='transfer-player@example.test') then raise exception 'Eligible free agent missing';end if;
 if public.captain_claim_launch_free_agent(current_setting('test.free_agent_application')::uuid) is distinct from current_setting('test.free_agent_application')::uuid then raise exception 'Valid claim failed';end if;
 if exists(select 1 from public.captain_list_launch_free_agents() where application_id=current_setting('test.free_agent_application')::uuid) then raise exception 'Claimed free agent still listed';end if;
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000084',true);
do $test$ begin
 begin perform public.captain_claim_launch_free_agent(current_setting('test.free_agent_application')::uuid);raise exception 'Second captain claimed assigned free agent';exception when check_violation then null;end;
end $test$;
reset role;
do $test$ begin
 if not exists(select 1 from public.launch_player_applications where id=current_setting('test.free_agent_application')::uuid and status='Pending' and requested_team_id='test-transfer-b') then raise exception 'Claim must route to receiving captain without approving';end if;
 if not exists(select 1 from public.launch_profiles where id='test-transfer-profile' and player_id is null and status='Pending') then raise exception 'Claim unexpectedly linked or approved player';end if;
end $test$;
select 'ok - free agency directory authorization, stale rejected account denial, first claim wins, no automatic approval' as tap;
rollback;
