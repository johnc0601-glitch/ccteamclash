-- Atomic, latest-dependent-match-only correction. No general unlock.
-- The service-role RPC is called only after the server checks commissioner access.
create table public.launch_match_correction_history (
 id bigint generated always as identity primary key,
 match_id text not null references public.launch_match_results(match_id),
 corrected_by uuid not null,
 corrected_at timestamptz not null default now(),
 previous_state jsonb not null,
 corrected_payload jsonb not null
);
alter table public.launch_match_correction_history enable row level security;
revoke all on public.launch_match_correction_history from public, anon, authenticated;
grant select on public.launch_match_correction_history to authenticated;
grant select,insert on public.launch_match_correction_history to service_role;
grant usage,select on sequence public.launch_match_correction_history_id_seq to service_role;
grant select,delete on public.launch_match_correction_drafts to service_role;
create policy "commissioners read correction history" on public.launch_match_correction_history for select to authenticated using ((select private.is_launch_commissioner()));
create function public.publish_latest_match_correction(p_match_id text,p_draft_updated_at timestamptz,p_actor uuid)
returns jsonb
language plpgsql security invoker set search_path=''
as $$
declare
 d public.launch_match_correction_drafts%rowtype;
 r public.launch_match_results%rowtype;
 m public.launch_schedule_matches%rowtype;
 pub public.clash_match_publications%rowtype;
 c jsonb; p jsonb; a jsonb;
 affected text[];
 receipt jsonb;
 v_home numeric; v_away numeric;
 old_state jsonb;
