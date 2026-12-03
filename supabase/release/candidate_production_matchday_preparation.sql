-- Production compatibility candidate. Derived from the two tested staging preparation migrations.
-- Keep existing production deadline functions, their grants and legacy roster machinery.
-- Keep the legacy allowlist empty; do not enable a pilot or a league-wide release.
-- All tables, restrictive policies, functions and final grants are installed atomically.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';
do $$
begin
  if pg_catalog.md5(pg_catalog.pg_get_functiondef('private.launch_player_attendance_lock_at(date)'::regprocedure)) <> '8bafce5d04a4ced3418ce0c5a97d5b8b'
     or pg_catalog.md5(pg_catalog.pg_get_functiondef('private.launch_match_lock_at(date)'::regprocedure)) <> '9a7ee11833fe4264cfcd0d30a19b6765'
     or pg_catalog.md5(pg_catalog.pg_get_functiondef('private.is_launch_player_attendance_open_at(text,timestamptz)'::regprocedure)) <> '8c1995b5eff6150a0a3cfb45d31fd89c' then
    raise exception 'Production deadline definitions have changed; review before installation.';
  end if;
end;
$$;

create table private.launch_preparation_pilot_teams (
  team_id text primary key references public.launch_teams(id) on delete cascade
);
alter table private.launch_preparation_pilot_teams enable row level security;
revoke all on private.launch_preparation_pilot_teams from public, anon, authenticated;

create table private.launch_match_potluck (
  match_id text not null,
  player_id text not null,
  team_id text not null references public.launch_teams(id),
  category text not null check (category in ('main','side','drink','dessert','supplies','none')),
  item text not null,
  updated_by text not null references public.launch_profiles(id),
  updated_at timestamptz not null default now(),
  primary key (match_id, player_id),
  foreign key (match_id, player_id) references public.launch_match_attendance(match_id, player_id) on delete cascade,
  check ((category = 'none' and item = '') or
    (category <> 'none' and char_length(btrim(item)) between 1 and 120))
);
alter table private.launch_match_potluck enable row level security;
revoke all on private.launch_match_potluck from public, anon, authenticated;
create index launch_match_potluck_team_idx on private.launch_match_potluck(match_id,team_id);

create function private.clear_potluck_when_not_playing()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'Playing' or new.team_id is distinct from old.team_id then
    delete from private.launch_match_potluck p
      where p.match_id = new.match_id and p.player_id = new.player_id;
  end if;
  return new;
end;
$$;
revoke all on function private.clear_potluck_when_not_playing() from public, anon, authenticated;
create trigger clear_potluck_when_not_playing
after update of status, team_id on public.launch_match_attendance
for each row execute function private.clear_potluck_when_not_playing();

