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
-- Freeze both official match rosters and a contest for the original team.
insert into public.launch_players(id,name,gender,pdga_number,current_team_id,active) values('test-transfer-opponent','Synthetic Transfer Opponent','Male','','test-transfer-b',true);
insert into public.launch_schedule_matches(id,round_id,season_id,home_team_id,away_team_id,date,status)
select 'test-transfer-historical-match',id,current_setting('test.transfer_season'),'test-transfer-a','test-transfer-b',current_date-14,'Completed'
from public.launch_rounds where season_id=current_setting('test.transfer_season') order by id limit 1;
insert into public.launch_match_roster_snapshots(match_id,team_id,team_name_snapshot) values
('test-transfer-historical-match','test-transfer-a','Synthetic Transfer A'),('test-transfer-historical-match','test-transfer-b','Synthetic Transfer B');
insert into public.launch_match_roster_snapshot_players(match_id,team_id,team_name_snapshot,player_id,player_name_snapshot) values
('test-transfer-historical-match','test-transfer-a','Synthetic Transfer A','test-transfer-player','Synthetic Transfer Player'),
('test-transfer-historical-match','test-transfer-b','Synthetic Transfer B','test-transfer-opponent','Synthetic Transfer Opponent');
insert into public.launch_match_results(match_id,home_score,away_score,status) values('test-transfer-historical-match',1,0,'Draft');
insert into public.launch_result_contests(id,match_id,format,position,home_outcome,away_outcome) values('test-transfer-historical-contest','test-transfer-historical-match','Singles',1,'W','L');
insert into public.launch_result_contest_players(contest_id,player_id,team_id,side,slot,player_name,team_name) values
('test-transfer-historical-contest','test-transfer-player','test-transfer-a','Home',1,'Synthetic Transfer Player','Synthetic Transfer A'),
('test-transfer-historical-contest','test-transfer-opponent','test-transfer-b','Away',1,'Synthetic Transfer Opponent','Synthetic Transfer B');
-- Compare complete row representations, not just player or team IDs.
create temporary table transfer_history_before on commit drop as select 'snapshot' as kind,to_jsonb(s) as row_data from public.launch_match_roster_snapshots s where match_id='test-transfer-historical-match'
union all select 'snapshot-player',to_jsonb(s) from public.launch_match_roster_snapshot_players s where match_id='test-transfer-historical-match'
union all select 'result',to_jsonb(s) from public.launch_match_results s where match_id='test-transfer-historical-match'
union all select 'contest',to_jsonb(s) from public.launch_result_contests s where match_id='test-transfer-historical-match'
union all select 'contest-player',to_jsonb(s) from public.launch_result_contest_players s where contest_id='test-transfer-historical-contest';
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000083',true);
select set_config('test.transfer_application',public.commissioner_route_player_to_captain('test-transfer-profile','test-transfer-a','Adult','Male')::text,true);
reset role;
do $test$ begin
 if not exists(select 1 from public.launch_player_applications where id=current_setting('test.transfer_application')::uuid and status='Approved' and requested_team_id='test-transfer-a') then raise exception 'Same-team routing not approved'; end if;
 if not exists(select 1 from public.launch_season_roster_memberships where id=current_setting('test.transfer_membership')::uuid and team_id='test-transfer-a' and status='Active') then raise exception 'Same-team routing altered membership';end if;
end $test$;
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000083',true);
do $test$ begin
 if public.commissioner_route_player_to_captain('test-transfer-profile','test-transfer-b','Adult','Male') is distinct from current_setting('test.transfer_application')::uuid then raise exception 'Transfer duplicated application';end if;
end $test$;
reset role;
do $test$ begin
 if not exists(select 1 from public.launch_player_applications where id=current_setting('test.transfer_application')::uuid and status='Pending' and requested_team_id='test-transfer-b') then raise exception 'Transfer not pending';end if;
 if not exists(select 1 from public.launch_season_roster_memberships where id=current_setting('test.transfer_membership')::uuid and status='Dropped') then raise exception 'Old membership not dropped';end if;
 if not exists(select 1 from public.launch_players where id='test-transfer-player' and current_team_id is null and clash_index=937) then raise exception 'Pending transfer directory/CI mismatch';end if;
end $test$;
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000084',true);
do $test$ begin
 begin perform public.captain_review_launch_player_application(current_setting('test.transfer_application')::uuid,'Approved','Male','Adult');raise exception 'Former captain approved transfer';exception when insufficient_privilege then null;end;
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000082',true);
-- Missing or unrecognized review status must never implicitly approve a player.
do $test$ begin
 begin perform public.captain_review_launch_player_application(current_setting('test.transfer_application')::uuid,null,'Male','Adult');raise exception 'NULL review status accepted';exception when check_violation then null;end;
 begin perform public.captain_review_launch_player_application(current_setting('test.transfer_application')::uuid,'','Male','Adult');raise exception 'Empty review status accepted';exception when check_violation then null;end;
end $test$;
select public.captain_review_launch_player_application(current_setting('test.transfer_application')::uuid,'Approved','Male','Adult');
reset role;
do $test$ begin
 if (select count(*) from public.launch_season_roster_memberships where player_id='test-transfer-player' and season_id=current_setting('test.transfer_season'))<>1 then raise exception 'Duplicate memberships';end if;
 if not exists(select 1 from public.launch_season_roster_memberships where id=current_setting('test.transfer_membership')::uuid and team_id='test-transfer-b' and status='Active' and dropped_at is null and dropped_by is null) then raise exception 'Transfer failed to reactivate membership';end if;
 if not exists(select 1 from public.launch_players where id='test-transfer-player' and current_team_id='test-transfer-b' and clash_index=937) then raise exception 'Final team/CI mismatch';end if;
 if not exists(select 1 from public.launch_player_applications where id=current_setting('test.transfer_application')::uuid and status='Approved' and requested_team_id='test-transfer-b') then raise exception 'Receiving captain did not approve';end if;
end $test$;
create temporary table transfer_history_after on commit drop as select 'snapshot' as kind,to_jsonb(s) as row_data from public.launch_match_roster_snapshots s where match_id='test-transfer-historical-match'
union all select 'snapshot-player',to_jsonb(s) from public.launch_match_roster_snapshot_players s where match_id='test-transfer-historical-match'
union all select 'result',to_jsonb(s) from public.launch_match_results s where match_id='test-transfer-historical-match'
union all select 'contest',to_jsonb(s) from public.launch_result_contests s where match_id='test-transfer-historical-match'
union all select 'contest-player',to_jsonb(s) from public.launch_result_contest_players s where contest_id='test-transfer-historical-contest';
do $test$ begin
 if (select count(*) from transfer_history_before)<>8 then raise exception 'Missing history fixtures'; end if;
 if exists((select * from transfer_history_before except all select * from transfer_history_after) union all (select * from transfer_history_after except all select * from transfer_history_before)) then raise exception 'Transfer modified historical match data';end if;
end $test$;
select 'ok - history preserved; same-team routing, pending transfer, former captain denied, receiving captain approval, one membership, preserved CI' as tap;
rollback;
