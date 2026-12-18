-- Level Up Christmas putter release: one shared inventory, no color tracking.
create table levelup.putter_inventory (
  singleton boolean primary key default true check(singleton),
  capacity integer not null default 50 check(capacity between 0 and 50),
  accepting boolean not null default false
);
insert into levelup.putter_inventory(singleton) values(true);
create table levelup.putter_orders (
  id uuid primary key default gen_random_uuid(),
  request_id uuid unique not null,
  name text not null check(char_length(name) between 1 and 120),
  email text not null check(char_length(email) between 3 and 254),
  qty integer not null check(qty between 1 and 10),
  total_cents integer generated always as ((qty/2)*3000+(qty%2)*1800) stored,
  method text not null check(method in ('venmo','cash')),
  paid boolean not null default false,
  collected boolean not null default false,
  cancelled boolean not null default false,
  created_at timestamptz not null default now(),
  check(not collected or paid),
  check(not cancelled or (not paid and not collected))
);
create table levelup.putter_rate (
  bucket text not null,
  window_start timestamptz not null,
  attempts integer not null check(attempts>0),
  primary key(bucket,window_start)
);
alter table levelup.putter_inventory enable row level security;
alter table levelup.putter_orders enable row level security;
alter table levelup.putter_rate enable row level security;
revoke all on levelup.putter_inventory, levelup.putter_orders,levelup.putter_rate from public,anon,authenticated;

-- Private privileged routine; the existing server-only gateway is checked explicitly.
create function levelup.putter_reserve(c jsonb,p_bucket text) returns jsonb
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
  if not exists(select 1 from levelup.registration_gateway where singleton and key_hash=pg_catalog.sha256(pg_catalog.convert_to(coalesce(nullif(current_setting('request.headers',true),'')::jsonb->>'x-levelup-intake',''),'UTF8'))) then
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
revoke all on function levelup.putter_reserve(jsonb,text) from public,anon,authenticated;
grant execute on function levelup.putter_reserve(jsonb,text) to anon;
create function public.levelup_putter_submit(c jsonb,p_bucket text) returns jsonb
language sql security invoker set search_path='' as $$select levelup.putter_reserve(c,p_bucket)$$;
revoke all on function public.levelup_putter_submit(jsonb,text) from public,anon,authenticated;
grant execute on function public.levelup_putter_submit(jsonb,text) to anon;

-- No parent information is exposed by public status.
create function levelup.putter_status() returns boolean language sql stable security definer set search_path='' as $$
 select accepting and capacity>coalesce((select sum(qty) from levelup.putter_orders where not cancelled),0) from levelup.putter_inventory where singleton
$$;
revoke all on function levelup.putter_status() from public,anon,authenticated;
grant execute on function levelup.putter_status() to anon,authenticated;
create function public.levelup_putter_status() returns boolean language sql stable security invoker set search_path='' as $$select levelup.putter_status()$$;
revoke all on function public.levelup_putter_status() from public,anon,authenticated;
grant execute on function public.levelup_putter_status() to anon,authenticated;

create function levelup.putter_admin(c jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare cfg levelup.putter_inventory%rowtype; kind text:=c->>'kind'; oid uuid;
begin
 if auth.uid() is null or not exists(select 1 from levelup.levelup_admins where user_id=auth.uid()) then raise exception 'Administrator required' using errcode='42501';end if;
 select * into cfg from levelup.putter_inventory where singleton for update;
 if kind='open' then
   update levelup.putter_inventory set accepting=(c->>'accepting')::boolean where singleton;
 elsif kind in ('paid','collected','cancel') then
   oid:=(c->>'id')::uuid;
   if kind='paid' then update levelup.putter_orders set paid=true where id=oid and not cancelled;
   elsif kind='collected' then update levelup.putter_orders set collected=true where id=oid and paid and not cancelled;
   else update levelup.putter_orders set cancelled=true where id=oid and not paid and not collected;
   end if;
   if not found then raise exception 'Invalid order state';end if;
 elsif kind is distinct from 'load' then raise exception 'Invalid command';end if;
 return jsonb_build_object('accepting',(select accepting from levelup.putter_inventory where singleton),'capacity',cfg.capacity,'orders',coalesce((select jsonb_agg(to_jsonb(o)-'request_id' order by created_at desc) from levelup.putter_orders o),'[]'::jsonb));
end $$;
revoke all on function levelup.putter_admin(jsonb) from public,anon,authenticated;
grant execute on function levelup.putter_admin(jsonb) to authenticated;
create function public.levelup_putter_admin(c jsonb) returns jsonb language sql security invoker set search_path='' as $$select levelup.putter_admin(c)$$;
revoke all on function public.levelup_putter_admin(jsonb) from public,anon,authenticated;
grant execute on function public.levelup_putter_admin(jsonb) to authenticated;
