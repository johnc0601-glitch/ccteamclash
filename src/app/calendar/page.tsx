import type {Metadata} from 'next';
import {Footer, SiteHeader} from '@/components/SiteHeader';
import {createPublicScheduleService} from '@/core/createPublicScheduleService';
import {clashRegion, easternDate, sortEvents, type CalendarEvent} from '@/services/community-calendar/calendar';
import {externalEvents} from '@/services/community-calendar/catalog';
import CommunityCalendar from './CommunityCalendar';
import styles from './Calendar.module.css';

// Link-only pilot: no navigation changes, no indexing before commissioner approval.
export const metadata: Metadata = {title:'Community Calendar | CCTeamClash',description:'Discover coastal Carolina disc golf tournaments and community events.',robots:{index:false,follow:false}};
export const revalidate = 900;

export default async function CalendarPage() {
  const today = easternDate();
  let clashEvents: CalendarEvent[] = [];
  let clashUnavailable = false;
  try {
    const matches = await createPublicScheduleService().getPublishedEvents();
    clashEvents = matches.flatMap((match): CalendarEvent[] => {
      // The canonical service may give a round anchor to a date-TBD match; never publish it as a date.
      if (!match.scheduledDate) return [];
      const status = match.lifecycle === 'Cancelled' ? 'cancelled' : match.lifecycle === 'Postponed' ? 'postponed' : match.lifecycle === 'Completed' ? 'completed' : match.lifecycle === 'Rain Delay' ? 'rain-delay' : undefined;
      return [{id:`clash-${match.id}`,title:`${match.away} @ ${match.home}`,category:'clash',host:'CCTeamClash',startDate:match.scheduledDate,time:match.time,course:match.course,locality:'',region:clashRegion(match.course),source:'CCTeamClash',url:match.href,status}];
    });
  } catch (error) {
    clashUnavailable = true;
    console.warn('Community calendar: published schedule unavailable',error);
  }
  return <><SiteHeader/><main className={`shell page-shell ${styles.page}`}><CommunityCalendar events={sortEvents([...externalEvents,...clashEvents])} today={today} clashUnavailable={clashUnavailable}/></main><Footer/></>;
}
