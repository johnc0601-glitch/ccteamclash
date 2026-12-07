-- Reporting closure does not change match status, result eligibility or CI.
alter table public.launch_rounds add column if not exists reporting_closed boolean not null default false;
