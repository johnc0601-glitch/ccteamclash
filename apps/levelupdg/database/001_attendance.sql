-- Run ONLY in a separate Level Up Supabase project. Never apply to Team Clash.
-- Provision an adult administrator in Supabase Auth and insert their UUID in levelup_admins using SQL editor.
begin;
create table public.levelup_admins (user_id uuid primary key references auth.users(id) on delete cascade);
create table public.levelup_seasons (
 id uuid primary key default gen_random_uuid(), year integer not null check(year between 2026 and 2100),
 term text not null check(term in ('Spring','Fall')), unique(year,term)
);
create table public.levelup_events (
 id uuid primary key default gen_random_uuid(), season_id uuid not null references public.levelup_seasons(id),
 slot integer not null check(slot between 1 and 8), course text not null default '', event_date date,
 finalized boolean not null default false, unique(season_id,slot), unique(id,season_id)
);
create table public.levelup_players (
 id uuid primary key default gen_random_uuid(), display_name text not null check(length(trim(display_name)) between 1 and 120)
);
create table public.levelup_registrations (
 season_id uuid references public.levelup_seasons(id), player_id uuid references public.levelup_players(id),
 primary key(season_id,player_id)
);
create table public.levelup_attendance (
 season_id uuid not null, event_id uuid not null, player_id uuid not null, present boolean not null,
 updated_at timestamptz not null default now(), primary key(event_id,player_id),
 foreign key(event_id,season_id) references public.levelup_events(id,season_id),
 foreign key(season_id,player_id) references public.levelup_registrations(season_id,player_id)
);
create table public.levelup_measurements (
 id uuid primary key, season_id uuid not null, event_id uuid not null, player_id uuid not null,
 recorded_at timestamptz not null default now(),
 distance_ft numeric(7,2) check(distance_ft > 0 and distance_ft <= 3000),
 forehand_mph numeric(5,2) check(forehand_mph > 0 and forehand_mph <= 150),
 backhand_mph numeric(5,2) check(backhand_mph > 0 and backhand_mph <= 150),
 check(num_nonnulls(distance_ft,forehand_mph,backhand_mph)>0),
 foreign key(event_id,season_id) references public.levelup_events(id,season_id),
 foreign key(season_id,player_id) references public.levelup_registrations(season_id,player_id)
);
create index levelup_measurement_history on public.levelup_measurements(player_id,recorded_at,id);
-- Stable eight-event grid; no deleting or renumbering events via the application.
create function public.levelup_new_season(p_year integer,p_term text) returns uuid
language plpgsql security invoker set search_path=public as $$
declare sid uuid;
begin
 insert into levelup_seasons(year,term) values(p_year,p_term) returning id into sid;
 insert into levelup_events(season_id,slot) select sid,generate_series(1,8);
 return sid;
end $$;
revoke all on function public.levelup_new_season(integer,text) from public,anon;
grant execute on function public.levelup_new_season(integer,text) to authenticated;
-- Only the explicitly provisioned administrator can read or write records.
alter table public.levelup_admins enable row level security;
revoke all on public.levelup_admins from public,anon,authenticated;
grant select on public.levelup_admins to authenticated;
create policy own_membership on public.levelup_admins for select to authenticated using(user_id=(select auth.uid()));
do $$
declare t text;
begin
 foreach t in array array['levelup_seasons','levelup_events','levelup_players','levelup_registrations','levelup_attendance','levelup_measurements'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select,insert on public.%I to authenticated',t);
  execute format('create policy admin_read on public.%I for select to authenticated using (exists(select 1 from public.levelup_admins where user_id=(select auth.uid())))',t);
  execute format('create policy admin_insert on public.%I for insert to authenticated with check (exists(select 1 from public.levelup_admins where user_id=(select auth.uid())))',t);
 end loop;
end $$;
grant update(course,event_date,finalized) on public.levelup_events to authenticated;
grant update(present,updated_at) on public.levelup_attendance to authenticated;
create policy admin_event_update on public.levelup_events for update to authenticated using (exists(select 1 from public.levelup_admins where user_id=(select auth.uid()))) with check (exists(select 1 from public.levelup_admins where user_id=(select auth.uid())));
create policy admin_attendance_update on public.levelup_attendance for update to authenticated using (exists(select 1 from public.levelup_admins where user_id=(select auth.uid()))) with check (exists(select 1 from public.levelup_admins where user_id=(select auth.uid())));
-- Reject edits to finalized events, including concurrent writes.
create function public.levelup_require_open_event() returns trigger language plpgsql security invoker set search_path=public as $$
begin
 perform 1 from levelup_events where id=new.event_id and season_id=new.season_id and not finalized for share;
 if not found then raise exception 'Event is finalized or unavailable'; end if;
 return new;
end $$;
create trigger levelup_attendance_open before insert or update on public.levelup_attendance for each row execute function public.levelup_require_open_event();
create trigger levelup_measurement_open before insert on public.levelup_measurements for each row execute function public.levelup_require_open_event();
commit;
