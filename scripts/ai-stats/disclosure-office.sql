-- Install after player-disclosure.sql. Only approved commissioners can review or mutate.
begin;
alter table ai_stats_private.player_disclosure_approvals add column reviewed_by uuid;
create function public.list_ai_stats_player_review_v1(p_q text default '',p_status text default 'pending',p_offset int default 0)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $list$
declare payload jsonb;
begin
  if auth.uid() is null or not coalesce(private.is_launch_commissioner(),false) then return jsonb_build_object('status','forbidden');end if;
  if p_q is null or length(p_q)>80 or p_status is null or p_status not in ('pending','approved','all') or p_offset is null or p_offset not between 0 and 10000 then return jsonb_build_object('status','invalid');end if;
  with raw as materialized (select ai_stats_private.extract_raw_dataset() d),
  participations as (
    select r->>'player_id' id,count(*) n from raw cross join lateral jsonb_array_elements(d->'contest_players') r group by 1
    union all
    select r->>'player_id' id,count(*) n from raw cross join lateral jsonb_array_elements(d->'history') r group by 1
  ), counts as (select id,sum(n) n from participations where id is not null group by id),
  candidates as materialized (
    select p.id,p.name,t.name team,coalesce(c.n,0) records,a.review_basis,a.approved_at
    from public.launch_players p left join counts c on c.id=p.id
    left join ai_stats_private.player_disclosure_approvals a on a.player_id=p.id
    left join public.launch_teams t on t.id=p.current_team_id
    where (c.n>0 or a.player_id is not null)
      and (p_status='all' or (p_status='approved' and a.player_id is not null) or (p_status='pending' and a.player_id is null))
      and (p_q='' or position(lower(p_q) in lower(p.name))>0 or position(lower(p_q) in lower(coalesce(t.name,'')))>0)
  ), page as (select * from candidates order by name,id limit 30 offset p_offset)
  select jsonb_build_object('status','ok','total',(select count(*) from candidates),'items',coalesce(jsonb_agg(to_jsonb(page) order by name,id),'[]'::jsonb)) into payload from page;
  return payload;
end;
$list$;
revoke all on function public.list_ai_stats_player_review_v1(text,text,int) from public,anon,service_role;
grant execute on function public.list_ai_stats_player_review_v1(text,text,int) to authenticated;

create function public.change_ai_stats_player_review_v1(p_ids text[],p_action text,p_attested boolean)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $change$
declare n int; raw jsonb; actor uuid:=auth.uid();
begin
  if actor is null or not coalesce(private.is_launch_commissioner(),false) then return jsonb_build_object('status','forbidden');end if;
  if p_ids is null or cardinality(p_ids) not between 1 and 20 or p_action is null or p_action not in ('adult_reviewed','youth_permission_reviewed','withdraw')
    or p_attested is distinct from true or exists(select 1 from unnest(p_ids) id where id is null or length(id) not between 1 and 200)
    or (select count(distinct id) from unnest(p_ids) id)<>cardinality(p_ids)
    or (p_action='youth_permission_reviewed' and cardinality(p_ids)<>1)
  then return jsonb_build_object('status','invalid');end if;
  perform 1 from ai_stats_private.gateway_budget where singleton for update;
  if p_action='withdraw' then
    delete from ai_stats_private.player_disclosure_approvals where player_id=any(p_ids);
  else
    raw:=ai_stats_private.extract_raw_dataset();
    if exists(select 1 from unnest(p_ids) id where not exists(select 1 from jsonb_array_elements(raw->'players') p where p->>'id'=id)
      or not (exists(select 1 from jsonb_array_elements(raw->'contest_players') c where c->>'player_id'=id)
      or exists(select 1 from jsonb_array_elements(raw->'history') h where h->>'player_id'=id)))
    then return jsonb_build_object('status','ineligible');end if;
    insert into ai_stats_private.player_disclosure_approvals(player_id,review_basis,reviewed_by)
    select id,p_action,actor from unnest(p_ids) id
    on conflict(player_id) do update set review_basis=excluded.review_basis,reviewed_by=excluded.reviewed_by,approved_at=clock_timestamp();
  end if;
  get diagnostics n=row_count;
  return jsonb_build_object('status','ok','changed',n);
end;
$change$;
revoke all on function public.change_ai_stats_player_review_v1(text[],text,boolean) from public,anon,service_role;
grant execute on function public.change_ai_stats_player_review_v1(text[],text,boolean) to authenticated;
commit;
