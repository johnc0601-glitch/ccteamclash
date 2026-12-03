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
-- No real delivery: cron jobs stay disabled and this transaction rolls back.
insert into private.launch_app_release values(true) on conflict do nothing;
update public.launch_push_config set enabled=true where id='default';
insert into public.launch_notification_preferences(profile_id,captain_announcements)
values ('organization-profile-player',true),('organization-profile-opponent',true),('organization-profile-captain',true);
insert into public.launch_push_subscriptions(profile_id,endpoint,p256dh,auth_secret,enabled)
select id,'https://fcm.googleapis.com/fcm/send/synthetic-'||id,'B'||repeat('A',86),repeat('A',22),true
from public.launch_profiles where id in ('organization-profile-player','organization-profile-opponent','organization-profile-captain');
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000012',true);
select set_config('test.notice_announcement',public.mutate_clubhouse_organization(current_setting('test.clubhouse_season'),'dark-knights','announce','{"title":"Secret team title","body":"Private message"}')::text,true);
select set_config('test.notice_poll',public.mutate_clubhouse_organization(current_setting('test.clubhouse_season'),'dark-knights','poll',jsonb_build_object('question','Secret question','options',jsonb_build_array('One','Two'),'anonymous',true,'closeDate',((now() at time zone 'America/New_York')::date+1)::text))::text,true);
do $test$ begin
 begin perform public.claim_push_notification_outbox(10);raise exception 'Authenticated dispatch accepted';exception when insufficient_privilege then null;end;
end $test$;
reset role;
do $test$ begin
 if (select count(*) from public.launch_notification_outbox where source_id in (current_setting('test.notice_announcement'),current_setting('test.notice_poll')))<>2 then raise exception 'Wrong recipient count';end if;
 if exists(select 1 from public.launch_notification_outbox where source_id in (current_setting('test.notice_announcement'),current_setting('test.notice_poll')) and (profile_id<>'organization-profile-player' or title ilike '%secret%' or body ilike '%private message%')) then raise exception 'Private text or wrong recipient';end if;
end $test$;
-- A poll answered before delivery is skipped; the announcement is claimable.
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000011',true);
select public.mutate_clubhouse_organization(current_setting('test.clubhouse_season'),'dark-knights','vote',jsonb_build_object('id',current_setting('test.notice_poll'),'choice',1));
reset role;
set local role service_role;
do $test$ declare n integer;begin
 select count(*) into n from public.claim_push_notification_outbox(50) where source_id=current_setting('test.notice_announcement');
 if n<>1 then raise exception 'Eligible notice not claimed';end if;
 if exists(select 1 from public.claim_push_notification_outbox(50) where source_id=current_setting('test.notice_announcement')) then raise exception 'Duplicate claim';end if;
end $test$;
reset role;
do $test$ begin
 if not exists(select 1 from public.launch_notification_outbox where source_id=current_setting('test.notice_poll') and skipped_at is not null) then raise exception 'Answered poll not skipped';end if;
end $test$;
-- Opt-out before claim, archived source, and disabled delivery.
update public.launch_notification_outbox set processing_at=null where source_id=current_setting('test.notice_announcement');
update public.launch_notification_preferences set captain_announcements=false where profile_id='organization-profile-player';
set local role service_role;
do $test$ begin
 if exists(select 1 from public.claim_push_notification_outbox(50) where source_id=current_setting('test.notice_announcement')) then raise exception 'Opt-out ignored';end if;
end $test$;
reset role;
update public.launch_push_config set enabled=false where id='default';
update public.launch_notification_preferences set captain_announcements=true where profile_id='organization-profile-player';
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000012',true);
select set_config('test.disabled_notice',public.mutate_clubhouse_organization(current_setting('test.clubhouse_season'),'dark-knights','announce','{"title":"Disabled","body":"No delivery"}')::text,true);
reset role;
do $test$ begin
 if exists(select 1 from public.launch_notification_outbox where source_id=current_setting('test.disabled_notice')) then raise exception 'Disabled delivery queued a notice';end if;
end $test$;
select 'ok 1 - team-only notifications, opt-in, generic payload, answered poll exclusion, duplicate prevention, claim authorization and delivery gate' as tap;
rollback;
