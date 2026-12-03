-- Production preparation: captain announcements and polls only.
-- Preserve the existing discussion feed, reactions, moderation, and read markers.
-- Do not populate a pilot allowlist or enable release or notification delivery.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';
do $$
begin
  if exists(select 1 from private.launch_preparation_pilot_teams)
     or to_regclass('private.launch_app_release') is not null then
    raise exception 'Unexpected release state; review before installing Clubhouse.';
  end if;
end;
$$;

create table private.launch_clubhouse_announcements (
 id uuid primary key default gen_random_uuid(),
 season_id text not null references public.launch_seasons(id) on delete cascade,
 team_id text not null references public.launch_teams(id) on delete cascade,
 author_profile_id text not null references public.launch_profiles(id) on delete restrict,
 title text not null check(char_length(title) between 1 and 120),
 body text not null check(char_length(body) between 1 and 3000),
 pinned boolean not null default true,
 created_at timestamptz not null default now(),
 archived_at timestamptz
);
create index launch_clubhouse_announcements_context_idx on private.launch_clubhouse_announcements(season_id,team_id,pinned desc,created_at desc);
create index launch_clubhouse_announcements_author_idx on private.launch_clubhouse_announcements(author_profile_id);
create table private.launch_clubhouse_polls (
 id uuid primary key default gen_random_uuid(),
 season_id text not null references public.launch_seasons(id) on delete cascade,
 team_id text not null references public.launch_teams(id) on delete cascade,
 author_profile_id text not null references public.launch_profiles(id) on delete restrict,
 question text not null check(char_length(question) between 1 and 180),
 options text[] not null check(cardinality(options) between 2 and 6),
 anonymous boolean not null default true,
 closes_at timestamptz not null,
 closed_at timestamptz,
 created_at timestamptz not null default now(),
 check(closes_at > created_at)
);
create index launch_clubhouse_polls_context_idx on private.launch_clubhouse_polls(season_id,team_id,created_at desc);
create index launch_clubhouse_polls_author_idx on private.launch_clubhouse_polls(author_profile_id);
create table private.launch_clubhouse_poll_votes (
 poll_id uuid not null references private.launch_clubhouse_polls(id) on delete cascade,
 player_id text not null references public.launch_players(id) on delete cascade,
 choice integer not null check(choice between 1 and 6),
 updated_at timestamptz not null default now(),
 primary key(poll_id,player_id)
);
create index launch_clubhouse_poll_votes_player_idx on private.launch_clubhouse_poll_votes(player_id);
alter table private.launch_clubhouse_announcements enable row level security;
alter table private.launch_clubhouse_polls enable row level security;
alter table private.launch_clubhouse_poll_votes enable row level security;
revoke all on private.launch_clubhouse_announcements,private.launch_clubhouse_polls,private.launch_clubhouse_poll_votes from public,anon,authenticated;

create function private.clubhouse_organization_actor(sid text,tid text)
returns table(profile_id text,player_id text,can_manage boolean,can_vote boolean)
language sql stable security definer set search_path='' as $$
 select p.id,p.player_id,
   own.member and (p.role='Commissioner' or (p.role='Captain' and p.captain_team_id=tid)),
   own.member
 from public.launch_profiles p
 cross join lateral (
  select exists(select 1 from public.launch_players pl
    join public.launch_season_roster_memberships m on m.player_id=pl.id
    where pl.id=p.player_id and pl.active and m.season_id=sid and m.team_id=tid and m.status='Active') as member
 ) own
 where p.user_id=auth.uid() and p.status='Approved' and p.account_deleted_at is null
   and p.role in ('Player','Captain','Commissioner')
   and (own.member or p.role='Commissioner')
   and exists(select 1 from public.launch_seasons s where s.id=sid and s.active and s.published and not s.archived)
   and exists(select 1 from public.launch_season_teams st where st.season_id=sid and st.team_id=tid)
   and exists(select 1 from private.launch_preparation_pilot_teams t where t.team_id=tid)
 limit 1;
