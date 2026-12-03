begin;
-- Preserve existing rating and account-history behavior; restrict privileged entrypoints.
alter function public.self_delete_launch_account(text) set schema private;
alter function public.commissioner_delete_launch_account(text) set schema private;
alter function public.finalize_clash_rating_event(text,text,integer,text,text,jsonb,jsonb) set schema private;
alter function public.prepare_clash_rating_correction(text) set schema private;
CREATE OR REPLACE FUNCTION private.self_delete_launch_account(confirmation text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor_user_id uuid := (select auth.uid());
  actor_profile public.launch_profiles%rowtype;
  remaining_commissioners integer;
begin
  if actor_user_id is null then
    raise exception 'Sign in before deleting your account.' using errcode = '42501';
  end if;

  if confirmation is distinct from 'DELETE' then
    raise exception 'Type DELETE to confirm account deletion.' using errcode = '22023';
  end if;

  -- Serialize both deletion paths so the last approved commissioner is preserved.
  perform pg_catalog.pg_advisory_xact_lock(18472061, 1);

  select profile.*
  into actor_profile
  from public.launch_profiles profile
  where profile.user_id = actor_user_id and profile.account_deleted_at is null
  for update;

  if actor_profile.id is null then
    raise exception 'Account profile not found.' using errcode = 'P0002';
  end if;

  if actor_profile.role = 'Commissioner' and actor_profile.status = 'Approved' then
    select count(*)
    into remaining_commissioners
    from public.launch_profiles profile
    where profile.role = 'Commissioner'
      and profile.status = 'Approved'
      and profile.id <> actor_profile.id
      and profile.user_id is not null and profile.account_deleted_at is null;

    if remaining_commissioners < 1 then
      raise exception 'Assign another approved commissioner before deleting the last commissioner account.' using errcode = '42501';
    end if;
  end if;

  delete from public.launch_push_subscriptions where profile_id=actor_profile.id;
  perform private.anonymize_launch_account(actor_profile.id, actor_user_id, null);
  return actor_profile.id;
end;
$function$;
CREATE OR REPLACE FUNCTION private.commissioner_delete_launch_account(target_profile_id text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor_profile_id text;
  target_profile public.launch_profiles%rowtype;
begin
  perform pg_catalog.pg_advisory_xact_lock(18472061, 1);
  select profile.id
  into actor_profile_id
  from public.launch_profiles profile
  where profile.user_id = (select auth.uid())
    and profile.role = 'Commissioner'
    and profile.status = 'Approved'
    and profile.account_deleted_at is null
  limit 1;

  if actor_profile_id is null then
    raise exception 'Approved Commissioner access is required.' using errcode = '42501';
  end if;

  if target_profile_id = actor_profile_id then
    raise exception 'Use self-service account deletion for your own account.' using errcode = '42501';
  end if;

  select profile.*
  into target_profile
  from public.launch_profiles profile
  where profile.id = target_profile_id
  for update;

  if target_profile.id is null then
    raise exception 'Account profile not found.' using errcode = 'P0002';
  end if;

  if target_profile.user_id is null then
    raise exception 'That account has already been deleted.' using errcode = '22023';
  end if;

  delete from public.launch_push_subscriptions where profile_id=target_profile.id;
  perform private.anonymize_launch_account(
    target_profile.id,
    target_profile.user_id,
    actor_profile_id
  );

  return target_profile.id;
end;
$function$;
create or replace function private.is_launch_commissioner()
returns boolean language sql security definer set search_path='' set row_security=off
as $$
 select exists(select 1 from public.launch_profiles p where p.user_id=auth.uid()
 and p.role='Commissioner' and p.status='Approved' and p.account_deleted_at is null);
$$;
revoke all on function private.self_delete_launch_account(text) from public,anon;
grant execute on function private.self_delete_launch_account(text) to authenticated;
create function public.self_delete_launch_account(confirmation text) returns text language sql volatile security invoker set search_path=''
begin atomic select private.self_delete_launch_account(confirmation); end;
revoke all on function public.self_delete_launch_account(text) from public,anon;
grant execute on function public.self_delete_launch_account(text) to authenticated;
revoke all on function private.commissioner_delete_launch_account(text) from public,anon;
grant execute on function private.commissioner_delete_launch_account(text) to authenticated;
create function public.commissioner_delete_launch_account(target_profile_id text) returns text language sql volatile security invoker set search_path=''
begin atomic select private.commissioner_delete_launch_account(target_profile_id); end;
revoke all on function public.commissioner_delete_launch_account(text) from public,anon;
grant execute on function public.commissioner_delete_launch_account(text) to authenticated;
revoke all on function private.finalize_clash_rating_event(text,text,integer,text,text,jsonb,jsonb) from public,anon;
grant execute on function private.finalize_clash_rating_event(text,text,integer,text,text,jsonb,jsonb) to authenticated;
create function public.finalize_clash_rating_event(p_season_id text,p_event_key text,p_event_order integer,p_event_label text,p_algorithm_version text,p_rows jsonb,p_ledger jsonb) returns uuid language sql volatile security invoker set search_path=''
begin atomic select private.finalize_clash_rating_event(p_season_id,p_event_key,p_event_order,p_event_label,p_algorithm_version,p_rows,p_ledger); end;
revoke all on function public.finalize_clash_rating_event(text,text,integer,text,text,jsonb,jsonb) from public,anon;
grant execute on function public.finalize_clash_rating_event(text,text,integer,text,text,jsonb,jsonb) to authenticated;
revoke all on function private.prepare_clash_rating_correction(text) from public,anon;
grant execute on function private.prepare_clash_rating_correction(text) to authenticated;
create function public.prepare_clash_rating_correction(p_event_key text) returns jsonb language sql volatile security invoker set search_path=''
begin atomic select private.prepare_clash_rating_correction(p_event_key); end;
revoke all on function public.prepare_clash_rating_correction(text) from public,anon;
grant execute on function public.prepare_clash_rating_correction(text) to authenticated;
commit;
