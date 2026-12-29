-- Regional calendar pilot: intentionally separate from match/roster tables.
create table public.community_calendar_events (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{0,119}$' and id not like 'clash-%'),
  event jsonb not null check (jsonb_typeof(event)='object' and event ? 'id' and event->>'id'=id and event ? 'title' and event ? 'startDate' and event ? 'url' and event->>'url' like 'https://%' and event->>'category' in ('tournament','monthly','weekly','youth','community','pro') and event->>'source' in ('Disc Golf Scene','UDisc','Club website','Facebook','DGPT')),
  updated_at timestamptz not null default now()
);
alter table public.community_calendar_events enable row level security;
revoke all on public.community_calendar_events from public, anon, authenticated;
grant select on public.community_calendar_events to anon, authenticated;
grant insert,update on public.community_calendar_events to authenticated;
create policy "community event public read" on public.community_calendar_events for select to anon, authenticated using (true);
create policy "commissioner creates community events" on public.community_calendar_events for insert to authenticated with check ((select private.is_launch_commissioner()));
create policy "commissioner updates community events" on public.community_calendar_events for update to authenticated using ((select private.is_launch_commissioner())) with check ((select private.is_launch_commissioner()));
