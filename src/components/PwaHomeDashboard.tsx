'use client';

import Image from 'next/image';
import Link from 'next/link';
import {ThemeSwitcher} from '@/components/Clash86Theme';
import {type CSSProperties, type ReactNode, useEffect, useMemo, useState} from 'react';
import {useHeaderAccess} from '@/components/HeaderAccessProvider';
import {shouldRefreshAccess} from '@/components/headerAccessRequestGuard';
import type {HomeTeamActions} from '@/services/home/HomeTeamActions';
import styles from './PwaHomeDashboard.module.css';

export type PwaHomeMatch = {
  id: string;
  href: string;
  date: string;
  time: string;
  course: string;
  home: string;
  away: string;
  homeTeamId: string;
  awayTeamId: string;
};

export type PwaHomeTeam = {
  id: string;
  name: string;
  shortName: string;
  logo: string;
  primaryColor: string;
  secondaryColor: string;
};

export type PwaHomeStanding = {
  rank: number;
  teamId: string;
  shortName: string;
  wins: number;
  losses: number;
  gamesPlayed: number;
};

export type PwaHomeStory = {
  slug: string;
  title: string;
  preview: string;
} | null;

export type PwaHomePulse = {
  id: string;
  category: string;
  text: string;
};

export function PwaHomeDashboard({
  matches,
  teams,
  standings,
  story,
  pulse,
  roundLabel,
  roundMatches,
}: {
  matches: PwaHomeMatch[];
  teams: PwaHomeTeam[];
  standings: PwaHomeStanding[];
  story: PwaHomeStory;
  pulse: PwaHomePulse[];
  roundLabel?: string;
  roundMatches?: ReactNode;
}) {
  const {isSignedIn, activeTeamId, activeSeasonId, playerId, clubhouseHasUnread,unansweredTeamPolls=0} = useHeaderAccess();
  const [teamActions, setTeamActions] = useState<HomeTeamActions | null>(null);
  const [actionsFailed,setActionsFailed]=useState(false);
  const [pulseIndex, setPulseIndex] = useState(0);

  const teamsById = useMemo(() => new Map(teams.map((team) => [team.id, team])), [teams]);
  const ownTeam = activeTeamId ? teamsById.get(activeTeamId) ?? null : null;
  const privateData=isSignedIn&&teamActions&&teamActions.teamId===activeTeamId&&teamActions.seasonId===activeSeasonId&&teamActions.playerId===playerId?teamActions:null;
  const ownMatch=privateData?.match??null;
  const attendance=privateData?.attendance??null;
  const potluckHref=ownMatch?.homeTeamId===activeTeamId?privateData?.potluckHref:undefined;
  // A league round card is not the signed-in player's next fixture.
  // When the shared round section is supplied, keep this hero personal.
  const featuredMatch=ownMatch??(roundMatches?null:matches[0]??null);
  const currentPulse = pulse.length ? pulse[pulseIndex % pulse.length] : null;

  useEffect(() => {
    if (pulse.length < 2) return;
    const timer = window.setInterval(() => setPulseIndex((value) => (value + 1) % pulse.length), 9000);
    return () => window.clearInterval(timer);
  }, [pulse.length]);

  useEffect(() => {
    setTeamActions(null);setActionsFailed(false);
    if(!isSignedIn||!activeTeamId||!activeSeasonId||!playerId)return;
    let stopped=false;let controller:AbortController|null=null;let lastSuccess:number|null=null;
    const refresh=async(force=false)=>{
      if(stopped||document.visibilityState==='hidden'||!navigator.onLine)return;
      if(!shouldRefreshAccess({inFlight:Boolean(controller),lastSuccess,now:Date.now(),force}))return;
      controller?.abort();
      const request=new AbortController();controller=request;
      try{
        const response=await fetch('/api/home-team-actions',{cache:'no-store',signal:request.signal});
        if(!response.ok)throw new Error('Unavailable');
        const data=await response.json() as HomeTeamActions|null;
        if(!stopped&&!request.signal.aborted){lastSuccess=Date.now();setTeamActions(data);setActionsFailed(!data);}
      }catch{
        if(!stopped&&!request.signal.aborted){lastSuccess=null;setTeamActions(null);setActionsFailed(true);}
      }finally{if(controller===request)controller=null;}
    };
    const passive=()=>{void refresh();};
    const updated=()=>{void refresh(true);};
    const offline=()=>{controller?.abort();controller=null;lastSuccess=null;setTeamActions(null);setActionsFailed(true);};
    void refresh();
    const timer=window.setInterval(passive,60000);
    window.addEventListener('focus',passive);
    window.addEventListener('pageshow',passive);
    window.addEventListener('online',passive);
    window.addEventListener('offline',offline);
    window.addEventListener('clubhouse-read',updated);
    document.addEventListener('visibilitychange',passive);
    return()=>{stopped=true;controller?.abort();window.clearInterval(timer);window.removeEventListener('focus',passive);window.removeEventListener('pageshow',passive);window.removeEventListener('online',passive);window.removeEventListener('offline',offline);window.removeEventListener('clubhouse-read',updated);document.removeEventListener('visibilitychange',passive);};
  },[isSignedIn,activeSeasonId,activeTeamId,playerId]);

  const homeTeam = featuredMatch ? teamsById.get(featuredMatch.homeTeamId) ?? null : null;
  const awayTeam = featuredMatch ? teamsById.get(featuredMatch.awayTeamId) ?? null : null;
  const played = standings.some((entry) => entry.gamesPlayed > 0);

  return (
    <section className={styles.dashboard} data-pwa-surface="home" aria-label="Team Clash app home">
      <div className={styles.topline}>
        <div>
          <span className={styles.eyebrow}>{ownMatch ? 'Your next match' : 'Around Team Clash'}</span>
          {ownTeam ? <strong>{ownTeam.name}</strong> : <strong>{isSignedIn ? 'Team Clash' : 'Welcome to Team Clash'}</strong>}
        </div>
        {(clubhouseHasUnread||unansweredTeamPolls>0) && activeTeamId ? <Link className={styles.unread} href="/clubhouse">Clubhouse · {unansweredTeamPolls>0?'Vote':'New'}</Link> : null}
      </div>

      <div className={styles.editionBar}><span>86 CLASH</span><ThemeSwitcher /></div>

      {isSignedIn&&activeTeamId&&playerId?<section className={styles.taskCard} aria-label="Your outstanding actions" aria-live="polite">
        <header><h2>Action needed</h2>{privateData?.actions.length?<b>{privateData.actions.length}</b>:null}</header>
        {privateData?.actions.length?<div className={styles.taskList}>{privateData.actions.map(action=><Link key={action.id} href={action.href} className={styles.task} data-kind={action.kind}><span><strong>{action.title}</strong><small>{action.detail}</small></span><b aria-hidden="true">›</b></Link>)}</div>:privateData?.complete?<p>You're all caught up.</p>:<p>{actionsFailed?'Team updates could not be loaded.':privateData?'No confirmed outstanding actions.':'Checking your team updates…'}</p>}
        {privateData&&!privateData.complete&&privateData.actions.length?<p>Some team updates are unavailable.</p>:null}
      </section>:null}

      {featuredMatch ? (
        <article
          className={styles.matchHero}
          style={ownTeam ? {'--team-accent': ownTeam.primaryColor} as CSSProperties : undefined}
        >
          <div className={styles.matchTeams}>
            <TeamIdentity team={awayTeam} fallback={featuredMatch.away} />
            <div className={styles.versus}><span>VS</span><small>{featuredMatch.date}</small></div>
            <TeamIdentity team={homeTeam} fallback={featuredMatch.home} />
          </div>
          <div className={styles.matchMeta}>
            <span>{featuredMatch.time}</span>
            <span>{featuredMatch.course}</span>
          </div>

          {ownMatch && attendance ? (
            <div className={styles.availability}>
              <div>
                <span>Your availability</span>
                <strong>{availabilityLabel(attendance.own)}</strong>
              </div>
              <div className={styles.availabilityCounts} aria-label="Team availability counts">
                <span><b>{attendance.yes}</b> Yes</span>
                <span><b>{attendance.no}</b> No</span>
                <span><b>{attendance.unknown}</b> ?</span>
              </div>
            </div>
          ) : null}

          {potluckHref ? <Link className={styles.potluckShortcut} href={potluckHref} prefetch={false}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M4 3v6a3 3 0 0 0 6 0V3M7 3v18M16 3c-2 3-3 6-3 9h5M18 3v18"/></svg>
            <span><strong>Potluck</strong><small>What are you bringing?</small></span><b aria-hidden="true">›</b>
          </Link> : null}
          <div className={styles.actions}>
            <Link className={styles.primaryAction} href={featuredMatch.href}>Open Matchday</Link>
            {activeTeamId ? <Link className={styles.secondaryAction} href={`/teams/${activeTeamId}`}>Open team</Link> : null}
          </div>
        </article>
      ) : !roundMatches ? (
        <article className={styles.emptyCard}>
          <strong>No upcoming match is posted yet.</strong>
          <Link href="/schedule">Open schedule</Link>
        </article>
      ) : null}

      <Link className={styles.challenge} href="/clash-challenge" aria-label="Play Clash Challenge — Do you know the Clash?">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v7a5 5 0 0 1-10 0V4ZM17 6h4v3a4 4 0 0 1-4 4M7 6H3v3a4 4 0 0 0 4 4"/></svg>
        <span><strong>Clash Challenge</strong><small>Do you know the Clash?</small></span><b>PLAY →</b>
      </Link>
      {roundMatches ? <section className={styles.roundSection} aria-labelledby="app-round-heading">
        <header><h2 id="app-round-heading">{roundLabel || 'League matches'}</h2><Link href="/schedule">Full schedule</Link></header>
        <div className={styles.roundMatches}>{roundMatches}</div>
      </section> : null}
      <div className={styles.grid}>
        <article className={styles.card}>
          <header><span>Clash Pulse</span><Link href="/league">League</Link></header>
          {currentPulse ? (
            <div className={styles.pulse}>
              <small>{currentPulse.category}</small>
              <strong>{currentPulse.text}</strong>
            </div>
          ) : <p>League facts and movement will appear here.</p>}
        </article>

        <article className={styles.card}>
          <header><span>Standings</span><Link href="/standings">View all</Link></header>
          {played ? (
            <ol className={styles.standings}>
              {standings.slice(0, 4).map((entry) => (
                <li key={entry.teamId}>
                  <b>{entry.rank}</b><span>{entry.shortName}</span><strong>{entry.wins}-{entry.losses}</strong>
                </li>
              ))}
            </ol>
          ) : (
            <div className={styles.preseason}>
              <strong>Preseason</strong>
              <span>Standings populate after official Matchday results are published.</span>
            </div>
          )}
        </article>
      </div>

      {story ? (
        <article className={styles.story}>
          <div>
            <span>Latest from Team Clash</span>
            <h2>{story.title}</h2>
            <p>{story.preview}</p>
          </div>
          <Link href={`/stories/${story.slug}`}>Read story →</Link>
        </article>
      ) : null}

      {!isSignedIn ? (
        <aside className={styles.signIn}>
          <strong>Make Team Clash yours.</strong>
          <span>Sign in to see your team, Matchday, availability, and Clubhouse first.</span>
          <Link href="/account">Sign in</Link>
        </aside>
      ) : null}
    </section>
  );
}

function TeamIdentity({team, fallback}: {team: PwaHomeTeam | null; fallback: string}) {
  const [failedLogo,setFailedLogo]=useState<string|null>(null);
  const logo=team?.logo;
  return (
    <div className={styles.teamIdentity}>
      <div className={styles.logo}>
        {logo&&failedLogo!==logo ? <Image src={logo} data-cc-team-logo={team?.id} alt="" width={72} height={72} sizes="72px" onError={()=>setFailedLogo(logo)} /> : <span data-cc-team-logo={team?.id}>{(team?.shortName||fallback).slice(0,2).toUpperCase()}</span>}
      </div>
      <strong>{team?.shortName || fallback}</strong>
    </div>
  );
}

function availabilityLabel(status: string | null) {
  if (status === 'Playing') return 'Yes';
  if (status === 'NotPlaying') return 'No';
  return 'Not answered';
}
