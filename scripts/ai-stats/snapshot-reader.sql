-- Staging release candidate. Install only after private-sync.sql.
-- Separate exposure switch: refresh may run privately while API remains closed.
begin;
alter table ai_stats_private.snapshot_state add column api_enabled boolean not null default false;
create function public.read_ai_stats_v1(
  p_resource text, p_filters jsonb default '{}'::jsonb, p_limit integer default 100,
  p_offset integer default 0, p_revision text default null
) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog
as $reader$
declare
  v_state ai_stats_private.snapshot_state%rowtype;
  v_allowed constant jsonb := '{"seasons":["id"],"teams":["id","q"],"players":["id","current_team_id","q"],"courses":["id","home_team_id","q"],"schedule":["id","season_id","round_id","home_team_id","away_team_id","course_id","status"],"results":["match_id"],"contests":["id","match_id","format"],"contest_players":["contest_id","player_id","team_id","side"],"structural_points":["match_id","awarded_team_id","category"],"historical_matches":["id","season_id","away_team_name","home_team_name"],"history":["season_id","historical_team_match_id","player_id","player_team_id","opponent_team_id","match_format","partner_player_id"],"ci_facts":["match_id","contest_id","player_id","team_id","format"],"historical_ci_facts":["season_id","historical_team_match_id","contest_id","player_id","team_id","format"],"season_ci":["season_id","player_id"],"season_rollovers":["season_id","player_id"]}'::jsonb;
  v_rows jsonb;
  v_total bigint;
  v_counts jsonb;
  v_payload jsonb;
begin
  -- This function reads only private snapshots, never live source tables.
  if p_resource is null or (p_resource <> 'directory' and not (v_allowed ? p_resource))
    or p_limit is null or p_limit not between 1 and 500
    or p_offset is null or p_offset not between 0 and 100000
    or jsonb_typeof(p_filters) is distinct from 'object'
    or (p_revision is not null and p_revision !~ '^[0-9a-f]{64}$')
  then return jsonb_build_object('status','invalid'); end if;
  if exists (
    select 1 from jsonb_each(p_filters) f
    where not coalesce((v_allowed->p_resource) ? f.key,false)
      or jsonb_typeof(f.value) is distinct from 'string'
      or length(f.value #>> '{}') not between 1 and 120
  ) then return jsonb_build_object('status','invalid'); end if;
  if p_resource='directory' and (p_offset<>0 or p_filters<>'{}'::jsonb)
  then return jsonb_build_object('status','invalid'); end if;

  select * into v_state from ai_stats_private.snapshot_state where singleton;
  if not found or not v_state.api_enabled then return jsonb_build_object('status','disabled'); end if;
  if v_state.current_data is null then return jsonb_build_object('status','unavailable'); end if;
  if p_revision is not null and p_revision<>v_state.current_revision
  then return jsonb_build_object('status','revision_changed','revision',v_state.current_revision); end if;
  if p_resource='directory' then
    select jsonb_object_agg(key,jsonb_array_length(value)) into v_counts
    from jsonb_each(v_state.current_data) where jsonb_typeof(value)='array' and v_allowed ? key;
    return jsonb_build_object('status','ok','schema_version',1,'revision',v_state.current_revision,
      'generated_at',v_state.current_generated_at,'resources',v_allowed,'counts',v_counts,'max_limit',500);
  end if;

  with filtered as materialized (
    select item, ordinal from jsonb_array_elements(v_state.current_data->p_resource) with ordinality as r(item,ordinal)
    where not exists (
      select 1 from jsonb_each_text(p_filters) f
      where case when f.key='q' then position(lower(f.value) in lower(coalesce(r.item->>'name','')))=0
        else (r.item->>f.key) is distinct from f.value end
    )
  ), page as (
    select item, ordinal from filtered order by ordinal limit p_limit offset p_offset
  )
  select (select count(*) from filtered),coalesce(jsonb_agg(item order by ordinal),'[]'::jsonb)
    into v_total,v_rows from page;
  v_payload := jsonb_build_object('status','ok','schema_version',1,'revision',v_state.current_revision,
    'generated_at',v_state.current_generated_at,'resource',p_resource,'total',v_total,
    'limit',p_limit,'offset',p_offset,'next_offset',case when p_offset+p_limit<v_total then p_offset+p_limit else null end,'data',v_rows);
  if octet_length(v_payload::text)>1500000 then return jsonb_build_object('status','too_large'); end if;
  return v_payload;
end;
$reader$;
revoke all on function public.read_ai_stats_v1(text,jsonb,integer,integer,text) from public, anon, authenticated;
grant execute on function public.read_ai_stats_v1(text,jsonb,integer,integer,text) to service_role;
commit;
-- Explicit approval required before setting api_enabled=true.
