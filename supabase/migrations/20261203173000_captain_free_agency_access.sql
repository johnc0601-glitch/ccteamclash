begin;
-- Preserve the existing Free Agency visibility and claim workflow; reject stale accounts.
alter function public.captain_claim_launch_free_agent(uuid) set schema private;
CREATE OR REPLACE FUNCTION private.captain_claim_launch_free_agent(target_application_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  reviewer record;
  application_record public.launch_player_applications%rowtype;
  claim_timestamp timestamptz := clock_timestamp();
begin
  select profile.id, profile.role, profile.captain_team_id
  into reviewer
  from public.launch_profiles profile
  where profile.user_id = (select auth.uid())
    and profile.status = 'Approved'
    and profile.account_deleted_at is null
    and profile.role in ('Captain', 'Commissioner')
  limit 1;

  if reviewer.id is null then
    raise exception 'Approved Captain or Commissioner access is required.' using errcode = '42501';
  end if;

  if reviewer.captain_team_id is null then
    raise exception 'No captain team is assigned to this account.' using errcode = '42501';
  end if;

  select application.*
  into application_record
  from public.launch_player_applications application
  where application.id = target_application_id
  for update;

  if application_record.id is null then
    raise exception 'Free agent application not found.' using errcode = 'P0002';
  end if;

  if application_record.status <> 'Pending' or application_record.requested_team_id is not null then
    raise exception 'This player is no longer available in Free Agency.' using errcode = '23514';
  end if;

  if not exists (
    select 1 from public.launch_profiles applicant
    where applicant.id = application_record.profile_id
      and applicant.user_id is not null
      and applicant.account_deleted_at is null
      and applicant.status in ('Pending', 'Approved')
  ) then
    raise exception 'This player is no longer available in Free Agency.' using errcode = '23514';
  end if;

  if not exists (
    select 1
    from public.launch_season_teams season_team
    join public.launch_teams team on team.id = season_team.team_id
    join public.launch_seasons season on season.id = season_team.season_id
    where season_team.season_id = application_record.season_id
      and season_team.team_id = reviewer.captain_team_id
      and team.active = true
      and season.active = true
      and season.published = true
      and season.archived = false
  ) then
    raise exception 'Your team is not enrolled in this active season.' using errcode = '23514';
  end if;

  update public.launch_player_applications
  set requested_team_id = reviewer.captain_team_id,
      updated_at = claim_timestamp
  where id = application_record.id;

  return application_record.id;
end;
$function$;
revoke all on function private.captain_claim_launch_free_agent(uuid) from public,anon;
grant execute on function private.captain_claim_launch_free_agent(uuid) to authenticated,service_role;
create function public.captain_claim_launch_free_agent(target_application_id uuid)
returns uuid language sql volatile security invoker set search_path=''
begin atomic select private.captain_claim_launch_free_agent(target_application_id); end;
revoke all on function public.captain_claim_launch_free_agent(uuid) from public,anon;
grant execute on function public.captain_claim_launch_free_agent(uuid) to authenticated,service_role;

alter function public.captain_list_launch_free_agents() set schema private;
CREATE OR REPLACE FUNCTION private.captain_list_launch_free_agents()
 RETURNS TABLE(application_id uuid, season_id text, player_id text, display_name text, player_name text, contact_email text, player_type text, gender text, pdga_number text, pdga_rating integer, clash_index integer, home_area text, created_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not exists (
    select 1
    from public.launch_profiles profile
    where profile.user_id = (select auth.uid())
      and profile.status = 'Approved'
      and profile.account_deleted_at is null
      and profile.role in ('Captain', 'Commissioner')
  ) then
    raise exception 'Approved Captain or Commissioner access is required.' using errcode = '42501';
  end if;

  return query
  select application.id,
         application.season_id,
         linked_player.id,
         profile.display_name,
         coalesce(nullif(linked_player.name, ''), nullif(profile.display_name, ''), nullif(pdga_player.name, ''), 'Free Agent'),
         coalesce(auth_user.email::text, ''),
         application.player_type,
         application.gender,
         coalesce(
           nullif(linked_player.pdga_number, ''),
           nullif(pdga_player.pdga_number, ''),
           nullif(application.submitted_pdga_number, ''),
           ''
         ),
         coalesce(linked_player.pdga_rating, pdga_player.pdga_rating, application.submitted_pdga_rating),
         coalesce(linked_player.clash_index, pdga_player.clash_index),
         coalesce(nullif(linked_player.home_area, ''), nullif(pdga_player.home_area, ''), ''),
         application.created_at
  from public.launch_player_applications application
  join public.launch_profiles profile on profile.id = application.profile_id
  left join auth.users auth_user on auth_user.id = profile.user_id
  left join public.launch_players linked_player on linked_player.id = profile.player_id
  left join public.launch_players pdga_player
    on profile.player_id is null
   and nullif(btrim(application.submitted_pdga_number), '') is not null
   and btrim(pdga_player.pdga_number) = btrim(application.submitted_pdga_number)
  join public.launch_seasons season on season.id = application.season_id
  where application.status = 'Pending'
    and application.requested_team_id is null
    and profile.status in ('Pending', 'Approved')
    and profile.user_id is not null
    and profile.account_deleted_at is null
    and season.active = true
    and season.published = true
    and season.archived = false
  order by application.created_at asc,
           coalesce(nullif(linked_player.name, ''), nullif(profile.display_name, ''), nullif(pdga_player.name, ''), 'Free Agent') asc;
end;
$function$;
revoke all on function private.captain_list_launch_free_agents() from public,anon;
grant execute on function private.captain_list_launch_free_agents() to authenticated,service_role;
create function public.captain_list_launch_free_agents()
RETURNS TABLE(application_id uuid, season_id text, player_id text, display_name text, player_name text, contact_email text, player_type text, gender text, pdga_number text, pdga_rating integer, clash_index integer, home_area text, created_at timestamp with time zone)
language sql stable security invoker set search_path=''
begin atomic select * from private.captain_list_launch_free_agents(); end;
revoke all on function public.captain_list_launch_free_agents() from public,anon;
grant execute on function public.captain_list_launch_free_agents() to authenticated,service_role;
commit;
