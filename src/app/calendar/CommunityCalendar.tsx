'use client';

import {useMemo, useState} from 'react';
import {calendarDates, CATEGORY_LABELS, formatDate, isUpcoming, onDate, registrationState, REGISTRATION_LABELS, shiftMonth, sortEvents, type CalendarEvent, type Registration} from '@/services/community-calendar/calendar';
import {clubSources} from '@/services/community-calendar/catalog';
import styles from './Calendar.module.css';

type Tab = 'calendar' | 'tournaments' | 'clubs' | 'clash' | 'youth';
const TABS: {id:Tab; label:string}[] = [{id:'calendar',label:'Calendar'},{id:'tournaments',label:'Tournaments'},{id:'clubs',label:'Club events'},{id:'clash',label:'Team Clash'},{id:'youth',label:'Youth'}];
const CLUB_CATEGORIES = new Set(['monthly','weekly','community']);
const WEEKDAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const STATUS_LABELS = {postponed:'Postponed',cancelled:'Cancelled',completed:'Completed','rain-delay':'Rain delay'};

function EventCard({event,today,featured=false}:{event:CalendarEvent;today:string;featured?:boolean}) {
  const tournament = event.category === 'tournament';
  const status = registrationState(event,today);
  const external = event.url.startsWith('https://');
  const heading = tournament ? 'Disc Golf Scene' : event.source === 'CCTeamClash' ? 'Matchday' : event.source;
  return <article className={`${styles.eventCard} ${featured ? styles.featuredCard : ''}`} data-category={event.category}>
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
      <p className={styles.venue}>{event.course}{event.locality ? ` · ${event.locality}` : ''}</p>
      <p className={styles.eventDetails}>{[event.time ? `${event.time} ET` : null,event.host].filter(Boolean).join(' · ')}</p>
      {tournament && event.opensOn && status === 'opening' ? <p className={styles.opening}>Registration opens {formatDate(event.opensOn,{month:'short',day:'numeric',year:'numeric'})}{event.opensTime ? ` · ${event.opensTime}` : ''}</p> : null}
      {tournament && event.spots && status === 'waitlist' ? <p className={styles.eventDetails}>{event.spots.registered}/{event.spots.capacity} registered at last check</p> : null}
      <div className={styles.eventFooter}>
        <a href={event.url} target={external?'_blank':undefined} rel={external?'noreferrer':undefined} className={styles.sourceLink}>{heading} <span aria-hidden="true">↗</span></a>
        {event.checkedOn && <small className={styles.checked}>Checked {formatDate(event.checkedOn,{month:'short',day:'numeric'})}</small>}
      </div>
    </div>
  </article>;
}

