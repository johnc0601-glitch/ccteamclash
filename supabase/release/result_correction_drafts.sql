-- Commissioner-only, per-match correction worksheets.
-- Not part of published results or CI calculation.
create table public.launch_match_correction_drafts (
  match_id text primary key references public.launch_match_results(match_id) on delete cascade,
  source_updated_at timestamptz not null,
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 250000),
  saved_by uuid not null default auth.uid(),
  updated_at timestamptz not null default now()
);
alter table public.launch_match_correction_drafts enable row level security;
revoke all on public.launch_match_correction_drafts from public, anon, authenticated;
grant select, insert, update, delete on public.launch_match_correction_drafts to authenticated;
create policy "commissioner reads correction drafts" on public.launch_match_correction_drafts for select to authenticated using ((select private.is_launch_commissioner()));
create policy "commissioner inserts correction drafts" on public.launch_match_correction_drafts for insert to authenticated with check ((select private.is_launch_commissioner()) and saved_by=(select auth.uid()));
create policy "commissioner updates correction drafts" on public.launch_match_correction_drafts for update to authenticated using ((select private.is_launch_commissioner())) with check ((select private.is_launch_commissioner()) and saved_by=(select auth.uid()));
create policy "commissioner deletes correction drafts" on public.launch_match_correction_drafts for delete to authenticated using ((select private.is_launch_commissioner()));
