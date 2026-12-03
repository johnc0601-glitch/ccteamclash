-- READ ONLY. Run separately on each database before preparing a release.
-- These checks are necessary, not sufficient. Do not use this file to mutate schema.
with required_columns(relation_name,column_name) as (
 values ('launch_profiles','account_deleted_at'),
        ('launch_profiles','played_before'),
        ('launch_profiles','user_id'),
        ('launch_player_claims','requested_player_id')
), required_functions(signature,purpose) as (
 values ('public.request_launch_player_setup(boolean,text)','new player setup'),
        ('public.approve_launch_player_setup_claim(text,text)','claim approval'),
        ('public.self_delete_launch_account(text)','self-service account deletion'),
        ('private.anonymize_launch_account(text,uuid,text)','account retention'),
        ('public.commissioner_delete_launch_account(text)','commissioner account deletion'),
        ('private.publish_clash_match_ratings(text,text,jsonb)','production CI publication'),
        ('public.finalize_clash_rating_event(text,text,integer,text,text,jsonb,jsonb)','legacy CI only; do not install to satisfy this check'),
        ('public.prepare_clash_rating_correction(text)','legacy CI only; do not install to satisfy this check')
)
select 'column' as kind, relation_name||'.'||column_name as object_name,
 exists(select 1 from information_schema.columns c where c.table_schema='public' and c.table_name=r.relation_name and c.column_name=r.column_name) as present,
 'account prerequisite' as purpose
from required_columns r
union all
select 'function',signature,to_regprocedure(signature) is not null,purpose
from required_functions
union all
select 'table','private.launch_app_release',to_regclass('private.launch_app_release') is not null,'release switch'
order by kind,object_name;
