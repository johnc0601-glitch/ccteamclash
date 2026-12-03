begin;
-- Preserve all public RPC signatures and account-only Free Agency.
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

alter function public.change_launch_player_application_requested_team(uuid,text) set schema private;
CREATE OR REPLACE FUNCTION private.change_launch_player_application_requested_team(target_application_id uuid, target_requested_team_id text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  application record;
begin
  select candidate.id, candidate.profile_id, candidate.season_id, candidate.status
  into application
  from public.launch_player_applications candidate
  join public.launch_profiles profile on profile.id = candidate.profile_id
  where candidate.id = target_application_id
    and profile.user_id = (select auth.uid())
    and profile.account_deleted_at is null
    and profile.role = 'Player'
    and profile.status = 'Pending'
  for update of candidate;

  if application.id is null then
    raise exception 'Pending player application access is required.' using errcode = '42501';
  end if;

  if application.status <> 'Pending' then
    raise exception 'Only a Pending player application can change requested team.' using errcode = '23514';
  end if;

  if target_requested_team_id is null
    or btrim(target_requested_team_id) = ''
    or not exists (
      select 1
      from public.launch_season_teams season_team
      where season_team.season_id = application.season_id
        and season_team.team_id = target_requested_team_id
    )
  then
    raise exception 'That team is not enrolled in the application season.' using errcode = '23514';
  end if;

  perform private.require_open_launch_player_application_season(application.season_id,target_requested_team_id);

  update public.launch_player_applications
  set requested_team_id = target_requested_team_id,
      updated_at = clock_timestamp()
  where id = application.id;

  return application.id;
end;
$function$;
revoke all on function private.change_launch_player_application_requested_team(uuid,text) from public,anon;
grant execute on function private.change_launch_player_application_requested_team(uuid,text) to authenticated;
create function public.change_launch_player_application_requested_team(target_application_id uuid, target_requested_team_id text) returns uuid language sql volatile security invoker set search_path=''
begin atomic select private.change_launch_player_application_requested_team(target_application_id,target_requested_team_id); end;
revoke all on function public.change_launch_player_application_requested_team(uuid,text) from public,anon;
grant execute on function public.change_launch_player_application_requested_team(uuid,text) to authenticated;

alter function public.submit_launch_free_agent_application(text,text,text) set schema private;
CREATE OR REPLACE FUNCTION private.submit_launch_free_agent_application(target_season_id text, target_player_type text, target_gender text)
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
  played_before_snapshot boolean;
begin
  select profile.*
  into actor_profile
  from public.launch_profiles profile
  where profile.user_id = (select auth.uid())
    and profile.account_deleted_at is null
    and profile.status in ('Pending', 'Approved')
  limit 1;

  if actor_profile.id is null then
    raise exception 'A signed-in league account is required to join Free Agency.' using errcode = '42501';
  end if;

  if target_player_type is null or target_player_type not in ('Adult', 'Junior') then
    raise exception 'Player type must be Adult or Junior.' using errcode = '23514';
  end if;

  if actor_profile.player_id is not null then
    select player.gender
    into canonical_gender
    from public.launch_players player
    where player.id = actor_profile.player_id;

    if private.is_launch_player_gender_locked(actor_profile.player_id) then
      if canonical_gender not in ('Male', 'Female') then
        raise exception 'Locked player gender is missing. Commissioner review is required.' using errcode = '23514';
      end if;
      resolved_gender := canonical_gender;
    end if;
  end if;

  if resolved_gender is null or resolved_gender not in ('Male', 'Female') then
    raise exception 'Gender must be Male or Female.' using errcode = '23514';
  end if;

  if not exists (
    select 1
    from public.launch_seasons season
    where season.id = target_season_id
      and season.active = true
      and season.published = true
      and season.archived = false
      and season.registration_open = true
  ) then
    raise exception 'Free Agency requires the open current season.' using errcode = '23514';
  end if;

  played_before_snapshot := coalesce(actor_profile.played_before, false);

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
      actor_profile.id, target_season_id, null,
      target_player_type, resolved_gender, played_before_snapshot
    ) returning id into application_id;
  else
    update public.launch_player_applications
    set requested_team_id = null,
        player_type = target_player_type,
        gender = resolved_gender,
        played_before = played_before_snapshot,
        reviewed_at = null,
        reviewed_by = null,
        updated_at = registration_timestamp
    where id = existing_application.id
    returning id into application_id;
  end if;

  return application_id;
