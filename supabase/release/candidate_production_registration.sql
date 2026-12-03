-- Candidate production release step: additive registration compatibility only.
-- REVIEW AND REHEARSE on production-shaped test database before installation.
-- Do not install the staging account/rating migration wholesale.
-- This step does NOT enable account deletion, notifications, or attendance.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';

-- A distinct nullable column is sufficient for the new registration RPC guards.
-- Preserve the current Auth foreign key and existing deletion semantics until
-- the separate account-retention migration has been independently reviewed.
alter table public.launch_profiles add column if not exists account_deleted_at timestamptz;

-- Preserve current production transition behavior, but prohibit direct edits
-- of the deletion marker. This definition is based on the production guard
-- inspected December 3, 2026. Recompare the live definition before installation.
create or replace function private.protect_launch_profile_access_fields()
returns trigger language plpgsql set search_path = public, private as $$
begin
  if current_user in ('postgres','service_role','supabase_admin')
     or private.is_launch_commissioner() then
    return new;
  end if;
  if new.account_deleted_at is distinct from old.account_deleted_at then
    raise exception 'The account deletion marker cannot be changed here.';
  end if;
  if old.status = 'Pending'
    and old.player_id is null
    and old.played_before is null
    and new.status = 'Approved'
    and new.player_id is not null
    and new.played_before is not null
    and new.user_id is not distinct from old.user_id
    and new.role is not distinct from old.role
    and new.captain_team_id is not distinct from old.captain_team_id
    and new.created_at is not distinct from old.created_at
  then
    return new;
  end if;
  if new.user_id is distinct from old.user_id
    or new.role is distinct from old.role
    or new.status is distinct from old.status
    or new.player_id is distinct from old.player_id
    or new.played_before is distinct from old.played_before
    or new.captain_team_id is distinct from old.captain_team_id
    or new.created_at is distinct from old.created_at
  then
    raise exception 'Only the profile display name can be changed here.';
  end if;
  return new;
end;
$$;

-- The following definitions are the reviewed staging registration migration.
-- Keep old public.complete_launch_player_setup unchanged during coexistence
-- with the current production website. Its legacy path still requires a
-- security review before the new release is approved.
create function private.request_launch_player_setup(target_played_before boolean,target_player_id text)
returns text language plpgsql security definer set search_path='' as $$
declare
 actor public.launch_profiles%rowtype;
 chosen public.launch_players%rowtype;
 pending public.launch_player_claims%rowtype;
 normalized_name text;
 new_player_id text;
begin
 if auth.uid() is null or not exists(select 1 from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null) then
   raise exception 'Sign in with a verified email to set up your player record.' using errcode='42501';
 end if;
 select * into actor from public.launch_profiles p where p.user_id=auth.uid() and p.account_deleted_at is null and p.status in ('Pending','Approved') for update;
 if actor.id is null then raise exception 'An active league account is required.' using errcode='42501';end if;
 if target_played_before is null then raise exception 'Confirm whether you have played before.' using errcode='22023';end if;
 if actor.player_id is not null then
   if actor.status<>'Approved' then raise exception 'Your existing link requires commissioner review.' using errcode='42501';end if;
   if target_played_before and target_player_id=actor.player_id then
     update public.launch_profiles set played_before=coalesce(played_before,true),updated_at=now() where id=actor.id;
     return 'connected';
   elsif not target_played_before and target_player_id is null and actor.played_before=false then
     return 'connected';
   end if;
   raise exception 'This account is already connected to a player. Ask the commissioner to review changes.' using errcode='42501';
 end if;
 if actor.role<>'Player' then raise exception 'Ask a commissioner to review your player record.' using errcode='42501';end if;
 select * into pending from public.launch_player_claims c where c.profile_id=actor.id and c.status='Pending' order by c.created_at desc limit 1 for update;
 if pending.id is not null then
   if target_played_before and pending.requested_player_id=target_player_id then return 'claim_pending';end if;
   raise exception 'A player claim is awaiting review. Contact the commissioner before changing your request.' using errcode='23514';
 end if;
 if target_played_before then
   select * into chosen from public.launch_players p where p.id=target_player_id for update;
   if chosen.id is null then raise exception 'Choose an existing player record.' using errcode='P0002';end if;
   if exists(select 1 from public.launch_profiles p where p.player_id=chosen.id and p.account_deleted_at is null) then
     raise exception 'This player record already has a linked account. Ask the commissioner for help.' using errcode='23505';
   end if;
   insert into public.launch_player_claims(id,profile_id,requested_player_id,submitted_name,submitted_pdga_number)
   values('setup-'||gen_random_uuid()::text,actor.id,chosen.id,actor.display_name,'');
   return 'claim_pending';
 end if;
 if target_player_id is not null then raise exception 'A new record cannot reference an existing player.' using errcode='22023';end if;
 normalized_name:=lower(regexp_replace(btrim(actor.display_name),'[[:space:]]+',' ','g'));
 if normalized_name='' or char_length(normalized_name)>100 then raise exception 'Enter a player name of 1–100 characters.' using errcode='22023';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('player-setup-name:'||normalized_name,0));
 if exists(select 1 from public.launch_players p where lower(regexp_replace(btrim(p.name),'[[:space:]]+',' ','g'))=normalized_name) then
   raise exception 'An existing player has this name. Request a player claim or contact the commissioner.' using errcode='23505';
 end if;
 -- A new, unrostered identity has no existing results, team permissions or CI.
 -- Captain approval remains required for actual season membership.
 new_player_id:='player-'||gen_random_uuid()::text;
 insert into public.launch_players(id,name,gender,active) values(new_player_id,btrim(actor.display_name),'Unknown',true);
 update public.launch_profiles set player_id=new_player_id,status='Approved',played_before=false,updated_at=now() where id=actor.id;
 return 'connected';
