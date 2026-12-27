create table public.launch_preview_desk_draft_versions (
 id uuid primary key default gen_random_uuid(),
 season_id text not null references public.launch_seasons(id),
 round integer not null check (round > 0),
 draft jsonb not null check (jsonb_typeof(draft) = 'object' and octet_length(draft::text) <= 250000
   and draft->>'seasonId' is not null and draft->>'seasonId' = season_id
   and draft->>'round' is not null and draft->>'round' = round::text),
 created_at timestamptz not null default now(),
 created_by uuid not null default auth.uid()
);
create index launch_preview_desk_draft_versions_round_idx on public.launch_preview_desk_draft_versions(season_id,round,created_at desc);
alter table public.launch_preview_desk_draft_versions enable row level security;
revoke all on public.launch_preview_desk_draft_versions from public, anon, authenticated;
grant select,insert on public.launch_preview_desk_draft_versions to authenticated;
create policy "commissioner reads draft versions" on public.launch_preview_desk_draft_versions for select to authenticated using ((select private.is_launch_commissioner()));
create policy "commissioner appends draft versions" on public.launch_preview_desk_draft_versions for insert to authenticated with check ((select private.is_launch_commissioner()) and created_by=(select auth.uid()));