end;
$function$;
revoke all on function private.submit_launch_free_agent_application(text,text,text) from public,anon;
grant execute on function private.submit_launch_free_agent_application(text,text,text) to authenticated;
create function public.submit_launch_free_agent_application(target_season_id text, target_player_type text, target_gender text) returns uuid language sql volatile security invoker set search_path=''
begin atomic select private.submit_launch_free_agent_application(target_season_id,target_player_type,target_gender); end;
revoke all on function public.submit_launch_free_agent_application(text,text,text) from public,anon;
grant execute on function public.submit_launch_free_agent_application(text,text,text) to authenticated;

alter function public.submit_launch_free_agent_application(text,text,text,text,integer) set schema private;
CREATE OR REPLACE FUNCTION private.submit_launch_free_agent_application(target_season_id text, target_player_type text, target_gender text, target_pdga_number text, target_pdga_rating integer)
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
  played_before_snapshot boolean;
  normalized_pdga_number text := btrim(coalesce(target_pdga_number, ''));
begin
  select profile.*
  into actor_profile
  from public.launch_profiles profile
  where profile.user_id = (select auth.uid())
    and profile.account_deleted_at is null
    and profile.status in ('Pending', 'Approved')
  limit 1;

  if actor_profile.id is null then
    raise exception 'A signed-in league account is required to join Free Agency.' using errcode = '42501';
  end if;

  if target_player_type is null or target_player_type not in ('Adult', 'Junior') then
    raise exception 'Player type must be Adult or Junior.' using errcode = '23514';
  end if;

  if normalized_pdga_number <> ''
     and (normalized_pdga_number !~ '^[0-9]+$' or char_length(normalized_pdga_number) > 10) then
    raise exception 'PDGA number must contain digits only.' using errcode = '23514';
  end if;

  if target_pdga_rating is not null
     and (target_pdga_rating < 1 or target_pdga_rating > 2000) then
    raise exception 'Enter a valid PDGA rating.' using errcode = '23514';
  end if;

  if actor_profile.player_id is not null then
    select player.gender
    into canonical_gender
    from public.launch_players player
    where player.id = actor_profile.player_id;

    if private.is_launch_player_gender_locked(actor_profile.player_id) then
      if canonical_gender not in ('Male', 'Female') then
        raise exception 'Locked player gender is missing. Commissioner review is required.' using errcode = '23514';
      end if;
      resolved_gender := canonical_gender;
    end if;
  end if;

  if resolved_gender is null or resolved_gender not in ('Male', 'Female') then
    raise exception 'Gender must be Male or Female.' using errcode = '23514';
  end if;

  if not exists (
    select 1
    from public.launch_seasons season
    where season.id = target_season_id
      and season.active = true
      and season.published = true
      and season.archived = false
      and season.registration_open = true
  ) then
    raise exception 'Free Agency requires the open current season.' using errcode = '23514';
  end if;

  played_before_snapshot := coalesce(actor_profile.played_before, false);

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
      profile_id, season_id, requested_team_id, player_type, gender, played_before,
      submitted_pdga_number, submitted_pdga_rating
    ) values (
      actor_profile.id, target_season_id, null,
      target_player_type, resolved_gender, played_before_snapshot,
      normalized_pdga_number, target_pdga_rating
    ) returning id into application_id;
  else
    update public.launch_player_applications
    set requested_team_id = null,
        player_type = target_player_type,
        gender = resolved_gender,
        played_before = played_before_snapshot,
        submitted_pdga_number = normalized_pdga_number,
        submitted_pdga_rating = target_pdga_rating,
        reviewed_at = null,
        reviewed_by = null,
        updated_at = registration_timestamp
    where id = existing_application.id
    returning id into application_id;
  end if;

  return application_id;
end;
$function$;
revoke all on function private.submit_launch_free_agent_application(text,text,text,text,integer) from public,anon;
grant execute on function private.submit_launch_free_agent_application(text,text,text,text,integer) to authenticated;
create function public.submit_launch_free_agent_application(target_season_id text, target_player_type text, target_gender text, target_pdga_number text, target_pdga_rating integer) returns uuid language sql volatile security invoker set search_path=''
begin atomic select private.submit_launch_free_agent_application(target_season_id,target_player_type,target_gender,target_pdga_number,target_pdga_rating); end;
revoke all on function public.submit_launch_free_agent_application(text,text,text,text,integer) from public,anon;
grant execute on function public.submit_launch_free_agent_application(text,text,text,text,integer) to authenticated;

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
