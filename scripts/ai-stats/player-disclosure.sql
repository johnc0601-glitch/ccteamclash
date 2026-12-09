-- Initial public disclosure policy. Install after all privacy/snapshot migrations.
-- A missing approval means withhold, not "adult". Only approved competitive participants.
begin;
create table ai_stats_private.player_disclosure_approvals (
  player_id text primary key references public.launch_players(id) on delete restrict,
  approved_at timestamptz not null default clock_timestamp(),
  review_basis text not null check (review_basis in ('adult_reviewed','youth_permission_reviewed'))
);
alter table ai_stats_private.player_disclosure_approvals enable row level security;
revoke all on ai_stats_private.player_disclosure_approvals from public,anon,authenticated,service_role;

-- Filtering is deliberately independent of the raw extractor. A complete contest is
-- withheld when even one participant is unapproved or unidentified; team totals survive.
create function ai_stats_private.filter_player_disclosure(p_data jsonb,p_approved text[])
returns jsonb language sql immutable security invoker set search_path=pg_catalog as $filter$
with
eligible as (
  select p->>'id' id from jsonb_array_elements(p_data->'players') p
  where (p->>'id')=any(p_approved)
    and (exists(select 1 from jsonb_array_elements(p_data->'contest_players') c where c->>'player_id'=p->>'id')
      or exists(select 1 from jsonb_array_elements(p_data->'history') h where h->>'player_id'=p->>'id'))
),
safe_contests as (
  select c from jsonb_array_elements(p_data->'contests') c
  where exists(select 1 from jsonb_array_elements(p_data->'contest_players') r where r->>'contest_id'=c->>'id')
    and not exists(select 1 from jsonb_array_elements(p_data->'contest_players') r
      where r->>'contest_id'=c->>'id' and not exists(select 1 from eligible e where e.id=r->>'player_id'))
),
safe_history as (
  select h from jsonb_array_elements(p_data->'history') h
  where exists(select 1 from eligible e where e.id=h->>'player_id')
    and exists(select 1 from eligible e where e.id=h->>'opponent_one_player_id')
    and (h->>'match_format'<>'Doubles' or
      (exists(select 1 from eligible e where e.id=h->>'partner_player_id')
       and exists(select 1 from eligible e where e.id=h->>'opponent_two_player_id')))
    and not exists (
      select 1 from (values ('partner_player_id','partner_player_name'),('opponent_one_player_id','opponent_one_player_name'),('opponent_two_player_id','opponent_two_player_name')) k(id_key,name_key)
      where (nullif(h->>k.id_key,'') is not null or nullif(h->>k.name_key,'') is not null)
        and not exists(select 1 from eligible e where e.id=h->>k.id_key)
    )
),
safe_participants as (
  select r from jsonb_array_elements(p_data->'contest_players') r
  where exists(select 1 from safe_contests c where c.c->>'id'=r->>'contest_id')
)
select p_data || jsonb_build_object(
  'players',(select coalesce(jsonb_agg(p order by p->>'id'),'[]'::jsonb) from jsonb_array_elements(p_data->'players') p where exists(select 1 from eligible e where e.id=p->>'id')),
  'contests',(select coalesce(jsonb_agg(c order by c->>'id'),'[]'::jsonb) from safe_contests),
  'contest_players',(select coalesce(jsonb_agg(r order by r->>'contest_id',r->>'side',(r->>'slot')::int),'[]'::jsonb) from safe_participants),
  'history',(select coalesce(jsonb_agg(h order by h->>'deduplication_key'),'[]'::jsonb) from safe_history),
  'ci_facts',(select coalesce(jsonb_agg(f order by f->>'contest_id',f->>'player_id'),'[]'::jsonb) from jsonb_array_elements(p_data->'ci_facts') f where exists(select 1 from eligible e where e.id=f->>'player_id') and exists(select 1 from safe_contests c where c.c->>'id'=f->>'contest_id')),
  'historical_ci_facts',(select coalesce(jsonb_agg(f order by f->>'matchup_deduplication_key'),'[]'::jsonb) from jsonb_array_elements(p_data->'historical_ci_facts') f where exists(select 1 from eligible e where e.id=f->>'player_id') and exists(select 1 from safe_history h where h.h->>'deduplication_key'=f->>'matchup_deduplication_key')),
  'season_ci',(select coalesce(jsonb_agg(f order by f->>'season_id',f->>'player_id'),'[]'::jsonb) from jsonb_array_elements(p_data->'season_ci') f where exists(select 1 from eligible e where e.id=f->>'player_id')),
  'season_rollovers',(select coalesce(jsonb_agg(f order by f->>'season_id',f->>'player_id'),'[]'::jsonb) from jsonb_array_elements(p_data->'season_rollovers') f where exists(select 1 from eligible e where e.id=f->>'player_id'))
);
$filter$;
revoke all on function ai_stats_private.filter_player_disclosure(jsonb,text[]) from public,anon,authenticated,service_role;

alter function ai_stats_private.extract_dataset() rename to extract_raw_dataset;
create function ai_stats_private.extract_dataset() returns jsonb
language sql stable security invoker set search_path=pg_catalog as $extract$
  select ai_stats_private.filter_player_disclosure(ai_stats_private.extract_raw_dataset(),
    array(select player_id from ai_stats_private.player_disclosure_approvals order by player_id));
$extract$;
revoke all on function ai_stats_private.extract_dataset() from public,anon,authenticated,service_role;
revoke all on function ai_stats_private.extract_raw_dataset() from public,anon,authenticated,service_role;

-- Any approval change invalidates release and clears both snapshots atomically.
-- This includes withdrawals, so an old fallback can never reintroduce a removed identity.
create function ai_stats_private.invalidate_disclosure_snapshot() returns trigger
language plpgsql security invoker set search_path=pg_catalog as $invalidate$
begin
  perform 1 from ai_stats_private.gateway_budget where singleton for update;
  update ai_stats_private.snapshot_state set release_ready=false,api_enabled=false,mcp_enabled=false,enabled=false,
    current_data=null,current_revision=null,current_generated_at=null,
    previous_data=null,previous_revision=null,previous_generated_at=null,last_checked_at=null where singleton;
  return null;
end;
$invalidate$;
revoke all on function ai_stats_private.invalidate_disclosure_snapshot() from public,anon,authenticated,service_role;
create trigger invalidate_disclosure_snapshot after insert or update or delete or truncate
on ai_stats_private.player_disclosure_approvals for each statement execute function ai_stats_private.invalidate_disclosure_snapshot();

-- Clear old, unreviewed snapshots before first filtered refresh.
update ai_stats_private.snapshot_state set release_ready=false,api_enabled=false,mcp_enabled=false,enabled=false,
current_data=null,current_revision=null,current_generated_at=null,previous_data=null,previous_revision=null,previous_generated_at=null,last_checked_at=null where singleton;
select ai_stats_private.refresh_snapshot(true);
commit;
