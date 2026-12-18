-- Fail closed until a server-only gateway key is provisioned.
create table levelup.registration_gateway(singleton boolean primary key default true check(singleton), key_hash bytea not null check(octet_length(key_hash)=32));
alter table levelup.registration_gateway enable row level security;
revoke all on levelup.registration_gateway from public,anon,authenticated,service_role;
grant select on levelup.registration_gateway to anon;
create policy gateway_match on levelup.registration_gateway for select to anon using(key_hash=sha256(convert_to(coalesce(nullif(current_setting('request.headers',true),'')::jsonb->>'x-levelup-intake',''),'UTF8')));
create function levelup.registration_gateway_ok() returns boolean language sql stable security invoker set search_path='' as $$ select exists(select 1 from levelup.registration_gateway where singleton) $$;
revoke all on function levelup.registration_gateway_ok() from public,anon,authenticated,service_role;
grant execute on function levelup.registration_gateway_ok() to anon;
drop policy registration_intake on levelup.registration_requests;
create policy registration_intake on levelup.registration_requests for insert to anon with check(status='pending' and (select levelup.registration_gateway_ok()) and exists(select 1 from levelup.registration_window w where w.is_open and w.season_id=registration_requests.season_id));
revoke execute on function public.levelup_registration_submit(jsonb) from authenticated;
create table levelup.registration_rate (bucket text not null check(bucket='global' or bucket ~ '^[0-9a-f]{64}$'), window_start timestamptz not null, attempts integer not null check(attempts between 1 and 60), primary key(bucket,window_start));
alter table levelup.registration_rate enable row level security;
revoke all on levelup.registration_rate from public,anon,authenticated,service_role;
grant select,insert,update,delete on levelup.registration_rate to anon;
create policy gateway_rate on levelup.registration_rate for all to anon using((select levelup.registration_gateway_ok())) with check((select levelup.registration_gateway_ok()));
create function public.levelup_registration_reserve(p_bucket text) returns boolean language plpgsql security invoker set search_path='' as $$
declare w timestamptz:=date_bin(interval '15 minutes',now(),timestamptz '2000-01-01'); n integer; g integer;
begin
 if not levelup.registration_gateway_ok() then raise exception 'Registration gateway required' using errcode='42501';end if;
 if p_bucket is null or p_bucket !~ '^[0-9a-f]{64}$' then return false;end if;
 if not exists(select 1 from levelup.registration_window where singleton and is_open) then return false;end if;
 perform pg_advisory_xact_lock(908120263);
 delete from levelup.registration_rate where window_start<now()-interval '1 day';
 select attempts into n from levelup.registration_rate where bucket=p_bucket and window_start=w;
 select attempts into g from levelup.registration_rate where bucket='global' and window_start=w;
 if coalesce(n,0)>=5 or coalesce(g,0)>=60 then return false;end if;
 insert into levelup.registration_rate(bucket,window_start,attempts) values(p_bucket,w,1),('global',w,1) on conflict(bucket,window_start) do update set attempts=levelup.registration_rate.attempts+1;
 return true;
end $$;
revoke all on function public.levelup_registration_reserve(text) from public,anon,authenticated,service_role;
grant execute on function public.levelup_registration_reserve(text) to anon;
