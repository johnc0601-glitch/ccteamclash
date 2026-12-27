/* eslint-disable @next/next/no-img-element -- Official team logos retain native aspect ratios. */
import type {ReactNode} from 'react';
import Link from 'next/link';
import type {PublicMatchday,PublicMatchdayTeam} from '@/services/matches/MatchdayService';
import {BRIEFING_COPY,recordCount,recordText,scorePercentage,type BriefingSide,type MatchBriefing} from '@/services/matches/MatchBriefingData';
import type {RecordSummary} from '@/services/statistics/StatisticsTypes';
import styles from './MatchBriefing.module.css';

const roundBadges=new Set(['wild-turkey','cougar-country','riptide']);
const short=(t:PublicMatchdayTeam)=>t.team?.shortName||t.name;
function Badge({team}:{team:PublicMatchdayTeam}){
  return <span className={styles.badge} data-shape={roundBadges.has(team.id)?'round':'square'}>{team.logo?<img src={team.logo} alt={team.name+' logo'} data-cc-team-logo={team.id} width={144} height={144}/>:<span>{short(team)}</span>}</span>;
}
function Side({team,side,stats,score,scoreLabel}:{team:PublicMatchdayTeam;side:'away'|'home';stats?:BriefingSide;score?:number;scoreLabel?:string}){
  return <div className={styles.side} data-side={side}>
    {team.logo?<img className={styles.watermark} src={team.logo} alt="" aria-hidden="true"/>:null}
    <span className={styles.role}>{side}</span><Badge team={team}/><h2>{team.name}</h2>
    <strong className={styles.record} data-cc-type="numeric">{score??(stats?recordText(stats.record):'—')}</strong>
    <span className={styles.recordLabel}>{score===undefined?'Season record':scoreLabel}</span>{score!==undefined&&stats?<span className={styles.priorRecord}>Pre-match {recordText(stats.record)}</span>:null}
  </div>;
}
function Series({matchday,data}:{matchday:PublicMatchday;data:MatchBriefing}){
  const s=data.archiveRecord,total=recordCount(s);
  return <section className={styles.series} aria-label="Archived team head-to-head">
    <div className={styles.seriesHeader}><h3>Head to head</h3><span>Archived seasons</span></div>
    {total?<><div className={styles.seriesNumbers}><div><strong data-cc-type="numeric">{s.wins}</strong><span>{short(matchday.awayTeam)}</span></div><small>{total} {total===1?'meeting':'meetings'}{s.ties?' · '+s.ties+' tied':''}</small><div><span>{short(matchday.homeTeam)}</span><strong data-cc-type="numeric">{s.losses}</strong></div></div>
    <div className={styles.seriesTrack} aria-hidden="true">{s.wins>0?<i data-side="away" style={{flexGrow:s.wins}}/>:null}{s.ties>0?<i data-side="tie" style={{flexGrow:s.ties}}/>:null}{s.losses>0?<i data-side="home" style={{flexGrow:s.losses}}/>:null}</div></>:<p>No archived team meetings.</p>}
  </section>;
}
export function MatchBriefingHero({matchday,data,roundLabel,score,statusLabel}:{matchday:PublicMatchday;data:MatchBriefing|null;roundLabel:string;score?:{away:number;home:number;label:string};statusLabel?:string}){
  const course=matchday.courseDetails;
  return <section className={styles.hero} aria-label="Matchday matchup" data-matchday-briefing-hero>
    <div className={styles.meta}><span>{roundLabel} · {statusLabel??'Matchday'}</span><span>{matchday.date} · {matchday.time}</span></div>
    <div className={styles.matchup}><Side team={matchday.awayTeam} side="away" stats={data?.away} score={score?.away} scoreLabel={score?.label}/><span className={styles.vs} aria-hidden="true">VS</span><Side team={matchday.homeTeam} side="home" stats={data?.home} score={score?.home} scoreLabel={score?.label}/></div>
    <div className={styles.venue}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M12 22s7-7.3 7-13a7 7 0 1 0-14 0c0 5.7 7 13 7 13Z"/><circle cx="12" cy="9" r="2.4"/></svg><div><strong>{course?.name||matchday.course}</strong>{course?.city?<span>{course.city}, {course.state}</span>:null}</div>{course?.mapUrl?<a href={course.mapUrl} target="_blank" rel="noreferrer">Directions ↗</a>:null}</div>
    {data?<Series matchday={matchday} data={data}/>:<div className={styles.series}><p>Head-to-head statistics unavailable.</p></div>}
  </section>;
}

