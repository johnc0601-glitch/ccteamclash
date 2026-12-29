import Link from 'next/link';
import {OfficePage} from '@/components/commissioner/OfficePage';
import {redirect} from 'next/navigation';
import {accountReturnSignInHref} from '@/domain/auth/AccountReturnPath';
import {requireStoryCommissioner,StoryAccessError} from '@/services/stories/StoryEditorAccess';
import {calendarWriteEnvironment,loadCommunityEvents} from '@/services/community-calendar/repository';
import {CATEGORY_LABELS, REGISTRATION_LABELS, easternDate, needsVerification, withinPilot, PILOT_START, PILOT_END, type CalendarEvent} from '@/services/community-calendar/calendar';
import {EDIT_CATEGORIES,EDIT_SOURCES,EDIT_STATUSES} from '@/services/community-calendar/maintenance';
import {saveCommunityEvent} from './actions';
import styles from './Manager.module.css';
export const dynamic='force-dynamic';

function EventForm({event,enabled}:{event?:CalendarEvent;enabled:boolean}){
  return <form action={saveCommunityEvent} className={styles.form}>
    <input type="hidden" name="id" value={event?.id??''}/>
    <fieldset disabled={!enabled} className={styles.fields}>
      <label>Event name<input required name="title" defaultValue={event?.title} maxLength={180}/></label>
      <label>Event type<select name="category" defaultValue={event?.category??'monthly'}>{EDIT_CATEGORIES.map(c=><option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}</select></label>
      <label>Start date<input required type="date" name="startDate" min={PILOT_START} max={PILOT_END} defaultValue={event?.startDate??PILOT_START}/></label>
      <label>End date (if multi-day)<input type="date" name="endDate" defaultValue={event?.endDate}/></label>
      <label>Start time (ET)<input name="time" defaultValue={event?.time} placeholder="10:00 AM" maxLength={60}/></label>
      <label>Host / club<input required name="host" defaultValue={event?.host} maxLength={180}/></label>
      <label>Course<input required name="course" defaultValue={event?.course} maxLength={180}/></label>
      <label>Town<input name="locality" defaultValue={event?.locality} maxLength={180}/></label>
      <label>Region<input required name="region" defaultValue={event?.region} maxLength={180} list="calendar-regions"/></label>
      <label>Source<select name="source" defaultValue={event?.source??'UDisc'}>{EDIT_SOURCES.map(source=><option key={source}>{source}</option>)}</select></label>
      <label className={styles.wide}>Original event URL<input required type="url" name="url" maxLength={1000} defaultValue={event?.url} placeholder="https://..."/></label>
      <label>Event status<select name="status" defaultValue={event?.status??''}><option value="">Scheduled</option>{EDIT_STATUSES.map(s=><option key={s} value={s}>{s}</option>)}</select></label>
      <label>Tournament tier / format<input name="tier" defaultValue={event?.tier} maxLength={60}/></label>
      <label>Registration<select name="registration" defaultValue={event?.registration??'check'}>{Object.entries(REGISTRATION_LABELS).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <label>Registration opens<input type="date" name="opensOn" defaultValue={event?.opensOn}/></label>
      <label>Opening time (ET)<input name="opensTime" defaultValue={event?.opensTime} placeholder="7:00 PM ET" maxLength={60}/></label>
      <label>Registration closes<input type="date" name="closesOn" defaultValue={event?.closesOn}/></label>
      <label className={styles.confirm}><input type="checkbox" name="verified" value="yes"/> I checked the original source today and confirmed these details.</label>
      <button type="submit" className={styles.save}>Save listing</button>
    </fieldset>
  </form>;
}
export default async function Page({searchParams}:{searchParams:Promise<{notice?:string;error?:string}>}){
  await requireStoryCommissioner().catch(error=>{if(error instanceof StoryAccessError)redirect(accountReturnSignInHref('/office/community-calendar','Approved commissioner access required.'));throw error;});
  const query=await searchParams;
  const result=await loadCommunityEvents();
  const today=easternDate();
  const enabled=result.available&&calendarWriteEnvironment();
  const events=result.events.filter(withinPilot);
  const active=events.filter(e=>(e.endDate??e.startDate)>=today&&e.status!=='completed'&&e.status!=='cancelled');
  const archive=events.filter(e=>!active.includes(e));
  const needs=active.filter(e=>needsVerification(e,today));
  function rows(items:CalendarEvent[]){return items.map(event=><details key={event.id} className={styles.event}><summary><span><strong>{event.title}</strong><small>{event.startDate} · {event.course} · {event.source}</small></span><span className={needsVerification(event,today)?styles.warning:styles.status}>{event.status??(needsVerification(event,today)?'Needs confirmation':event.checkedOn?'Checked '+event.checkedOn:'Saved')}</span></summary><a href={event.url} target="_blank" rel="noreferrer">Open original source ↗</a><EventForm event={event} enabled={enabled}/></details>);}
  return <OfficePage sectionId="communityCalendar"><div className={styles.manager}>
    <div className={styles.summary}><span><strong>{active.length}</strong> upcoming listings</span><span><strong>{needs.length}</strong> need verification</span><Link href="/calendar">Open calendar ↗</Link></div>
    {!enabled&&<p role="alert">Editing is unavailable in this deployment. No changes can be saved.</p>}
    {query.notice&&<p role="status">{query.notice}</p>}{query.error&&<p role="alert">{query.error}</p>}
    <p>Check the original listing before marking it verified. Completed events automatically leave the upcoming list. Edit the date to reschedule or select Cancelled to mark a cancellation.</p>
    <datalist id="calendar-regions">{[...new Set(events.map(e=>e.region))].map(region=><option key={region} value={region}/>)}</datalist>
    <details className={styles.event}><summary><strong>+ Add event</strong></summary><EventForm enabled={enabled}/></details>
    <h2>Needs confirmation</h2>{needs.length?rows(needs):<p>No overdue checks.</p>}
    <h2>Other upcoming events</h2>{rows(active.filter(e=>!needs.includes(e)))}
    <details className={styles.archive}><summary>Past &amp; cancelled events ({archive.length})</summary>{rows(archive)}</details>
  </div></OfficePage>;
}
