/* eslint-disable @next/next/no-img-element -- Preserve the official logo aspect ratios. */
import Link from 'next/link';
import type {PublicMatchday,PublicMatchdayTeam} from '@/services/matches/MatchdayService';
import {REVIEW_STAGES,REVIEW_ROLES,reviewState,reviewVisibleNames,sampleCounts,sampleRoster,type ReviewRole,type ReviewStage} from '@/services/matches/MatchdayRosterReview';
import {RosterReviewActions} from './RosterReviewActions';
import styles from './MatchdayRosterReview.module.css';

const roleNames={public:'Visitor',player:'Player',captain:'Captain',commissioner:'Commissioner'};
export function MatchdayReviewControls({stage,role}:{stage:ReviewStage;role:ReviewRole}){
  function url(s:ReviewStage,r:ReviewRole){return '?'+new URLSearchParams({design:'verified',stage:s,role:r}).toString();}
  return <aside className={styles.reviewControls} aria-label="Design review controls">
    <div className={styles.controlHeading}><strong>Matchday design test</strong><span>Sample rosters &amp; scores · read-only</span></div>
    <div className={styles.choices} aria-label="Simulate match stage">{REVIEW_STAGES.map(s=><Link key={s.id} href={url(s.id,role)} scroll={false} prefetch={false} aria-current={stage===s.id?'true':undefined}>{s.label}</Link>)}</div>
    <div className={styles.roleChoices}><span>View as</span>{REVIEW_ROLES.map(r=><Link key={r} href={url(stage,r)} scroll={false} prefetch={false} aria-current={role===r?'true':undefined}>{roleNames[r]}</Link>)}</div>
  </aside>;
}
export function MatchdayReviewScore({stage}:{stage:ReviewStage}){
  const live=stage==='live', final=stage==='final';
  return <section id="app-results" className={styles.panel} aria-label="Match scoring">
    <div className={styles.sectionHead}><h2>{final?'Official results':live?'Match scoring':'Results'}</h2><span className={styles.stateLabel}>{final?'Sample final':live?'Sample live':stage==='awaiting'?'Awaiting publication':stage==='postponed'?'Postponed':'Not started'}</span></div>
    {live||final?<><div className={styles.scoreTable} role="table" aria-label="Sample score breakdown">
      <div role="row"><b role="columnheader">WT</b><span role="columnheader">Round</span><b role="columnheader">OG’s</b></div>
      <div role="row"><strong role="cell">8.5</strong><span role="cell">Singles</span><strong role="cell">9.5</strong></div>
      <div role="row"><strong role="cell">{final?'8':'—'}</strong><span role="cell">Doubles</span><strong role="cell">{final?'9':'—'}</strong></div>
      {final?<><div role="row"><strong role="cell">1</strong><span role="cell">Adjustments</span><strong role="cell">1</strong></div><div role="row" className={styles.scoreTotal}><strong role="cell">17.5</strong><span role="cell">Final</span><strong role="cell">19.5</strong></div></>:null}
    </div><details className={styles.scoreDetails}><summary>{final?'Full match results':'Live scoring details'}</summary><p>In the live page, this opens the existing singles and doubles score details, adjustment ledger and source scoring link. This demonstration is not an official result.</p></details></>:<p className={styles.statusCopy}>{stage==='awaiting'?'Play has ended. Official scores will appear here when published.':stage==='postponed'?'Match postponed. Scores and roster deadlines will follow the rescheduled fixture.':'Scores will appear here on Matchday.'}</p>}
  </section>;
}
function TeamRoster({team,side,stage}:{team:PublicMatchdayTeam;side:'away'|'home';stage:ReviewStage}){
  const state=reviewState(stage),players=sampleRoster(side),counts=sampleCounts(players);
  return <article className={styles.teamCard} data-side={side}>
    <header className={styles.teamHead}>
      {team.logo?<img src={team.logo} alt="" data-cc-team-logo={team.id}/>:null}
      <div><span>{side}</span><h3>{team.name}</h3></div>
    </header>
    <div className={styles.teamBody}>
      {stage==='unavailable'?<div className={styles.numberBlock}><strong>—</strong><span>Unavailable</span></div>:state.totalsVisible?<><div className={styles.numberBlock}><strong data-cc-type="numeric">{counts.yes}</strong><span>{state.frozen?'Official roster':'Confirmed available'}</span></div>
        {state.frozen?<div className={styles.split}><span>Men <b>{counts.men}</b></span><span>Women <b>{counts.women}</b></span></div>:<div className={styles.split}><span>No <b>{counts.no}</b></span><span>Unconfirmed <b>{counts.unknown}</b></span></div>}
        <div className={styles.roundCounts}><span>Singles <b>{counts.singles}</b></span><span>Doubles <b>{counts.doubles}</b></span></div>
      </>:<><div className={styles.numberBlock}><strong data-cc-type="numeric">{players.length}</strong><span>Season roster</span></div><div className={styles.pending}>Match totals {stage==='postponed'?'pending new date':'available Friday at noon'}</div></>}
      {stage!=='unavailable'?<details className={styles.rosterList}><summary>{state.frozen?'View official roster':'View season roster'}</summary><ul>{reviewVisibleNames(stage,players).map(p=><li key={p.id}>{p.name}</li>)}</ul></details>:null}
    </div>
  </article>;
}
export function MatchdayReviewRosters({matchday,stage,role}:{matchday:PublicMatchday;stage:ReviewStage;role:ReviewRole}){
  const state=reviewState(stage);
  const title=state.frozen?'Official match rosters':stage==='noon'?'Match availability':'Match rosters';
  const label=state.frozen?'Locked':stage==='noon'?'Captain review':stage==='postponed'?'Postponed':stage==='unavailable'?'Unavailable':'Before lock';
  return <section id="app-match-rosters" className={styles.panel} aria-label="Match roster review">
    <div className={styles.sectionHead}><h2>{title}</h2><span className={styles.stateLabel} data-locked={state.frozen}>{label}</span></div>
    <div className={styles.deadline}>{stage==='postponed'?'New deadlines will follow the rescheduled match.':stage==='unavailable'?'Roster data temporarily unavailable. All other match information is still accessible.':state.frozen?'Frozen Friday, January 1 · 3 PM ET':stage==='noon'?'Player responses closed · rosters lock 3 PM ET':'Player responses close Friday at noon · rosters lock at 3 PM ET'}</div>
    <div className={styles.rosterGrid}><TeamRoster team={matchday.awayTeam} side="away" stage={stage}/><TeamRoster team={matchday.homeTeam} side="home" stage={stage}/></div>
    {stage!=='unavailable'&&stage!=='postponed'&&role!=='public'?<RosterReviewActions key={stage+role} stage={stage} role={role}/>:null}
    <p className={styles.note}>{state.frozen?'Frozen lineup, not actual participation. Round counts are sample availability at lock.':stage==='noon'?'Individual attendance responses remain private; these totals are not the official roster.':'Season membership does not guarantee Matchday attendance.'} Sample data only.</p>
  </section>;
}
