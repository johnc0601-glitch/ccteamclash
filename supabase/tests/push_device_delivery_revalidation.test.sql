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
-- Synthetic recipients and matches only. Never enable actual delivery jobs.
insert into private.launch_app_release values(true) on conflict do nothing;
insert into public.launch_notification_preferences(profile_id,results_ci,roster_deadline)
values ('organization-profile-player',true,true),('organization-profile-opponent',true,true),('organization-profile-captain',false,true);
insert into public.launch_push_subscriptions(profile_id,endpoint,p256dh,auth_secret,enabled)
select id,'https://fcm.googleapis.com/fcm/send/synthetic-result-'||id,'B'||repeat('A',86),repeat('A',22),true
from public.launch_profiles where id in ('organization-profile-player','organization-profile-opponent','organization-profile-captain');
insert into public.launch_rounds(id,schedule_id,season_id,number,name,date,published)
select 'result-notice-test-round',id,season_id,998,'Result Notification Test',current_date,true
from public.launch_schedules where season_id=current_setting('test.clubhouse_season') and published limit 1;
insert into public.launch_schedule_matches(id,round_id,season_id,home_team_id,away_team_id,course_id,date,time,status,notes)
values('result-notice-test-match','result-notice-test-round',current_setting('test.clubhouse_season'),'dark-knights','ninjas','castle-hayne-park',current_date,'09:00','Scheduled','');
insert into public.launch_match_results(match_id,status) values('result-notice-test-match','Draft');
do $test$ begin
 perform public.queue_due_team_clash_notifications(now());
 if exists(select 1 from public.launch_notification_outbox where source_id='result-notice-test-match' and source_type='match_result') then raise exception 'Draft queued';end if;
end $test$;
update public.launch_match_results set status='Published',home_score=18,away_score=18,published_at=now()-interval '31 minutes',
home_base_points_available=36,away_base_points_available=36,home_gender_bonus_available=0,away_gender_bonus_available=0,home_points_available=36,away_points_available=36
where match_id='result-notice-test-match';
update public.launch_push_config set enabled=true where id='default';
do $test$ begin
 perform public.queue_due_team_clash_notifications(now());
 if exists(select 1 from public.launch_notification_outbox where source_id='result-notice-test-match' and source_type='match_result') then raise exception 'Historical publication queued';end if;
end $test$;
update public.launch_match_results set published_at=now()-interval '1 minute' where match_id='result-notice-test-match';
update public.launch_push_config set enabled=false where id='default';
do $test$ begin
 perform public.queue_due_team_clash_notifications(now());
 if exists(select 1 from public.launch_notification_outbox where source_id='result-notice-test-match' and source_type='match_result') then raise exception 'Disabled delivery queued results';end if;
end $test$;
update public.launch_push_config set enabled=true where id='default';
set local role service_role;
select public.queue_due_team_clash_notifications(now());
select public.queue_due_team_clash_notifications(now());
reset role;
do $test$ begin
 if (select count(*) from public.launch_notification_outbox where source_id='result-notice-test-match' and source_type='match_result')<>2 then raise exception 'Expected one result notification for each opted-in team member';end if;
 if exists(select 1 from public.launch_notification_outbox where source_id='result-notice-test-match' and source_type='match_result' and (profile_id not in ('organization-profile-player','organization-profile-opponent') or url<>'/matches/result-notice-test-match' or category<>'results_ci')) then raise exception 'Wrong notification recipient or payload';end if;
end $test$;
update public.launch_notification_preferences set results_ci=false where profile_id='organization-profile-opponent';
set local role service_role;
do $test$ declare n integer; begin
 select count(*) into n from public.claim_push_notification_outbox(50) where source_id='result-notice-test-match' and source_type='match_result' and profile_id='organization-profile-player';
 if n<>1 then raise exception 'Eligible result notice not claimable';end if;
 if exists(select 1 from public.claim_push_notification_outbox(50) where source_id='result-notice-test-match' and source_type='match_result') then raise exception 'Duplicate or opted-out claim';end if;
end $test$;
reset role;
do $test$ begin
 if not exists(select 1 from public.launch_notification_outbox where source_id='result-notice-test-match' and profile_id='organization-profile-opponent' and skipped_at is not null) then raise exception 'Opt-out was not skipped';end if;
end $test$;
-- A currently claimed result and exact device are eligible only until revocation.
do $test$ declare item public.launch_notification_outbox; sub public.launch_push_subscriptions; other public.launch_push_subscriptions; begin
 select * into strict item from public.launch_notification_outbox where source_id='result-notice-test-match' and profile_id='organization-profile-player' and source_type='match_result';
 select * into strict sub from public.launch_push_subscriptions where profile_id=item.profile_id;
 select * into strict other from public.launch_push_subscriptions where profile_id='organization-profile-opponent';
 if not public.push_device_delivery_eligible(item.id,item.attempts,item.processing_at,sub.id,sub.endpoint) then raise exception 'Valid claim and device denied';end if;
 if public.push_device_delivery_eligible(item.id,item.attempts+1,item.processing_at,sub.id,sub.endpoint) or public.push_device_delivery_eligible(item.id,item.attempts,item.processing_at,other.id,other.endpoint) then raise exception 'Wrong lease/device accepted';end if;
 update public.launch_push_subscriptions set enabled=false where id=sub.id;
 if public.push_device_delivery_eligible(item.id,item.attempts,item.processing_at,sub.id,sub.endpoint) then raise exception 'Disabled device allowed';end if;
 update public.launch_push_subscriptions set enabled=true where id=sub.id;
 update public.launch_notification_preferences set results_ci=false where profile_id=item.profile_id;
 if public.push_device_delivery_eligible(item.id,item.attempts,item.processing_at,sub.id,sub.endpoint) then raise exception 'Opt-out allowed';end if;
 update public.launch_notification_preferences set results_ci=true where profile_id=item.profile_id;
 update public.launch_push_config set enabled=false where id='default';
 if public.push_device_delivery_eligible(item.id,item.attempts,item.processing_at,sub.id,sub.endpoint) then raise exception 'Global off ignored';end if;
 update public.launch_push_config set enabled=true where id='default';
 update public.launch_match_results set status='Draft',published_at=null where match_id=item.source_id;
 if public.push_device_delivery_eligible(item.id,item.attempts,item.processing_at,sub.id,sub.endpoint) then raise exception 'Reopened result allowed';end if;
end $test$;
set local role authenticated;
do $test$ begin
 begin perform public.push_device_delivery_eligible(null,null,null,null,null);raise exception 'Authenticated caller accepted';exception when insufficient_privilege then null;end;
end $test$;
reset role;
select 'ok 1 - exact lease, recipient, enabled device, current opt-in, publication and global delivery switch' as tap;
rollback;
