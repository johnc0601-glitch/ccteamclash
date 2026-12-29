'use server';
import {revalidatePath} from 'next/cache';
import {redirect} from 'next/navigation';
import {requireStoryCommissioner} from '@/services/stories/StoryEditorAccess';
import {calendarWriteEnvironment,loadCommunityEvents} from '@/services/community-calendar/repository';
import {validateCalendarEvent,duplicateEvent,isPilotDate} from '@/services/community-calendar/maintenance';
import {easternDate} from '@/services/community-calendar/calendar';
import type {Json} from '@/lib/supabase/database';

const route='/office/community-calendar';
export async function saveCommunityEvent(form:FormData){
  let message='';
  try{
    const {supabase}=await requireStoryCommissioner();
    if(!calendarWriteEnvironment())throw new Error('Calendar editing is not configured for this environment.');
    const data=await loadCommunityEvents();
    if(!data.available)throw new Error('Event store unavailable. Try again later.');
    const id=String(form.get('id')??'');
    const current=id?data.events.find(event=>event.id===id):undefined;
    if(id&&!current)throw new Error('Event no longer exists. Reload the list.');
    const raw:Record<string,unknown>={}; form.forEach((value,key)=>{raw[key]=value;});
    const startDate=String(raw.startDate??'');
    if(!isPilotDate(startDate))throw new Error('Choose a date within January–March 2027.');
    const event=validateCalendarEvent({...raw,id:current?.id??('manual-'+crypto.randomUUID()),checkedOn:form.get('verified')==='yes'?easternDate():undefined,previousDate:current&&current.startDate!==startDate?current.startDate:current?.previousDate,shortTitle:current?.title===raw.title?current?.shortTitle:undefined});
    const duplicate=duplicateEvent(event,data.events);
    if(duplicate)throw new Error('Possible duplicate: '+duplicate.title+'. Edit the existing listing.');
    const {error}=await supabase.from('community_calendar_events').upsert({id:event.id,event:event as Json,updated_at:new Date().toISOString()},{onConflict:'id'});
    if(error)throw new Error('Unable to save event. No change confirmed.');
    revalidatePath('/calendar');revalidatePath('/calendar/tournaments');revalidatePath(route);
  }catch(error){message=error instanceof Error?error.message:'Save failed.';}
  redirect(route+(message?'?error='+encodeURIComponent(message):'?notice=Event%20saved.'));
}
