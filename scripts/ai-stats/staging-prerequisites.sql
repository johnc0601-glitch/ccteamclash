-- Staging-only compatibility prerequisites for the gateway test.
-- Derived from the original CI rollover migration; not a substitute for full schema parity.
-- Historical side fields stay unknown until authoritative source data is imported.
alter table public.historical_player_matchups
  add column if not exists player_side text,
  add column if not exists home_away_validated boolean;
create table public.clash_season_rollovers (
  season_id text not null references public.launch_seasons(id),
  player_id text not null references public.launch_players(id),
  prior_season_id text references public.launch_seasons(id),
  prior_final_ci integer,
  prior_final_match_date date,
  match_date_basis text not null check (match_date_basis in ('Exact', 'MonthUpperBound', 'Unknown')),
  pdga_rating integer,
  pdga_rating_effective_date date,
  starting_ci integer not null,
  rule text not null check (rule in ('RecentPdga50', 'Pdga20', 'CarryForward', 'NewPdga', 'Provisional')),
  rule_version text not null default '2026-09-recent-pdga-v1',
  applied_at timestamptz not null default now(),
  applied_by uuid,
  primary key (season_id, player_id)
);
alter table public.clash_season_rollovers enable row level security;
grant select on public.clash_season_rollovers to authenticated;
create policy "commissioners read CI rollovers" on public.clash_season_rollovers
  for select to authenticated using (private.is_launch_commissioner());


revoke all on public.clash_season_rollovers from public, anon;
