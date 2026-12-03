begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
do $$
begin
  if pg_catalog.md5(pg_catalog.pg_get_functiondef('public.commissioner_add_unclaimed_player_to_active_season(text,text,text)'::regprocedure)) <> 'c655d664c6ba62c6225789814a545860'
     or pg_catalog.md5(pg_catalog.pg_get_functiondef('public.commissioner_route_player_to_captain(text,text,text,text)'::regprocedure)) <> 'e93c28e5966ad3903ce0f5fca542c979' then
    raise exception 'Production routing implementation changed; review before installation.';
  end if;
end;
$$;

-- Keep roster locks, transfers, gender locks and captain review behavior intact.
alter function public.commissioner_add_unclaimed_player_to_active_season(text,text,text) set schema private;
alter function public.commissioner_route_player_to_captain(text,text,text,text) set schema private;
CREATE OR REPLACE FUNCTION private.commissioner_add_unclaimed_player_to_active_season(target_player_id text, target_team_id text, confirmed_gender text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  commissioner_id text;
  active_season_id text;
  player_record public.launch_players%rowtype;
  existing_membership public.launch_season_roster_memberships%rowtype;
  membership_id uuid;
  target_category text;
  ts timestamptz := pg_catalog.clock_timestamp();
begin
  select profile.id into commissioner_id
  from public.launch_profiles profile
  where profile.user_id = (select auth.uid())
    and profile.role = 'Commissioner'
    and profile.status = 'Approved'
    and profile.account_deleted_at is null
  limit 1;

  if commissioner_id is null then
    raise exception 'Approved commissioner access is required.' using errcode = '42501';
  end if;

  select season.id into active_season_id
  from public.launch_seasons season
  where season.active = true
    and season.published = true
    and season.archived = false
  order by season.year desc, season.created_at desc
  limit 1;

  if active_season_id is null then
    raise exception 'No active published season is available.' using errcode = 'P0002';
  end if;

  if not exists (
    select 1 from public.launch_season_teams season_team
    where season_team.season_id = active_season_id
      and season_team.team_id = target_team_id
  ) then
    raise exception 'That team is not enrolled in the active season.' using errcode = '23514';
  end if;

  select player.* into player_record
  from public.launch_players player
  where player.id = target_player_id
  for update;

  if player_record.id is null then
    raise exception 'Player record not found.' using errcode = 'P0002';
  end if;

  if player_record.gender not in ('Male', 'Female') then
    raise exception 'Player division requires commissioner review.' using errcode = '23514';
  end if;

  if confirmed_gender is distinct from player_record.gender then
    raise exception 'Player division has changed; review the record before assigning.' using errcode = '23514';
  end if;

  if exists (
    select 1 from public.launch_profiles profile
    where profile.player_id = player_record.id
  ) then
    raise exception 'This player has a linked account; use the registered-player workflow.' using errcode = '23514';
  end if;

  select membership.* into existing_membership
  from public.launch_season_roster_memberships membership
  where membership.season_id = active_season_id
    and membership.player_id = player_record.id
  for update;

  if existing_membership.id is not null and existing_membership.status = 'Active' then
    if existing_membership.team_id <> target_team_id then
      raise exception 'Player is on another team; use the separate transfer workflow.' using errcode = '23514';
    end if;
    return existing_membership.id;
  end if;

  if player_record.current_team_id is not null then
    raise exception 'Player has an existing team assignment; review before proceeding.' using errcode = '23514';
  end if;

  if existing_membership.id is not null
     and private.is_launch_season_roster_rules_locked(active_season_id, ts) then
    raise exception 'Previously dropped members cannot be reactivated after season roster lock.' using errcode = '42501';
  end if;

  if not player_record.active then
    update public.launch_players
    set active = true, updated_at = ts
    where id = player_record.id;
  end if;

  target_category := case when player_record.gender = 'Female' then 'Women' else 'Men' end;

  if existing_membership.id is not null then
    update public.launch_season_roster_memberships
    set team_id = target_team_id,
        roster_category = target_category,
        status = 'Active',
        added_by = commissioner_id,
        added_at = ts,
        dropped_by = null,
        dropped_at = null,
        updated_at = ts
    where id = existing_membership.id
    returning id into membership_id;
  else
    insert into public.launch_season_roster_memberships (
      season_id, team_id, player_id, roster_category, status, added_by,
      added_at, created_at, updated_at
    ) values (
      active_season_id, target_team_id, player_record.id, target_category, 'Active',
      commissioner_id, ts, ts, ts
    )
    returning id into membership_id;
  end if;

  -- Keep the directory's current team in sync with the season membership.
  -- The existing membership audit trigger records who made this change.
  update public.launch_players
  set current_team_id = target_team_id,
      updated_at = ts
  where id = player_record.id;

  -- Do not alter match-specific rosters or frozen snapshots.
  return membership_id;
end;
$function$;
CREATE OR REPLACE FUNCTION private.commissioner_route_player_to_captain(target_profile_id text, target_requested_team_id text, target_player_type text, target_gender text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  commissioner_id text;
  target_profile public.launch_profiles%rowtype;
  target_player public.launch_players%rowtype;
  active_season_id text;
  active_membership public.launch_season_roster_memberships%rowtype;
  derived_played_before boolean;
  application_id uuid;
  resolved_gender text := target_gender;
  ts timestamptz := clock_timestamp();
begin
  select profile.id into commissioner_id
  from public.launch_profiles profile
  where profile.user_id = (select auth.uid())
    and profile.role = 'Commissioner'
    and profile.status = 'Approved'
    and profile.account_deleted_at is null
  limit 1;

  if commissioner_id is null then
    raise exception 'Approved Commissioner access is required.' using errcode = '42501';
  end if;

  if target_player_type is null or target_player_type not in ('Adult', 'Junior') then
    raise exception 'Player type must be Adult or Junior.' using errcode = '23514';
  end if;

  if target_gender is null or target_gender not in ('Male', 'Female') then
    raise exception 'Player division must be Male or Female.' using errcode = '23514';
  end if;

  select profile.* into target_profile
  from public.launch_profiles profile
  where profile.id = target_profile_id
  for update;

  if target_profile.id is null
     or target_profile.account_deleted_at is not null
     or target_profile.user_id is null
     or target_profile.status in ('Rejected', 'Suspended')
     or target_profile.player_id is null then
    raise exception 'An active linked player account is required.' using errcode = 'P0002';
  end if;

  select player.* into target_player
  from public.launch_players player
  where player.id = target_profile.player_id
  for update;

  if target_player.id is null then
    raise exception 'Linked player record not found.' using errcode = 'P0002';
  end if;

  if private.is_launch_player_gender_locked(target_player.id) then
    if target_player.gender not in ('Male', 'Female') then
      raise exception 'Locked player gender is missing. Commissioner review is required.' using errcode = '23514';
    end if;
    if resolved_gender is distinct from target_player.gender then
      raise exception 'Player gender is permanently locked because a season has started.' using errcode = '23514';
    end if;
    resolved_gender := target_player.gender;
  end if;

  select season.id into active_season_id
  from public.launch_seasons season
  where season.active = true
    and season.published = true
    and season.registration_open = true
    and season.archived = false
  order by season.year desc, season.created_at desc
  limit 1;

  if active_season_id is null then
    raise exception 'No active season is open for registration.' using errcode = 'P0002';
  end if;

  if not exists (
    select 1 from public.launch_season_teams season_team
    where season_team.season_id = active_season_id
      and season_team.team_id = target_requested_team_id
  ) then
    raise exception 'That team is not enrolled in the active season.' using errcode = '23514';
  end if;

  select membership.* into active_membership
  from public.launch_season_roster_memberships membership
  where membership.season_id = active_season_id
    and membership.player_id = target_profile.player_id
    and membership.status = 'Active'
  limit 1
  for update;

  derived_played_before := coalesce(
    target_profile.played_before,
    exists (
      select 1 from public.launch_result_contest_players result_player
      where result_player.player_id = target_profile.player_id
    )
    or exists (
      select 1 from public.launch_season_roster_memberships prior_membership
      where prior_membership.player_id = target_profile.player_id
        and prior_membership.season_id <> active_season_id
    )
  );

  update public.launch_profiles
  set status = 'Approved',
      played_before = derived_played_before,
      updated_at = ts
  where id = target_profile.id;

  update public.launch_players
  set gender = resolved_gender,
      active = true,
      updated_at = ts
  where id = target_profile.player_id;

  select application.id into application_id
  from public.launch_player_applications application
  where application.profile_id = target_profile.id
    and application.season_id = active_season_id
  for update;

  if active_membership.id is not null and target_requested_team_id = active_membership.team_id then
    if application_id is null then
      insert into public.launch_player_applications(
        profile_id, season_id, requested_team_id, player_type, gender, played_before,
        status, created_at, updated_at, reviewed_at, reviewed_by
      ) values (
        target_profile.id, active_season_id, active_membership.team_id, target_player_type,
        resolved_gender, derived_played_before, 'Approved', ts, ts, ts, commissioner_id
      ) returning id into application_id;
    else
      update public.launch_player_applications
      set requested_team_id = active_membership.team_id,
          player_type = target_player_type,
          gender = resolved_gender,
          played_before = derived_played_before,
          status = 'Approved',
          reviewed_at = ts,
          reviewed_by = commissioner_id,
          updated_at = ts
      where id = application_id;
    end if;
    return application_id;
  end if;

  if active_membership.id is not null then
    update public.launch_season_roster_memberships
    set status = 'Dropped',
        dropped_by = commissioner_id,
        dropped_at = ts,
        updated_at = ts
    where id = active_membership.id;

    update public.launch_players
    set current_team_id = null,
        updated_at = ts
    where id = target_profile.player_id;
  end if;

  if application_id is null then
    insert into public.launch_player_applications(
      profile_id, season_id, requested_team_id, player_type, gender, played_before,
      status, created_at, updated_at
    ) values (
      target_profile.id, active_season_id, target_requested_team_id, target_player_type,
      resolved_gender, derived_played_before, 'Pending', ts, ts
    ) returning id into application_id;
  else
    update public.launch_player_applications
    set requested_team_id = target_requested_team_id,
        player_type = target_player_type,
        gender = resolved_gender,
        played_before = derived_played_before,
        status = 'Pending',
        reviewed_at = null,
        reviewed_by = null,
        updated_at = ts
    where id = application_id;
  end if;

  return application_id;
end;
$function$;
revoke all on function private.commissioner_add_unclaimed_player_to_active_season(text,text,text) from public,anon;
grant execute on function private.commissioner_add_unclaimed_player_to_active_season(text,text,text) to authenticated;
create function public.commissioner_add_unclaimed_player_to_active_season(target_player_id text,target_team_id text,confirmed_gender text) returns uuid language sql volatile security invoker set search_path=''
begin atomic select private.commissioner_add_unclaimed_player_to_active_season(target_player_id,target_team_id,confirmed_gender); end;
revoke all on function public.commissioner_add_unclaimed_player_to_active_season(text,text,text) from public,anon;
grant execute on function public.commissioner_add_unclaimed_player_to_active_season(text,text,text) to authenticated;
revoke all on function private.commissioner_route_player_to_captain(text,text,text,text) from public,anon;
grant execute on function private.commissioner_route_player_to_captain(text,text,text,text) to authenticated;
create function public.commissioner_route_player_to_captain(target_profile_id text,target_requested_team_id text,target_player_type text,target_gender text) returns uuid language sql volatile security invoker set search_path=''
begin atomic select private.commissioner_route_player_to_captain(target_profile_id,target_requested_team_id,target_player_type,target_gender); end;
revoke all on function public.commissioner_route_player_to_captain(text,text,text,text) from public,anon;
grant execute on function public.commissioner_route_player_to_captain(text,text,text,text) to authenticated;
commit;
