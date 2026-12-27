create table public.launch_preview_desk_versions (
 id uuid primary key default gen_random_uuid(),
 season text not null check (season = '2026–27'),
 round integer not null check (round in (4,5)),
 draft jsonb not null check (jsonb_typeof(draft) = 'object' and octet_length(draft::text) <= 250000),
 created_at timestamptz not null default now()
);
create index launch_preview_desk_versions_round_idx on public.launch_preview_desk_versions(season,round,created_at desc);
alter table public.launch_preview_desk_versions enable row level security;
revoke all on public.launch_preview_desk_versions from public, anon, authenticated;
grant select,insert on public.launch_preview_desk_versions to authenticated;
create policy "commissioner reads desk versions" on public.launch_preview_desk_versions for select to authenticated using ((select private.is_launch_commissioner()));
create policy "commissioner appends desk versions" on public.launch_preview_desk_versions for insert to authenticated with check ((select private.is_launch_commissioner()));
