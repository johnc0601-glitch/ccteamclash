'use client';

import {useMemo, useRef, useState, type CSSProperties} from 'react';
import Link from 'next/link';
import {calendarDates, CATEGORY_LABELS, partitionDayEvents, needsVerification, withinPilot, PILOT_START, PILOT_END, formatDate, isUpcoming, onDate, registrationState, REGISTRATION_LABELS, shiftMonth, sortEvents, type CalendarEvent, type Registration} from '@/services/community-calendar/calendar';
import {clubSources} from '@/services/community-calendar/catalog';
import {calendarMarker, clubForHost, markersForEvents, organizerIdentity, organizerMarker, type GroupMarker} from '@/services/community-calendar/groups';
import styles from './Calendar.module.css';

const WEEKDAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const STATUS_LABELS = {postponed:'Postponed',cancelled:'Cancelled',completed:'Completed','rain-delay':'Rain delay'};

const markerStyle=(marker:GroupMarker)=>({'--marker-color':marker.color} as CSSProperties);
function EventCard({event,today,featured=false}:{event:CalendarEvent;today:string;featured?:boolean}) {
  const tournament = event.category === 'tournament';
  const status = registrationState(event,today);
  const external = event.url.startsWith('https://');
  const heading = event.source === 'CCTeamClash' ? 'Matchday' : event.source;
  const stale = needsVerification(event,today);
  const organizer=organizerMarker(event);
  const marker=calendarMarker(event);
  return <article className={`${styles.eventCard} ${featured ? styles.featuredCard : ''}`} data-category={event.category} style={tournament?undefined:({'--event-color':marker.color} as CSSProperties)}>
    <div className={styles.dateRail}>
      <span>{formatDate(event.startDate,{month:'short'})}</span>
      <strong>{event.startDate.slice(8)}</strong>
      <small>{event.endDate && event.endDate !== event.startDate ? `– ${formatDate(event.endDate,{month:'short',day:'numeric'})}` : formatDate(event.startDate,{weekday:'short'})}</small>
    </div>
    <div className={styles.eventContent}>
      <div className={styles.eventMeta}>
        <span className={styles.categoryLabel}>{tournament ? (event.tier ?? 'Tournament') : CATEGORY_LABELS[event.category]}</span>
        {event.status ? <span className={styles.registration} data-registration="closed">{STATUS_LABELS[event.status]}</span> : tournament && <span className={styles.registration} data-registration={status}>{REGISTRATION_LABELS[status]}</span>}
      </div>
      <h3>{event.title}</h3>
      {stale&&<p className={styles.stale}>Needs confirmation · check source</p>}
      {event.previousDate&&<p className={styles.eventDetails}>Rescheduled from {formatDate(event.previousDate)}</p>}
      <p className={styles.venue}>{event.course}{event.locality ? ` · ${event.locality}` : ''}</p>
      <p className={styles.eventDetails}>{event.time ? `${event.time} ET · ` : ''}<span className={styles.hostLabel}><i className={styles.clubDot} style={markerStyle(organizer)} aria-hidden="true"/>{organizerIdentity(event.host).name}</span></p>
      {tournament && event.opensOn && event.opensOn>=today && event.registration==='opening' ? <p className={styles.opening}>{stale?'Planned registration opening:':'Registration opens'} {formatDate(event.opensOn,{month:'short',day:'numeric',year:'numeric'})}{event.opensTime ? ` · ${event.opensTime}` : ''}</p> : null}
      {tournament && event.spots && status === 'waitlist' ? <p className={styles.eventDetails}>{event.spots.registered}/{event.spots.capacity} registered at last check</p> : null}
      <div className={styles.eventFooter}>
        <a href={event.url} target={external?'_blank':undefined} rel={external?'noreferrer':undefined} className={styles.sourceLink}>{heading} <span aria-hidden="true">↗</span></a>
        {event.checkedOn && <small className={styles.checked}>Checked {formatDate(event.checkedOn,{month:'short',day:'numeric'})}</small>}
      </div>
    </div>
  </article>;
}