export default function CommunityCalendar({events,today,clashUnavailable}:{events:CalendarEvent[];today:string;clashUnavailable:boolean}) {
  const firstTournament = events.find(event=>event.category==='tournament'&&isUpcoming(event,today));
  const initialDate = firstTournament?.startDate ?? today;
  const [tab,setTab] = useState<Tab>('calendar');
  const [month,setMonth] = useState(initialDate.slice(0,7));
  const [selected,setSelected] = useState(initialDate);
  const [region,setRegion] = useState('all');
  const [host,setHost] = useState('all');
  const [query,setQuery] = useState('');
  const [registration,setRegistration] = useState<'all'|Registration>('all');
  const [category,setCategory] = useState('all');

  const regions = useMemo(()=>[...new Set([...events.map(event=>event.region),...clubSources.map(club=>club.region)])].sort(),[events]);
  const hosts = useMemo(()=>[...new Set([...events.map(event=>event.host),...clubSources.map(club=>club.name)])].sort(),[events]);
  const base = useMemo(()=>events.filter(event=>{
    if(region!=='all'&&event.region!==region)return false;
    if(host!=='all'&&event.host!==host)return false;
    return !query.trim()||[event.title,event.course,event.host,event.locality,event.region].join(' ').toLowerCase().includes(query.trim().toLowerCase());
  }),[events,region,host,query]);
  const calendarEvents = base.filter(event=>category==='all'||event.category===category);
  const tournaments = base.filter(event=>event.category==='tournament'&&isUpcoming(event,today));
  const visibleTournaments = tournaments.filter(event=>registration==='all'||registrationState(event,today)===registration);
  const featured = tournaments.slice(0,3);
  const dateEvents = calendarEvents.filter(event=>onDate(event,selected));
  const monthEvents = calendarEvents.filter(event=>event.startDate<=`${shiftMonth(month,1)}-01`&&(event.endDate??event.startDate)>=`${month}-01`&&event.startDate<`${shiftMonth(month,1)}-01`);
  const selectedTabEvents = sortEvents(base.filter(event=>isUpcoming(event,today)&& (tab==='clubs'?CLUB_CATEGORIES.has(event.category):tab==='clash'?event.category==='clash':event.category==='youth')));
  const displayedClubs = clubSources.filter(club=>(region==='all'||club.region===region)&&(host==='all'||club.name===host)&&(!query.trim()||[club.name,club.details,club.region].join(' ').toLowerCase().includes(query.toLowerCase().trim())));

  function changeMonth(amount:number){const next=shiftMonth(month,amount);setMonth(next);setSelected(`${next}-01`);}
  function chooseDate(date:string){setSelected(date);setMonth(date.slice(0,7));}
  function chooseTab(value:Tab){setTab(value);setCategory('all');setRegistration('all');}
  function clearFilters(){setRegion('all');setHost('all');setQuery('');setRegistration('all');setCategory('all');}

  function renderEvents(items:CalendarEvent[],empty:string){return items.length ? <div className={styles.eventList}>{items.map(event=><EventCard event={event} today={today} key={event.id}/>)}</div> : <p className={styles.empty}>{empty}</p>;}

  return <div className={styles.hub}>
    <header className={styles.hero}>
      <div><p className={styles.eyebrow}>COASTAL CAROLINA DISC GOLF</p><h1>Community Calendar</h1><p>Find your next tournament, club round or team matchup.</p></div>
    </header>

    <nav className={styles.tabs} aria-label="Calendar views">{TABS.map(item=><button type="button" key={item.id} aria-pressed={tab===item.id} onClick={()=>chooseTab(item.id)}>{item.label}</button>)}</nav>

    <div className={styles.filters} aria-label="Event filters">
      <label className={styles.search}><span>Find events</span><input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search event, club or course"/></label>
      <label><span>Region</span><select value={region} onChange={event=>setRegion(event.target.value)}><option value="all">All regions</option>{regions.map(value=><option key={value}>{value}</option>)}</select></label>
      <label><span>Host</span><select value={host} onChange={event=>setHost(event.target.value)}><option value="all">All hosts</option>{hosts.map(value=><option key={value}>{value}</option>)}</select></label>
      {tab==='calendar'&&<label><span>Event type</span><select value={category} onChange={event=>setCategory(event.target.value)}><option value="all">All event types</option>{Object.entries(CATEGORY_LABELS).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>}
      {(region!=='all'||host!=='all'||query||registration!=='all'||category!=='all')&&<button type="button" className={styles.clear} onClick={clearFilters}>Clear filters</button>}
    </div>

    {clashUnavailable&&<p role="status" className={styles.notice}>The Clash schedule is temporarily unavailable. <a href="/schedule">Check the current league schedule.</a></p>}

    {tab==='calendar'&&<>
      <section className={styles.featuredSection} aria-labelledby="featured-tournaments">
        <div className={styles.sectionHeading}><h2 id="featured-tournaments">Upcoming tournaments</h2><button type="button" onClick={()=>chooseTab('tournaments')} className={styles.textAction}>All tournaments <span aria-hidden="true">→</span></button></div>
        {featured.length ? <div className={styles.featuredGrid}>{featured.map(event=><EventCard event={event} today={today} featured key={event.id}/>)}</div> : <p className={styles.empty}>No upcoming tournaments match these filters.</p>}
      </section>
      <section className={styles.calendarLayout} aria-label="Interactive monthly calendar">
        <div className={styles.calendarPanel}>
          <div className={styles.calendarToolbar}>
            <div><h2>{formatDate(`${month}-01`,{month:'long',year:'numeric'})}</h2><p>{monthEvents.length} listed events</p></div>
            <div className={styles.monthControls}><button type="button" onClick={()=>changeMonth(-1)} aria-label="Previous month">‹</button><button type="button" onClick={()=>chooseDate(today)}>Today</button><button type="button" onClick={()=>changeMonth(1)} aria-label="Next month">›</button></div>
          </div>
          <div className={styles.weekdays} aria-hidden="true">{WEEKDAYS.map(day=><span key={day}>{day}</span>)}</div>
          <div className={styles.calendarGrid}>
            {calendarDates(month).map(date=>{
              const items=calendarEvents.filter(event=>onDate(event,date));
              const tourneys=items.filter(event=>event.category==='tournament');
              const others=items.filter(event=>event.category!=='tournament');
              return <button type="button" key={date} className={styles.day} data-outside={date.slice(0,7)!==month} data-today={date===today} data-tournament={tourneys.length>0} aria-pressed={selected===date} aria-label={`${formatDate(date,{weekday:'long',month:'long',day:'numeric',year:'numeric'})}: ${items.length} events${tourneys.length?`, ${tourneys.length} tournaments`:''}`} onClick={()=>chooseDate(date)}>
                <span className={styles.dayNumber}>{Number(date.slice(8))}</span>
                {tourneys.slice(0,2).map(event=><span className={styles.tournamentBlock} key={event.id} title={event.title} data-continuation={event.startDate!==date}>{event.startDate!==date?'↳ ':''}{event.shortTitle??event.title}</span>)}
                {tourneys.length>2&&<span className={styles.moreTournaments}>+{tourneys.length-2} tournaments</span>}
                {others.length>0&&<span className={styles.otherEvents}>{[...new Set(others.map(event=>event.category))].map(value=><i key={value} data-category={value}/>)}<span>{others.length}</span></span>}
              </button>;
            })}
          </div>
          <div className={styles.legend}>{Object.entries(CATEGORY_LABELS).filter(([key])=>key!=='pro'||events.some(event=>event.category==='pro')).map(([key,label])=><span key={key}><i data-category={key}/>{label}</span>)}</div>
        </div>
        <aside className={styles.dayPanel} aria-live="polite">
          <div className={styles.sectionHeading}><h2>{formatDate(selected,{weekday:'long',month:'long',day:'numeric'})}</h2><span className={styles.count}>{dateEvents.length}</span></div>
          {renderEvents(dateEvents,'No events listed on this date.')}
        </aside>
      </section>
    </>}

    {tab==='tournaments'&&<section className={styles.listPanel} aria-labelledby="tournament-list"><div className={styles.sectionHeading}><h2 id="tournament-list">Upcoming tournaments</h2><span className={styles.count}>{visibleTournaments.length} listed</span></div>
      <div className={styles.registrationTabs} aria-label="Registration filters">{([['all','All upcoming'],['open','Open at last check'],['opening','Opening dates'],['waitlist','Waitlist'],['invite','Invitational']] as const).map(([value,label])=><button type="button" key={value} aria-pressed={registration===value} onClick={()=>setRegistration(value)}>{label}</button>)}</div>
      <p className={styles.sourceNote}>Availability is a dated snapshot. Disc Golf Scene remains the official registration source.</p>
      {renderEvents(visibleTournaments,'No upcoming tournaments match these filters.')}
      <div className={styles.regionLinks}><a href="https://www.discgolfscene.com/tournaments/NC" target="_blank" rel="noreferrer">All North Carolina tournaments ↗</a><a href="https://www.discgolfscene.com/tournaments/SC" target="_blank" rel="noreferrer">All South Carolina tournaments ↗</a></div>
    </section>}

    {(tab==='clubs'||tab==='clash'||tab==='youth')&&<section className={styles.listPanel}>
      <div className={styles.sectionHeading}><h2>{tab==='clubs'?'Upcoming club events':tab==='clash'?'Upcoming Team Clash matchups':'Upcoming youth events'}</h2><span className={styles.count}>{selectedTabEvents.length} listed</span></div>
      {renderEvents(selectedTabEvents,tab==='clash'?'No dated upcoming matchups match these filters.':'No verified upcoming dates match these filters.')}
      {tab!=='clash'&&<div className={styles.directory}><h2>{tab==='youth'?'Youth organization':'Regional club directory'}</h2><p>Follow the organizers for future dates and last-minute changes. Recurring dates are not assumed.</p><div className={styles.clubGrid}>{displayedClubs.filter(club=>tab==='youth'?club.name.includes('Youth'):!club.name.includes('Youth')).map(club=><a key={club.name} className={styles.clubCard} href={club.url} target="_blank" rel="noreferrer"><strong>{club.name}</strong><small>{club.region}</small><span>{club.details}</span><span className={styles.sourceLink}>{club.source} ↗</span></a>)}</div></div>}
    </section>}

    <div className={styles.sourcesFooter}><p><strong>One calendar, many organizers.</strong> Event registration, scoring and changes remain with each host.</p><p>External listings are a manually verified pilot snapshot. Check the original source before traveling or registering.</p></div>
  </div>;
}