begin
 if current_user not in ('postgres','service_role') or p_actor is null then raise exception 'Commissioner server required'; end if;
 -- Serialize with ordinary result writes and snapshot capture for the duration of this transaction.
 lock table public.launch_match_results, public.clash_match_publications, public.clash_match_rating_snapshots, public.clash_contest_rating_facts in share row exclusive mode;
 select * into r from public.launch_match_results where match_id=p_match_id for update;
 select * into d from public.launch_match_correction_drafts where match_id=p_match_id for update;
 select * into m from public.launch_schedule_matches where id=p_match_id;
 select * into pub from public.clash_match_publications where match_id=p_match_id;
 if r.status is distinct from 'Published' or pub.match_id is null or d.match_id is null or d.updated_at is distinct from p_draft_updated_at or d.source_updated_at is distinct from r.updated_at then raise exception 'Reload the current saved correction and official result.'; end if;
 if d.payload->>'reviewStatus' is distinct from 'Reviewed' or jsonb_typeof(d.payload->'contests') is distinct from 'array' or jsonb_typeof(d.payload->'adjustments') is distinct from 'array' or jsonb_array_length(d.payload->'contests') not between 1 and 80 or jsonb_array_length(d.payload->'adjustments')>40 then raise exception 'Complete the correction review before publishing.'; end if;
 if coalesce(jsonb_array_length(d.payload->'pendingOutcomeIds'),0)>0 or coalesce(jsonb_array_length(d.payload->'reviewIssues'),0)>0 or coalesce(jsonb_typeof(d.payload->'unappliedPenaltyEdits'),'null')<>'null' then raise exception 'Resolve all outstanding review items.'; end if;
 if pub.algorithm_version<>private.current_clash_algorithm_version() then raise exception 'This match requires a historical CI replay.'; end if;
 v_home:=(d.payload->>'homeScore')::numeric; v_away:=(d.payload->>'awayScore')::numeric;
 if v_home is null or v_away is null or v_home<0 or v_away<0 or v_home>200 or v_away>200 or mod(v_home*2,1)<>0 or mod(v_away*2,1)<>0 then raise exception 'Invalid final score.'; end if;
 -- Require complete competitive rows. Team-only points belong in the separate ledger.
 for c in select value from jsonb_array_elements(d.payload->'contests') loop
  if c->>'format' not in ('Singles','Doubles') or jsonb_typeof(c->'players') is distinct from 'array' or jsonb_array_length(c->'players')<>(case when c->>'format'='Singles' then 2 else 4 end) then raise exception 'Incomplete contest: use team-only points for unplayed positions.'; end if;
  if (select count(*) from jsonb_array_elements(c->'players') x where x->>'side'='Home')<>(case when c->>'format'='Singles' then 1 else 2 end) or (select count(*) from jsonb_array_elements(c->'players') x where x->>'side'='Away')<>(case when c->>'format'='Singles' then 1 else 2 end) then raise exception 'Invalid contest side counts.'; end if;
  for p in select value from jsonb_array_elements(c->'players') loop
   if nullif(trim(p->>'playerId'),'') is null or (p->>'teamId') is distinct from (case p->>'side' when 'Home' then m.home_team_id when 'Away' then m.away_team_id end) or not exists(select 1 from public.clash_match_rating_snapshots s where s.match_id=p_match_id and s.player_id=p->>'playerId' and s.team_id=p->>'teamId' and s.side=p->>'side' and s.algorithm_version=pub.algorithm_version) then raise exception 'Every competitive player must have a matching frozen CI snapshot and team.'; end if;
  end loop;
 end loop;
 if exists(select 1 from jsonb_array_elements(d.payload->'contests') as cc(rowdata) cross join lateral jsonb_array_elements(cc.rowdata->'players') as pp(playerdata) group by coalesce(cc.rowdata->'sourceDetails'->>'sourceRound',cc.rowdata->>'format'),pp.playerdata->>'playerId' having count(*)>1) then raise exception 'A player appears twice in the same scoring round.'; end if;
 for a in select value from jsonb_array_elements(d.payload->'adjustments') loop
  if (a->>'awardedTeamId') is null or (a->>'awardedTeamId') not in (m.home_team_id,m.away_team_id) or (a->>'category') is null or (a->>'category') not in ('NoShow','WomenBonus','Penalty','Other') or nullif(trim(a->>'note'),'') is null then raise exception 'Review adjustment team, category and explanation.'; end if;
 end loop;
 select array_agg(distinct player_id order by player_id) into affected from (
 select player_id from public.clash_contest_rating_facts where match_id=p_match_id
 union
 select pp.playerdata->>'playerId' from jsonb_array_elements(d.payload->'contests') as cc(rowdata) cross join lateral jsonb_array_elements(cc.rowdata->'players') as pp(playerdata)
 ) ids;
 perform id from public.launch_players where id=any(affected) order by id for update;
 -- Later dated or later-published matches and later roster locks are deliberately blocked.
 if exists(select 1 from public.clash_contest_rating_facts f join public.clash_match_publications q on q.match_id=f.match_id join public.launch_schedule_matches sm on sm.id=f.match_id where f.player_id=any(affected) and f.match_id<>p_match_id and (sm.date>=m.date or q.published_at>=pub.published_at)) or exists(select 1 from public.clash_match_rating_snapshots s join public.launch_schedule_matches sm on sm.id=s.match_id where s.player_id=any(affected) and s.match_id<>p_match_id and (sm.date>=m.date or s.captured_at>=pub.published_at)) then raise exception 'A later match or roster lock depends on these ratings. Full historical CI replay is required.'; end if;
 if exists(select 1 from unnest(affected) i(player_id) join public.launch_players lp on lp.id=i.player_id left join public.clash_match_rating_snapshots s on s.match_id=p_match_id and s.player_id=i.player_id left join lateral(select coalesce(sum(f.ci_delta),0) delta from public.clash_contest_rating_facts f where f.match_id=p_match_id and f.player_id=i.player_id) f on true where s.player_id is null or lp.clash_index is distinct from (s.clash_index_before+f.delta) or lp.clash_index_provisional is distinct from (s.ci_source_before='GhostAverage')) then raise exception 'Current ratings differ from the original match ledger. Historical replay is required.'; end if;
 if (select count(*) from public.clash_contest_rating_facts where match_id=p_match_id)<>pub.fact_count then raise exception 'Original CI fact ledger is incomplete.'; end if;
 select jsonb_build_object('result',to_jsonb(r),'publication',to_jsonb(pub),'contests',(select jsonb_agg(to_jsonb(c0)) from public.launch_result_contests c0 where match_id=p_match_id),'players',(select jsonb_agg(to_jsonb(p0)) from public.launch_result_contest_players p0 join public.launch_result_contests c0 on c0.id=p0.contest_id where c0.match_id=p_match_id),'adjustments',(select jsonb_agg(to_jsonb(a0)) from public.launch_match_structural_points a0 where match_id=p_match_id),'facts',(select jsonb_agg(to_jsonb(f0)) from public.clash_contest_rating_facts f0 where match_id=p_match_id),'snapshot',(select to_jsonb(s0) from public.launch_match_final_snapshots s0 where match_id=p_match_id),'playerRatings',(select jsonb_agg(jsonb_build_object('id',id,'ci',clash_index,'provisional',clash_index_provisional)) from public.launch_players where id=any(affected))) into old_state;
 insert into public.launch_match_correction_history(match_id,corrected_by,previous_state,corrected_payload) values(p_match_id,p_actor,old_state,d.payload);
 -- The lock is removed solely inside this transaction. Any failure rolls everything back.
 delete from public.clash_contest_rating_facts where match_id=p_match_id;
 delete from public.clash_match_publications where match_id=p_match_id;
 perform set_config('app.clash_rating_engine_write','on',true);
 update public.launch_players lp set clash_index=s.clash_index_before,clash_index_provisional=(s.ci_source_before='GhostAverage'),updated_at=now() from public.clash_match_rating_snapshots s where s.match_id=p_match_id and s.player_id=lp.id and lp.id=any(affected);
 perform set_config('app.clash_rating_engine_write','off',true);
 update public.launch_match_results set status='Draft',home_score=v_home,away_score=v_away,updated_at=now() where match_id=p_match_id;
 delete from public.launch_result_contests where match_id=p_match_id;
 for c in select value from jsonb_array_elements(d.payload->'contests') loop
  insert into public.launch_result_contests(id,match_id,format,position,home_outcome,away_outcome,home_score,away_score,source_details) values(c->>'id',p_match_id,c->>'format',(c->>'position')::integer,c->>'homeOutcome',c->>'awayOutcome',(c->>'homeScore')::integer,(c->>'awayScore')::integer,nullif(c->'sourceDetails','null'::jsonb));
  for p in select value from jsonb_array_elements(c->'players') loop
   insert into public.launch_result_contest_players(contest_id,player_id,team_id,side,slot) values(c->>'id',p->>'playerId',p->>'teamId',p->>'side',(p->>'slot')::integer);
  end loop;
 end loop;
 delete from public.launch_match_structural_points where match_id=p_match_id;
 for a in select value from jsonb_array_elements(d.payload->'adjustments') loop
  insert into public.launch_match_structural_points(match_id,awarded_team_id,category,points,note) values(p_match_id,a->>'awardedTeamId',a->>'category',(a->>'points')::numeric,a->>'note');
 end loop;
 receipt:=public.finalize_clash_match_result(p_match_id);
 delete from public.launch_match_correction_drafts where match_id=p_match_id;
 return receipt;
end;
$$;
revoke all on function public.publish_latest_match_correction(text,timestamptz,uuid) from public,anon,authenticated;
grant execute on function public.publish_latest_match_correction(text,timestamptz,uuid) to service_role;