-- Shared authorization for reading/saving one's response. Identity is always
-- derived from the authenticated profile and active match-season membership.
create function private.match_preparation_actor(target_match_id text)
returns table(profile_id text, player_id text, team_id text, is_home boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.player_id, m.team_id, m.team_id = s.home_team_id
  from public.launch_profiles p
  join public.launch_players pl on pl.id = p.player_id and pl.active
  join public.launch_schedule_matches s on s.id = target_match_id
  join public.launch_season_roster_memberships m on m.season_id = s.season_id
    and m.player_id = p.player_id and m.status = 'Active'
    and m.team_id in (s.home_team_id, s.away_team_id)
  join private.launch_preparation_pilot_teams pilot on pilot.team_id = m.team_id
  where p.user_id = auth.uid() and p.status = 'Approved'
    and p.account_deleted_at is null and p.role in ('Player','Captain','Commissioner')
    and private.is_launch_match_published(s.id);
$$;
revoke all on function private.match_preparation_actor(text) from public, anon, authenticated;

create function public.save_own_matchday_preparation(
  target_match_id text, p_status text, p_singles boolean, p_doubles boolean,
  p_category text, p_item text, p_menu_only boolean
) returns void language plpgsql security definer set search_path = '' as $$
declare
  actor record;
  match_row record;
  attendance_row record;
  item_value text := btrim(coalesce(p_item,''));
begin
  if auth.uid() is null then raise exception 'Sign in required.' using errcode='42501'; end if;
  select id, status, date, home_team_id into match_row
    from public.launch_schedule_matches where id = target_match_id for update;
  select * into actor from private.match_preparation_actor(target_match_id);
  if actor.profile_id is null or match_row.id is null or match_row.date is null
    or match_row.status not in ('Scheduled','Postponed','Rain Delay') then
    raise exception 'Matchday preparation is not available.' using errcode='42501';
  end if;
  select a.status, a.team_id into attendance_row from public.launch_match_attendance a
    where a.match_id = target_match_id and a.player_id = actor.player_id for update;
  if attendance_row.team_id is not null and attendance_row.team_id <> actor.team_id then
    raise exception 'Attendance belongs to another team.' using errcode='42501';
  end if;
  if p_menu_only is null or p_status is null or p_status not in ('Playing','NotPlaying') then
    raise exception 'Choose Yes or No.' using errcode='22023';
  end if;
  if p_menu_only then
    if not actor.is_home or attendance_row.status is distinct from 'Playing' or p_status <> 'Playing' then
      raise exception 'Potluck editing requires attending the home match.' using errcode='42501';
    end if;
  else
    if not private.is_launch_player_attendance_open_at(target_match_id, clock_timestamp()) then
      raise exception 'Player responses closed Friday at noon.' using errcode='42501';
    end if;
    if p_status = 'Playing' and (p_singles is null or p_doubles is null or not (p_singles or p_doubles)) then
      raise exception 'Select at least one round.' using errcode='22023';
    end if;
  end if;
  if actor.is_home and p_status = 'Playing' then
    if p_category is null or p_category not in ('main','side','drink','dessert','supplies','none')
      or (p_category <> 'none' and char_length(item_value) not between 1 and 120) then
      raise exception 'Choose a valid contribution or None.' using errcode='22023';
    end if;
    if p_category = 'none' then item_value := ''; end if;
  elsif coalesce(p_category,'') <> '' or item_value <> '' then
    raise exception 'Potluck is only for attending home players.' using errcode='22023';
  end if;
  if not p_menu_only then
    -- Do not touch unchanged attendance (potluck edits must not reset roster confirmation).
    if attendance_row.status is distinct from p_status then
      insert into public.launch_match_attendance(match_id,team_id,player_id,status,updated_by)
        values(target_match_id,actor.team_id,actor.player_id,p_status,actor.profile_id)
      on conflict (match_id,player_id) do update set status=excluded.status,
        updated_by=excluded.updated_by, updated_at=now();
    end if;
    if p_status = 'Playing' and p_singles <> p_doubles then
      insert into public.launch_match_round_availability(match_id,team_id,player_id,singles_available,doubles_available,updated_by)
        values(target_match_id,actor.team_id,actor.player_id,p_singles,p_doubles,actor.profile_id)
      on conflict (match_id,player_id) do update set singles_available=excluded.singles_available,
        doubles_available=excluded.doubles_available,updated_by=excluded.updated_by,updated_at=now();
    else
      delete from public.launch_match_round_availability where match_id=target_match_id and player_id=actor.player_id;
    end if;
  end if;
  if actor.is_home and p_status = 'Playing' then
    insert into private.launch_match_potluck(match_id,player_id,team_id,category,item,updated_by)
      values(target_match_id,actor.player_id,actor.team_id,p_category,item_value,actor.profile_id)
    on conflict (match_id,player_id) do update set category=excluded.category,item=excluded.item,
      updated_by=excluded.updated_by,updated_at=now();
  else
    delete from private.launch_match_potluck where match_id=target_match_id and player_id=actor.player_id;
  end if;
end;
$$;
revoke all on function public.save_own_matchday_preparation(text,text,boolean,boolean,text,text,boolean) from public, anon, authenticated;
grant execute on function public.save_own_matchday_preparation(text,text,boolean,boolean,text,text,boolean) to authenticated;

-- Read endpoint: no raw table access, no opposing-team details, no names of
-- noncontributors/unanswered attendees unless the viewer manages the home team.
create function public.get_matchday_preparation(target_match_id text)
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
    select 1 from private.launch_preparation_pilot_teams t where t.team_id=match_row.home_team_id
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
revoke all on function public.get_matchday_preparation(text) from public, anon, authenticated;
grant execute on function public.get_matchday_preparation(text) to authenticated;

-- Protect individual attendance for both sides of a pilot match. Outside the
-- pilot the existing behavior is unchanged. Public totals have a separate RPC.
create function private.is_preparation_pilot_team(target_team_id text)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from private.launch_preparation_pilot_teams p where p.team_id=target_team_id);
$$;
revoke all on function private.is_preparation_pilot_team(text) from public,anon,authenticated;
grant execute on function private.is_preparation_pilot_team(text) to authenticated;

