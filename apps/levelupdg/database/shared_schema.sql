-- Shared project, isolated private schema. No changes to Clash tables or policies.
create schema levelup;
revoke all on schema levelup from public,anon,authenticated,service_role;
grant usage on schema levelup to authenticated;
create table levelup.levelup_admins (user_id uuid primary key references auth.users(id) on delete cascade);
create table levelup.levelup_seasons (
 id uuid primary key default gen_random_uuid(), year integer not null check(year between 2026 and 2100),
 term text not null check(term in ('Spring','Fall')), unique(year,term)
);
create table levelup.levelup_events (
 id uuid primary key default gen_random_uuid(), season_id uuid not null references levelup.levelup_seasons(id),
 slot integer not null check(slot between 1 and 8), course text not null default '', event_date date,
 finalized boolean not null default false, unique(season_id,slot), unique(id,season_id)
);
create table levelup.levelup_players (
 id uuid primary key default gen_random_uuid(), display_name text not null check(length(trim(display_name)) between 1 and 120)
);
create table levelup.levelup_registrations (
 season_id uuid references levelup.levelup_seasons(id), player_id uuid references levelup.levelup_players(id),
 primary key(season_id,player_id)
);
create table levelup.levelup_attendance (
 season_id uuid not null, event_id uuid not null, player_id uuid not null, present boolean not null,
 updated_at timestamptz not null default now(), primary key(event_id,player_id),
 foreign key(event_id,season_id) references levelup.levelup_events(id,season_id),
 foreign key(season_id,player_id) references levelup.levelup_registrations(season_id,player_id)
);
create table levelup.levelup_measurements (
 id uuid primary key, season_id uuid not null, event_id uuid not null, player_id uuid not null,
 recorded_at timestamptz not null default now(),
 distance_ft numeric(7,2) check(distance_ft > 0 and distance_ft <= 3000),
 forehand_mph numeric(5,2) check(forehand_mph > 0 and forehand_mph <= 150),
 backhand_mph numeric(5,2) check(backhand_mph > 0 and backhand_mph <= 150),
 check(num_nonnulls(distance_ft,forehand_mph,backhand_mph)>0),
 foreign key(event_id,season_id) references levelup.levelup_events(id,season_id),
 foreign key(season_id,player_id) references levelup.levelup_registrations(season_id,player_id)
);
create index levelup_measurement_history on levelup.levelup_measurements(player_id,recorded_at,id);
create function levelup.levelup_new_season(p_year integer,p_term text) returns uuid
language plpgsql security invoker set search_path=levelup,pg_catalog as $$
declare sid uuid;
begin
 insert into levelup_seasons(year,term) values(p_year,p_term) returning id into sid;
 insert into levelup_events(season_id,slot) select sid,generate_series(1,8);
 return sid;
end $$;
revoke all on function levelup.levelup_new_season(integer,text) from public,anon,service_role;
grant execute on function levelup.levelup_new_season(integer,text) to authenticated;
alter table levelup.levelup_admins enable row level security;
revoke all on levelup.levelup_admins from public,anon,authenticated,service_role;
grant select on levelup.levelup_admins to authenticated;
create policy own_membership on levelup.levelup_admins for select to authenticated using(user_id=(select auth.uid()));
do $$
declare t text;
begin
 foreach t in array array['levelup_seasons','levelup_events','levelup_players','levelup_registrations','levelup_attendance','levelup_measurements'] loop
  execute format('alter table levelup.%I enable row level security',t);
  execute format('revoke all on levelup.%I from public,anon,authenticated,service_role',t);
  execute format('grant select,insert on levelup.%I to authenticated',t);
  execute format('create policy admin_read on levelup.%I for select to authenticated using (exists(select 1 from levelup.levelup_admins where user_id=(select auth.uid())))',t);
  execute format('create policy admin_insert on levelup.%I for insert to authenticated with check (exists(select 1 from levelup.levelup_admins where user_id=(select auth.uid())))',t);
 end loop;
end $$;
grant update(course,event_date,finalized) on levelup.levelup_events to authenticated;
grant update(present,updated_at) on levelup.levelup_attendance to authenticated;
create policy admin_event_update on levelup.levelup_events for update to authenticated using (exists(select 1 from levelup.levelup_admins where user_id=(select auth.uid()))) with check (exists(select 1 from levelup.levelup_admins where user_id=(select auth.uid())));
create policy admin_attendance_update on levelup.levelup_attendance for update to authenticated using (exists(select 1 from levelup.levelup_admins where user_id=(select auth.uid()))) with check (exists(select 1 from levelup.levelup_admins where user_id=(select auth.uid())));
create function levelup.levelup_require_open_event() returns trigger language plpgsql security invoker set search_path=levelup,pg_catalog as $$
begin
 perform 1 from levelup_events where id=new.event_id and season_id=new.season_id and not finalized for share;
 if not found then raise exception 'Event is finalized or unavailable'; end if;
 return new;
