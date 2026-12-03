-- Queue new team updates transactionally, without exposing private text on a device.
-- Both announcements and polls respect the existing captain_announcements preference.
begin;
create function private.queue_clubhouse_organization_notice()
returns trigger language plpgsql security definer set search_path='' as $$
declare notice_type text; notice_title text; notice_body text; destination text; expiry timestamptz;
begin
 if not exists(select 1 from public.launch_push_config where id='default' and enabled)
   or not private.is_preparation_pilot_team(new.team_id) then return new; end if;
 if tg_table_name='launch_clubhouse_announcements' then
   notice_type:='clubhouse_announcement'; notice_title:='New captain announcement';
   notice_body:='Open your private Clubhouse to read the update.';
   destination:='/clubhouse#announcement-'||new.id::text; expiry:=new.created_at+interval '2 days';
 elsif tg_table_name='launch_clubhouse_polls' then
   notice_type:='clubhouse_poll'; notice_title:='New team poll';
   notice_body:='Open your private Clubhouse to vote.';
   destination:='/clubhouse#poll-'||new.id::text; expiry:=least(new.closes_at,new.created_at+interval '2 days');
 else return new; end if;
 insert into public.launch_notification_outbox(profile_id,category,title,body,url,source_type,source_id,expires_at)
 select distinct p.id,'captain_announcements',notice_title,notice_body,destination,notice_type,new.id::text,expiry
 from public.launch_profiles p
 join public.launch_players pl on pl.id=p.player_id and pl.active
 join public.launch_season_roster_memberships m on m.player_id=pl.id and m.season_id=new.season_id and m.team_id=new.team_id and m.status='Active'
 join public.launch_seasons s on s.id=m.season_id and s.active and s.published and not s.archived
 join public.launch_notification_preferences pref on pref.profile_id=p.id and pref.captain_announcements
 where p.id<>new.author_profile_id and p.status='Approved' and p.account_deleted_at is null and p.user_id is not null
 and p.role in ('Player','Captain','Commissioner')
 and exists(select 1 from public.launch_push_subscriptions sub where sub.profile_id=p.id and sub.enabled)
 on conflict(profile_id,category,source_type,source_id) do nothing;
 return new;
end;
$$;
revoke all on function private.queue_clubhouse_organization_notice() from public,anon,authenticated;
create trigger queue_clubhouse_announcement after insert on private.launch_clubhouse_announcements for each row execute function private.queue_clubhouse_organization_notice();
create trigger queue_clubhouse_poll after insert on private.launch_clubhouse_polls for each row execute function private.queue_clubhouse_organization_notice();

-- At claim time, re-check the source, recipient and preference. Never deliver
-- an archived announcement, closed/answered poll or another team's update.
create function private.clubhouse_notice_still_eligible(item public.launch_notification_outbox)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(
  select 1 from (
   select a.id::text as source_id,a.season_id,a.team_id,a.author_profile_id
   from private.launch_clubhouse_announcements a
   where item.source_type='clubhouse_announcement' and a.archived_at is null
   union all
   select poll.id::text,poll.season_id,poll.team_id,poll.author_profile_id
   from private.launch_clubhouse_polls poll
   where item.source_type='clubhouse_poll' and poll.closed_at is null and poll.closes_at>now()
   and not exists(select 1 from private.launch_clubhouse_poll_votes v join public.launch_profiles p on p.player_id=v.player_id where v.poll_id=poll.id and p.id=item.profile_id)
  ) source
  join public.launch_seasons s on s.id=source.season_id and s.active and s.published and not s.archived
  join public.launch_season_roster_memberships m on m.season_id=s.id and m.team_id=source.team_id and m.status='Active'
  join public.launch_players pl on pl.id=m.player_id and pl.active
  join public.launch_profiles p on p.player_id=pl.id and p.id=item.profile_id and p.status='Approved' and p.account_deleted_at is null and p.user_id is not null
  join public.launch_notification_preferences pref on pref.profile_id=p.id and pref.captain_announcements
  where source.source_id=item.source_id and p.id<>source.author_profile_id
   and p.role in ('Player','Captain','Commissioner') and private.is_preparation_pilot_team(source.team_id)
   and exists(select 1 from public.launch_push_subscriptions sub where sub.profile_id=p.id and sub.enabled)
 );
$$;
revoke all on function private.clubhouse_notice_still_eligible(public.launch_notification_outbox) from public,anon,authenticated;

-- Existing service-only dispatch contract remains unchanged.
alter function public.claim_push_notification_outbox(integer) set schema private;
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
 set skipped_at=now(),processing_at=null,last_error='Team update no longer eligible for delivery.'
 where sent_at is null and skipped_at is null and source_type in ('clubhouse_announcement','clubhouse_poll')
 and (processing_at is null or processing_at<now()-interval '5 minutes')
 and not private.clubhouse_notice_still_eligible(item);
 return query
 with picked as (
 select item.id from public.launch_notification_outbox item
 where item.sent_at is null and item.skipped_at is null and item.expires_at>now()
 and (item.processing_at is null or item.processing_at<now()-interval '5 minutes')
 and (item.source_type not in ('clubhouse_announcement','clubhouse_poll') or private.clubhouse_notice_still_eligible(item))
 order by item.created_at,item.id for update skip locked limit p_limit
 )
 update public.launch_notification_outbox item set processing_at=now(),attempts=item.attempts+1
 from picked where item.id=picked.id returning item.*;
end;
$$;
revoke all on function private.claim_push_notification_outbox(integer) from public,anon,authenticated;
grant execute on function private.claim_push_notification_outbox(integer) to service_role;
create function public.claim_push_notification_outbox(p_limit integer default 50)
returns setof public.launch_notification_outbox language sql volatile security invoker set search_path=''
begin atomic select * from private.claim_push_notification_outbox(p_limit); end;
revoke all on function public.claim_push_notification_outbox(integer) from public,anon,authenticated;
grant execute on function public.claim_push_notification_outbox(integer) to service_role;
commit;