create function private.is_preparation_pilot_match(target_match_id text)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.launch_schedule_matches s
    join private.launch_preparation_pilot_teams p on p.team_id in(s.home_team_id,s.away_team_id)
    where s.id=target_match_id);
$$;
revoke all on function private.is_preparation_pilot_match(text) from public,anon,authenticated;
grant execute on function private.is_preparation_pilot_match(text) to anon,authenticated;

create policy "pilot attendance privacy anonymous" on public.launch_match_attendance
as restrictive for select to anon using (not private.is_preparation_pilot_match(match_id));
create policy "pilot attendance privacy authenticated" on public.launch_match_attendance
as restrictive for select to authenticated using (
  not private.is_preparation_pilot_match(match_id)
  or private.is_launch_player(player_id)
  or private.is_launch_captain_for_team(team_id)
  or private.is_launch_commissioner()
);
-- A pilot player's old direct Yes/No endpoint must not bypass round/potluck
-- validation. Existing captain/commissioner management permissions are unchanged.
create policy "pilot attendance insert via preparation" on public.launch_match_attendance
as restrictive for insert to authenticated with check (
  not private.is_preparation_pilot_team(team_id)
  or private.is_launch_captain_for_team(team_id) or private.is_launch_commissioner()
);
create policy "pilot attendance update via preparation" on public.launch_match_attendance
as restrictive for update to authenticated using (
  not private.is_preparation_pilot_team(team_id)
  or private.is_launch_captain_for_team(team_id) or private.is_launch_commissioner()
) with check (
  not private.is_preparation_pilot_team(team_id)
  or private.is_launch_captain_for_team(team_id) or private.is_launch_commissioner()
);
create policy "pilot attendance delete via preparation" on public.launch_match_attendance
as restrictive for delete to authenticated using (
  not private.is_preparation_pilot_team(team_id)
  or private.is_launch_captain_for_team(team_id) or private.is_launch_commissioner()
);

create function public.get_match_attendance_counts(target_match_id text)
returns jsonb language sql stable security definer set search_path='' as $$
  with match_row as (
    select s.id,s.season_id,s.home_team_id,s.away_team_id
    from public.launch_schedule_matches s where s.id=target_match_id and private.is_launch_match_published(s.id)
  ), teams as (
    select home_team_id as team_id from match_row
    union select away_team_id from match_row
  ), eligible as (
    select m.team_id,m.player_id from match_row s
      join public.launch_season_roster_memberships m on m.season_id=s.season_id
      join public.launch_players p on p.id=m.player_id and p.active
      where m.status='Active' and m.team_id in(s.home_team_id,s.away_team_id)
    union
    select l.borrowing_team_id,l.player_id from match_row s
      join public.launch_match_roster_loans l on l.match_id=s.id and l.removed_at is null
      join public.launch_players p on p.id=l.player_id and p.active
      where l.borrowing_team_id in(s.home_team_id,s.away_team_id)
  ), totals as (
    select t.team_id,
      count(e.player_id) filter(where a.status='Playing') as yes,
      count(e.player_id) filter(where a.status='NotPlaying') as no,
      count(e.player_id) filter(where a.status is null) as unknown
    from teams t left join eligible e on e.team_id=t.team_id
    left join public.launch_match_attendance a on a.match_id=target_match_id and a.team_id=e.team_id and a.player_id=e.player_id
    where t.team_id is not null group by t.team_id
  )
  select case when exists(select 1 from match_row) then jsonb_build_object(
    'privateAttendance',private.is_preparation_pilot_match(target_match_id),
    'teams',coalesce((select jsonb_agg(jsonb_build_object('teamId',team_id,'yes',yes,'no',no,'unknown',unknown)) from totals),'[]'::jsonb)
  ) else null end;
$$;
revoke all on function public.get_match_attendance_counts(text) from public,anon,authenticated;
grant execute on function public.get_match_attendance_counts(text) to anon,authenticated;

