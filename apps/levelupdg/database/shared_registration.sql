-- Public registration intake, private review. Closed by default.
create table levelup.registration_window (
 singleton boolean primary key default true check(singleton),
 season_id uuid references levelup.levelup_seasons(id),
 label text not null default 'Spring 2027',
 is_open boolean not null default false,
 check(not is_open or season_id is not null)
);
insert into levelup.registration_window(singleton) values(true);
create table levelup.registration_requests (
 id uuid primary key,
 season_id uuid not null references levelup.levelup_seasons(id),
 guardian_name text not null check(length(trim(guardian_name)) between 1 and 120),
 email text not null check(length(email)<=254 and email=lower(trim(email)) and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
 phone text check(length(phone)<=40),
 email_opt_in boolean not null default false,
 children jsonb not null check(jsonb_typeof(children)='array' and jsonb_array_length(children) between 1 and 8 and pg_column_size(children)<10000),
 method text not null check(method in ('venmo','person','optout')),
 status text not null default 'pending' check(status in ('pending','approved','declined')),
 submitted_at timestamptz not null default now()
);
create unique index registration_one_pending on levelup.registration_requests(season_id,email) where status='pending';
alter table levelup.registration_window enable row level security;
alter table levelup.registration_requests enable row level security;
revoke all on levelup.registration_window,levelup.registration_requests from public,anon,authenticated,service_role;
grant usage on schema levelup to anon;
grant select on levelup.registration_window to anon,authenticated;
grant update(season_id,label,is_open) on levelup.registration_window to authenticated;
grant insert(id,season_id,guardian_name,email,phone,email_opt_in,children,method) on levelup.registration_requests to anon,authenticated;
grant select on levelup.registration_requests to authenticated;
grant update(status) on levelup.registration_requests to authenticated;
create policy registration_window_read on levelup.registration_window for select to anon,authenticated using(true);
create policy registration_window_admin on levelup.registration_window for update to authenticated using(public.levelup_office_is_admin()) with check(public.levelup_office_is_admin());
create policy registration_intake on levelup.registration_requests for insert to anon,authenticated with check(status='pending' and exists(select 1 from levelup.registration_window w where w.is_open and w.season_id=registration_requests.season_id));
create policy registration_admin_read on levelup.registration_requests for select to authenticated using(public.levelup_office_is_admin());
create policy registration_admin_update on levelup.registration_requests for update to authenticated using(public.levelup_office_is_admin()) with check(public.levelup_office_is_admin());
alter table levelup.registration_merchandise add column contribution_choice text check(contribution_choice in ('venmo','person','optout'));
create function public.levelup_registration_status() returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('open',is_open,'label',label) from levelup.registration_window where singleton
$$;
create function public.levelup_registration_submit(c jsonb) returns uuid language plpgsql security invoker set search_path='' as $$
declare sid uuid; rid uuid:=gen_random_uuid(); kid jsonb; kids jsonb:='[]'::jsonb; requested boolean; any_requested boolean:=false; n text; b integer; sz text; method text;
begin
 if jsonb_typeof(c)<>'object' or pg_column_size(c)>16000 then raise exception 'Invalid registration';end if;
 select season_id into sid from levelup.registration_window where singleton and is_open;
 if sid is null then raise exception 'Registration closed';end if;
 if jsonb_typeof(c->'children') is distinct from 'array' or jsonb_array_length(c->'children') not between 1 and 8 then raise exception 'Invalid children';end if;
 for kid in select value from jsonb_array_elements(c->'children') loop
  n:=trim(kid->>'name');b:=(kid->>'birth_year')::integer;requested:=(kid->>'requested')::boolean;sz:=nullif(kid->>'shirt_size','');
  if n is null or length(n) not between 1 and 120 or b is null or b not between 1900 and extract(year from current_date)::integer or requested is null then raise exception 'Invalid child';end if;
  if requested and (sz is null or sz not in ('Youth XS','Youth S','Youth M','Youth L','Youth XL','Adult XS','Adult S','Adult M','Adult L','Adult XL','Adult 2XL','Adult 3XL')) then raise exception 'Invalid size';end if;
  if exists(select 1 from jsonb_array_elements(kids) x where lower(x->>'name')=lower(n) and (x->>'birth_year')::integer=b) then raise exception 'Duplicate child';end if;
  any_requested:=any_requested or requested;
  kids:=kids||jsonb_build_array(jsonb_build_object('name',n,'birth_year',b,'requested',requested,'shirt_size',case when requested then sz else null end,'returning',coalesce((kid->>'returning')::boolean,false)));
 end loop;
 method:=c->>'method';
 if (any_requested and (method is null or method not in ('venmo','person'))) or (not any_requested and method is distinct from 'optout') then raise exception 'Invalid contribution choice';end if;
 insert into levelup.registration_requests(id,season_id,guardian_name,email,phone,email_opt_in,children,method) values(rid,sid,trim(c->>'guardian_name'),lower(trim(c->>'email')),nullif(trim(c->>'phone'),''),coalesce((c->>'email_opt_in')::boolean,false),kids,method);
 return rid;
end $$;
create function public.levelup_registration_review() returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
 if not public.levelup_office_is_admin() then raise exception 'Administrator access required' using errcode='42501';end if;
 return jsonb_build_object('window',(select to_jsonb(w) from levelup.registration_window w where singleton),'requests',coalesce((select jsonb_agg(to_jsonb(r) order by submitted_at desc) from levelup.registration_requests r),'[]'::jsonb));
end $$;
create function public.levelup_registration_admin(c jsonb) returns void language plpgsql security invoker set search_path='' as $$
declare r levelup.registration_requests%rowtype; fid uuid; pid uuid; kid jsonb; mapping jsonb; i integer:=0; sid uuid; season_label text;
begin
 if not public.levelup_office_is_admin() then raise exception 'Administrator access required' using errcode='42501';end if;
 case c->>'kind'
 when 'window' then
  sid:=(c->>'season_id')::uuid;
  select term||' '||year into season_label from levelup.levelup_seasons where id=sid;
  if season_label is null then raise exception 'Season not found';end if;
  update levelup.registration_window set season_id=sid,label=season_label,is_open=(c->>'open')::boolean where singleton;
 when 'decline' then
  update levelup.registration_requests set status='declined' where id=(c->>'id')::uuid and status='pending';
  if not found then raise exception 'Request unavailable';end if;
 when 'approve' then
  select * into r from levelup.registration_requests where id=(c->>'id')::uuid and status='pending' for update;
  if not found then raise exception 'Request unavailable';end if;
  mapping:=c->'matches';if jsonb_typeof(mapping) is distinct from 'array' or jsonb_array_length(mapping)<>jsonb_array_length(r.children) then raise exception 'Review each child';end if;
  select id into fid from levelup.families where email=r.email;
  if fid is null then
   perform public.levelup_families_write(jsonb_build_object('kind','family','guardian_name',r.guardian_name,'email',r.email,'phone',r.phone,'email_opt_in',r.email_opt_in));
   select id into fid from levelup.families where email=r.email;
  end if;
  for kid in select value from jsonb_array_elements(r.children) loop
   pid:=nullif(mapping->>i,'')::uuid;
   if pid is not null and exists(select 1 from levelup.family_players where player_id=pid and family_id<>fid) then raise exception 'Player linked to another family';end if;
   if pid is not null and exists(select 1 from jsonb_array_elements_text(mapping) x where x=pid::text group by x having count(*)>1) then raise exception 'Player selected twice';end if;
   if pid is null and (kid->>'returning')::boolean then raise exception 'Returning player must be matched';end if;
   perform public.levelup_families_write(jsonb_build_object('kind','register','family_id',fid,'season_id',r.season_id,'player_id',pid,'display_name',kid->>'name','birth_year',kid->'birth_year','shirt_size',kid->'shirt_size'));
   if pid is null then select p.id into pid from levelup.levelup_players p join levelup.family_players fp on fp.player_id=p.id where fp.family_id=fid and lower(p.display_name)=lower(kid->>'name');end if;
   update levelup.registration_merchandise set contribution_choice=case when (kid->>'requested')::boolean then r.method else 'optout' end where season_id=r.season_id and player_id=pid and not paid;
   i:=i+1;
  end loop;
  update levelup.registration_requests set status='approved' where id=r.id;
 else raise exception 'Unknown command';end case;
end $$;
revoke all on function public.levelup_registration_status(),public.levelup_registration_submit(jsonb),public.levelup_registration_review(),public.levelup_registration_admin(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.levelup_registration_status(),public.levelup_registration_submit(jsonb) to anon,authenticated;
grant execute on function public.levelup_registration_review(),public.levelup_registration_admin(jsonb) to authenticated;
