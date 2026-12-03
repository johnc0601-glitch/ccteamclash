-- Revalidate each exact claimed delivery and device immediately before sending.
begin;
create function private.push_device_delivery_eligible(p_item_id uuid,p_attempt integer,p_processing_at timestamptz,p_subscription_id uuid,p_endpoint text)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(
 select 1 from public.launch_notification_outbox item
 join public.launch_push_subscriptions sub on sub.profile_id=item.profile_id
 join public.launch_profiles profile on profile.id=item.profile_id
 where item.id=p_item_id and item.attempts=p_attempt and item.processing_at=p_processing_at
 and item.processing_at>now()-interval '5 minutes' and item.expires_at>now()
 and item.sent_at is null and item.skipped_at is null
 and sub.id=p_subscription_id and sub.endpoint=p_endpoint and sub.enabled
 and profile.status='Approved' and profile.account_deleted_at is null and profile.user_id is not null
 and exists(select 1 from public.launch_push_config where id='default' and enabled)
 and (
 case when item.source_type in ('clubhouse_announcement','clubhouse_poll','match_result','friday_attendance_reminder')
 then private.app_notice_still_eligible(item)
 else not exists(select 1 from private.launch_app_release) and not exists(select 1 from private.launch_notification_pilot_isolation)
 end
 )
 );
$$;
revoke all on function private.push_device_delivery_eligible(uuid,integer,timestamptz,uuid,text) from public,anon,authenticated;
grant execute on function private.push_device_delivery_eligible(uuid,integer,timestamptz,uuid,text) to service_role;
create function public.push_device_delivery_eligible(p_item_id uuid,p_attempt integer,p_processing_at timestamptz,p_subscription_id uuid,p_endpoint text)
returns boolean language sql stable security invoker set search_path=''
begin atomic select private.push_device_delivery_eligible(p_item_id,p_attempt,p_processing_at,p_subscription_id,p_endpoint); end;
revoke all on function public.push_device_delivery_eligible(uuid,integer,timestamptz,uuid,text) from public,anon,authenticated;
grant execute on function public.push_device_delivery_eligible(uuid,integer,timestamptz,uuid,text) to service_role;
commit;
