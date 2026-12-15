-- Family registration and seasonal merchandise, admin-only. No payment processing or photo permissions.
create table levelup.families (
 id uuid primary key default gen_random_uuid(),
 guardian_name text not null check(length(trim(guardian_name)) between 1 and 120),
 email text not null check(length(email)<=254 and email=lower(trim(email)) and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
 phone text check(length(phone)<=40),
 email_opt_in boolean not null default false,
 unique(email)
);
create table levelup.family_players (
 player_id uuid primary key references levelup.levelup_players(id),
 family_id uuid not null references levelup.families(id),
 birth_year integer check(birth_year between 1900 and 2100)
);
create index levelup_family_players_family on levelup.family_players(family_id);
create table levelup.registration_merchandise (
 season_id uuid not null,
 player_id uuid not null,
 paid boolean not null default false,
 shirt_size text check(shirt_size in ('Youth XS','Youth S','Youth M','Youth L','Youth XL','Adult XS','Adult S','Adult M','Adult L','Adult XL','Adult 2XL','Adult 3XL')),
 shirt_distributed boolean not null default false,
 disc_distributed boolean not null default false,
 primary key(season_id,player_id),
 foreign key(season_id,player_id) references levelup.levelup_registrations(season_id,player_id),
 check(paid or (not shirt_distributed and not disc_distributed)),
 check(not shirt_distributed or shirt_size is not null)
);
do $$ declare t text; begin
 foreach t in array array['families','family_players','registration_merchandise'] loop
 execute format('alter table levelup.%I enable row level security',t);
 execute format('revoke all on levelup.%I from public,anon,authenticated,service_role',t);
 execute format('grant select,insert,update on levelup.%I to authenticated',t);
 execute format('create policy admin_read on levelup.%I for select to authenticated using (exists(select 1 from levelup.levelup_admins where user_id=(select auth.uid())))',t);
 execute format('create policy admin_insert on levelup.%I for insert to authenticated with check (exists(select 1 from levelup.levelup_admins where user_id=(select auth.uid())))',t);
 execute format('create policy admin_update on levelup.%I for update to authenticated using (exists(select 1 from levelup.levelup_admins where user_id=(select auth.uid()))) with check (exists(select 1 from levelup.levelup_admins where user_id=(select auth.uid())))',t);
 end loop;
end $$;
create function public.levelup_families_load() returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
 if not public.levelup_office_is_admin() then raise exception 'Administrator access required' using errcode='42501'; end if;
 return jsonb_build_object(
 'families',coalesce((select jsonb_agg(to_jsonb(f) order by guardian_name,id) from levelup.families f),'[]'::jsonb),
 'family_players',coalesce((select jsonb_agg(to_jsonb(p)) from levelup.family_players p),'[]'::jsonb),
 'merchandise',coalesce((select jsonb_agg(to_jsonb(m)) from levelup.registration_merchandise m),'[]'::jsonb));
end $$;
create function public.levelup_families_write(c jsonb) returns void language plpgsql security invoker set search_path='' as $$
declare fid uuid; pid uuid; sid uuid; pname text; byear integer; sz text; p boolean; sd boolean; dd boolean; existing_family uuid;
begin
 if not public.levelup_office_is_admin() then raise exception 'Administrator access required' using errcode='42501'; end if;
 if jsonb_typeof(c)<>'object' or pg_column_size(c)>10000 then raise exception 'Invalid request'; end if;
 case c->>'kind'
 when 'family' then
  if c->>'family_id' is null then
   insert into levelup.families(guardian_name,email,phone,email_opt_in) values(trim(c->>'guardian_name'),lower(trim(c->>'email')),nullif(trim(c->>'phone'),''),coalesce((c->>'email_opt_in')::boolean,false));
  else
   update levelup.families set guardian_name=trim(c->>'guardian_name'),email=lower(trim(c->>'email')),phone=nullif(trim(c->>'phone'),''),email_opt_in=coalesce((c->>'email_opt_in')::boolean,false) where id=(c->>'family_id')::uuid;
   if not found then raise exception 'Family not found';end if;
  end if;
 when 'register' then
  fid:=(c->>'family_id')::uuid;sid:=(c->>'season_id')::uuid;pid:=(c->>'player_id')::uuid;
  pname:=trim(c->>'display_name');byear:=(c->>'birth_year')::integer;sz:=nullif(c->>'shirt_size','');
  if not exists(select 1 from levelup.families where id=fid) or not exists(select 1 from levelup.levelup_seasons where id=sid) then raise exception 'Family or season not found';end if;
  perform pg_catalog.pg_advisory_xact_lock(908120262);
  if pid is null then
   if pname is null or length(pname) not between 1 and 120 then raise exception 'Player name required';end if;
   if exists(select 1 from levelup.levelup_players where lower(trim(display_name))=lower(pname)) then raise exception 'Possible duplicate player; choose an existing player';end if;
   insert into levelup.levelup_players(display_name) values(pname) returning id into pid;
  else
   if not exists(select 1 from levelup.levelup_players where id=pid) then raise exception 'Player not found';end if;
  end if;
  select family_id into existing_family from levelup.family_players where player_id=pid;
  if existing_family is not null and existing_family<>fid then raise exception 'Player belongs to another family';end if;
  insert into levelup.family_players(player_id,family_id,birth_year) values(pid,fid,byear)
   on conflict(player_id) do update set birth_year=coalesce(excluded.birth_year,levelup.family_players.birth_year);
  insert into levelup.levelup_registrations(season_id,player_id) values(sid,pid) on conflict do nothing;
  -- Re-registering must never clear a prior payment or distribution.
  insert into levelup.registration_merchandise(season_id,player_id,shirt_size) values(sid,pid,sz)
   on conflict(season_id,player_id) do update set shirt_size=coalesce(excluded.shirt_size,levelup.registration_merchandise.shirt_size)
   where not levelup.registration_merchandise.shirt_distributed;
 when 'merchandise' then
  sid:=(c->>'season_id')::uuid;pid:=(c->>'player_id')::uuid;
  p:=(c->>'paid')::boolean;sd:=(c->>'shirt_distributed')::boolean;dd:=(c->>'disc_distributed')::boolean;sz:=nullif(c->>'shirt_size','');
  if p is null or sd is null or dd is null then raise exception 'Explicit status required';end if;
  insert into levelup.registration_merchandise(season_id,player_id,paid,shirt_size,shirt_distributed,disc_distributed) values(sid,pid,p,sz,sd,dd)
  on conflict(season_id,player_id) do update set paid=excluded.paid,shirt_size=excluded.shirt_size,shirt_distributed=excluded.shirt_distributed,disc_distributed=excluded.disc_distributed;
 else raise exception 'Unknown command';
 end case;
end $$;
revoke all on function public.levelup_families_load(),public.levelup_families_write(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.levelup_families_load(),public.levelup_families_write(jsonb) to authenticated;
