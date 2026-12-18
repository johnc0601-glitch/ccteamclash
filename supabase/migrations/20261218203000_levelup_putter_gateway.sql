-- Dedicated order gateway. Does not modify the registration gateway.
create table levelup.putter_gateway (
 singleton boolean primary key default true check(singleton),
 key_hash bytea not null check(octet_length(key_hash)=32)
);
alter table levelup.putter_gateway enable row level security;
revoke all on levelup.putter_gateway from public,anon,authenticated;
create or replace function levelup.putter_reserve(c jsonb,p_bucket text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  existing levelup.putter_orders%rowtype;
  cfg levelup.putter_inventory%rowtype;
  r uuid;
  n text;
  e text;
  q integer;
  m text;
  w timestamptz:=pg_catalog.date_bin(interval '15 minutes',now(),timestamptz '2000-01-01');
  used integer;
begin
  if not exists(select 1 from levelup.putter_gateway where singleton and key_hash=pg_catalog.sha256(pg_catalog.convert_to(coalesce(nullif(current_setting('request.headers',true),'')::jsonb->>'x-levelup-intake',''),'UTF8'))) then
    raise exception 'Gateway required' using errcode='42501';
  end if;
  if c is null or jsonb_typeof(c)<>'object' or pg_column_size(c)>2048 or p_bucket is null or p_bucket !~ '^[0-9a-f]{64}$' then raise exception 'Invalid request';end if;
  r:=(c->>'request_id')::uuid;n:=trim(c->>'name');e:=lower(trim(c->>'email'));q:=(c->>'qty')::integer;m:=c->>'method';
  if r is null or n is null or char_length(n) not between 1 and 120 or e is null or char_length(e)>254 or e !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or q is null or q not between 1 and 10 or m is null or m not in ('venmo','cash') then raise exception 'Invalid order';end if;
  select * into cfg from levelup.putter_inventory where singleton for update;
  select * into existing from levelup.putter_orders where request_id=r;
  if found then
    if existing.name<>n or existing.email<>e or existing.qty<>q or existing.method<>m or existing.cancelled then raise exception 'Invalid duplicate';end if;
    return jsonb_build_object('id',existing.id,'qty',existing.qty,'total_cents',existing.total_cents,'created',false);
  end if;
  if not cfg.accepting then return jsonb_build_object('error','closed');end if;
  delete from levelup.putter_rate where window_start<now()-interval '1 day';
  if coalesce((select attempts from levelup.putter_rate where bucket=p_bucket and window_start=w),0)>=5 or coalesce((select attempts from levelup.putter_rate where bucket='global' and window_start=w),0)>=30 then return jsonb_build_object('error','rate');end if;
  insert into levelup.putter_rate(bucket,window_start,attempts) values(p_bucket,w,1),('global',w,1) on conflict(bucket,window_start) do update set attempts=levelup.putter_rate.attempts+1;
  select coalesce(sum(qty),0) into used from levelup.putter_orders where not cancelled;
  if used+q>cfg.capacity then return jsonb_build_object('error','stock');end if;
  insert into levelup.putter_orders(request_id,name,email,qty,method) values(r,n,e,q,m) returning * into existing;
  return jsonb_build_object('id',existing.id,'qty',existing.qty,'total_cents',existing.total_cents,'created',true);
end $$;