end $$;
create trigger levelup_attendance_open before insert or update on levelup.levelup_attendance for each row execute function levelup.levelup_require_open_event();
create trigger levelup_measurement_open before insert on levelup.levelup_measurements for each row execute function levelup.levelup_require_open_event();

create function levelup.levelup_checkin(p_season uuid,p_event uuid,p_player uuid,p_present boolean)
returns void language sql security invoker set search_path=levelup,pg_catalog as $$
 insert into levelup_attendance(season_id,event_id,player_id,present)
 values(p_season,p_event,p_player,p_present)
 on conflict(event_id,player_id) do update set present=excluded.present,updated_at=now();
$$;
revoke all on function levelup.levelup_checkin(uuid,uuid,uuid,boolean) from public,anon,service_role;
grant execute on function levelup.levelup_checkin(uuid,uuid,uuid,boolean) to authenticated;
create function levelup.levelup_add_player(p_season uuid,p_name text) returns uuid
language plpgsql security invoker set search_path=levelup,pg_catalog as $$
declare pid uuid;
begin
 insert into levelup_players(display_name) values(trim(p_name)) returning id into pid;
 insert into levelup_registrations(season_id,player_id) values(p_season,pid);
 return pid;
end $$;
revoke all on function levelup.levelup_add_player(uuid,text) from public,anon,service_role;
grant execute on function levelup.levelup_add_player(uuid,text) to authenticated;

create table levelup.levelup_annual_measurements (
 player_id uuid not null references levelup.levelup_players(id),
 year integer not null check(year between 2026 and 2100),
 distance_ft numeric(7,2) check(distance_ft>0 and distance_ft<=3000),
 forehand_mph numeric(5,2) check(forehand_mph>0 and forehand_mph<=150),
 backhand_mph numeric(5,2) check(backhand_mph>0 and backhand_mph<=150),
 updated_at timestamptz not null default now(),
 primary key(player_id,year),
 check(num_nonnulls(distance_ft,forehand_mph,backhand_mph)>0)
);
alter table levelup.levelup_annual_measurements enable row level security;
revoke all on levelup.levelup_annual_measurements from public,anon,authenticated,service_role;
grant select,insert on levelup.levelup_annual_measurements to authenticated;
grant update(distance_ft,forehand_mph,backhand_mph,updated_at) on levelup.levelup_annual_measurements to authenticated;
create policy admin_read on levelup.levelup_annual_measurements for select to authenticated using (exists(select 1 from levelup.levelup_admins where user_id=(select auth.uid())));
create policy admin_insert on levelup.levelup_annual_measurements for insert to authenticated with check (exists(select 1 from levelup.levelup_admins where user_id=(select auth.uid())));
create policy admin_update on levelup.levelup_annual_measurements for update to authenticated using (exists(select 1 from levelup.levelup_admins where user_id=(select auth.uid()))) with check (exists(select 1 from levelup.levelup_admins where user_id=(select auth.uid())));
create function levelup.levelup_save_annual(p_player uuid,p_year integer,p_distance numeric,p_forehand numeric,p_backhand numeric)
returns void language sql security invoker set search_path=levelup,pg_catalog as $$
 insert into levelup_annual_measurements(player_id,year,distance_ft,forehand_mph,backhand_mph)
 values(p_player,p_year,p_distance,p_forehand,p_backhand)
 on conflict(player_id,year) do update set
 distance_ft=coalesce(excluded.distance_ft,levelup_annual_measurements.distance_ft),
 forehand_mph=coalesce(excluded.forehand_mph,levelup_annual_measurements.forehand_mph),
 backhand_mph=coalesce(excluded.backhand_mph,levelup_annual_measurements.backhand_mph),
 updated_at=now();
$$;
revoke all on function levelup.levelup_save_annual(uuid,integer,numeric,numeric,numeric) from public,anon,service_role;
grant execute on function levelup.levelup_save_annual(uuid,integer,numeric,numeric,numeric) to authenticated;
revoke insert on levelup.levelup_measurements from authenticated;