-- Narrow exception for the explicitly approved two-team locked worksheet:
-- participating captains/commissioners can retrieve recorded Not Coming IDs,
-- only after the official roster lock and both roster manifests exist.
create function public.get_locked_match_roster_absences(target_match_id text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare m record;
begin
  select s.id,s.date,s.home_team_id,s.away_team_id into m
    from public.launch_schedule_matches s where s.id=target_match_id;
  if auth.uid() is null or m.id is null or m.date is null
    or not private.is_launch_match_published(target_match_id)
    or now()<private.launch_match_lock_at(m.date)
    or not exists(select 1 from public.launch_profiles p where p.user_id=auth.uid()
      and p.status='Approved' and p.account_deleted_at is null and
      (p.role='Commissioner' or (p.role='Captain' and p.captain_team_id in(m.home_team_id,m.away_team_id))))
    or (select count(*) from public.launch_match_roster_snapshots r where r.match_id=target_match_id
      and r.team_id in(m.home_team_id,m.away_team_id))<>2 then
    raise exception 'Locked roster worksheet is not available.' using errcode='42501';
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('team_id',a.team_id,'player_id',a.player_id))
    from public.launch_match_attendance a where a.match_id=target_match_id
      and a.team_id in(m.home_team_id,m.away_team_id) and a.status='NotPlaying'
      and not exists(select 1 from public.launch_match_roster_snapshot_players p
        where p.match_id=a.match_id and p.player_id=a.player_id)),'[]'::jsonb);
end;
$$;
revoke all on function public.get_locked_match_roster_absences(text) from public,anon,authenticated;
grant execute on function public.get_locked_match_roster_absences(text) to authenticated;


alter function public.save_own_matchday_preparation(text,text,boolean,boolean,text,text,boolean) set schema private;
revoke all on function private.save_own_matchday_preparation(text,text,boolean,boolean,text,text,boolean) from public,anon,authenticated;
grant execute on function private.save_own_matchday_preparation(text,text,boolean,boolean,text,text,boolean) to authenticated;

create function public.save_own_matchday_preparation(target_match_id text,p_status text,p_singles boolean,p_doubles boolean,p_category text,p_item text,p_menu_only boolean)
returns void language sql volatile security invoker set search_path=''
return private.save_own_matchday_preparation(target_match_id,p_status,p_singles,p_doubles,p_category,p_item,p_menu_only);
revoke all on function public.save_own_matchday_preparation(text,text,boolean,boolean,text,text,boolean) from public,anon,authenticated;
grant execute on function public.save_own_matchday_preparation(text,text,boolean,boolean,text,text,boolean) to authenticated;

alter function public.get_matchday_preparation(text) set schema private;
revoke all on function private.get_matchday_preparation(text) from public,anon,authenticated;
grant execute on function private.get_matchday_preparation(text) to authenticated;

create function public.get_matchday_preparation(target_match_id text)
returns jsonb language sql stable security invoker set search_path=''
return private.get_matchday_preparation(target_match_id);
revoke all on function public.get_matchday_preparation(text) from public,anon,authenticated;
grant execute on function public.get_matchday_preparation(text) to authenticated;

alter function public.get_locked_match_roster_absences(text) set schema private;
revoke all on function private.get_locked_match_roster_absences(text) from public,anon,authenticated;
grant execute on function private.get_locked_match_roster_absences(text) to authenticated;

create function public.get_locked_match_roster_absences(target_match_id text)
returns jsonb language sql stable security invoker set search_path=''
return private.get_locked_match_roster_absences(target_match_id);
revoke all on function public.get_locked_match_roster_absences(text) from public,anon,authenticated;
grant execute on function public.get_locked_match_roster_absences(text) to authenticated;

alter function public.get_match_attendance_counts(text) set schema private;
revoke all on function private.get_match_attendance_counts(text) from public,anon,authenticated;
grant execute on function private.get_match_attendance_counts(text) to anon,authenticated;

create function public.get_match_attendance_counts(target_match_id text)
returns jsonb language sql stable security invoker set search_path=''
return private.get_match_attendance_counts(target_match_id);
revoke all on function public.get_match_attendance_counts(text) from public,anon,authenticated;
grant execute on function public.get_match_attendance_counts(text) to anon,authenticated;

create index launch_match_potluck_team_fk_idx on private.launch_match_potluck(team_id);
create index launch_match_potluck_updated_by_idx on private.launch_match_potluck(updated_by);


-- Stop before commit if the preparation gate was unexpectedly populated.
do $$
begin
  if exists(select 1 from private.launch_preparation_pilot_teams) then
    raise exception 'Preparation access must remain disabled.';
  end if;
end;
$$;
commit;
