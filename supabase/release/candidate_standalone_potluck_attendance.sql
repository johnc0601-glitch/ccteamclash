-- Standalone potluck: self-service responses confirm attendance atomically before the existing deadline.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
create or replace function private.get_standalone_potluck(target_match_id text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare actor record; own_response jsonb; menu_rows jsonb; match_details jsonb; needs jsonb;
begin
 select * into actor from private.standalone_potluck_actor(target_match_id);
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
 select jsonb_build_object('teamName',h.name,'awayName',v.name,'homeTeamId',h.id,'date',s.date,'course',c.name,'round',r.number)
 into match_details from public.launch_schedule_matches s join public.launch_teams h on h.id=s.home_team_id join public.launch_teams v on v.id=s.away_team_id join public.launch_rounds r on r.id=s.round_id left join public.launch_courses c on c.id=s.course_id where s.id=target_match_id;
 select n.needs into needs from private.launch_match_potluck_needs n where n.match_id=target_match_id;
 return match_details||jsonb_build_object('playerId',actor.player_id,'canManage',actor.can_manage,'personal',own_response,'attendanceOpen',(
  actor.player_id is not null
  and private.is_launch_player_attendance_open(target_match_id)
  and private.is_launch_active_player_for_team(actor.player_id,actor.home_team_id)
  and not exists(select 1 from public.launch_match_attendance a where a.match_id=target_match_id and a.player_id=actor.player_id and a.team_id<>actor.home_team_id)
 ),'menu',menu_rows,'needs',coalesce(needs,'[]'::jsonb),'attendanceCounts',public.get_match_attendance_counts(target_match_id)->'teams');
end $$;

create or replace function private.save_standalone_potluck_contribution(target_match_id text,target_player_id text,p_response text,p_items jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare actor record; target_team text; attendance_row record; normalized_items jsonb; first_item jsonb;
begin
 perform 1 from public.launch_schedule_matches s where s.id=target_match_id for update;
 select * into actor from private.standalone_potluck_actor(target_match_id);
 if actor.profile_id is null or (not actor.can_manage and (actor.player_id is distinct from target_player_id or p_response='unanswered')) then raise exception 'Potluck unavailable' using errcode='42501'; end if;
 -- Active home-season membership is mandatory, even if no attendance row exists yet.
 if not exists(select 1 from public.launch_schedule_matches s
  join public.launch_season_roster_memberships m on m.season_id=s.season_id and m.team_id=s.home_team_id
  join public.launch_players pl on pl.id=m.player_id and pl.active
  where s.id=target_match_id and m.player_id=target_player_id and m.status='Active') then
  raise exception 'Only active home players can be edited' using errcode='42501';
 end if;
 select a.team_id,a.status into attendance_row from public.launch_match_attendance a
 where a.match_id=target_match_id and a.player_id=target_player_id for update;
 if attendance_row.team_id is not null and attendance_row.team_id<>actor.home_team_id then
  raise exception 'Attendance belongs to another team' using errcode='42501';
 end if;
 target_team:=actor.home_team_id;
 normalized_items:=private.validate_potluck_items(p_items); first_item:=normalized_items->0;
 if attendance_row.status is distinct from 'Playing' then
  -- Only self-service food responses can confirm attendance; captain food edits never
  -- confirm another player's attendance. The existing Friday noon cutoff applies.
  if actor.player_id is distinct from target_player_id or p_response not in ('bringing','none')
     or p_response is null or not private.is_launch_active_player_for_team(target_player_id,target_team) then
   raise exception 'Only active attending home players can be edited' using errcode='42501';
  end if;
  if not private.is_launch_player_attendance_open_at(target_match_id,clock_timestamp()) then
   raise exception 'Player responses closed Friday at noon.' using errcode='42501';
  end if;
  -- Same transaction as the pledge; invalid responses or item writes roll back both.
  -- Existing Playing rows are never rewritten, including during a concurrent sign-up.
  insert into public.launch_match_attendance(match_id,team_id,player_id,status,updated_by)
  values(target_match_id,target_team,target_player_id,'Playing',actor.profile_id)
  on conflict(match_id,player_id) do update set status=excluded.status,updated_by=excluded.updated_by,updated_at=now()
   where launch_match_attendance.team_id=excluded.team_id and launch_match_attendance.status<>'Playing'
   and private.is_launch_player_attendance_open_at(target_match_id,clock_timestamp());
  if not exists(select 1 from public.launch_match_attendance a where a.match_id=target_match_id and a.player_id=target_player_id and a.team_id=target_team and a.status='Playing') then
   raise exception 'Attendance cannot be confirmed' using errcode='42501';
  end if;
 end if;
 if p_response='unanswered' and actor.can_manage and jsonb_array_length(normalized_items)=0 then
  delete from private.launch_match_potluck where match_id=target_match_id and player_id=target_player_id;
 elsif (p_response='none' and jsonb_array_length(normalized_items)=0) or (p_response='bringing' and jsonb_array_length(normalized_items)>0) then
  insert into private.launch_match_potluck(match_id,player_id,team_id,category,item,updated_by)
   values(target_match_id,target_player_id,target_team,coalesce(first_item->>'category','none'),coalesce(first_item->>'item',''),actor.profile_id)
   on conflict(match_id,player_id) do update set category=excluded.category,item=excluded.item,updated_by=excluded.updated_by,updated_at=now();
  update private.launch_match_potluck p set items=normalized_items where p.match_id=target_match_id and p.player_id=target_player_id and p.team_id=target_team;
 else raise exception 'Invalid response' using errcode='22023';
 end if;
end $$;

commit;
