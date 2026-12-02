-- Keep privileged implementations outside the exposed PostgREST schema.
-- SQL-standard bodies resolve the private function at creation time; no broader
-- private schema grant is needed for the anonymous aggregate-only endpoint.
begin;

alter function public.save_own_matchday_preparation(text,text,boolean,boolean,text,text,boolean) set schema private;
revoke all on function private.save_own_matchday_preparation(text,text,boolean,boolean,text,text,boolean) from public,anon,authenticated;
grant execute on function private.save_own_matchday_preparation(text,text,boolean,boolean,text,text,boolean) to authenticated;

create function public.save_own_matchday_preparation(target_match_id text,p_status text,p_singles boolean,p_doubles boolean,p_category text,p_item text,p_menu_only boolean)
returns void language sql volatile security invoker set search_path=''
return private.save_own_matchday_preparation(target_match_id,p_status,p_singles,p_doubles,p_category,p_item,p_menu_only);
revoke all on function public.save_own_matchday_preparation(text,text,boolean,boolean,text,text,boolean) from public,anon,authenticated;
grant execute on function public.save_own_matchday_preparation(text,text,boolean,boolean,text,text,boolean) to authenticated;

alter function public.get_matchday_preparation(text) set schema private;
revoke all on function private.get_matchday_preparation(text) from public,anon,authenticated;
grant execute on function private.get_matchday_preparation(text) to authenticated;

create function public.get_matchday_preparation(target_match_id text)
returns jsonb language sql stable security invoker set search_path=''
return private.get_matchday_preparation(target_match_id);
revoke all on function public.get_matchday_preparation(text) from public,anon,authenticated;
grant execute on function public.get_matchday_preparation(text) to authenticated;

alter function public.get_locked_match_roster_absences(text) set schema private;
revoke all on function private.get_locked_match_roster_absences(text) from public,anon,authenticated;
grant execute on function private.get_locked_match_roster_absences(text) to authenticated;

create function public.get_locked_match_roster_absences(target_match_id text)
returns jsonb language sql stable security invoker set search_path=''
return private.get_locked_match_roster_absences(target_match_id);
revoke all on function public.get_locked_match_roster_absences(text) from public,anon,authenticated;
grant execute on function public.get_locked_match_roster_absences(text) to authenticated;

alter function public.get_match_attendance_counts(text) set schema private;
revoke all on function private.get_match_attendance_counts(text) from public,anon,authenticated;
grant execute on function private.get_match_attendance_counts(text) to anon,authenticated;

create function public.get_match_attendance_counts(target_match_id text)
returns jsonb language sql stable security invoker set search_path=''
return private.get_match_attendance_counts(target_match_id);
revoke all on function public.get_match_attendance_counts(text) from public,anon,authenticated;
grant execute on function public.get_match_attendance_counts(text) to anon,authenticated;

create index launch_match_potluck_team_fk_idx on private.launch_match_potluck(team_id);
create index launch_match_potluck_updated_by_idx on private.launch_match_potluck(updated_by);

commit;
