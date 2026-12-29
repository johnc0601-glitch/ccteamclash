import {Footer, SiteHeader} from '@/components/SiteHeader';
import {createPublicScheduleService} from '@/core/createPublicScheduleService';
import {clashRegion, easternDate, sortEvents, type CalendarEvent} from '@/services/community-calendar/calendar';
import {loadCommunityEvents} from '@/services/community-calendar/repository';
import {ScheduleTabs} from '@/components/ScheduleTabs';
import CommunityCalendar from './CommunityCalendar';
import styles from './Calendar.module.css';


export async function CalendarView({view}:{view:'calendar'|'tournaments'}) {
  const today = easternDate();
  let clashEvents: CalendarEvent[] = [];
  let clashUnavailable = false;
  try {
    const matches = view==='calendar' ? await createPublicScheduleService().getPublishedEvents() : [];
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
  const external = await loadCommunityEvents();
  return <><SiteHeader/><main className={`shell page-shell ${styles.page}`}><ScheduleTabs active={view}/><CommunityCalendar view={view} events={sortEvents([...external.events,...clashEvents])} today={today} clashUnavailable={clashUnavailable} externalUnavailable={!external.available}/></main><Footer/></>;
}
