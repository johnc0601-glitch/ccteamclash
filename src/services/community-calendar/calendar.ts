export type Category = 'tournament' | 'monthly' | 'weekly' | 'clash' | 'youth' | 'community' | 'pro';
export type Source = 'Disc Golf Scene' | 'UDisc' | 'CCTeamClash' | 'Club website' | 'Facebook' | 'DGPT';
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
  previousDate?: string;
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
/** Clash matchdays and tournaments are equally prominent in the community calendar. */
export function isFeaturedCalendarEvent(event:CalendarEvent) {
  return event.category==='tournament'||event.category==='clash';
}
export function partitionDayEvents(events:CalendarEvent[]) {
  return {tournaments:events.filter(event=>event.category==='tournament'),clash:events.filter(event=>event.category==='clash'),clubEvents:events.filter(event=>!isFeaturedCalendarEvent(event))};
}
export function sortEvents(events: CalendarEvent[]) {
  return [...events].sort((a,b) => a.startDate.localeCompare(b.startDate) || Number(isFeaturedCalendarEvent(b)) - Number(isFeaturedCalendarEvent(a)) || a.title.localeCompare(b.title));
}
export const PILOT_START = '2027-01-01';
export const PILOT_END = '2027-03-31';
export function withinPilot(event: CalendarEvent) {
  return event.startDate <= PILOT_END && (event.endDate ?? event.startDate) >= PILOT_START;
}
/** Recheck dates are calendar days, not evidence that a source was updated. */
export function needsVerification(event: CalendarEvent, today: string): boolean {
  if(event.source==='CCTeamClash'||event.status==='completed'||event.status==='cancelled'||(event.endDate??event.startDate)<today) return false;
  if(!event.checkedOn || event.checkedOn>today) return true;
  const due = event.startDate <= addDays(today,7) ? 1 : event.startDate <= addDays(today,30) ? 3 : 7;
  return addDays(event.checkedOn,due)<=today || Boolean(event.registration==='opening'&&event.opensOn&&event.opensOn<=today&&event.checkedOn<event.opensOn);
}
export function registrationState(event: CalendarEvent, today: string): Registration {
  if (event.status === 'cancelled' || event.status === 'completed' || (event.endDate ?? event.startDate) < today || (event.closesOn && event.closesOn < today)) return 'closed';
  if (event.registration === 'opening' && event.opensOn && event.opensOn <= today) return 'check';
  if (needsVerification(event,today)) return 'check';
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
