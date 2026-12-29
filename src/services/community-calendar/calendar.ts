export type Category = 'tournament' | 'monthly' | 'weekly' | 'clash' | 'youth' | 'community' | 'pro';
export type Source = 'Disc Golf Scene' | 'UDisc' | 'CCTeamClash' | 'Club website' | 'DGPT';
export type Registration = 'open' | 'opening' | 'waitlist' | 'closed' | 'invite' | 'check';

/** Dates are Eastern local calendar dates, not UTC timestamps. End date is inclusive. */
export type CalendarEvent = {
  id: string;
  title: string;
  shortTitle?: string;
  category: Category;
  host: string;
  course: string;
  locality: string;
  region: string;
  startDate: string;
  endDate?: string;
  time?: string;
  tier?: string;
  source: Source;
  url: string;
  checkedOn?: string;
  registration?: Registration;
  opensOn?: string;
  opensTime?: string;
  closesOn?: string;
  spots?: {registered: number; capacity: number};
  status?: 'postponed' | 'cancelled' | 'completed' | 'rain-delay';
};

export const CATEGORY_LABELS: Record<Category, string> = {
  tournament: 'Tournament', monthly: 'Monthly', weekly: 'League / weekly',
  clash: 'Team Clash', youth: 'Youth', community: 'Community', pro: 'Professional',
};

export const REGISTRATION_LABELS: Record<Registration, string> = {
  open: 'Open at last check', opening: 'Opens later', waitlist: 'Waitlist at last check',
  closed: 'Closed', invite: 'Invitational', check: 'Check registration',
};

export const EASTERN = 'America/New_York';
export function easternDate(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {timeZone: EASTERN, year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(date);
  const get = (type: string) => parts.find(part => part.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function utcDate(iso: string) {
  return new Date(`${iso}T12:00:00Z`);
}
export function addDays(iso: string, amount: number) {
  const date = utcDate(iso);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}
export function shiftMonth(month: string, amount: number) {
  const date = utcDate(`${month}-01`);
  date.setUTCMonth(date.getUTCMonth() + amount);
  return date.toISOString().slice(0, 7);
}
export function calendarDates(month: string): string[] {
  const first = `${month}-01`;
  const start = addDays(first, -utcDate(first).getUTCDay());
  const last = addDays(`${shiftMonth(month, 1)}-01`, -1);
  const finish = addDays(last, 6 - utcDate(last).getUTCDay());
  const days: string[] = [];
  for (let day = start; day <= finish; day = addDays(day, 1)) days.push(day);
  return days;
}
export function onDate(event: CalendarEvent, date: string) {
  return event.startDate <= date && (event.endDate ?? event.startDate) >= date;
}
export function isUpcoming(event: CalendarEvent, today: string) {
  return (event.endDate ?? event.startDate) >= today && !event.status;
}
export function sortEvents(events: CalendarEvent[]) {
  return [...events].sort((a,b) => a.startDate.localeCompare(b.startDate) || Number(b.category === 'tournament') - Number(a.category === 'tournament') || a.title.localeCompare(b.title));
}
export function registrationState(event: CalendarEvent, today: string): Registration {
  if (event.status === 'cancelled' || event.status === 'completed' || (event.endDate ?? event.startDate) < today || (event.closesOn && event.closesOn < today)) return 'closed';
  if (event.registration === 'opening' && event.opensOn && event.opensOn <= today) return 'check';
  return event.registration ?? 'check';
}
export function formatDate(iso: string, options: Intl.DateTimeFormatOptions = {weekday:'short', month:'short', day:'numeric'}) {
  return new Intl.DateTimeFormat('en-US', {...options, timeZone: 'UTC'}).format(utcDate(iso));
}
export function eventDateLabel(event: CalendarEvent) {
  const start = formatDate(event.startDate, {month:'short', day:'numeric'});
  if (!event.endDate || event.endDate === event.startDate) return start;
  return `${start} – ${formatDate(event.endDate,{month:'short',day:'numeric'})}`;
}

/** The schedule service retains authoritative dates, statuses and public match links. */
export function clashRegion(course: string): string {
  if (/northeast creek|richlands|stump sound|jacksonville/i.test(course)) return 'Jacksonville / Onslow';
  if (/splinter city|socastee|myrtle beach|conway/i.test(course)) return 'Grand Strand';
  if (/cougar|brunswick|leland|bill smith|honey hill|beast on/i.test(course)) return 'Brunswick County';
  if (/castle|burnt mill|arrowhead|joe eakes|kure beach|good hops|avalon|uncw/i.test(course)) return 'Wilmington / Cape Fear';
  return 'Other regional courses';
}
