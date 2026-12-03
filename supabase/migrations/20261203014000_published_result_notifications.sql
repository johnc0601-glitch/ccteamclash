-- Results alerts are queued by the existing scheduler, never inside CI finalization.
-- A 30-minute lookback prevents old match results from being broadcast at launch.
begin;
create function private.queue_recent_result_notifications(run_at timestamptz)
returns integer language plpgsql security definer set search_path='' as $$
declare queued_count integer;
begin
 if not exists(select 1 from public.launch_push_config where id='default' and enabled) then return 0; end if;
 insert into public.launch_notification_outbox(profile_id,category,title,body,url,source_type,source_id,expires_at)
 select distinct p.id,'results_ci','Official Matchday results',
   'Your team’s results are published. Open Matchday to view scores and available CI updates.',
   '/matches/'||m.id,'match_result',m.id,greatest(r.published_at,cp.published_at)+interval '2 days'
 from public.launch_match_results r
 join public.launch_schedule_matches m on m.id=r.match_id
 join public.launch_seasons s on s.id=m.season_id and s.active and s.published and not s.archived
 left join public.clash_match_publications cp on cp.match_id=r.match_id
 join public.launch_season_roster_memberships membership on membership.season_id=s.id
   and membership.team_id in (m.home_team_id,m.away_team_id) and membership.status='Active'
 join private.launch_enabled_app_teams t on t.team_id=membership.team_id
 join public.launch_players pl on pl.id=membership.player_id and pl.active
 join public.launch_profiles p on p.player_id=pl.id and p.status='Approved' and p.account_deleted_at is null
   and p.user_id is not null and p.role in ('Player','Captain','Commissioner')
 join public.launch_notification_preferences pref on pref.profile_id=p.id and pref.results_ci
 where r.status='Published' and r.published_at is not null
   and greatest(r.published_at,cp.published_at)>run_at-interval '30 minutes'
   and greatest(r.published_at,cp.published_at)<=run_at
   and private.is_launch_match_published(m.id)
   and exists(select 1 from public.launch_push_subscriptions sub where sub.profile_id=p.id and sub.enabled)
 on conflict(profile_id,category,source_type,source_id) do nothing;
 get diagnostics queued_count=row_count;
 return queued_count;
end;
$$;
revoke all on function private.queue_recent_result_notifications(timestamptz) from public,anon,authenticated,service_role;

create function private.app_notice_still_eligible(item public.launch_notification_outbox)
returns boolean language plpgsql stable security definer set search_path='' as $$
begin
 if item.source_type in ('clubhouse_announcement','clubhouse_poll') then return private.clubhouse_notice_still_eligible(item); end if;
 if item.source_type='friday_attendance_reminder' and not exists(select 1 from private.launch_notification_pilot_isolation)
 and not exists(select 1 from private.launch_app_release) then return true; end if;
 return exists(
 select 1 from public.launch_schedule_matches m
 join public.launch_seasons s on s.id=m.season_id and s.active and s.published and not s.archived
 join public.launch_season_roster_memberships membership on membership.season_id=s.id and membership.team_id in(m.home_team_id,m.away_team_id) and membership.status='Active'
 join private.launch_enabled_app_teams t on t.team_id=membership.team_id
 join public.launch_players pl on pl.id=membership.player_id and pl.active
 join public.launch_profiles p on p.player_id=pl.id and p.id=item.profile_id and p.status='Approved' and p.account_deleted_at is null and p.user_id is not null and p.role in ('Player','Captain','Commissioner')
 left join public.launch_notification_preferences pref on pref.profile_id=p.id
 where m.id=item.source_id and private.is_launch_match_published(m.id)
 and exists(select 1 from public.launch_push_subscriptions sub where sub.profile_id=p.id and sub.enabled)
 and (
  (item.source_type='match_result' and item.category='results_ci' and coalesce(pref.results_ci,false)
   and exists(select 1 from public.launch_match_results r where r.match_id=m.id and r.status='Published' and r.published_at is not null))
  or
  (item.source_type='friday_attendance_reminder' and coalesce(pref.roster_deadline,true)
   and m.date is not null and m.status in ('Scheduled','Rain Delay')
   and now()>=private.launch_player_attendance_lock_at(m.date)-interval '3 hours'
   and now()<private.launch_player_attendance_lock_at(m.date)
   and not exists(select 1 from public.launch_match_attendance a where a.match_id=m.id and a.player_id=p.player_id)
   and not exists(select 1 from public.launch_match_results r where r.match_id=m.id and r.status='Published'))
 )
 );
end;
$$;
revoke all on function private.app_notice_still_eligible(public.launch_notification_outbox) from public,anon,authenticated,service_role;

create or replace function private.queue_due_team_clash_notifications(run_at timestamptz)
returns integer language plpgsql security definer set search_path='' as $$
declare queued_count integer;
begin
  if not exists(select 1 from private.launch_notification_pilot_isolation) and not exists(select 1 from private.launch_app_release) then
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
    where m.date is not null and m.status in ('Scheduled','Rain Delay')
      and private.is_launch_match_published(m.id)
  ), recipients as (
    select distinct d.id,d.home_name,d.away_name,d.deadline_at,p.id as profile_id
    from due_matches d
    join public.launch_season_roster_memberships m on m.season_id=d.season_id
      and m.team_id in (d.home_team_id,d.away_team_id) and m.status='Active'
    join private.launch_enabled_app_teams t on t.team_id=m.team_id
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
  return queued_count + private.queue_recent_result_notifications(run_at);
end;
$$;

create or replace function private.claim_push_notification_outbox(p_limit integer default 50)
returns setof public.launch_notification_outbox language plpgsql security definer set search_path='' as $$
begin
 if p_limit is null or p_limit<1 or p_limit>200 then raise exception 'Push claim limit must be between 1 and 200.' using errcode='22023'; end if;
 if not exists(select 1 from public.launch_push_config where id='default' and enabled) then return; end if;
 update public.launch_notification_outbox item
 set skipped_at=now(),processing_at=null,last_error='Notification expired before delivery.'
 where sent_at is null and skipped_at is null and expires_at<=now()
 and (processing_at is null or processing_at<now()-interval '5 minutes');
 update public.launch_notification_outbox item
 set skipped_at=now(),processing_at=null,last_error='Notification no longer eligible for delivery.'
 where sent_at is null and skipped_at is null and source_type in ('clubhouse_announcement','clubhouse_poll','match_result','friday_attendance_reminder')
 and (processing_at is null or processing_at<now()-interval '5 minutes')
 and not private.app_notice_still_eligible(item);
 return query
 with picked as (
 select item.id from public.launch_notification_outbox item
 where item.sent_at is null and item.skipped_at is null and item.expires_at>now()
 and (item.processing_at is null or item.processing_at<now()-interval '5 minutes')
 and (item.source_type not in ('clubhouse_announcement','clubhouse_poll','match_result','friday_attendance_reminder') or private.app_notice_still_eligible(item))
 order by item.created_at,item.id for update skip locked limit p_limit
 )
 update public.launch_notification_outbox item set processing_at=now(),attempts=item.attempts+1
 from picked where item.id=picked.id returning item.*;
end;
$$;
commit;
