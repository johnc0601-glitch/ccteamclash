-- Staging-only enforcement is explicitly enabled by an administrator.
-- Empty switch preserves the existing non-pilot notification behavior.
begin;
create table private.launch_notification_pilot_isolation (singleton boolean primary key default true check(singleton));
alter table private.launch_notification_pilot_isolation enable row level security;
revoke all on private.launch_notification_pilot_isolation from public,anon,authenticated;
create function private.notification_pilot_write_allowed()
returns boolean language sql stable security definer set search_path=''
as $$
select not exists(select 1 from private.launch_notification_pilot_isolation) or private.get_notification_pilot_access();
$$;
revoke all on function private.notification_pilot_write_allowed() from public,anon,authenticated;
grant execute on function private.notification_pilot_write_allowed() to authenticated;
create function private.notification_pilot_subscription_allowed(p_endpoint text,p_key text,p_auth text)
returns boolean language sql stable security definer set search_path=''
as $$
select not exists(select 1 from private.launch_notification_pilot_isolation)
or (private.get_notification_pilot_access()
and exists(select 1 from public.launch_push_config where id='default' and enabled)
and char_length(p_endpoint)<=4096
and p_endpoint ~ '^https://(fcm[.]googleapis[.]com|updates[.]push[.]services[.]mozilla[.]com|web[.]push[.]apple[.]com|wns[.]windows[.]com|([a-zA-Z0-9-]+[.])+push[.]apple[.]com|([a-zA-Z0-9-]+[.])+notify[.]windows[.]com)/[^[:space:]]+$'
and strpos(p_endpoint,chr(92))=0
and p_key ~ '^B[A-Za-z0-9_-]{85}[AEIMQUYcgkosw048]$'
and p_auth ~ '^[A-Za-z0-9_-]{21}[AQgw]$');
$$;
revoke all on function private.notification_pilot_subscription_allowed(text,text,text) from public,anon,authenticated;
grant execute on function private.notification_pilot_subscription_allowed(text,text,text) to authenticated;
create policy "pilot notification preference insert gate" on public.launch_notification_preferences as restrictive for insert to authenticated with check (private.notification_pilot_write_allowed());
create policy "pilot notification preference update gate" on public.launch_notification_preferences as restrictive for update to authenticated using (private.notification_pilot_write_allowed()) with check (private.notification_pilot_write_allowed());
create policy "pilot subscription insert gate" on public.launch_push_subscriptions as restrictive for insert to authenticated with check (private.notification_pilot_subscription_allowed(endpoint,p256dh,auth_secret));
create policy "pilot subscription update gate" on public.launch_push_subscriptions as restrictive for update to authenticated using (private.notification_pilot_write_allowed()) with check (private.notification_pilot_subscription_allowed(endpoint,p256dh,auth_secret));
commit;
