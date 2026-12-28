-- Captain-to-team logistics email. No public recipient access and no email is sent by SQL.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';

create table if not exists private.launch_captain_team_email_attempts (
 request_id uuid primary key,
 actor_user_id uuid not null,
 team_id text not null,
 season_id text not null,
 target_match_id text,
 content_hash text not null,
 context_hash text not null,
 recipient_count integer not null check (recipient_count between 1 and 100),
 state text not null default 'draft' check (state in ('draft','sending','accepted','failed','unknown')),
 created_at timestamptz not null default now(),
 claimed_at timestamptz,
 finalized_at timestamptz
);
alter table private.launch_captain_team_email_attempts enable row level security;
revoke all on private.launch_captain_team_email_attempts from public,anon,authenticated,service_role;
create index if not exists captain_team_email_claims on private.launch_captain_team_email_attempts(team_id,claimed_at);
create index if not exists captain_team_email_previews on private.launch_captain_team_email_attempts(actor_user_id,created_at);

create or replace function private.captain_team_email_context(actor uuid, target text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare ctx jsonb; roster_count integer; covered integer; addresses jsonb; match_slug text; match_date date;
begin
 select jsonb_build_object('actorProfileId',p.id,'senderName',p.display_name,
 'replyTo',lower(trim(u.email)),'teamId',t.id,'teamName',t.name,'seasonId',s.id,'seasonName',s.name)
 into ctx from public.launch_profiles p
 join auth.users u on u.id=p.user_id
 join public.launch_teams t on t.id=p.captain_team_id and t.active
 cross join lateral (select ls.id,ls.name from public.launch_seasons ls
   join public.launch_season_teams st on st.season_id=ls.id and st.team_id=t.id
   where ls.active and ls.published and not ls.archived order by ls.year desc,ls.id limit 1) s
 where p.user_id=actor and p.status='Approved' and p.role in ('Captain','Commissioner')
 and p.account_deleted_at is null and u.deleted_at is null and u.email_confirmed_at is not null
 and (u.banned_until is null or u.banned_until<=now()) and u.email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
 and exists(select 1 from public.launch_season_teams st where st.season_id=s.id and st.team_id=t.id);
 if ctx is null then return null; end if;

 if target is not null then
  select coalesce(nullif(m.public_slug,''),m.id),m.date into match_slug,match_date
  from public.launch_schedule_matches m join private.launch_match_standalone_potluck g
   on g.match_id=m.id and g.home_team_id=m.home_team_id
  where m.id=target and m.home_team_id=ctx->>'teamId' and m.season_id=ctx->>'seasonId'
  and m.date is not null and m.status in ('Scheduled','Postponed','Rain Delay')
  and private.is_launch_match_published(m.id)
  and not exists(select 1 from public.launch_match_results r where r.match_id=m.id and r.status='Published');
  if match_slug is null or match_slug !~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,239}$' then return null; end if;
 end if;

 with roster as (
  select distinct m.player_id from public.launch_season_roster_memberships m
  join public.launch_players pl on pl.id=m.player_id and pl.active
  where m.season_id=ctx->>'seasonId' and m.team_id=ctx->>'teamId' and m.status='Active'
 ), eligible as (
  select distinct r.player_id,lower(trim(u.email)) as email from roster r
  join public.launch_profiles p on p.player_id=r.player_id and p.status='Approved' and p.account_deleted_at is null
  join auth.users u on u.id=p.user_id and u.email_confirmed_at is not null and u.deleted_at is null
   and (u.banned_until is null or u.banned_until<=now()) and u.email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  left join public.launch_notification_preferences pref on pref.profile_id=p.id
  where pref.captain_announcements is distinct from false
 )
 select (select count(*) from roster),count(distinct player_id),
  coalesce(jsonb_agg(distinct email order by email),'[]'::jsonb)
 into roster_count,covered,addresses from eligible;
 ctx:=ctx||jsonb_build_object('rosterCount',roster_count,'coveredMembers',covered,
  'recipients',addresses,'potluckSlug',match_slug,'matchDate',match_date);
 return ctx||jsonb_build_object('contextHash',md5(ctx::text));
end $$;
revoke all on function private.captain_team_email_context(uuid,text) from public,anon,authenticated,service_role;
grant usage on schema private to service_role;
grant execute on function private.captain_team_email_context(uuid,text) to service_role;