end;
$$;
revoke all on function private.request_launch_player_setup(boolean,text) from public,anon;
grant execute on function private.request_launch_player_setup(boolean,text) to authenticated;
create function public.request_launch_player_setup(target_played_before boolean,target_player_id text)
returns text language sql volatile security invoker set search_path=''
begin atomic select private.request_launch_player_setup(target_played_before,target_player_id); end;
revoke all on function public.request_launch_player_setup(boolean,text) from public,anon;
grant execute on function public.request_launch_player_setup(boolean,text) to authenticated;

create function private.approve_launch_player_setup_claim(target_claim_id text,target_player_id text)
returns text language plpgsql security definer set search_path='' as $$
declare reviewer_id text; claimant public.launch_profiles%rowtype; claim public.launch_player_claims%rowtype; chosen public.launch_players%rowtype;
begin
 select p.id into reviewer_id from public.launch_profiles p where p.user_id=auth.uid() and p.status='Approved' and p.role='Commissioner' and p.account_deleted_at is null;
 if reviewer_id is null then raise exception 'Approved commissioner access is required.' using errcode='42501';end if;
 select p.* into claimant from public.launch_profiles p join public.launch_player_claims c on c.profile_id=p.id where c.id=target_claim_id for update of p;
 select * into claim from public.launch_player_claims c where c.id=target_claim_id and c.status='Pending' for update;
 if claim.id is null or claimant.id is null or claimant.user_id is null or claimant.account_deleted_at is not null or claimant.status not in ('Pending','Approved') or claimant.role<>'Player' then
   raise exception 'An active pending player claim is required.' using errcode='23514';
 end if;
 select * into chosen from public.launch_players p where p.id=coalesce(nullif(target_player_id,''),claim.requested_player_id) for update;
 if chosen.id is null then raise exception 'Select an existing player to approve.' using errcode='P0002';end if;
 if claimant.player_id is not null and claimant.player_id<>chosen.id then raise exception 'This account is already linked to a different player.' using errcode='23505';end if;
 if exists(select 1 from public.launch_profiles p where p.player_id=chosen.id and p.id<>claimant.id and p.account_deleted_at is null) then
   raise exception 'This player already has a linked account.' using errcode='23505';
 end if;
 -- Do not rename or modify historical player identities as a side effect.
 update public.launch_profiles set player_id=chosen.id,status='Approved',played_before=true,updated_at=now() where id=claimant.id;
 update public.launch_player_claims set requested_player_id=chosen.id,status='Approved',reviewed_at=now(),reviewed_by=reviewer_id where id=claim.id;
 return claim.id;
end;
$$;
revoke all on function private.approve_launch_player_setup_claim(text,text) from public,anon;
grant execute on function private.approve_launch_player_setup_claim(text,text) to authenticated;
create function public.approve_launch_player_setup_claim(target_claim_id text,target_player_id text)
returns text language sql volatile security invoker set search_path=''
begin atomic select private.approve_launch_player_setup_claim(target_claim_id,target_player_id); end;
revoke all on function public.approve_launch_player_setup_claim(text,text) from public,anon;
grant execute on function public.approve_launch_player_setup_claim(text,text) to authenticated;

commit;
