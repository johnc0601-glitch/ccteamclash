-- Staged for an isolated test database. Do not apply to production.
begin;

create table public.launch_match_potluck (
  match_id text not null,
  team_id text not null references public.launch_teams(id),
  player_id text not null references public.launch_players(id),
  category text not null check (category in ('main','side','drink','dessert','supplies','none')),
  item text not null check ((category='none' and item='') or
    (category<>'none' and char_length(btrim(item)) between 1 and 120)),
  updated_at timestamptz not null default now(),
  primary key(match_id,player_id),
  foreign key(match_id,player_id) references public.launch_match_attendance(match_id,player_id) on delete cascade
);
alter table public.launch_match_potluck enable row level security;
revoke all on public.launch_match_potluck from public,anon,authenticated;
grant select,insert,update,delete on public.launch_match_potluck to service_role;

-- No public or player-callable privileged writes. The application authenticates
-- the session and passes its verified user ID; this transaction rechecks membership.
create function public.save_launch_match_preparation(
  actor_user_id uuid, target_match_id text, target_team_id text,
  response_status text, singles boolean, doubles boolean,
  food_category text, food_item text
) returns void language plpgsql security invoker set search_path='' as $$
declare
  m record;
  p record;
  current_status text;
  current_team text;
  before_cutoff boolean;
  home_match boolean;
begin
  select sm.* into m from public.launch_schedule_matches sm
    join public.launch_rounds rr on rr.id=sm.round_id
    join public.launch_schedules ss on ss.id=rr.schedule_id
    where sm.id=target_match_id and rr.published=true and ss.published=true
    for update of sm;
  if not found or m.date is null or m.status not in ('Scheduled','Postponed','Rain Delay') then
    raise exception 'Match not open' using errcode='42501';
  end if;
  select pr.id,pr.player_id into p from public.launch_profiles pr
    join public.launch_players pl on pl.id=pr.player_id and pl.active=true
    join public.launch_season_roster_memberships mem on mem.player_id=pl.id
      and mem.season_id=m.season_id and mem.team_id=target_team_id and mem.status='Active'
    where pr.user_id=actor_user_id and pr.status='Approved';
  if not found or target_team_id is null or
    (target_team_id is distinct from m.home_team_id and target_team_id is distinct from m.away_team_id) then
    raise exception 'Not authorized for match' using errcode='42501';
  end if;
  home_match := target_team_id=m.home_team_id;
  before_cutoff := clock_timestamp() <
    ((m.date::date - ((extract(dow from m.date::date)::integer-5+7)%7) + time '12:00') at time zone 'America/New_York');
  select a.status,a.team_id into current_status,current_team from public.launch_match_attendance a
    where a.match_id=target_match_id and a.player_id=p.player_id for update;
  if current_team is not null and current_team<>target_team_id then
    raise exception 'Attendance team mismatch' using errcode='42501';
  end if;
  if response_status is null or response_status not in ('Playing','NotPlaying') then
    raise exception 'Invalid attendance' using errcode='22023';
  end if;
  if not before_cutoff and
     (not home_match or current_status is distinct from 'Playing' or response_status<>'Playing') then
    raise exception 'Attendance is closed' using errcode='42501';
  end if;
  if before_cutoff and response_status='Playing' and
     (singles is null or doubles is null or not(singles or doubles)) then
    raise exception 'Select at least one round' using errcode='22023';
  end if;
  if home_match and response_status='Playing' and
    (food_category is null or food_category not in ('main','side','drink','dessert','supplies','none')
      or (food_category<>'none' and (food_item is null or char_length(btrim(food_item)) not between 1 and 120))) then
    raise exception 'Choose a contribution or None and enter the item' using errcode='22023';
  end if;
  if before_cutoff then
    insert into public.launch_match_attendance(match_id,team_id,player_id,status,updated_by)
      values(target_match_id,target_team_id,p.player_id,response_status,p.id)
      on conflict(match_id,player_id) do update set status=excluded.status,
        updated_by=excluded.updated_by,updated_at=now();
    if response_status='Playing' and singles<>doubles then
      insert into public.launch_match_round_availability(match_id,team_id,player_id,singles_available,doubles_available,updated_by)
        values(target_match_id,target_team_id,p.player_id,singles,doubles,p.id)
        on conflict(match_id,player_id) do update set singles_available=excluded.singles_available,
          doubles_available=excluded.doubles_available,updated_by=excluded.updated_by,updated_at=now();
    else
      delete from public.launch_match_round_availability a where a.match_id=target_match_id and a.player_id=p.player_id;
    end if;
  end if;
  if home_match and response_status='Playing' then
    insert into public.launch_match_potluck(match_id,team_id,player_id,category,item)
      values(target_match_id,target_team_id,p.player_id,food_category,case when food_category='none' then '' else btrim(food_item) end)
      on conflict(match_id,player_id) do update set category=excluded.category,item=excluded.item,updated_at=now();
  else
    delete from public.launch_match_potluck a where a.match_id=target_match_id and a.player_id=p.player_id;
  end if;
end;
$$;
revoke all on function public.save_launch_match_preparation(uuid,text,text,text,boolean,boolean,text,text) from public,anon,authenticated;
grant execute on function public.save_launch_match_preparation(uuid,text,text,text,boolean,boolean,text,text) to service_role;

-- Captain changes and legacy attendance paths must clear stale contributions.
create function private.clear_potluck_when_not_playing() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.status<>'Playing' or new.team_id is distinct from old.team_id then
    delete from public.launch_match_potluck a where a.match_id=new.match_id and a.player_id=new.player_id;
  end if;
  return new;
end;
$$;
revoke all on function private.clear_potluck_when_not_playing() from public,anon,authenticated;
create trigger clear_potluck_when_not_playing
  after update of status,team_id on public.launch_match_attendance
  for each row execute function private.clear_potluck_when_not_playing();
commit;
