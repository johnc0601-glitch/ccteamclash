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
insert into public.launch_rounds(id,schedule_id,season_id,number,name,date,published)
select 'result-notice-test-round',id,season_id,998,'Result Notification Test',(current_date+14),true
from public.launch_schedules where season_id=current_setting('test.clubhouse_season') and published limit 1;
insert into public.launch_schedule_matches(id,round_id,season_id,home_team_id,away_team_id,course_id,date,time,status,notes)
values('result-notice-test-match','result-notice-test-round',current_setting('test.clubhouse_season'),'dark-knights','ninjas','castle-hayne-park',(current_date+14),'09:00','Scheduled','');

-- No email or push is sent by these authorization checks.
set local role anon;
do $test$ begin
 begin perform public.captain_add_listed_unassigned_player('nonexistent');raise exception 'Anonymous captain pickup allowed';exception when insufficient_privilege then null;end;
 begin perform public.claim_captain_reminder_send('result-notice-test-match');raise exception 'Anonymous reminder allowed';exception when insufficient_privilege then null;end;
end $test$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000011',true);
do $test$ begin
 if public.claim_captain_reminder_send('result-notice-test-match') then raise exception 'Ordinary player can claim reminder';end if;
 begin perform public.captain_add_listed_unassigned_player('nonexistent');raise exception 'Ordinary player captain pickup allowed';exception when insufficient_privilege then null;end;
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000012',true);
do $test$ begin
 if public.claim_captain_reminder_send('nonexistent') then raise exception 'Unknown match accepted';end if;
 if not public.claim_captain_reminder_send('result-notice-test-match') then raise exception 'Own future match denied';end if;
 if public.claim_captain_reminder_send('result-notice-test-match') then raise exception 'Cooldown bypassed';end if;
 -- Reaching the normal missing-player validation proves authorized access survived the wrapper.
 begin perform public.captain_add_listed_unassigned_player('nonexistent');raise exception 'Missing player accepted';exception when no_data_found then null;end;
end $test$;
reset role;
update public.launch_profiles set captain_team_id='wild-turkey' where id='organization-profile-captain';
delete from private.captain_reminder_rate_limits where match_id='result-notice-test-match';
set local role authenticated;
do $test$ begin
 if public.claim_captain_reminder_send('result-notice-test-match') then raise exception 'Other team match allowed';end if;
end $test$;
reset role;
update public.launch_profiles set captain_team_id='dark-knights' where id='organization-profile-captain';
update public.launch_schedule_matches set date=current_date-14 where id='result-notice-test-match';
set local role authenticated;
do $test$ begin
 if public.claim_captain_reminder_send('result-notice-test-match') then raise exception 'Closed attendance window allowed';end if;
end $test$;
reset role;
-- Use an empty synthetic team rather than an existing team at its roster cap.
insert into public.launch_teams(id,name,short_name) values('security-test-team','Synthetic Security Team','SST');
insert into public.launch_season_teams(season_id,team_id,added_by) values(current_setting('test.clubhouse_season'),'security-test-team','organization-profile-commissioner');
update public.launch_profiles set captain_team_id='security-test-team' where id='organization-profile-captain';
insert into public.launch_players(id,name,gender,pdga_number,current_team_id,active) values('security-test-unassigned','Synthetic Unassigned','Male','',null,true);
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000012',true);
do $test$ begin
 if public.captain_add_listed_unassigned_player('security-test-unassigned') is distinct from 'security-test-unassigned' then raise exception 'Authorized roster pickup failed';end if;
end $test$;
reset role;
do $test$ begin
 if not exists(select 1 from public.launch_season_roster_memberships where season_id=current_setting('test.clubhouse_season') and player_id='security-test-unassigned' and team_id='security-test-team' and status='Active') then raise exception 'Authorized roster pickup membership missing';end if;
 if not exists(select 1 from public.launch_players where id='security-test-unassigned' and current_team_id='security-test-team') then raise exception 'Player directory not synchronized';end if;
end $test$;
select 'ok - captain authorization, reminder restrictions, successful pickup and directory synchronization' as tap;

rollback;