$$;
revoke all on function private.clubhouse_organization_actor(text,text) from public,anon,authenticated;

create function private.get_clubhouse_organization(sid text,tid text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a record; result jsonb;
begin
 select * into a from private.clubhouse_organization_actor(sid,tid);
 if not found then return null; end if;
 select jsonb_build_object(
 'canManage',a.can_manage,'canVote',a.can_vote,
 'announcements',coalesce((
   select jsonb_agg(jsonb_build_object('id',x.id,'title',x.title,'body',x.body,'pinned',x.pinned,'createdAt',x.created_at,'author',coalesce(pr.display_name,'Captain')) order by x.pinned desc,x.created_at desc)
   from (select * from private.launch_clubhouse_announcements n where n.season_id=sid and n.team_id=tid and n.archived_at is null order by n.pinned desc,n.created_at desc limit 40) x
   left join public.launch_profiles pr on pr.id=x.author_profile_id
 ),'[]'::jsonb),
 'polls',coalesce((
   select jsonb_agg(jsonb_build_object(
    'id',p.id,'question',p.question,'anonymous',p.anonymous,'closesAt',p.closes_at,
    'closed',p.closed_at is not null or p.closes_at<=now(),'myChoice',v.choice,
    'resultsVisible',p.closed_at is not null or p.closes_at<=now() or v.choice is not null,
    'options', (select jsonb_agg(jsonb_build_object('label',o.label,'choice',o.choice,
       'count',case when p.closed_at is not null or p.closes_at<=now() or v.choice is not null then
           (select count(*) from private.launch_clubhouse_poll_votes w where w.poll_id=p.id and w.choice=o.choice) else null end,
       'voters',case when not p.anonymous and (p.closed_at is not null or p.closes_at<=now() or v.choice is not null) then
           coalesce((select jsonb_agg(pl.name order by pl.name) from private.launch_clubhouse_poll_votes w join public.launch_players pl on pl.id=w.player_id where w.poll_id=p.id and w.choice=o.choice),'[]'::jsonb)
           else null end) order by o.choice) from unnest(p.options) with ordinality o(label,choice))
   ) order by (p.closed_at is not null or p.closes_at<=now()),p.created_at desc)
   from (select * from private.launch_clubhouse_polls z where z.season_id=sid and z.team_id=tid order by (z.closed_at is not null or z.closes_at<=now()),z.created_at desc limit 40) p
   left join private.launch_clubhouse_poll_votes v on v.poll_id=p.id and v.player_id=a.player_id and a.can_vote
 ),'[]'::jsonb)
 ) into result;
 return result;
end;
$$;

create function private.mutate_clubhouse_organization(sid text,tid text,operation text,payload jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare a record; poll private.launch_clubhouse_polls%rowtype; target uuid; choices text[]; deadline timestamptz; question text; title text; body text; vote integer;
begin
 select * into a from private.clubhouse_organization_actor(sid,tid);
 if not found then raise exception 'Clubhouse organization unavailable' using errcode='42501'; end if;
 if operation='vote' then
   if not a.can_vote then raise exception 'Voting requires team membership' using errcode='42501'; end if;
 else
   if not a.can_manage then raise exception 'Captain permission required' using errcode='42501'; end if;
 end if;
 if operation='announce' then
   title:=btrim(coalesce(payload->>'title',''));body:=btrim(coalesce(payload->>'body',''));
   if char_length(title) not between 1 and 120 or char_length(body) not between 1 and 3000 then raise exception 'Invalid announcement' using errcode='22023'; end if;
   insert into private.launch_clubhouse_announcements(season_id,team_id,author_profile_id,title,body)
   values(sid,tid,a.profile_id,title,body) returning id into target;
 elsif operation in ('pin','unpin','archive') then
   target:=(payload->>'id')::uuid;
   update private.launch_clubhouse_announcements n set
     pinned=case when operation='pin' then true when operation='unpin' then false else n.pinned end,
     archived_at=case when operation='archive' then clock_timestamp() else n.archived_at end
   where n.id=target and n.season_id=sid and n.team_id=tid and n.archived_at is null;
   if not found then raise exception 'Announcement unavailable' using errcode='42501'; end if;
 elsif operation='poll' then
   question:=btrim(coalesce(payload->>'question',''));
   if jsonb_typeof(payload->'options') is distinct from 'array' or jsonb_typeof(payload->'anonymous') is distinct from 'boolean' then raise exception 'Invalid poll' using errcode='22023'; end if;
   if exists(select 1 from jsonb_array_elements(payload->'options') el where jsonb_typeof(el)<>'string') then raise exception 'Invalid option' using errcode='22023'; end if;
   select array_agg(btrim(value) order by ord) into choices from jsonb_array_elements_text(payload->'options') with ordinality t(value,ord);
   if char_length(question) not between 1 and 180 or coalesce(cardinality(choices),0) not between 2 and 6
     or exists(select 1 from unnest(choices) c where char_length(c) not between 1 and 100)
     or (select count(distinct lower(c)) from unnest(choices) c)<>cardinality(choices)
     then raise exception 'Provide 2 to 6 distinct options' using errcode='22023'; end if;
   if coalesce(payload->>'closeDate','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'Choose a voting deadline' using errcode='22023'; end if;
   deadline:=((payload->>'closeDate')::date+1)::timestamp at time zone 'America/New_York';
   if deadline<=clock_timestamp() or deadline>clock_timestamp()+interval '91 days' then raise exception 'Choose a deadline within 90 days' using errcode='22023'; end if;
   insert into private.launch_clubhouse_polls(season_id,team_id,author_profile_id,question,options,anonymous,closes_at)
   values(sid,tid,a.profile_id,question,choices,(payload->>'anonymous')::boolean,deadline) returning id into target;
 elsif operation in ('vote','close') then
   target:=(payload->>'id')::uuid;
   select * into poll from private.launch_clubhouse_polls p where p.id=target and p.season_id=sid and p.team_id=tid for update;
   if not found then raise exception 'Poll unavailable' using errcode='42501'; end if;
   if poll.closed_at is not null or poll.closes_at<=clock_timestamp() then raise exception 'Poll is closed' using errcode='22023'; end if;
   if operation='close' then
     update private.launch_clubhouse_polls set closed_at=clock_timestamp() where id=target;
   else
     vote:=(payload->>'choice')::integer;
     if vote is null or vote<1 or vote>cardinality(poll.options) then raise exception 'Invalid choice' using errcode='22023'; end if;
     insert into private.launch_clubhouse_poll_votes(poll_id,player_id,choice) values(target,a.player_id,vote)
     on conflict(poll_id,player_id) do update set choice=excluded.choice,updated_at=clock_timestamp();
   end if;
 else raise exception 'Unknown operation' using errcode='22023';
 end if;
 return target;
end;
$$;
revoke all on function private.get_clubhouse_organization(text,text),private.mutate_clubhouse_organization(text,text,text,jsonb) from public,anon,authenticated;
grant execute on function private.get_clubhouse_organization(text,text),private.mutate_clubhouse_organization(text,text,text,jsonb) to authenticated;
create function public.get_clubhouse_organization(sid text,tid text)
returns jsonb language sql stable security invoker set search_path=''
return private.get_clubhouse_organization(sid,tid);
create function public.mutate_clubhouse_organization(sid text,tid text,operation text,payload jsonb)
returns uuid language sql security invoker set search_path=''
return private.mutate_clubhouse_organization(sid,tid,operation,payload);
revoke all on function public.get_clubhouse_organization(text,text),public.mutate_clubhouse_organization(text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.get_clubhouse_organization(text,text),public.mutate_clubhouse_organization(text,text,text,jsonb) to authenticated;

commit;