-- Store only editorial text and external album URLs, not photo binaries.
create table levelup.event_drafts (
 event_id uuid primary key references levelup.levelup_events(id),
 title text not null check(length(trim(title)) between 1 and 150),
 course text not null check(length(trim(course)) between 1 and 150),
 event_date date,
 recap text not null default '' check(length(recap)<=8000),
 album_url text not null default '' check(length(album_url)<=2000 and (album_url='' or album_url ~ '^https://(photos[.]google[.]com|photos[.]app[.]goo[.]gl)/')),
 updated_at timestamptz not null default now()
);
alter table levelup.event_drafts enable row level security;
revoke all on levelup.event_drafts from public,anon,authenticated,service_role;
grant select,insert,update on levelup.event_drafts to authenticated;
create policy admin_drafts on levelup.event_drafts for all to authenticated using (exists(select 1 from levelup.levelup_admins where user_id=(select auth.uid()))) with check (exists(select 1 from levelup.levelup_admins where user_id=(select auth.uid())));
-- Only narrow invoker functions are exposed through the existing public Data API.
create function public.levelup_office_is_admin() returns boolean language sql stable security invoker set search_path='' as $$
 select exists(select 1 from levelup.levelup_admins where user_id=(select auth.uid()))
$$;
create function public.levelup_office_load() returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
 if not public.levelup_office_is_admin() then raise exception 'Administrator access required' using errcode='42501'; end if;
 return jsonb_build_object(
 'seasons',coalesce((select jsonb_agg(to_jsonb(s) order by year,term) from levelup.levelup_seasons s),'[]'::jsonb),
 'events',coalesce((select jsonb_agg(to_jsonb(e) order by season_id,slot) from levelup.levelup_events e),'[]'::jsonb),
 'players',coalesce((select jsonb_agg(to_jsonb(p) order by display_name,id) from levelup.levelup_players p),'[]'::jsonb),
 'registrations',coalesce((select jsonb_agg(to_jsonb(r)) from levelup.levelup_registrations r),'[]'::jsonb),
 'attendance',coalesce((select jsonb_agg(to_jsonb(a)) from levelup.levelup_attendance a),'[]'::jsonb),
 'measurements',coalesce((select jsonb_agg(to_jsonb(m) order by year,player_id) from levelup.levelup_annual_measurements m),'[]'::jsonb),
 'drafts',coalesce((select jsonb_agg(to_jsonb(d)) from levelup.event_drafts d),'[]'::jsonb));
end $$;
create function public.levelup_office_write(c jsonb) returns void language plpgsql security invoker set search_path='' as $$
begin
 if not public.levelup_office_is_admin() then raise exception 'Administrator access required' using errcode='42501'; end if;
 case c->>'kind'
 when 'season' then perform levelup.levelup_new_season((c->>'year')::integer,c->>'term');
 when 'event' then update levelup.levelup_events set course=left(trim(c->>'course'),150),event_date=(c->>'event_date')::date where id=(c->>'event_id')::uuid;
 when 'finalize' then update levelup.levelup_events set finalized=(c->>'finalized')::boolean where id=(c->>'event_id')::uuid;
 when 'newPlayer' then perform levelup.levelup_add_player((c->>'season_id')::uuid,c->>'display_name');
 when 'enroll' then insert into levelup.levelup_registrations(season_id,player_id) values((c->>'season_id')::uuid,(c->>'player_id')::uuid);
 when 'checkin' then perform levelup.levelup_checkin((c->>'season_id')::uuid,(c->>'event_id')::uuid,(c->>'player_id')::uuid,(c->>'present')::boolean);
 when 'measure' then perform levelup.levelup_save_annual((c->>'player_id')::uuid,(c->>'year')::integer,(c->>'distance_ft')::numeric,(c->>'forehand_mph')::numeric,(c->>'backhand_mph')::numeric);
 when 'draft' then insert into levelup.event_drafts(event_id,title,course,event_date,recap,album_url) values((c->>'event_id')::uuid,trim(c->>'title'),trim(c->>'course'),(c->>'event_date')::date,coalesce(c->>'recap',''),coalesce(c->>'album_url','')) on conflict(event_id) do update set title=excluded.title,course=excluded.course,event_date=excluded.event_date,recap=excluded.recap,album_url=excluded.album_url,updated_at=now();
 else raise exception 'Unknown command';
 end case;
end $$;
revoke all on function public.levelup_office_is_admin(),public.levelup_office_load(),public.levelup_office_write(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.levelup_office_is_admin(),public.levelup_office_load(),public.levelup_office_write(jsonb) to authenticated;
-- Limit all private schema objects, including automatically granted defaults.
revoke all on all tables in schema levelup from public,anon,service_role;
revoke all on all functions in schema levelup from public,anon,service_role;
