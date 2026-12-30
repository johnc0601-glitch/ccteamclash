import 'server-only';
import {createPublicClient} from '@/lib/supabase/public';
import {externalEvents} from './catalog';
import {validateCalendarEvent,mergeEvents} from './maintenance';
import {sortEvents,type CalendarEvent} from './calendar';

/** On failure never resurrect old listings that might have been edited or cancelled. */
export async function loadCommunityEvents():Promise<{events:CalendarEvent[];available:boolean}>{
  try{
    const {data,error}=await createPublicClient().from('community_calendar_events').select('id,event').limit(2000);
    if(error||!data)throw new Error('Community event store unavailable');
    if(data.length>=2000)throw new Error('Community event store read limit reached');
    const edits=data.map(row=>{const event=validateCalendarEvent(row.event);if(event.id!==row.id)throw new Error('Invalid event row');return event;});
    return {events:sortEvents(mergeEvents(externalEvents,edits)),available:true};
  }catch(error){console.warn('Community calendar read failed',error instanceof Error?error.message:'Unknown error');return {events:[],available:false};}
}
export function calendarWriteEnvironment(){
  const expected=process.env.VERCEL_ENV==='production'?'iwyssbrekhwkjnlagxzc':process.env.VERCEL_ENV==='preview'?'smnhoxujttckdvjsrhsz':null;
  try{return !!expected&&new URL(process.env.NEXT_PUBLIC_SUPABASE_URL??'').hostname===expected+'.supabase.co';}catch{return false;}
}