export default function CommunityCalendar({events:allEvents,today,view,clashUnavailable,externalUnavailable}:{events:CalendarEvent[];today:string;view:'calendar'|'tournaments';clashUnavailable:boolean;externalUnavailable:boolean}) {
  const events = useMemo(()=>allEvents.filter(withinPilot),[allEvents]);
  const initialDate = today<PILOT_START ? PILOT_START : today>PILOT_END ? PILOT_END : today;
  const tab=view;
  const [month,setMonth] = useState(initialDate.slice(0,7));
  const [selected,setSelected] = useState(initialDate);
  const [region,setRegion] = useState('all');
  const [host,setHost] = useState('all');
  const [query,setQuery] = useState('');
  const [registration,setRegistration] = useState<'all'|Registration>('all');
  const [category,setCategory] = useState('all');
  const calendarPanelRef = useRef<HTMLDivElement>(null);
  const dayPanelRef = useRef<HTMLElement>(null);
  const activeFilters = [region!=='all',host!=='all',Boolean(query.trim()),registration!=='all',category!=='all'].filter(Boolean).length;

  const regions = useMemo(()=>[...new Set([...events.map(event=>event.region),...clubSources.map(club=>club.region)])].sort(),[events]);
  const hosts = useMemo(()=>[...new Map([...events.map(event=>event.host),...clubSources.map(club=>club.name)].map(hostName=>{const group=organizerIdentity(hostName);return [group.id,group] as const;})).values()].sort((a,b)=>a.name.localeCompare(b.name)),[events]);
  const base = useMemo(()=>events.filter(event=>{
    if(region!=='all'&&event.region!==region)return false;
    if(host!=='all'&&organizerIdentity(event.host).id!==host)return false;
    return !query.trim()||[event.title,event.course,event.host,organizerIdentity(event.host).name,event.locality,event.region].join(' ').toLowerCase().includes(query.trim().toLowerCase());
  }),[events,region,host,query]);
  const calendarEvents = base.filter(event=>category==='all'||event.category===category);
  const tournaments = base.filter(event=>event.category==='tournament'&&isUpcoming(event,today));
  const visibleTournaments = tournaments.filter(event=>registration==='all'||(registration==='opening'?event.registration==='opening'&&Boolean(event.opensOn&&event.opensOn>=today):registrationState(event,today)===registration));
  const featured = tournaments.slice(0,3);
  const changes=base.filter(event=>(event.endDate??event.startDate)>=today&&(event.status==='cancelled'||event.status==='postponed'||event.status==='rain-delay'||Boolean(event.previousDate))&&(view==='calendar'||event.category==='tournament'));

  const dateEvents = sortEvents(calendarEvents.filter(event=>onDate(event,selected)));
  const monthEvents = calendarEvents.filter(event=>event.startDate<=`${shiftMonth(month,1)}-01`&&(event.endDate??event.startDate)>=`${month}-01`&&event.startDate<`${shiftMonth(month,1)}-01`);
  const gridDates=calendarDates(month);
  const visibleMarkers=markersForEvents(calendarEvents.filter(event=>event.startDate<=gridDates[gridDates.length-1]&&(event.endDate??event.startDate)>=gridDates[0]));
  const displayedClubs = clubSources.filter(club=>(region==='all'||club.region===region)&&(host==='all'||organizerIdentity(club.name).id===host)&&(!query.trim()||[club.name,club.details,club.region].join(' ').toLowerCase().includes(query.toLowerCase().trim())));

  function changeMonth(amount:number){const next=shiftMonth(month,amount);if(next<PILOT_START.slice(0,7)||next>PILOT_END.slice(0,7))return;setMonth(next);setSelected(`${next}-01`);}
  function scrollBehavior(): ScrollBehavior {return window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';}
  function chooseDate(date:string,reveal=false){
    if(date<PILOT_START||date>PILOT_END)return;
    setSelected(date);setMonth(date.slice(0,7));
    if(reveal&&window.matchMedia('(max-width: 1020px)').matches){
      window.requestAnimationFrame(()=>dayPanelRef.current?.scrollIntoView({block:'start',behavior:scrollBehavior()}));
    }
  }
  function returnToCalendar(){
    calendarPanelRef.current?.scrollIntoView({block:'start',behavior:scrollBehavior()});
    calendarPanelRef.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus({preventScroll:true});
  }
  function clearFilters(){setRegion('all');setHost('all');setQuery('');setRegistration('all');setCategory('all');}

  function renderEvents(items:CalendarEvent[],empty:string){return items.length ? <div className={styles.eventList}>{items.map(event=><EventCard event={event} today={today} key={event.id}/>)}</div> : <p className={styles.empty}>{empty}</p>;}

  const filterControls = <div className={styles.filters} aria-label="Event filters">
      <label className={styles.search}><span>Find events</span><input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search event, club or course"/></label>
      <label><span>Region</span><select value={region} onChange={event=>setRegion(event.target.value)}><option value="all">All regions</option>{regions.map(value=><option key={value}>{value}</option>)}</select></label>
      <label><span>Club / host</span><select value={host} onChange={event=>setHost(event.target.value)}><option value="all">All clubs &amp; hosts</option>{hosts.map(value=><option key={value.id} value={value.id}>{value.name}</option>)}</select></label>
      {tab==='calendar'&&<label><span>Event type</span><select value={category} onChange={event=>setCategory(event.target.value)}><option value="all">All event types</option>{Object.entries(CATEGORY_LABELS).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>}
      {(region!=='all'||host!=='all'||query||registration!=='all'||category!=='all')&&<button type="button" className={styles.clear} onClick={clearFilters}>Clear filters</button>}
    </div>;

  return <div className={styles.hub}>
    <header className={`${styles.hero} ${tab==='calendar'?styles.compactHero:''}`}>
      <div><p className={styles.eyebrow}>COASTAL CAROLINA DISC GOLF</p><h1>{view==='calendar'?'Community Calendar':'Upcoming Tournaments'}</h1><p>January–March 2027 · Regional calendar pilot</p></div>
    </header>


    {tab==='tournaments'&&filterControls}

    {externalUnavailable&&<p role="alert" className={styles.notice}>Community listings are temporarily unavailable. Check the original club or tournament source before traveling.</p>}
    {clashUnavailable&&<p role="status" className={styles.notice}>The Clash schedule is temporarily unavailable. <a href="/schedule">Check the current league schedule.</a></p>}

    {tab==='calendar'&&<>
      <section className={styles.calendarLayout} aria-label="Interactive monthly calendar">
        <div className={styles.calendarPanel} ref={calendarPanelRef}>
          <div className={styles.calendarToolbar}>
            <div><h2>{formatDate(`${month}-01`,{month:'long',year:'numeric'})}</h2><p>{monthEvents.length} listed events</p></div>
            <div className={styles.monthControls}><button type="button" disabled={month===PILOT_START.slice(0,7)} onClick={()=>changeMonth(-1)} aria-label="Previous month">‹</button><button type="button" disabled={today<PILOT_START||today>PILOT_END} onClick={()=>chooseDate(today)} aria-label="Go to today" title={today<PILOT_START||today>PILOT_END?'Today is outside the January–March pilot':'Go to today'}>Today</button><button type="button" disabled={month===PILOT_END.slice(0,7)} onClick={()=>changeMonth(1)} aria-label="Next month">›</button></div>
          </div>
          <details className={styles.filterDisclosure}>
            <summary><span>Search &amp; filter events</span>{activeFilters>0&&<span className={styles.filterCount}>{activeFilters} active</span>}</summary>
            {filterControls}
          </details>
          <div className={styles.weekdays} aria-hidden="true">{WEEKDAYS.map(day=><span key={day}>{day}</span>)}</div>
          <div className={styles.calendarGrid}>
            {gridDates.map(date=>{
              const items=calendarEvents.filter(event=>onDate(event,date));
              const {tournaments:tourneys,clash,clubEvents:others}=partitionDayEvents(items);
              const groupMarkers=markersForEvents(others);
              return <button type="button" key={date} className={styles.day} data-outside={date.slice(0,7)!==month} data-today={date===today} data-tournament={tourneys.length>0} data-clash={clash.length>0} aria-pressed={selected===date} aria-label={`${formatDate(date,{weekday:'long',month:'long',day:'numeric',year:'numeric'})}: ${items.length} events${tourneys.length?`, ${tourneys.length} tournaments`:''}${clash.length?`, ${clash.length} Team Clash matchup${clash.length===1?'':'s'}`:''}${groupMarkers.length?', '+groupMarkers.map(marker=>marker.label).join(', '):''}`} disabled={date<PILOT_START||date>PILOT_END} onClick={()=>chooseDate(date,true)}>
                <span className={styles.dayNumber}>{Number(date.slice(8))}</span>
                {clash.length>0&&<span className={styles.tournamentBlock} data-clash-block="true" title={`Team Clash: ${clash.length} matchup${clash.length===1?'':'s'}`}>Clash · {clash.length}</span>}
                {tourneys.slice(0,2).map(event=><span className={styles.tournamentBlock} key={event.id} title={event.title} data-continuation={event.startDate!==date}>{event.startDate!==date?'↳ ':''}{event.shortTitle??event.title}</span>)}
                {tourneys.length>2&&<span className={styles.moreTournaments}>+{tourneys.length-2} tournaments</span>}
                {others.length>0&&<span className={styles.otherEvents}>{groupMarkers.map(marker=><i key={marker.id} style={markerStyle(marker)} title={marker.label} aria-hidden="true"/>)}<span>{others.length}</span></span>}
              </button>;
            })}
          </div>
          <div className={styles.legend} aria-label="Calendar color key">{visibleMarkers.map(marker=><span key={marker.id}><i style={markerStyle(marker)} data-featured={marker.id==='tournament'||marker.id==='clash'} aria-hidden="true"/>{marker.label}</span>)}</div>
        </div>
        <section className={styles.featuredSection} aria-labelledby="featured-tournaments">
          <div className={styles.sectionHeading}><h2 id="featured-tournaments">Upcoming tournaments</h2><Link href="/calendar/tournaments" className={styles.textAction}>All tournaments →</Link></div>
          {featured.length ? <div className={styles.featuredGrid}>{featured.map(event=><EventCard event={event} today={today} featured key={event.id}/>)}</div> : <p className={styles.empty}>No upcoming tournaments match these filters.</p>}
        </section>
        <aside className={styles.dayPanel} aria-live="polite" ref={dayPanelRef}>
          <button type="button" className={styles.backToCalendar} onClick={returnToCalendar}>Back to calendar ↑</button>
          <div className={styles.sectionHeading}><h2>{formatDate(selected,{weekday:'long',month:'long',day:'numeric'})}</h2><span className={styles.count}>{dateEvents.length}</span></div>
          {renderEvents(dateEvents,'No events listed on this date.')}
        </aside>
      </section>
    </>}

    {tab==='tournaments'&&<section className={styles.listPanel} aria-labelledby="tournament-list"><div className={styles.sectionHeading}><h2 id="tournament-list">Upcoming tournaments</h2><span className={styles.count}>{visibleTournaments.length} listed</span></div>
      <div className={styles.registrationTabs} aria-label="Registration filters">{([['all','All upcoming'],['open','Open at last check'],['opening','Opening dates'],['waitlist','Waitlist'],['invite','Invitational']] as const).map(([value,label])=><button type="button" key={value} aria-pressed={registration===value} onClick={()=>setRegistration(value)}>{label}</button>)}</div>
      <p className={styles.sourceNote}>Availability is a dated snapshot. Follow the official source to register.</p>
      {renderEvents(visibleTournaments,'No upcoming tournaments match these filters.')}
      <div className={styles.regionLinks}><a href="https://www.discgolfscene.com/tournaments/NC" target="_blank" rel="noreferrer">All North Carolina tournaments ↗</a><a href="https://www.discgolfscene.com/tournaments/SC" target="_blank" rel="noreferrer">All South Carolina tournaments ↗</a></div>
    </section>}

    {changes.length>0&&<section className={styles.listPanel}><h2>Event changes</h2>{renderEvents(changes,'')}</section>}
    {tab==='calendar'&&<details className={styles.directory}><summary>Regional club sources</summary><p>Follow organizers for future dates and last-minute changes.</p><div className={styles.clubGrid}>{displayedClubs.map(club=><a key={club.name} className={styles.clubCard} href={club.url} target="_blank" rel="noreferrer"><strong className={styles.hostLabel}>{clubForHost(club.name)&&<i className={styles.clubDot} style={markerStyle(clubForHost(club.name)!)} aria-hidden="true"/>}{club.name}</strong><small>{club.region}</small><span>{club.details}</span><span className={styles.sourceLink}>{club.source} ↗</span></a>)}</div></details>}
    <div className={styles.sourcesFooter}><p><strong>One calendar, many organizers.</strong> Event registration, scoring and changes remain with each host.</p><p>External listings are maintained manually. Check the original source before traveling or registering.</p></div>
  </div>;
}
