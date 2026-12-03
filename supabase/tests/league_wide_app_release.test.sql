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
delete from private.launch_preparation_pilot_teams where team_id='dark-knights';
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000012',true);
do $test$ begin
 if public.get_clubhouse_organization(current_setting('test.clubhouse_season'),'dark-knights') is not null then raise exception 'Default denial failed'; end if;
end $test$;
reset role;
insert into private.launch_preparation_pilot_teams values ('dark-knights');
set local role anon;
do $test$ begin
 begin perform public.get_clubhouse_organization(current_setting('test.clubhouse_season'),'dark-knights');raise exception 'Anon read accepted';exception when insufficient_privilege then null;end;
end $test$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000012',true);
select set_config('test.announcement',public.mutate_clubhouse_organization(current_setting('test.clubhouse_season'),'dark-knights','announce','{"title":"Captain update","body":"Synthetic announcement"}')::text,true);
select set_config('test.poll',public.mutate_clubhouse_organization(current_setting('test.clubhouse_season'),'dark-knights','poll',jsonb_build_object('question','Choose one','options',jsonb_build_array('A','B'),'anonymous',true,'closeDate',((now() at time zone 'America/New_York')::date+1)::text))::text,true);
do $test$ declare d jsonb;begin
 d:=public.get_clubhouse_organization(current_setting('test.clubhouse_season'),'dark-knights');
 if d->>'canManage'<>'true' or d#>>'{announcements,0,pinned}'<>'true' or d#>>'{polls,0,resultsVisible}'<>'false' then raise exception 'Captain initial state incorrect: %',d; end if;
 begin perform public.mutate_clubhouse_organization(current_setting('test.clubhouse_season'),'dark-knights','poll',jsonb_build_object('question','Duplicate','options',jsonb_build_array('A','a'),'anonymous',true,'closeDate',((now() at time zone 'America/New_York')::date+1)::text));raise exception 'Duplicate accepted';exception when invalid_parameter_value then null;end;
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000011',true);
do $test$ declare d jsonb; sid text:=current_setting('test.clubhouse_season');begin
 d:=public.get_clubhouse_organization(sid,'dark-knights');
 if d->>'canManage'<>'false' or d->>'canVote'<>'true' then raise exception 'Member role invalid';end if;
 begin perform public.mutate_clubhouse_organization(sid,'dark-knights','announce','{"title":"Unauthorized","body":"No"}');raise exception 'Player announcement accepted';exception when insufficient_privilege then null;end;
 begin perform public.mutate_clubhouse_organization(sid,'dark-knights','vote',jsonb_build_object('id',current_setting('test.poll'),'choice',3));raise exception 'Invalid choice accepted';exception when invalid_parameter_value then null;end;
 perform public.mutate_clubhouse_organization(sid,'dark-knights','vote',jsonb_build_object('id',current_setting('test.poll'),'choice',1));
 perform public.mutate_clubhouse_organization(sid,'dark-knights','vote',jsonb_build_object('id',current_setting('test.poll'),'choice',2));
 d:=public.get_clubhouse_organization(sid,'dark-knights');
 if d#>>'{polls,0,myChoice}'<>'2' or d#>>'{polls,0,options,0,count}'<>'0' or d#>>'{polls,0,options,1,count}'<>'1' or d#>'{polls,0,options,1,voters}'<>'null'::jsonb then raise exception 'Vote replacement or anonymity failed: %',d;end if;
 begin perform 1 from private.launch_clubhouse_poll_votes;raise exception 'Raw votes exposed';exception when insufficient_privilege then null;end;
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000013',true);
do $test$ declare sid text:=current_setting('test.clubhouse_season');begin
 if public.get_clubhouse_organization(sid,'dark-knights') is not null then raise exception 'Opponent read accepted';end if;
 begin perform public.mutate_clubhouse_organization(sid,'dark-knights','vote',jsonb_build_object('id',current_setting('test.poll'),'choice',1));raise exception 'Opponent vote accepted';exception when insufficient_privilege then null;end;
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000014',true);
do $test$ declare d jsonb; sid text:=current_setting('test.clubhouse_season');begin
 d:=public.get_clubhouse_organization(sid,'dark-knights');
 if d->>'canManage'<>'false' or d->>'canVote'<>'false' then raise exception 'Commissioner review not read-only';end if;
 begin perform public.mutate_clubhouse_organization(sid,'dark-knights','close',jsonb_build_object('id',current_setting('test.poll')));raise exception 'Review mutation accepted';exception when insufficient_privilege then null;end;
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000012',true);
do $test$ declare d jsonb; sid text:=current_setting('test.clubhouse_season');begin
 perform public.mutate_clubhouse_organization(sid,'dark-knights','close',jsonb_build_object('id',current_setting('test.poll')));
 perform public.mutate_clubhouse_organization(sid,'dark-knights','unpin',jsonb_build_object('id',current_setting('test.announcement')));
 d:=public.get_clubhouse_organization(sid,'dark-knights');
 if d#>>'{polls,0,closed}'<>'true' or d#>>'{polls,0,options,1,count}'<>'1' or d#>'{polls,0,options,1,voters}'<>'null'::jsonb or d#>>'{announcements,0,pinned}'<>'false' then raise exception 'Close/unpin/privacy failed: %',d;end if;
 perform public.mutate_clubhouse_organization(sid,'dark-knights','archive',jsonb_build_object('id',current_setting('test.announcement')));
 if jsonb_array_length(public.get_clubhouse_organization(sid,'dark-knights')->'announcements')<>0 then raise exception 'Archive failed';end if;
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000011',true);
do $test$ begin
 begin perform public.mutate_clubhouse_organization(current_setting('test.clubhouse_season'),'dark-knights','vote',jsonb_build_object('id',current_setting('test.poll'),'choice',1));raise exception 'Closed vote accepted';exception when invalid_parameter_value then null;end;
