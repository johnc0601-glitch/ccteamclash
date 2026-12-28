-- Authorized read-only inventory on completed, result-published or undated fixtures. Release gates and save RPCs remain unchanged.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
create or replace function private.standalone_potluck_read_actor(target_match_id text)
returns table(profile_id text, player_id text, can_manage boolean, home_team_id text)
language sql stable security definer set search_path='' as $$
 select p.id,
 case when exists(select 1 from public.launch_players pl join public.launch_season_roster_memberships m on m.player_id=pl.id
 where pl.id=p.player_id and pl.active and m.season_id=s.season_id and m.team_id=s.home_team_id and m.status='Active') then p.player_id end,
 (p.role='Commissioner' or (p.role='Captain' and p.captain_team_id=s.home_team_id)) is true,
 s.home_team_id
 from public.launch_schedule_matches s
 join private.launch_match_standalone_potluck g on g.match_id=s.id and g.home_team_id=s.home_team_id
 join public.launch_profiles p on p.user_id=auth.uid() and p.status='Approved' and p.account_deleted_at is null
 where s.id=target_match_id and s.status in ('Scheduled','Postponed','Rain Delay','Completed')
 and private.is_launch_match_published(s.id)
 and (p.role='Commissioner' or (p.role='Captain' and p.captain_team_id=s.home_team_id)
 or (p.role in ('Player','Captain') and exists(select 1 from public.launch_players pl join public.launch_season_roster_memberships m on m.player_id=pl.id
 where pl.id=p.player_id and pl.active and m.season_id=s.season_id and m.team_id=s.home_team_id and m.status='Active')));
$$;
revoke all on function private.standalone_potluck_read_actor(text) from public,anon,authenticated,service_role;

-- Publishing scores does not necessarily change launch_schedule_matches.status.
-- Both write RPCs use this actor after locking the fixture row.
create or replace function private.standalone_potluck_actor(target_match_id text)
returns table(profile_id text, player_id text, can_manage boolean, home_team_id text)
language sql stable security definer set search_path='' as $$
 select a.* from private.standalone_potluck_read_actor(target_match_id) a
 where exists(select 1 from public.launch_schedule_matches s where s.id=target_match_id
 and s.date is not null and s.status in ('Scheduled','Postponed','Rain Delay'))
 and not exists(select 1 from public.launch_match_results r where r.match_id=target_match_id and r.status='Published');
$$;


create or replace function private.get_standalone_potluck(target_match_id text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare actor record; own_response jsonb; menu_rows jsonb; match_details jsonb; needs jsonb;
begin
 select * into actor from private.standalone_potluck_read_actor(target_match_id);
 if actor.profile_id is null then return null; end if;
 if actor.player_id is not null then
  select jsonb_build_object('status',coalesce(a.status,'Unconfirmed'),'category',coalesce(p.category,''),'items',coalesce(p.items,'[]'::jsonb))
  into own_response from (select 1) d
  left join public.launch_match_attendance a on a.match_id=target_match_id and a.player_id=actor.player_id and a.team_id=actor.home_team_id
  left join private.launch_match_potluck p on p.match_id=a.match_id and p.player_id=a.player_id and p.team_id=a.team_id and a.status='Playing';
 end if;
 with responses as (
  select a.player_id,pl.name as player_name,p.category,coalesce(p.items,'[]'::jsonb) as items
  from public.launch_match_attendance a
  join public.launch_schedule_matches s on s.id=a.match_id
  join public.launch_players pl on pl.id=a.player_id and pl.active
  left join private.launch_match_potluck p on p.match_id=a.match_id and p.player_id=a.player_id and p.team_id=a.team_id
  where a.match_id=target_match_id and a.team_id=actor.home_team_id and a.status='Playing'
  and exists(select 1 from public.launch_season_roster_memberships m where m.season_id=s.season_id and m.team_id=a.team_id and m.player_id=a.player_id and m.status='Active')
 ), visible as (
  select * from responses where actor.can_manage or category not in ('none')
  union all select 'anonymous-none-'||n,'','none','[]'::jsonb from generate_series(1,(select count(*)::integer from responses where category='none')) n where not actor.can_manage
  union all select 'anonymous-unanswered-'||n,'',null,'[]'::jsonb from generate_series(1,(select count(*)::integer from responses where category is null)) n where not actor.can_manage
 )
 select coalesce(jsonb_agg(jsonb_build_object('playerId',player_id,'playerName',player_name,'category',category,'items',items)),'[]'::jsonb) into menu_rows from visible;
 select jsonb_build_object('teamName',h.name,'awayName',v.name,'homeTeamId',h.id,'date',s.date,'publicSlug',s.public_slug,'readOnly',(s.status='Completed' or s.date is null or exists(select 1 from public.launch_match_results final where final.match_id=s.id and final.status='Published')),'course',c.name,'round',r.number)
 into match_details from public.launch_schedule_matches s join public.launch_teams h on h.id=s.home_team_id join public.launch_teams v on v.id=s.away_team_id join public.launch_rounds r on r.id=s.round_id left join public.launch_courses c on c.id=s.course_id where s.id=target_match_id;
 select n.needs into needs from private.launch_match_potluck_needs n where n.match_id=target_match_id;
 return match_details||jsonb_build_object('playerId',actor.player_id,'canManage',actor.can_manage,'personal',own_response,'attendanceOpen',(
  not coalesce((match_details->>'readOnly')::boolean,true)
  and actor.player_id is not null
  and private.is_launch_player_attendance_open(target_match_id)
  and private.is_launch_active_player_for_team(actor.player_id,actor.home_team_id)
  and not exists(select 1 from public.launch_match_attendance a where a.match_id=target_match_id and a.player_id=actor.player_id and a.team_id<>actor.home_team_id)
 ),'menu',menu_rows,'needs',coalesce(needs,'[]'::jsonb),'attendanceCounts',public.get_match_attendance_counts(target_match_id)->'teams');
end $$;

commit;
