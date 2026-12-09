begin;
do $test$
declare commissioner uuid; ordinary uuid; result jsonb;
begin
  select user_id into strict commissioner from public.launch_profiles where role='Commissioner' and status='Approved' and account_deleted_at is null and user_id is not null limit 1;
  select user_id into strict ordinary from public.launch_profiles where role<>'Commissioner' and status='Approved' and user_id is not null limit 1;
  if has_function_privilege('anon','public.list_ai_stats_player_review_v1(text,text,int)','EXECUTE') or has_function_privilege('anon','public.change_ai_stats_player_review_v1(text[],text,boolean)','EXECUTE') then raise exception 'Anonymous access granted';end if;
  perform set_config('request.jwt.claim.sub',ordinary::text,true);
  if public.list_ai_stats_player_review_v1()->>'status'<>'forbidden' or public.change_ai_stats_player_review_v1(array['test'],'adult_reviewed',true)->>'status'<>'forbidden' then raise exception 'Noncommissioner authorization failed';end if;
  perform set_config('request.jwt.claim.sub',commissioner::text,true);
  result:=public.list_ai_stats_player_review_v1();
  if result->>'status'<>'ok' or jsonb_typeof(result->'items')<>'array' then raise exception 'Commissioner read failed';end if;
  if public.change_ai_stats_player_review_v1(array['test'],'adult_reviewed',false)->>'status'<>'invalid' then raise exception 'Attestation not enforced';end if;
  if public.change_ai_stats_player_review_v1(array['test','test2'],'youth_permission_reviewed',true)->>'status'<>'invalid' then raise exception 'Youth batch allowed';end if;
  if public.change_ai_stats_player_review_v1(array['nonexistent-test-id'],'adult_reviewed',true)->>'status'<>'ineligible' then raise exception 'Nonparticipant allowed';end if;
  if public.change_ai_stats_player_review_v1(array['test','test'],'withdraw',true)->>'status'<>'invalid' then raise exception 'Duplicate selection allowed';end if;
  if public.list_ai_stats_player_review_v1('','unknown',0)->>'status'<>'invalid' then raise exception 'Invalid filter allowed';end if;
  if exists(select 1 from ai_stats_private.player_disclosure_approvals) then raise exception 'Unexpected approvals';end if;
end;
$test$;
rollback;