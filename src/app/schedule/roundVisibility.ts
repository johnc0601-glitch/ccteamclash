import type {MatchStatus} from '../../domain/schedule/Match';

/** Compare true Eastern calendar dates, not the server's local midnight. */
export function scheduleEasternDate(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const get = (type: string) => parts.find(part => part.type===type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Old scheduled dates are history even if the fixture status was never finalized.
 * Unresolved postponements, rain delays and date-TBD events stay visible. */
export function splitRoundByRelevance<T extends {lifecycle: MatchStatus; scheduledDate?: string}>(matches: readonly T[], today: string) {
  const active: T[] = [];
  const earlier: T[] = [];
  for (const match of matches) {
    const terminal = match.lifecycle==='Completed'||match.lifecycle==='Cancelled';
    const unresolved = match.lifecycle==='Postponed'||match.lifecycle==='Rain Delay'||!match.scheduledDate;
    if (!terminal&&(unresolved||(match.scheduledDate??'')>=today)) active.push(match);
    else earlier.push(match);
  }
  return {active, earlier};
}
