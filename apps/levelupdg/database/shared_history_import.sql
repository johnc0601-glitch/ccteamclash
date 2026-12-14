-- One-time administrator import of reviewed historical data into an empty Level Up schema.
create function public.levelup_office_import(p_data jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
begin
 if not public.levelup_office_is_admin() then raise exception 'Administrator access required' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(908120261);
 if exists(select 1 from levelup.levelup_seasons) or exists(select 1 from levelup.levelup_players) then raise exception 'Historical import requires an empty Level Up database'; end if;
 if jsonb_typeof(p_data) <> 'object' or not (p_data ?& array['seasons','events','players','registrations','attendance','measurements']) or pg_column_size(p_data)>1000000 then raise exception 'Invalid historical dataset';end if;
 insert into levelup.levelup_seasons(id,year,term)
 select id,year,term from jsonb_to_recordset(p_data->'seasons') as x(id uuid,year int,term text);
 insert into levelup.levelup_events(id,season_id,slot,course,event_date,finalized)
 select id,season_id,slot,course,event_date,false from jsonb_to_recordset(p_data->'events') as x(id uuid,season_id uuid,slot int,course text,event_date date);
 if exists(select 1 from levelup.levelup_seasons s where (select count(*) from levelup.levelup_events e where e.season_id=s.id)<>8) then raise exception 'Every season must have eight events'; end if;
 insert into levelup.levelup_players(id,display_name)
 select id,display_name from jsonb_to_recordset(p_data->'players') as x(id uuid,display_name text);
 insert into levelup.levelup_registrations(season_id,player_id)
 select season_id,player_id from jsonb_to_recordset(p_data->'registrations') as x(season_id uuid,player_id uuid);
 insert into levelup.levelup_attendance(season_id,event_id,player_id,present)
 select season_id,event_id,player_id,present from jsonb_to_recordset(p_data->'attendance') as x(season_id uuid,event_id uuid,player_id uuid,present bool);
 insert into levelup.levelup_annual_measurements(player_id,year,distance_ft,forehand_mph,backhand_mph)
 select player_id,year,distance_ft,forehand_mph,backhand_mph from jsonb_to_recordset(p_data->'measurements') as x(player_id uuid,year int,distance_ft numeric,forehand_mph numeric,backhand_mph numeric);
 update levelup.levelup_events e set finalized=x.finalized from jsonb_to_recordset(p_data->'events') as x(id uuid,finalized bool) where e.id=x.id;
 return jsonb_build_object('players',(select count(*) from levelup.levelup_players),'events',(select count(*) from levelup.levelup_events),'checkins',(select count(*) from levelup.levelup_attendance where present),'assessments',(select count(*) from levelup.levelup_annual_measurements));
end $$;
revoke all on function public.levelup_office_import(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.levelup_office_import(jsonb) to authenticated;
