-- Only in the dedicated Level Up database, after 001_attendance.sql.
create function public.levelup_checkin(p_season uuid,p_event uuid,p_player uuid,p_present boolean)
returns void language sql security invoker set search_path=public as $$
 insert into levelup_attendance(season_id,event_id,player_id,present)
 values(p_season,p_event,p_player,p_present)
 on conflict(event_id,player_id) do update set present=excluded.present,updated_at=now();
$$;
revoke all on function public.levelup_checkin(uuid,uuid,uuid,boolean) from public,anon;
grant execute on function public.levelup_checkin(uuid,uuid,uuid,boolean) to authenticated;
create function public.levelup_add_player(p_season uuid,p_name text) returns uuid
language plpgsql security invoker set search_path=public as $$
declare pid uuid;
begin
 insert into levelup_players(display_name) values(trim(p_name)) returning id into pid;
 insert into levelup_registrations(season_id,player_id) values(p_season,pid);
 return pid;
end $$;
revoke all on function public.levelup_add_player(uuid,text) from public,anon;
grant execute on function public.levelup_add_player(uuid,text) to authenticated;