create or replace function private.captain_team_email_transition(actor uuid,target text,req uuid,content text,context text,operation text)
returns text language plpgsql volatile security definer set search_path='' as $$
declare ctx jsonb; entry private.launch_captain_team_email_attempts%rowtype; email_count integer;
begin
 if req is null or content is null or content !~ '^[0-9a-f]{64}$' or context is null or context !~ '^[0-9a-f]{32}$' then return 'denied'; end if;
 ctx:=private.captain_team_email_context(actor,target);
 if ctx is null then return 'denied'; end if;
 perform pg_advisory_xact_lock(hashtextextended('captain-email:'||(ctx->>'teamId'),0));
 ctx:=private.captain_team_email_context(actor,target);
 if ctx is null then return 'denied'; end if;
 if ctx->>'contextHash' is distinct from context then return 'changed'; end if;
 email_count:=jsonb_array_length(ctx->'recipients');
 if email_count not between 1 and 100 then return 'no_recipients'; end if;
 if operation='preview' then
  if (select count(*) from private.launch_captain_team_email_attempts where actor_user_id=actor and created_at>now()-interval '15 minutes')>=10 then return 'preview_limit'; end if;
  insert into private.launch_captain_team_email_attempts(request_id,actor_user_id,team_id,season_id,target_match_id,content_hash,context_hash,recipient_count)
  values(req,actor,ctx->>'teamId',ctx->>'seasonId',target,content,context,email_count)
  on conflict do nothing;
  if found then return 'prepared'; else return 'changed'; end if;
 elsif operation='claim' then
  select * into entry from private.launch_captain_team_email_attempts where request_id=req and actor_user_id=actor for update;
  if not found or entry.team_id is distinct from ctx->>'teamId' or entry.season_id is distinct from ctx->>'seasonId'
    or entry.target_match_id is distinct from target or entry.content_hash is distinct from content or entry.context_hash is distinct from context then return 'changed'; end if;
  if entry.state='accepted' then return 'accepted'; end if;
  if entry.state<>'draft' then return 'already_started'; end if;
  if entry.created_at<now()-interval '20 minutes' then return 'expired'; end if;
  if exists(select 1 from private.launch_captain_team_email_attempts a where a.team_id=entry.team_id and a.content_hash=content
    and a.claimed_at>now()-interval '24 hours' and a.state in ('sending','accepted','unknown')) then return 'duplicate'; end if;
  if exists(select 1 from private.launch_captain_team_email_attempts a where a.team_id=entry.team_id and a.claimed_at>now()-interval '10 minutes')
   or (select count(*) from private.launch_captain_team_email_attempts a where a.team_id=entry.team_id and a.claimed_at>now()-interval '24 hours')>=3 then return 'send_limit'; end if;
  update private.launch_captain_team_email_attempts set state='sending',claimed_at=now() where request_id=req;
  return 'claimed';
 end if;
 return 'denied';
end $$;
revoke all on function private.captain_team_email_transition(uuid,text,uuid,text,text,text) from public,anon,authenticated,service_role;
grant execute on function private.captain_team_email_transition(uuid,text,uuid,text,text,text) to service_role;

create or replace function private.captain_team_email_finish(actor uuid,req uuid,outcome text)
returns boolean language plpgsql volatile security definer set search_path='' as $$
begin
 if outcome not in ('accepted','failed','unknown') or outcome is null then return false; end if;
 update private.launch_captain_team_email_attempts set state=outcome,finalized_at=now()
 where request_id=req and actor_user_id=actor and state='sending';
 return found;
end $$;
revoke all on function private.captain_team_email_finish(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function private.captain_team_email_finish(uuid,uuid,text) to service_role;

create or replace function public.get_captain_team_email_context(actor uuid,target text default null) returns jsonb
language sql stable security invoker set search_path='' as $$ select private.captain_team_email_context(actor,target); $$;
create or replace function public.transition_captain_team_email(actor uuid,target text,req uuid,content text,context text,operation text) returns text
language sql volatile security invoker set search_path='' as $$ select private.captain_team_email_transition(actor,target,req,content,context,operation); $$;
create or replace function public.finish_captain_team_email(actor uuid,req uuid,outcome text) returns boolean
language sql volatile security invoker set search_path='' as $$ select private.captain_team_email_finish(actor,req,outcome); $$;
revoke all on function public.get_captain_team_email_context(uuid,text),public.transition_captain_team_email(uuid,text,uuid,text,text,text),public.finish_captain_team_email(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.get_captain_team_email_context(uuid,text),public.transition_captain_team_email(uuid,text,uuid,text,text,text),public.finish_captain_team_email(uuid,uuid,text) to service_role;
commit;
