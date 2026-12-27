-- Install after existing matchday preparation + league release infrastructure.
-- Does not activate any teams or alter attendance/roster rules.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
alter table private.launch_match_potluck add column items jsonb not null default '[]'::jsonb;
update private.launch_match_potluck set items=jsonb_build_array(jsonb_build_object('category',category,'item',item,'quantity','')) where category<>'none';

create function private.validate_potluck_items(v jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
declare row_item jsonb; result jsonb:='[]'::jsonb;
begin
 if v is null or jsonb_typeof(v)<>'array' then raise exception 'Invalid contributions' using errcode='22023'; end if;
 if jsonb_array_length(v)>12 then raise exception 'Maximum 12 contributions' using errcode='22023'; end if;
 for row_item in select * from jsonb_array_elements(v) loop
  if jsonb_typeof(row_item) is distinct from 'object' or jsonb_typeof(row_item->'category') is distinct from 'string'
   or row_item->>'category' not in ('main','side','drink','dessert','supplies')
   or jsonb_typeof(row_item->'item') is distinct from 'string'
   or char_length(btrim(row_item->>'item')) not between 1 and 120
   or jsonb_typeof(row_item->'quantity') is distinct from 'string'
   or char_length(btrim(row_item->>'quantity'))>80 then
   raise exception 'Invalid contribution' using errcode='22023';
  end if;
  result:=result||jsonb_build_array(jsonb_build_object('category',row_item->>'category','item',btrim(row_item->>'item'),'quantity',btrim(row_item->>'quantity')));
 end loop;
 return result;
end $$;
revoke all on function private.validate_potluck_items(jsonb) from public,anon,authenticated;

-- Old clients continue to read/write one item. Preserve consistency on legacy writes;
-- v2 writes the full array in the same transaction after the existing attendance RPC.
create function private.sync_legacy_potluck_item() returns trigger
language plpgsql set search_path='' as $$
begin
 if tg_op='UPDATE' then
  if new.category is not distinct from old.category and new.item is not distinct from old.item then return new; end if;
 end if;
 new.items:=case when new.category='none' then '[]'::jsonb else jsonb_build_array(jsonb_build_object('category',new.category,'item',new.item,'quantity','')) end;
 return new;
end $$;
revoke all on function private.sync_legacy_potluck_item() from public,anon,authenticated;
create trigger sync_legacy_potluck_item before insert or update of category,item on private.launch_match_potluck for each row execute function private.sync_legacy_potluck_item();

create table private.launch_match_potluck_needs(
 match_id text primary key references public.launch_schedule_matches(id) on delete cascade,
 needs jsonb not null default '[]'::jsonb,
 updated_by text not null references public.launch_profiles(id),
 updated_at timestamptz not null default now()
);
alter table private.launch_match_potluck_needs enable row level security;
revoke all on private.launch_match_potluck_needs from public,anon,authenticated;

create function private.get_matchday_potluck_inventory(target_match_id text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare response jsonb; menu jsonb; own_items jsonb; needs jsonb;
begin
 response:=private.get_matchday_preparation(target_match_id);
 if response is null then return null; end if;
 -- Enrich only rows already authorized/redacted by the existing read function.
 if jsonb_typeof(response->'menu')='array' then
  select coalesce(jsonb_agg(row_data||jsonb_build_object('items',coalesce(p.items,'[]'::jsonb))),'[]'::jsonb) into menu
  from jsonb_array_elements(response->'menu') r(row_data)
  left join private.launch_match_potluck p on p.match_id=target_match_id and p.player_id=row_data->>'playerId' and p.team_id=response->>'homeTeamId' and row_data->>'category' not in ('none');
  select n.needs into needs from private.launch_match_potluck_needs n where n.match_id=target_match_id;
  response:=response||jsonb_build_object('menu',menu,'needs',coalesce(needs,'[]'::jsonb),'attendanceCounts',public.get_match_attendance_counts(target_match_id)->'teams');
 end if;
 if jsonb_typeof(response->'personal')='object' then
  select p.items into own_items from private.launch_match_potluck p join private.match_preparation_actor(target_match_id) a on a.player_id=p.player_id and a.team_id=p.team_id and a.is_home
   where p.match_id=target_match_id and response#>>'{personal,status}'='Playing';
  response:=jsonb_set(response,'{personal,items}',coalesce(own_items,'[]'::jsonb),true);
 end if;
 return response;
end $$;

create function private.save_own_potluck_inventory(target_match_id text,p_status text,p_singles boolean,p_doubles boolean,p_category text,p_items jsonb,p_menu_only boolean) returns void
language plpgsql security definer set search_path='' as $$
declare actor record; normalized_items jsonb; first_item jsonb;
begin
 normalized_items:=private.validate_potluck_items(p_items);
 select * into actor from private.match_preparation_actor(target_match_id);
 if actor.profile_id is null then raise exception 'Preparation unavailable' using errcode='42501'; end if;
 first_item:=normalized_items->0;
 if actor.is_home and p_status='Playing' then
  if (p_category='none' and jsonb_array_length(normalized_items)<>0) or
     (p_category is distinct from 'none' and (first_item is null or p_category is distinct from first_item->>'category')) then
   raise exception 'Choose contributions or None' using errcode='22023';
  end if;
 elsif jsonb_array_length(normalized_items)<>0 or coalesce(p_category,'')<>'' then raise exception 'Home attendees only' using errcode='22023';
 end if;
 perform private.save_own_matchday_preparation(target_match_id,p_status,p_singles,p_doubles,p_category,coalesce(first_item->>'item',''),p_menu_only);
 if actor.is_home and p_status='Playing' then
  update private.launch_match_potluck p set items=normalized_items where p.match_id=target_match_id and p.player_id=actor.player_id and p.team_id=actor.team_id;
 end if;
end $$;

-- Management is authorized independently on every write. No attendance or roster writes.
create function private.potluck_inventory_manager(target_match_id text) returns text
language plpgsql security definer set search_path='' as $$
declare match_row record; profile_id text;
begin
 select s.id,s.home_team_id,s.status,s.date into match_row from public.launch_schedule_matches s where s.id=target_match_id for update;
 if match_row.id is null or match_row.date is null or match_row.status not in ('Scheduled','Postponed','Rain Delay') or not private.is_launch_match_published(target_match_id)
  or not exists(select 1 from private.launch_enabled_app_teams t where t.team_id=match_row.home_team_id) then
  raise exception 'Potluck unavailable' using errcode='42501';
 end if;
 select p.id into profile_id from public.launch_profiles p where p.user_id=auth.uid() and p.status='Approved' and p.account_deleted_at is null
  and (p.role='Commissioner' or (p.role='Captain' and p.captain_team_id=match_row.home_team_id));
 if profile_id is null then raise exception 'Host captain or commissioner required' using errcode='42501'; end if;
 return profile_id;
end $$;
revoke all on function private.potluck_inventory_manager(text) from public,anon,authenticated;

create function private.manage_potluck_contribution(target_match_id text,target_player_id text,p_response text,p_items jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare manager_id text; target_team text; normalized_items jsonb; first_item jsonb;
begin
 manager_id:=private.potluck_inventory_manager(target_match_id);
 select a.team_id into target_team from public.launch_match_attendance a
 join public.launch_schedule_matches s on s.id=a.match_id and s.home_team_id=a.team_id
 join public.launch_players pl on pl.id=a.player_id and pl.active
 where a.match_id=target_match_id and a.player_id=target_player_id and a.status='Playing'
  and exists(select 1 from public.launch_season_roster_memberships m where m.season_id=s.season_id and m.team_id=a.team_id and m.player_id=a.player_id and m.status='Active')
 for update of a;
 if target_team is null then raise exception 'Only active attending home players can be edited' using errcode='42501'; end if;
 normalized_items:=private.validate_potluck_items(p_items); first_item:=normalized_items->0;
 if p_response='unanswered' and jsonb_array_length(normalized_items)=0 then
  delete from private.launch_match_potluck where match_id=target_match_id and player_id=target_player_id;
  return;
 elsif (p_response='none' and jsonb_array_length(normalized_items)=0) or (p_response='bringing' and jsonb_array_length(normalized_items)>0) then
  insert into private.launch_match_potluck(match_id,player_id,team_id,category,item,updated_by)
   values(target_match_id,target_player_id,target_team,coalesce(first_item->>'category','none'),coalesce(first_item->>'item',''),manager_id)
   on conflict(match_id,player_id) do update set category=excluded.category,item=excluded.item,updated_by=excluded.updated_by,updated_at=now();
  update private.launch_match_potluck p set items=normalized_items where p.match_id=target_match_id and p.player_id=target_player_id and p.team_id=target_team;
 else raise exception 'Invalid response' using errcode='22023';
 end if;
end $$;

create function private.manage_potluck_needs(target_match_id text,p_needs jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare manager_id text; need jsonb; normalized jsonb:='[]'::jsonb;
begin
 manager_id:=private.potluck_inventory_manager(target_match_id);
 if p_needs is null or jsonb_typeof(p_needs)<>'array' then raise exception 'Invalid needs' using errcode='22023'; end if;
 if jsonb_array_length(p_needs)>20 then raise exception 'Maximum 20 needs' using errcode='22023'; end if;
 for need in select * from jsonb_array_elements(p_needs) loop
  if jsonb_typeof(need)<>'string' or char_length(btrim(need#>>'{}')) not between 1 and 120 then raise exception 'Invalid need' using errcode='22023'; end if;
  normalized:=normalized||jsonb_build_array(btrim(need#>>'{}'));
 end loop;
 insert into private.launch_match_potluck_needs(match_id,needs,updated_by) values(target_match_id,normalized,manager_id)
 on conflict(match_id) do update set needs=excluded.needs,updated_by=excluded.updated_by,updated_at=now();
end $$;

-- Private security-definer functions, narrow invoker wrappers only in public.
revoke all on function private.get_matchday_potluck_inventory(text),private.save_own_potluck_inventory(text,text,boolean,boolean,text,jsonb,boolean),private.manage_potluck_contribution(text,text,text,jsonb),private.manage_potluck_needs(text,jsonb) from public,anon,authenticated;
grant execute on function private.get_matchday_potluck_inventory(text),private.save_own_potluck_inventory(text,text,boolean,boolean,text,jsonb,boolean),private.manage_potluck_contribution(text,text,text,jsonb),private.manage_potluck_needs(text,jsonb) to authenticated;
create function public.get_matchday_potluck_inventory(target_match_id text) returns jsonb language sql stable security invoker set search_path='' as $$ select private.get_matchday_potluck_inventory(target_match_id) $$;
create function public.save_own_potluck_inventory(target_match_id text,p_status text,p_singles boolean,p_doubles boolean,p_category text,p_items jsonb,p_menu_only boolean) returns void language sql security invoker set search_path='' as $$ select private.save_own_potluck_inventory(target_match_id,p_status,p_singles,p_doubles,p_category,p_items,p_menu_only) $$;
create function public.manage_potluck_contribution(target_match_id text,target_player_id text,p_response text,p_items jsonb) returns void language sql security invoker set search_path='' as $$ select private.manage_potluck_contribution(target_match_id,target_player_id,p_response,p_items) $$;
create function public.manage_potluck_needs(target_match_id text,p_needs jsonb) returns void language sql security invoker set search_path='' as $$ select private.manage_potluck_needs(target_match_id,p_needs) $$;
revoke all on function public.get_matchday_potluck_inventory(text),public.save_own_potluck_inventory(text,text,boolean,boolean,text,jsonb,boolean),public.manage_potluck_contribution(text,text,text,jsonb),public.manage_potluck_needs(text,jsonb) from public,anon,authenticated;
grant execute on function public.get_matchday_potluck_inventory(text),public.save_own_potluck_inventory(text,text,boolean,boolean,text,jsonb,boolean),public.manage_potluck_contribution(text,text,text,jsonb),public.manage_potluck_needs(text,jsonb) to authenticated;
commit;
