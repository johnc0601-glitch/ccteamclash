alter table public.launch_stories add column if not exists homepage_listed boolean not null default true;
comment on column public.launch_stories.homepage_listed is 'Include a published story in the automatic homepage Latest Stories list; explicit featured placement is independent.';
