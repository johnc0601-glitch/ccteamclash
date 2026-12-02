-- Preserve the existing scheduler outside explicitly isolated pilot databases.
-- The pilot uses the roster_deadline preference and sends only to unconfirmed
-- members of an enabled team. A disabled delivery configuration queues nothing.
begin;
alter function public.queue_due_team_clash_notifications(timestamptz) rename to queue_due_team_clash_notifications_legacy;
alter function public.queue_due_team_clash_notifications_legacy(timestamptz) set schema private;
revoke all on function private.queue_due_team_clash_notifications_legacy(timestamptz) from public,anon,authenticated,service_role;

create function private.queue_due_team_clash_notifications(run_at timestamptz)
returns integer language plpgsql security definer set search_path='' as $$
declare queued_count integer;
begin
  if not exists(select 1 from private.launch_notification_pilot_isolation) then
    return private.queue_due_team_clash_notifications_legacy(run_at);
  end if;
  if not exists(select 1 from public.launch_push_config where id='default' and enabled) then return 0; end if;
  with due_matches as (
    select m.id,m.season_id,m.home_team_id,m.away_team_id,
      h.short_name as home_name,a.short_name as away_name,
      private.launch_player_attendance_lock_at(m.date)-interval '3 hours' as reminder_at,
      private.launch_player_attendance_lock_at(m.date) as deadline_at
    from public.launch_schedule_matches m
    join public.launch_seasons s on s.id=m.season_id and s.active and s.published and not s.archived
    join public.launch_teams h on h.id=m.home_team_id
    join public.launch_teams a on a.id=m.away_team_id
    where m.date is not null and m.status in ('Scheduled','Postponed','Rain Delay')
      and private.is_launch_match_published(m.id)
  ), recipients as (
    select distinct d.id,d.home_name,d.away_name,d.deadline_at,p.id as profile_id
    from due_matches d
    join public.launch_season_roster_memberships m on m.season_id=d.season_id
      and m.team_id in (d.home_team_id,d.away_team_id) and m.status='Active'
    join private.launch_preparation_pilot_teams t on t.team_id=m.team_id
    join public.launch_players pl on pl.id=m.player_id and pl.active
    join public.launch_profiles p on p.player_id=pl.id and p.status='Approved'
      and p.user_id is not null and p.account_deleted_at is null and p.role in ('Player','Captain','Commissioner')
    left join public.launch_notification_preferences pref on pref.profile_id=p.id
    where run_at>=d.reminder_at and run_at<d.deadline_at
      and coalesce(pref.roster_deadline,true)
      and not exists(select 1 from public.launch_match_attendance att where att.match_id=d.id and att.player_id=m.player_id)
      and exists(select 1 from public.launch_push_subscriptions sub where sub.profile_id=p.id and sub.enabled)
      and not exists(select 1 from public.launch_notification_outbox o where o.profile_id=p.id and o.source_type='friday_attendance_reminder' and o.source_id=d.id and o.category in ('match_reminders','roster_deadline'))
  )
  insert into public.launch_notification_outbox(profile_id,category,title,body,url,source_type,source_id,expires_at)
  select profile_id,'roster_deadline','Attendance needed: '||away_name||' at '||home_name,
    'Please confirm your attendance before noon today.','/matches/'||id||'/preparation',
    'friday_attendance_reminder',id,deadline_at from recipients
  on conflict(profile_id,category,source_type,source_id) do nothing;
  get diagnostics queued_count=row_count;
  return queued_count;
end;
$$;
revoke all on function private.queue_due_team_clash_notifications(timestamptz) from public,anon,authenticated;
grant execute on function private.queue_due_team_clash_notifications(timestamptz) to service_role;
create function public.queue_due_team_clash_notifications(run_at timestamptz default now())
returns integer language sql volatile security invoker set search_path=''
return private.queue_due_team_clash_notifications(run_at);
revoke all on function public.queue_due_team_clash_notifications(timestamptz) from public,anon,authenticated;
grant execute on function public.queue_due_team_clash_notifications(timestamptz) to service_role;
commit;
