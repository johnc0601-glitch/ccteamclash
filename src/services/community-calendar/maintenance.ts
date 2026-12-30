import {CATEGORY_LABELS, REGISTRATION_LABELS, PILOT_START, PILOT_END, type CalendarEvent, type Category, type Source, type Registration} from './calendar';

export const EDIT_SOURCES = ['Disc Golf Scene','UDisc','Club website','Facebook','DGPT'] as const;
export const EDIT_CATEGORIES = Object.keys(CATEGORY_LABELS).filter(c=>c!=='clash') as Exclude<Category,'clash'>[];
export const EDIT_STATUSES = ['cancelled','postponed','completed','rain-delay'] as const;
export function validDate(value: string): boolean {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const date = new Date(value+'T12:00:00Z');
  return !Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===value;
}
function required(input: Record<string, unknown>,key:string,max=180): string {
  const value=typeof input[key]==='string'?(input[key] as string).trim():'';
  if(!value||value.length>max)throw new Error('Invalid '+key+'.');
  return value;
}
function optional(input: Record<string,unknown>,key:string,max=180):string|undefined {
  if(input[key]==null||input[key]==='')return undefined;
  return required(input,key,max);
}
export function validateCalendarEvent(value:unknown): CalendarEvent {
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Invalid event.');
  const input=value as Record<string,unknown>;
  const id=required(input,'id',120);
  if(!/^[a-z0-9][a-z0-9-]{0,119}$/.test(id)||id.startsWith('clash-'))throw new Error('Invalid community event identifier.');
  const category=required(input,'category') as Exclude<Category,'clash'>;
  if(!EDIT_CATEGORIES.includes(category))throw new Error('Choose an event type.');
  const source=required(input,'source') as Exclude<Source,'CCTeamClash'>;
  if(!EDIT_SOURCES.includes(source))throw new Error('Choose an original source.');
  const url=required(input,'url',1000);
  let parsed:URL;try{parsed=new URL(url);}catch{throw new Error('Enter a valid source URL.');}
  if(parsed.protocol!=='https:'||parsed.username||parsed.password)throw new Error('Use a public HTTPS event link.');
  const domain=parsed.hostname.toLowerCase();
  if(source==='UDisc'&&!(domain==='udisc.com'||domain.endsWith('.udisc.com')))throw new Error('Use an original UDisc link.');
  if(source==='Disc Golf Scene'&&!(domain==='discgolfscene.com'||domain.endsWith('.discgolfscene.com')||domain==='dgscene.com'))throw new Error('Use an original Disc Golf Scene link.');
  if(source==='Facebook'&&!(domain==='facebook.com'||domain.endsWith('.facebook.com')))throw new Error('Use the original Facebook link.');
  const startDate=required(input,'startDate');
  const endDate=optional(input,'endDate');
  const checkedOn=optional(input,'checkedOn');
  const opensOn=optional(input,'opensOn');
  const closesOn=optional(input,'closesOn');
  const previousDate=optional(input,'previousDate');
  for(const date of [startDate,endDate,checkedOn,opensOn,closesOn,previousDate])if(date&&!validDate(date))throw new Error('Invalid calendar date.');
  if(endDate&&endDate<startDate)throw new Error('End date cannot precede start date.');
  if(opensOn&&closesOn&&opensOn>closesOn)throw new Error('Registration cannot close before opening.');
  const registration=optional(input,'registration') as Registration|undefined;
  if(registration&&!Object.hasOwn(REGISTRATION_LABELS,registration))throw new Error('Invalid registration state.');
  if(registration==='opening'&&!opensOn)throw new Error('Enter the published registration opening date.');
  const status=optional(input,'status') as CalendarEvent['status'];
  if(status&&!EDIT_STATUSES.includes(status))throw new Error('Invalid event status.');
  const event:CalendarEvent={id,category,source,url,startDate,title:required(input,'title'),host:required(input,'host'),course:required(input,'course'),locality:optional(input,'locality')??'',region:required(input,'region'),endDate,checkedOn,opensOn,closesOn,previousDate,registration,status,time:optional(input,'time',60),tier:optional(input,'tier',60),opensTime:optional(input,'opensTime',60),shortTitle:optional(input,'shortTitle',80)};
  if(input.spots&&typeof input.spots==='object'){
    const s=input.spots as {registered?:unknown;capacity?:unknown};
    if(typeof s.registered==='number'&&typeof s.capacity==='number'&&Number.isInteger(s.registered)&&Number.isInteger(s.capacity)&&s.registered>=0&&s.capacity>0&&s.capacity<=100000)event.spots={registered:s.registered,capacity:s.capacity};
  }
  return event;
}
export function mergeEvents(seeds:CalendarEvent[],edits:CalendarEvent[]):CalendarEvent[]{
  const events=new Map(seeds.map(event=>[event.id,event]));
  edits.forEach(event=>events.set(event.id,event));
  return [...events.values()];
}
const norm=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]/g,'');
export function duplicateEvent(event:CalendarEvent,events:CalendarEvent[]){
  return events.find(other=>other.id!==event.id&&other.startDate===event.startDate&&(other.url.replace(/\/$/,'')===event.url.replace(/\/$/,'')||(norm(other.title)===norm(event.title)&&norm(other.course)===norm(event.course))));
}
export function isPilotDate(date:string){return validDate(date)&&date>=PILOT_START&&date<=PILOT_END;}