end $test$;
reset role;
-- Named ballots expose names only after voting or closing; deadline also closes a poll.
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000012',true);
select set_config('test.named_poll',public.mutate_clubhouse_organization(current_setting('test.clubhouse_season'),'dark-knights','poll',jsonb_build_object('question','Named test','options',jsonb_build_array('One','Two'),'anonymous',false,'closeDate',((now() at time zone 'America/New_York')::date+1)::text))::text,true);
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000011',true);
do $test$ declare p jsonb; sid text:=current_setting('test.clubhouse_season');begin
 select value into p from jsonb_array_elements(public.get_clubhouse_organization(sid,'dark-knights')->'polls') where value->>'id'=current_setting('test.named_poll');
 if p->>'resultsVisible'<>'false' or p#>'{options,0,voters}'<>'null'::jsonb then raise exception 'Results leaked before voting';end if;
 perform public.mutate_clubhouse_organization(sid,'dark-knights','vote',jsonb_build_object('id',current_setting('test.named_poll'),'choice',1));
 select value into p from jsonb_array_elements(public.get_clubhouse_organization(sid,'dark-knights')->'polls') where value->>'id'=current_setting('test.named_poll');
 if p#>>'{options,0,voters,0}'<>'Synthetic Voter' then raise exception 'Named ballot not visible after voting: %',p;end if;
end $test$;
reset role;
update private.launch_clubhouse_polls set created_at=now()-interval '2 days',closes_at=now()-interval '1 day' where id=current_setting('test.named_poll')::uuid;
set local role authenticated;
do $test$ declare p jsonb; sid text:=current_setting('test.clubhouse_season');begin
 select value into p from jsonb_array_elements(public.get_clubhouse_organization(sid,'dark-knights')->'polls') where value->>'id'=current_setting('test.named_poll');
 if p->>'closed'<>'true' then raise exception 'Deadline did not close poll';end if;
 begin perform public.mutate_clubhouse_organization(sid,'dark-knights','vote',jsonb_build_object('id',current_setting('test.named_poll'),'choice',2));raise exception 'Expired vote accepted';exception when invalid_parameter_value then null;end;
end $test$;
reset role;
delete from private.launch_preparation_pilot_teams where team_id='dark-knights';
set local role authenticated;
do $test$ begin
 if public.get_clubhouse_organization(current_setting('test.clubhouse_season'),'dark-knights') is not null then raise exception 'Revoked pilot still visible';end if;
end $test$;
reset role;
select 'ok 1 - clubhouse pilot default denial, captain actions, vote replacement, anonymity, opponent denial and close' as tap;
-- League-wide release must not require an allowlist or weaken team privacy.
reset role;
delete from private.launch_preparation_pilot_teams;
insert into private.launch_app_release values(true);
do $test$ begin
 if not private.is_preparation_pilot_team('dark-knights') or not private.is_preparation_pilot_team('ninjas') then raise exception 'League-wide team eligibility failed';end if;
 if private.is_preparation_pilot_team('not-a-real-team') then raise exception 'Nonseason team eligible';end if;
end $test$;
set local role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000011',true);
do $test$ begin
 if public.get_clubhouse_organization(current_setting('test.clubhouse_season'),'dark-knights') is null then raise exception 'Player denied in league release';end if;
 if public.get_clubhouse_organization(current_setting('test.clubhouse_season'),'ninjas') is not null then raise exception 'Other team privacy lost';end if;
 if not public.get_notification_pilot_access() then raise exception 'Eligible league member denied notification access';end if;
end $test$;
select set_config('request.jwt.claim.sub','30000000-0000-0000-0000-000000000013',true);
do $test$ begin
 if public.get_clubhouse_organization(current_setting('test.clubhouse_season'),'ninjas') is null then raise exception 'Second team denied';end if;
 if public.get_clubhouse_organization(current_setting('test.clubhouse_season'),'dark-knights') is not null then raise exception 'Other team privacy lost';end if;
end $test$;
reset role;
delete from private.launch_app_release;
do $test$ begin
 if private.is_preparation_pilot_team('dark-knights') then raise exception 'Release disable failed';end if;
end $test$;
select 'ok 2 - league-wide release requires no team list and preserves team isolation' as tap;
rollback;
