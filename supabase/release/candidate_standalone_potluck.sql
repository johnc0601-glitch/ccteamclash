-- Match-specific food-only opt-in. Existing attendance/roster gates are not changed.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
create table private.launch_match_standalone_potluck (
 match_id text primary key references public.launch_schedule_matches(id) on delete cascade,
 home_team_id text not null references public.launch_teams(id),
 enabled_at timestamptz not null default now()
);
alter table private.launch_match_standalone_potluck enable row level security;
revoke all on private.launch_match_standalone_potluck from public,anon,authenticated;

create function private.standalone_potluck_actor(target_match_id text)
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
 where s.id=target_match_id and s.date is not null and s.status in ('Scheduled','Postponed','Rain Delay')
 and private.is_launch_match_published(s.id)
 and (p.role='Commissioner' or (p.role='Captain' and p.captain_team_id=s.home_team_id)
 or (p.role in ('Player','Captain') and exists(select 1 from public.launch_players pl join public.launch_season_roster_memberships m on m.player_id=pl.id
 where pl.id=p.player_id and pl.active and m.season_id=s.season_id and m.team_id=s.home_team_id and m.status='Active')));
$$;
revoke all on function private.standalone_potluck_actor(text) from public,anon,authenticated;

create function private.get_standalone_potluck(target_match_id text) returns jsonb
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
 return match_details||jsonb_build_object('playerId',actor.player_id,'canManage',actor.can_manage,'personal',own_response,'menu',menu_rows,'needs',coalesce(needs,'[]'::jsonb),'attendanceCounts',public.get_match_attendance_counts(target_match_id)->'teams');
end $$;

create function private.save_standalone_potluck_contribution(target_match_id text,target_player_id text,p_response text,p_items jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare actor record; target_team text; normalized_items jsonb; first_item jsonb;
begin
 perform 1 from public.launch_schedule_matches s where s.id=target_match_id for update;
 select * into actor from private.standalone_potluck_actor(target_match_id);
 if actor.profile_id is null or (not actor.can_manage and (actor.player_id is distinct from target_player_id or p_response='unanswered')) then raise exception 'Potluck unavailable' using errcode='42501'; end if;
 select a.team_id into target_team from public.launch_match_attendance a
 join public.launch_schedule_matches s on s.id=a.match_id and s.home_team_id=a.team_id
 join public.launch_players pl on pl.id=a.player_id and pl.active
 where a.match_id=target_match_id and a.player_id=target_player_id and a.status='Playing'
 and exists(select 1 from public.launch_season_roster_memberships m where m.season_id=s.season_id and m.team_id=a.team_id and m.player_id=a.player_id and m.status='Active')
 for update of a;
 if target_team is null then raise exception 'Only active attending home players can be edited' using errcode='42501'; end if;
 normalized_items:=private.validate_potluck_items(p_items); first_item:=normalized_items->0;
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

create function private.save_standalone_potluck_needs(target_match_id text,p_needs jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare actor record; need jsonb; normalized jsonb:='[]'::jsonb;
begin
 perform 1 from public.launch_schedule_matches s where s.id=target_match_id for update;
 select * into actor from private.standalone_potluck_actor(target_match_id);
 if actor.profile_id is null or not actor.can_manage then raise exception 'Host captain or commissioner required' using errcode='42501'; end if;
 if p_needs is null or jsonb_typeof(p_needs)<>'array' then raise exception 'Invalid needs' using errcode='22023'; end if;
 if jsonb_array_length(p_needs)>20 then raise exception 'Maximum 20 needs' using errcode='22023'; end if;
 for need in select * from jsonb_array_elements(p_needs) loop
  if jsonb_typeof(need)<>'string' or char_length(btrim(need#>>'{}')) not between 1 and 120 then raise exception 'Invalid need' using errcode='22023'; end if;
  normalized:=normalized||jsonb_build_array(btrim(need#>>'{}'));
 end loop;
 insert into private.launch_match_potluck_needs(match_id,needs,updated_by) values(target_match_id,normalized,actor.profile_id)
 on conflict(match_id) do update set needs=excluded.needs,updated_by=excluded.updated_by,updated_at=now();
end $$;

revoke all on function private.get_standalone_potluck(text),private.save_standalone_potluck_contribution(text,text,text,jsonb),private.save_standalone_potluck_needs(text,jsonb) from public,anon,authenticated;
grant execute on function private.get_standalone_potluck(text),private.save_standalone_potluck_contribution(text,text,text,jsonb),private.save_standalone_potluck_needs(text,jsonb) to authenticated;
create function public.get_standalone_potluck(target_match_id text) returns jsonb language sql stable security invoker set search_path='' as $$ select private.get_standalone_potluck(target_match_id) $$;
create function public.save_standalone_potluck_contribution(target_match_id text,target_player_id text,p_response text,p_items jsonb) returns void language sql security invoker set search_path='' as $$ select private.save_standalone_potluck_contribution(target_match_id,target_player_id,p_response,p_items) $$;
create function public.save_standalone_potluck_needs(target_match_id text,p_needs jsonb) returns void language sql security invoker set search_path='' as $$ select private.save_standalone_potluck_needs(target_match_id,p_needs) $$;
revoke all on function public.get_standalone_potluck(text),public.save_standalone_potluck_contribution(text,text,text,jsonb),public.save_standalone_potluck_needs(text,jsonb) from public,anon,authenticated;
grant execute on function public.get_standalone_potluck(text),public.save_standalone_potluck_contribution(text,text,text,jsonb),public.save_standalone_potluck_needs(text,jsonb) to authenticated;
commit;
