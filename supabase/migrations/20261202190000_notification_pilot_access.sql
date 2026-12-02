-- Notification pilot eligibility is checked against current authenticated membership
-- and the same database allowlist as matchday preparation.
begin;
create function private.get_notification_pilot_access()
returns boolean language sql stable security definer set search_path=''
as $$
  select exists (
    select 1 from public.launch_profiles p
    join public.launch_players pl on pl.id=p.player_id and pl.active
    join public.launch_season_roster_memberships m on m.player_id=p.player_id and m.status='Active'
    join public.launch_seasons s on s.id=m.season_id and s.active and s.published and not s.archived
    join private.launch_preparation_pilot_teams t on t.team_id=m.team_id
    where p.user_id=auth.uid() and p.status='Approved' and p.account_deleted_at is null
      and p.role in ('Player','Captain','Commissioner')
  );
$$;
revoke all on function private.get_notification_pilot_access() from public,anon,authenticated;
grant execute on function private.get_notification_pilot_access() to authenticated;
create function public.get_notification_pilot_access()
returns boolean language sql stable security invoker set search_path=''
return private.get_notification_pilot_access();
revoke all on function public.get_notification_pilot_access() from public,anon,authenticated;
grant execute on function public.get_notification_pilot_access() to authenticated;
commit;