function pct(n:number|null){return n===null?'—':n.toFixed(1)+'%';}
function Format({record}:{record:RecordSummary}){return <><strong data-cc-type="numeric">{pct(scorePercentage(record))}</strong>{recordCount(record)>0?<small>{recordText(record)} W–L{record.ties?'–T':''}</small>:null}</>;}
function Value({children}:{children:ReactNode}){return <strong data-cc-type="numeric">{children}</strong>;}
const diff=(s:BriefingSide)=>s.matches?(s.pointDifferential>0?'+':'')+s.pointDifferential:'—';
function CompareRow({label,away,home}:{label:string;away:ReactNode;home:ReactNode}){
  return <tr><td>{away}</td><th scope="row">{label}</th><td>{home}</td></tr>;
}
export function MatchBriefingDetails({matchday,data,includeSeries=false}:{matchday:PublicMatchday;data:MatchBriefing;includeSeries?:boolean}){
  const {away,home}=data;
  return <div className={styles.details} data-matchday-briefing-details>
    {includeSeries?<Series matchday={matchday} data={data}/>:null}
    <section className={styles.panel} aria-labelledby="briefing-stats-title">
      <div className={styles.panelHeader}><h2 id="briefing-stats-title">By the numbers</h2><span>{data.seasonLabel} · Before match date</span></div>
      <table className={styles.comparison}>
        <thead><tr><th scope="col" data-side="away">{short(matchday.awayTeam)}</th><th scope="col"><span className={styles.srOnly}>Statistic</span></th><th scope="col" data-side="home">{short(matchday.homeTeam)}</th></tr></thead>
        <tbody>
          <CompareRow label="Points percentage" away={<Value>{away.matches?pct(away.pointsPercentage):'—'}</Value>} home={<Value>{home.matches?pct(home.pointsPercentage):'—'}</Value>}/>
          <CompareRow label="Singles win %" away={<Format record={away.singles}/>} home={<Format record={home.singles}/>}/>
          <CompareRow label="Doubles win %" away={<Format record={away.doubles}/>} home={<Format record={home.doubles}/>}/>
          <CompareRow label="Point differential" away={<Value>{diff(away)}</Value>} home={<Value>{diff(home)}</Value>}/>
          <CompareRow label="Away / home record" away={<Value>{recordText(away.roadOrHome)}</Value>} home={<Value>{recordText(home.roadOrHome)}</Value>}/>
        </tbody>
      </table>
      <p className={styles.note}>Published results only · {away.matches} away-team matches / {home.matches} home-team matches. Singles and doubles count recorded contests once per team; ties count as half a win.</p>
    </section>
    <section className={styles.panel} aria-labelledby="briefing-history-title">
      <div className={styles.panelHeader}><h2 id="briefing-history-title">Previous meetings</h2><span>Archive</span></div>
      {data.meetings.length?<div className={styles.history}>
        <div className={styles.historyHeader}><span>{short(matchday.awayTeam)}</span><span>Season</span><span>{short(matchday.homeTeam)}</span></div>
        {data.meetings.map(m=><div className={styles.historyRow} key={m.id}><strong data-winner={m.awayScore>m.homeScore} data-cc-type="numeric">{m.awayScore}</strong><div><span>{m.label}</span><small>{m.venue==='home'?short(matchday.homeTeam):short(matchday.awayTeam)} hosted</small></div><strong data-winner={m.homeScore>m.awayScore} data-cc-type="numeric">{m.homeScore}</strong></div>)}
      </div>:<p className={styles.note}>No previous meetings in the archive.</p>}
    </section>
    <section className={styles.panel} aria-labelledby="briefing-course-title">
      <div className={styles.panelHeader}><h2 id="briefing-course-title">The course factor</h2><span>{matchday.courseDetails?.name||matchday.course}</span></div>
      {matchday.courseDetails?.id==='castle-hayne-park'?<p className={styles.courseCopy}>Wooded corridors, blind tee shots and elevation changes on the front nine make Castle Hayne a test of placement and consistency. <a href="https://www.pdga.com/course-directory/course/castle-hayne-park" target="_blank" rel="noreferrer">Course profile ↗</a></p>:matchday.courseDetails?.description?<p className={styles.courseCopy}>{matchday.courseDetails.description}</p>:null}
      <div className={styles.venueRecords}><div><span>{short(matchday.awayTeam)}</span><strong data-cc-type="numeric">{recordCount(away.venue)?recordText(away.venue):'—'}</strong><small>{recordCount(away.venue)?recordCount(away.venue)+' recorded match'+(recordCount(away.venue)===1?'':'es'):'No recorded matches'}</small></div><div><span>{short(matchday.homeTeam)}</span><strong data-cc-type="numeric">{recordCount(home.venue)?recordText(home.venue):'—'}</strong><small>{recordCount(home.venue)?recordCount(home.venue)+' recorded match'+(recordCount(home.venue)===1?'':'es'):'No recorded matches'}</small></div></div>
      <p className={styles.note}>This season at this venue. Small samples are context, not a prediction.</p>
    </section>
  </div>;
}

export function MatchBriefingEditorial({copy=BRIEFING_COPY,editor,storyUrl='/stories/round-4-magazine'}:{copy?:typeof BRIEFING_COPY;editor?:ReactNode;storyUrl?:string}){
  return <section className={styles.panel+' '+styles.editorial} aria-label="Match storyline">
    <div className={styles.panelHeader}><span className={styles.eyebrow}>The storyline</span></div>
    <h2>{copy.headline}</h2><p>{copy.story}</p>
    <aside className={styles.watch}><span>What to watch</span><p>{copy.watch}</p></aside>
    {editor?<div className={styles.editArea}>{editor}</div>:null}
    {storyUrl?<Link className={styles.storyLink} href={storyUrl}>Read the full preview <span aria-hidden="true">→</span></Link>:null}
  </section>;
}
export function BriefingReviewNotice({children}:{children:ReactNode}){return <div className={styles.reviewNotice}>{children}</div>;}
