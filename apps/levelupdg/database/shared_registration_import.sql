-- Reviewed offline registrations. Public opening is not required.
create policy registration_admin_import on levelup.registration_requests for insert to authenticated with check(status='pending' and public.levelup_office_is_admin());
create function levelup.registration_import_one(p_season uuid,c jsonb) returns uuid language plpgsql security invoker set search_path='' as $$
declare sid uuid; rid uuid:=gen_random_uuid(); kid jsonb; kids jsonb:='[]'::jsonb; requested boolean; any_requested boolean:=false; n text; b integer; sz text; method text;
begin
 if jsonb_typeof(c)<>'object' or pg_column_size(c)>16000 then raise exception 'Invalid registration';end if;
 if not public.levelup_office_is_admin() then raise exception 'Administrator access required' using errcode='42501';end if;
 sid:=p_season;
 if not exists(select 1 from levelup.levelup_seasons where id=sid) then raise exception 'Season not found';end if;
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

revoke all on function levelup.registration_import_one(uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function levelup.registration_import_one(uuid,jsonb) to authenticated;
create function public.levelup_registration_import(p_season uuid,p_batch jsonb) returns integer language plpgsql security invoker set search_path='' as $$
declare entry jsonb; n integer:=0;
begin
 if not public.levelup_office_is_admin() then raise exception 'Administrator access required' using errcode='42501';end if;
 if jsonb_typeof(p_batch) is distinct from 'array' or jsonb_array_length(p_batch) not between 1 and 50 or pg_column_size(p_batch)>200000 then raise exception 'Invalid batch';end if;
 for entry in select value from jsonb_array_elements(p_batch) loop
  if exists(select 1 from levelup.registration_requests where season_id=p_season and email=lower(trim(entry->>'email')) and status in ('pending','approved')) then raise exception 'Existing registration; review before importing';end if;
  perform levelup.registration_import_one(p_season,entry);n:=n+1;
 end loop;
 return n;
end $$;
revoke all on function public.levelup_registration_import(uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.levelup_registration_import(uuid,jsonb) to authenticated;
