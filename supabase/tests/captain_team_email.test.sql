-- Staging-only rollback fixture. No external email calls.
begin;
set local lock_timeout='3s';
set local statement_timeout='30s';
insert into public.launch_teams(id,name,short_name,active) values
 ('email-qa-home','Email QA Home','EQH',true),('email-qa-away','Email QA Away','EQA',true);
insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change)
select '00000000-0000-0000-0000-000000000000',id::uuid,'authenticated','authenticated',email,'',confirmed,now(),now(),'','','',''
from (values
 ('3e000000-0000-0000-0000-000000000001','email-captain@example.test',now()),
 ('3e000000-0000-0000-0000-000000000002','email-other-captain@example.test',now()),
 ('3e000000-0000-0000-0000-000000000003','email-player@example.test',now()),
 ('3e000000-0000-0000-0000-000000000004','email-optout@example.test',now()),
 ('3e000000-0000-0000-0000-000000000005','email-unverified@example.test',null),
 ('3e000000-0000-0000-0000-000000000006','email-away@example.test',now()),
 ('3e000000-0000-0000-0000-000000000007','email-unassigned@example.test',now())
) input(id,email,confirmed);
insert into public.launch_players(id,name,gender,pdga_number,current_team_id,active) values
 ('email-qa-player','Email QA Player','Male','','email-qa-home',true),
 ('email-qa-optout','Email QA Optout','Male','','email-qa-home',true),
 ('email-qa-unverified','Email QA Unverified','Male','','email-qa-home',true),
 ('email-qa-away-player','Email QA Away Player','Male','','email-qa-away',true);
insert into public.launch_profiles(id,user_id,display_name,role,status,player_id,captain_team_id) values
 ('email-qa-captain','3e000000-0000-0000-0000-000000000001','QA Captain','Captain','Approved',null,'email-qa-home'),
 ('email-qa-other','3e000000-0000-0000-0000-000000000002','QA Other','Captain','Approved',null,'email-qa-away'),
 ('email-qa-p','3e000000-0000-0000-0000-000000000003','QA Player','Player','Approved','email-qa-player',null),
 ('email-qa-o','3e000000-0000-0000-0000-000000000004','QA Optout','Player','Approved','email-qa-optout',null),
 ('email-qa-u','3e000000-0000-0000-0000-000000000005','QA Unverified','Player','Approved','email-qa-unverified',null),
 ('email-qa-a','3e000000-0000-0000-0000-000000000006','QA Away','Player','Approved','email-qa-away-player',null),
 ('email-qa-commish','3e000000-0000-0000-0000-000000000007','QA Unassigned','Commissioner','Approved',null,null);
insert into public.launch_season_teams(season_id,team_id,added_by)
select s.id,t.id,'email-qa-commish' from (select id from public.launch_seasons where active and published and not archived order by year desc,id limit 1) s
cross join (values ('email-qa-home'),('email-qa-away')) t(id);
insert into public.launch_season_roster_memberships(season_id,team_id,player_id,roster_category,status,added_by)
select s.season_id,p.current_team_id,p.id,'Men','Active','email-qa-commish'
from public.launch_players p join public.launch_season_teams s on s.team_id=p.current_team_id where p.id in ('email-qa-player','email-qa-optout','email-qa-unverified','email-qa-away-player');
insert into public.launch_notification_preferences(profile_id,captain_announcements) values('email-qa-o',false),('email-qa-p',true)
on conflict(profile_id) do update set captain_announcements=excluded.captain_announcements;

-- Use one existing published round from the active season; keep all fixture changes in this transaction.
insert into public.launch_schedule_matches(id,round_id,season_id,home_team_id,away_team_id,course_id,date,time,status,notes,public_slug)
select 'email-qa-match',r.id,r.season_id,'email-qa-home','email-qa-away','castle-hayne-park','2099-12-01','09:00','Scheduled','','email-qa-potluck'
from public.launch_rounds r join public.launch_season_teams s on s.season_id=r.season_id and s.team_id='email-qa-home' where r.published order by r.number limit 1;
insert into private.launch_match_standalone_potluck(match_id,home_team_id) values('email-qa-match','email-qa-home');

