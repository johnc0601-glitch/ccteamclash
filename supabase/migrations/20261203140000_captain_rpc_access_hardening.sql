begin;
-- Do not expose a captain-only security definer function to guests.
alter function public.captain_add_listed_unassigned_player(text) set schema private;
revoke all on function private.captain_add_listed_unassigned_player(text) from public,anon;
grant execute on function private.captain_add_listed_unassigned_player(text) to authenticated;
create function public.captain_add_listed_unassigned_player(target_player_id text)
returns text language sql volatile security invoker set search_path=''
begin atomic select private.captain_add_listed_unassigned_player(target_player_id); end;
revoke all on function public.captain_add_listed_unassigned_player(text) from public,anon;
grant execute on function public.captain_add_listed_unassigned_player(text) to authenticated;

-- Retain the original 5-minute/5-per-day limits but authorize the actual match.
alter function public.claim_captain_reminder_send(text) set schema private;
create or replace function private.claim_captain_reminder_send(target_match_id text)
returns boolean
language plpgsql
security definer
set search_path = ''
set row_security = off
as $$
declare
  caller_user_id uuid := auth.uid();
  eastern_today date := (now() at time zone 'America/New_York')::date;
  row_send_date date;
  row_last_sent_at timestamptz;
  row_sends_today integer;
begin
  if caller_user_id is null or nullif(btrim(target_match_id), '') is null then
    return false;
  end if;

  if not exists (
    select 1
    from public.launch_profiles p
    join public.launch_schedule_matches m on m.id=target_match_id and p.captain_team_id in(m.home_team_id,m.away_team_id)
    join public.launch_seasons s on s.id=m.season_id and s.active and s.published and not s.archived
    where p.user_id = caller_user_id
      and p.account_deleted_at is null
      and private.is_launch_match_published(m.id)
      and private.is_launch_player_attendance_open_at(m.id,now())
      and m.status in ('Scheduled','Rain Delay')
      and not exists(select 1 from public.launch_match_results r where r.match_id=m.id and r.status='Published')
      and p.role = 'Captain'
      and p.status = 'Approved'
  ) then
    return false;
  end if;

  insert into private.captain_reminder_rate_limits (
    actor_user_id,
    match_id,
    send_date,
    last_sent_at,
    sends_today
  ) values (
    caller_user_id,
    target_match_id,
    eastern_today,
    null,
    0
  )
  on conflict (actor_user_id, match_id) do nothing;

  select send_date, last_sent_at, sends_today
    into row_send_date, row_last_sent_at, row_sends_today
  from private.captain_reminder_rate_limits
  where actor_user_id = caller_user_id
    and match_id = target_match_id
  for update;

  if row_send_date <> eastern_today then
    row_send_date := eastern_today;
    row_last_sent_at := null;
    row_sends_today := 0;
  end if;

  if row_last_sent_at is not null
     and row_last_sent_at > now() - interval '5 minutes' then
    return false;
  end if;

  if row_sends_today >= 5 then
    return false;
  end if;

  update private.captain_reminder_rate_limits
  set send_date = eastern_today,
      last_sent_at = now(),
      sends_today = row_sends_today + 1
  where actor_user_id = caller_user_id
    and match_id = target_match_id;

  return true;
end;
$$;


revoke all on function private.claim_captain_reminder_send(text) from public,anon;
grant execute on function private.claim_captain_reminder_send(text) to authenticated;
create function public.claim_captain_reminder_send(target_match_id text)
returns boolean language sql volatile security invoker set search_path=''
begin atomic select private.claim_captain_reminder_send(target_match_id); end;
revoke all on function public.claim_captain_reminder_send(text) from public,anon;
grant execute on function public.claim_captain_reminder_send(text) to authenticated;
commit;
