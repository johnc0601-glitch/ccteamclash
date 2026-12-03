-- Production ordinary registration only. Preserve Free Agency and requested-team changes.
-- Compared against production; only deletion-state and null-input guards differ.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
do $$
begin
 if pg_catalog.md5(pg_catalog.pg_get_functiondef('public.cancel_launch_player_application(uuid)'::regprocedure)) <> '28f50c36a198c192fb33b3216e2adda7'
 or pg_catalog.md5(pg_catalog.pg_get_functiondef('public.submit_launch_player_application(text,text,text,text,boolean)'::regprocedure)) <> '3d5e50a32bfd13dd2bd885eb08cc723a' then
  raise exception 'Production registration definitions changed; review before installation.';
 end if;
end;
$$;
alter function public.cancel_launch_player_application(uuid) set schema private;
CREATE OR REPLACE FUNCTION private.cancel_launch_player_application(target_application_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  application_id uuid;
begin
  update public.launch_player_applications application
  set status = 'Cancelled',
      updated_at = clock_timestamp()
  from public.launch_profiles profile
  where application.id = target_application_id
    and profile.id = application.profile_id
    and profile.user_id = (select auth.uid())
    and profile.account_deleted_at is null
    and profile.role = 'Player'
    and profile.status = 'Pending'
    and application.status = 'Pending'
  returning application.id into application_id;

  if application_id is null then
    raise exception 'Only your Pending player application can be cancelled.' using errcode = '42501';
  end if;

  return application_id;
end;
$function$;
revoke all on function private.cancel_launch_player_application(uuid) from public,anon;
grant execute on function private.cancel_launch_player_application(uuid) to authenticated;
create function public.cancel_launch_player_application(target_application_id uuid) returns uuid language sql volatile security invoker set search_path=''
begin atomic select private.cancel_launch_player_application(target_application_id); end;
revoke all on function public.cancel_launch_player_application(uuid) from public,anon;
grant execute on function public.cancel_launch_player_application(uuid) to authenticated;


alter function public.submit_launch_player_application(text,text,text,text,boolean) set schema private;
CREATE OR REPLACE FUNCTION private.submit_launch_player_application(target_season_id text, target_requested_team_id text, target_player_type text, target_gender text, target_played_before boolean)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor_profile public.launch_profiles%rowtype;
  existing_application record;
  application_id uuid;
  registration_timestamp timestamptz := clock_timestamp();
  canonical_gender text;
  resolved_gender text := target_gender;
begin
  select profile.*
  into actor_profile
  from public.launch_profiles profile
  where profile.user_id = (select auth.uid())
    and profile.account_deleted_at is null
    and profile.status = 'Approved'
    and profile.player_id is not null
    and profile.played_before is not null
  limit 1;

  if actor_profile.id is null then
    raise exception 'Finish your one-time Player Setup before registering for a season.' using errcode = '42501';
  end if;

  if target_player_type is null or target_player_type not in ('Adult', 'Junior') then
    raise exception 'Player type must be Adult or Junior.' using errcode = '23514';
  end if;

  select player.gender into canonical_gender
  from public.launch_players player
  where player.id = actor_profile.player_id;

  if private.is_launch_player_gender_locked(actor_profile.player_id) then
    if canonical_gender not in ('Male', 'Female') then
      raise exception 'Locked player gender is missing. Commissioner review is required.' using errcode = '23514';
    end if;
    resolved_gender := canonical_gender;
  end if;

  if resolved_gender is null or resolved_gender not in ('Male', 'Female') then
    raise exception 'Gender must be Male or Female.' using errcode = '23514';
  end if;

  perform private.require_open_launch_player_application_season(
    target_season_id,
    target_requested_team_id
  );

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(actor_profile.id || ':' || target_season_id, 0)
  );

  select application.id, application.status
  into existing_application
  from public.launch_player_applications application
  where application.profile_id = actor_profile.id
    and application.season_id = target_season_id
  for update;

  if existing_application.id is not null and existing_application.status <> 'Pending' then
    raise exception 'This season registration is already finalized.' using errcode = '23514';
  end if;

  if existing_application.id is null then
    insert into public.launch_player_applications(
      profile_id, season_id, requested_team_id, player_type, gender, played_before
    ) values (
      actor_profile.id, target_season_id, target_requested_team_id,
      target_player_type, resolved_gender, actor_profile.played_before
    ) returning id into application_id;
  else
    update public.launch_player_applications
    set requested_team_id = target_requested_team_id,
        player_type = target_player_type,
        gender = resolved_gender,
        played_before = actor_profile.played_before,
        updated_at = registration_timestamp
    where id = existing_application.id
    returning id into application_id;
  end if;

  return application_id;
end;
$function$;
revoke all on function private.submit_launch_player_application(text,text,text,text,boolean) from public,anon;
grant execute on function private.submit_launch_player_application(text,text,text,text,boolean) to authenticated;
create function public.submit_launch_player_application(target_season_id text, target_requested_team_id text, target_player_type text, target_gender text, target_played_before boolean) returns uuid language sql volatile security invoker set search_path=''
begin atomic select private.submit_launch_player_application(target_season_id,target_requested_team_id,target_player_type,target_gender,target_played_before); end;
revoke all on function public.submit_launch_player_application(text,text,text,text,boolean) from public,anon;
grant execute on function public.submit_launch_player_application(text,text,text,text,boolean) to authenticated;


commit;