do $$ begin
 if has_function_privilege('authenticated','public.get_captain_team_email_context(uuid,text)','execute') or
 has_function_privilege('anon','public.transition_captain_team_email(uuid,text,uuid,text,text,text)','execute') or
 has_function_privilege('authenticated','public.finish_captain_team_email(uuid,uuid,text)','execute') or
 has_table_privilege('authenticated','private.launch_captain_team_email_attempts','select') then raise exception 'Unexpected access'; end if;
end $$;
set local role service_role;
do $$
declare a uuid:='3e000000-0000-0000-0000-000000000001'; b uuid:='3e000000-0000-0000-0000-000000000002'; p uuid:='3e000000-0000-0000-0000-000000000003'; u uuid:='3e000000-0000-0000-0000-000000000007';
 req uuid:='3e000000-0000-0000-0000-000000000011'; req2 uuid:='3e000000-0000-0000-0000-000000000012'; req3 uuid:='3e000000-0000-0000-0000-000000000013';
 c jsonb; h text; body text:=repeat('a',64);
begin
 c:=public.get_captain_team_email_context(a,'email-qa-match'); h:=c->>'contextHash';
 if c is null or c->>'rosterCount'<>'3' or c->>'coveredMembers'<>'1' or c->'recipients'<>'["email-player@example.test"]'::jsonb or c->>'potluckSlug'<>'email-qa-potluck' then raise exception 'Roster eligibility or link failure'; end if;
 if public.get_captain_team_email_context(b,'email-qa-match') is not null or public.get_captain_team_email_context(p,null) is not null or public.get_captain_team_email_context(u,null) is not null then raise exception 'Authorization failure'; end if;
 if public.get_captain_team_email_context(b,null)->'recipients'<>'["email-away@example.test"]'::jsonb then raise exception 'Cross team recipients'; end if;
 if public.transition_captain_team_email(a,'email-qa-match',req,body,h,'preview')<>'prepared' then raise exception 'Preview failure'; end if;
 if public.transition_captain_team_email(a,'email-qa-match',req,repeat('b',64),h,'claim')<>'changed' then raise exception 'Forged content accepted'; end if;
 if public.transition_captain_team_email(a,'email-qa-match',req,body,repeat('f',32),'claim')<>'changed' then raise exception 'Stale context accepted'; end if;
 if public.transition_captain_team_email(a,'email-qa-match',req,body,h,'claim')<>'claimed' then raise exception 'Claim failure'; end if;
 if public.transition_captain_team_email(a,'email-qa-match',req,body,h,'claim')<>'already_started' then raise exception 'Double claim'; end if;
 if not public.finish_captain_team_email(a,req,'accepted') then raise exception 'Finish failure'; end if;
 if public.transition_captain_team_email(a,'email-qa-match',req,body,h,'claim')<>'accepted' then raise exception 'Idempotent result failure'; end if;
 if public.transition_captain_team_email(a,'email-qa-match',req2,body,h,'preview')<>'prepared' or public.transition_captain_team_email(a,'email-qa-match',req2,body,h,'claim')<>'duplicate' then raise exception 'Duplicate content accepted'; end if;
 if public.transition_captain_team_email(a,'email-qa-match',req3,repeat('b',64),h,'preview')<>'prepared' or public.transition_captain_team_email(a,'email-qa-match',req3,repeat('b',64),h,'claim')<>'send_limit' then raise exception 'Cooldown failure'; end if;
end $$;
reset role;
update public.launch_notification_preferences set captain_announcements=false where profile_id='email-qa-p';
set local role service_role;
do $$ begin
 if jsonb_array_length(public.get_captain_team_email_context('3e000000-0000-0000-0000-000000000001','email-qa-match')->'recipients')<>0 then raise exception 'Preference change not respected'; end if;
end $$;
reset role;
rollback;
select 'captain team email permission, recipient, review, duplicate and cooldown tests passed' as result;
