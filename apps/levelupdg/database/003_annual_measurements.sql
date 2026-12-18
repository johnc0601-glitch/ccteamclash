-- Dedicated Level Up database only; apply after 001 and 002.
begin;
create table public.levelup_annual_measurements (
 player_id uuid not null references public.levelup_players(id),
 year integer not null check(year between 2026 and 2100),
 distance_ft numeric(7,2) check(distance_ft>0 and distance_ft<=3000),
 forehand_mph numeric(5,2) check(forehand_mph>0 and forehand_mph<=150),
 backhand_mph numeric(5,2) check(backhand_mph>0 and backhand_mph<=150),
 updated_at timestamptz not null default now(),
 primary key(player_id,year),
 check(num_nonnulls(distance_ft,forehand_mph,backhand_mph)>0)
);
alter table public.levelup_annual_measurements enable row level security;
revoke all on public.levelup_annual_measurements from public,anon,authenticated;
grant select,insert on public.levelup_annual_measurements to authenticated;
grant update(distance_ft,forehand_mph,backhand_mph,updated_at) on public.levelup_annual_measurements to authenticated;
create policy admin_read on public.levelup_annual_measurements for select to authenticated using (exists(select 1 from public.levelup_admins where user_id=(select auth.uid())));
create policy admin_insert on public.levelup_annual_measurements for insert to authenticated with check (exists(select 1 from public.levelup_admins where user_id=(select auth.uid())));
create policy admin_update on public.levelup_annual_measurements for update to authenticated using (exists(select 1 from public.levelup_admins where user_id=(select auth.uid()))) with check (exists(select 1 from public.levelup_admins where user_id=(select auth.uid())));
create function public.levelup_save_annual(p_player uuid,p_year integer,p_distance numeric,p_forehand numeric,p_backhand numeric)
returns void language sql security invoker set search_path=public as $$
 insert into levelup_annual_measurements(player_id,year,distance_ft,forehand_mph,backhand_mph)
 values(p_player,p_year,p_distance,p_forehand,p_backhand)
 on conflict(player_id,year) do update set
 distance_ft=coalesce(excluded.distance_ft,levelup_annual_measurements.distance_ft),
 forehand_mph=coalesce(excluded.forehand_mph,levelup_annual_measurements.forehand_mph),
 backhand_mph=coalesce(excluded.backhand_mph,levelup_annual_measurements.backhand_mph),
 updated_at=now();
$$;
revoke all on function public.levelup_save_annual(uuid,integer,numeric,numeric,numeric) from public,anon;
grant execute on function public.levelup_save_annual(uuid,integer,numeric,numeric,numeric) to authenticated;
-- Retain any legacy event-measurement table for reconciliation, but the application no longer writes to it.
revoke insert on public.levelup_measurements from authenticated;
commit;
