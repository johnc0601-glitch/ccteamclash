-- Production league-wide preparation and Clubhouse release gate only.
-- Notification queue, preference and subscription behavior are deliberately untouched.
-- No pilot activation and no release singleton insertion.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
do $$
begin
 if exists(select 1 from private.launch_preparation_pilot_teams) then
  raise exception 'Unexpected enabled preparation teams; review before installation.';
 end if;
end;
$$;
create table private.launch_app_release(singleton boolean primary key default true check(singleton));
alter table private.launch_app_release enable row level security;
revoke all on private.launch_app_release from public,anon,authenticated;
create view private.launch_enabled_app_teams with (security_invoker=true) as
 select team_id from private.launch_preparation_pilot_teams
 union
 select st.team_id from public.launch_season_teams st
 join public.launch_seasons s on s.id=st.season_id and s.active and s.published and not s.archived
 where exists(select 1 from private.launch_app_release);
revoke all on private.launch_enabled_app_teams from public,anon,authenticated;
create or replace function private.match_preparation_actor(target_match_id text)
returns table(profile_id text, player_id text, team_id text, is_home boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.player_id, m.team_id, m.team_id = s.home_team_id
  from public.launch_profiles p
  join public.launch_players pl on pl.id = p.player_id and pl.active
  join public.launch_schedule_matches s on s.id = target_match_id
  join public.launch_season_roster_memberships m on m.season_id = s.season_id
    and m.player_id = p.player_id and m.status = 'Active'
    and m.team_id in (s.home_team_id, s.away_team_id)
  join private.launch_enabled_app_teams pilot on pilot.team_id = m.team_id
  where p.user_id = auth.uid() and p.status = 'Approved'
    and p.account_deleted_at is null and p.role in ('Player','Captain','Commissioner')
    and private.is_launch_match_published(s.id);
$$;

create or replace function private.get_matchday_preparation(target_match_id text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  actor record;
  match_row record;
  own_response jsonb;
  menu_rows jsonb;
  can_manage boolean;
begin
  if auth.uid() is null then return null; end if;
  select s.id,s.date,s.status,s.season_id,s.home_team_id into match_row
    from public.launch_schedule_matches s where s.id = target_match_id;
  if match_row.id is null or match_row.date is null or
     match_row.status not in ('Scheduled','Postponed','Rain Delay') or
     not private.is_launch_match_published(target_match_id) then return null; end if;
  select * into actor from private.match_preparation_actor(target_match_id);
  if actor.profile_id is not null then
    select jsonb_build_object(
      'status',coalesce(a.status,'Unconfirmed'),
      'singlesAvailable',case when a.status='Playing' then coalesce(r.singles_available,true) else false end,
      'doublesAvailable',case when a.status='Playing' then coalesce(r.doubles_available,true) else false end,
      'category',coalesce(p.category,''),'item',coalesce(p.item,'')
    ) into own_response
    from (select 1) dummy
    left join public.launch_match_attendance a on a.match_id=target_match_id
      and a.player_id=actor.player_id and a.team_id=actor.team_id
    left join public.launch_match_round_availability r on r.match_id=a.match_id and r.player_id=a.player_id and r.team_id=a.team_id
    left join private.launch_match_potluck p on p.match_id=a.match_id and p.player_id=a.player_id and p.team_id=a.team_id
      and actor.is_home and a.status='Playing';
  end if;
  select exists(select 1 from public.launch_profiles p where p.user_id=auth.uid()
    and p.status='Approved' and p.account_deleted_at is null and
    (p.role='Commissioner' or (p.role='Captain' and p.captain_team_id=match_row.home_team_id))) into can_manage;
  if (coalesce(actor.is_home,false) or can_manage) and exists(
    select 1 from private.launch_enabled_app_teams t where t.team_id=match_row.home_team_id
  ) then
    with responses as (
      select a.player_id,pl.name as player_name,p.category,coalesce(p.item,'') as item
      from public.launch_match_attendance a
      join public.launch_players pl on pl.id=a.player_id and pl.active
      left join private.launch_match_potluck p on p.match_id=a.match_id and p.player_id=a.player_id and p.team_id=a.team_id
      where a.match_id=target_match_id and a.team_id=match_row.home_team_id and a.status='Playing'
      and exists(select 1 from public.launch_season_roster_memberships m
        where m.season_id=match_row.season_id and m.team_id=a.team_id and m.player_id=a.player_id and m.status='Active')
    ), visible_rows as (
      select player_id,player_name,category,item from responses
      where can_manage or category not in ('none')
      union all
      select 'anonymous-none-'||n::text,'','none',''
      from generate_series(1,(select count(*)::integer from responses where category='none')) n
      where not can_manage
      union all
      select 'anonymous-unanswered-'||n::text,'',null,''
      from generate_series(1,(select count(*)::integer from responses where category is null)) n
      where not can_manage
    )
    select coalesce(jsonb_agg(jsonb_build_object('playerId',player_id,'playerName',player_name,'category',category,'item',item)),'[]'::jsonb)
    into menu_rows from visible_rows;
  end if;
  if own_response is null and menu_rows is null then return null; end if;
  return jsonb_build_object('personal',own_response,'teamId',actor.team_id,'homeTeamId',match_row.home_team_id,'isHome',coalesce(actor.is_home,false),
    'attendanceOpen',private.is_launch_player_attendance_open(target_match_id),
    'canManage',can_manage,'menu',menu_rows);
end;
$$;

create or replace function private.is_preparation_pilot_team(target_team_id text)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from private.launch_enabled_app_teams p where p.team_id=target_team_id);
$$;

create or replace function private.is_preparation_pilot_match(target_match_id text)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.launch_schedule_matches s
    join private.launch_enabled_app_teams p on p.team_id in(s.home_team_id,s.away_team_id)
    where s.id=target_match_id);
$$;


create or replace function private.clubhouse_organization_actor(sid text,tid text)
returns table(profile_id text,player_id text,can_manage boolean,can_vote boolean)
language sql stable security definer set search_path='' as $$
 select p.id,p.player_id,
   own.member and (p.role='Commissioner' or (p.role='Captain' and p.captain_team_id=tid)),
   own.member
 from public.launch_profiles p
 cross join lateral (
  select exists(select 1 from public.launch_players pl
    join public.launch_season_roster_memberships m on m.player_id=pl.id
    where pl.id=p.player_id and pl.active and m.season_id=sid and m.team_id=tid and m.status='Active') as member
 ) own
 where p.user_id=auth.uid() and p.status='Approved' and p.account_deleted_at is null
   and p.role in ('Player','Captain','Commissioner')
   and (own.member or p.role='Commissioner')
   and exists(select 1 from public.launch_seasons s where s.id=sid and s.active and s.published and not s.archived)
   and exists(select 1 from public.launch_season_teams st where st.season_id=sid and st.team_id=tid)
   and exists(select 1 from private.launch_enabled_app_teams t where t.team_id=tid)
 limit 1;
$$;


do $$
begin
 if exists(select 1 from private.launch_app_release) or exists(select 1 from private.launch_enabled_app_teams) then
  raise exception 'Release must remain disabled.';
 end if;
end;
$$;
commit;
