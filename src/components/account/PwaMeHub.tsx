import {formatCiMovement, formatCiRating} from '@/domain/story-engine/ClashIndexSource';
import Link from 'next/link';
import {ThemeSwitcher} from '@/components/Clash86Theme';
import {DeviceSignOutForm} from './DeviceSignOutForm';
import {InstallTeamClashCard} from '@/components/InstallTeamClashCard';
import {TeammateComparison} from './TeammateComparison';
import type {TeamComparison} from '@/services/playerProfiles/TeamComparison';
import {PersonalPerformance} from './PersonalPerformance';
import type {PersonalPerformance as PerformanceModel} from '@/services/playerProfiles/PersonalPerformance';
import styles from './PwaMeHub.module.css';

type RecordSummary={wins:number;losses:number;ties:number};
type PlayerStats={
  seasonsPlayed:number;careerMatchesPlayed:number;careerRecord:RecordSummary;
  singlesRecord:RecordSummary;doublesRecord:RecordSummary;
  currentMatchesPlayed:number;currentRecord:RecordSummary;
};
const record=(r:RecordSummary)=>[r.wins,r.losses,r.ties].join('–');

export function PwaMeHub({displayName,email,role,teamName,teamId,clashIndex,pdgaRating,captainTeamId,stats,performance,comparison,playerId,signOutAction}:{
  displayName:string;email:string;role:'Player'|'Captain'|'Commissioner';
  teamName:string;teamId:string|null;clashIndex:number|null|undefined;
  pdgaRating:number|null|undefined;captainTeamId:string|null;
  stats:PlayerStats|null;performance:PerformanceModel|null;comparison:TeamComparison|null;playerId:string|null;signOutAction:(data:FormData)=>Promise<void>;
}){
  return <section className={styles.hub} data-pwa-surface="me" aria-label="Your Team Clash profile">
    <header className={styles.identity}>
      <div><span>My player profile</span><h1>{displayName}</h1><p>{teamName} · {role}</p></div>
      <div className={styles.ratings}>
        <div><span>CI</span><strong>{formatCiRating(clashIndex)}</strong>{performance?.ciComplete&&performance.ciMovement!==null?<small>Earned {formatCiMovement(performance.ciMovement)}</small>:null}</div>
        <div><span>PDGA</span><strong>{pdgaRating??'—'}</strong></div>
      </div>
    </header>
    <section className={styles.appearanceSetting} aria-label="Display theme"><div><b>Theme</b><small>Choose your theme, then open Home, Team or Matchday to see it. Me stays in Classic.</small></div><ThemeSwitcher allowAccount /><Link className={styles.themePreviewLink} href="/">View theme on Home →</Link></section>
    {performance?<PersonalPerformance data={performance}/>:<section className={styles.stats} aria-label="Player statistics">
      <header><span>This season</span><h2>Season record</h2></header>
      {stats?<div className={styles.statGrid}>
        <div><span>W–L–T</span><strong>{record(stats.currentRecord)}</strong></div>
        <div><span>Matches</span><strong>{stats.currentMatchesPlayed}</strong></div>
      </div>:<p>Season statistics are not available.</p>}
      <header><span>League history</span><h2>Career record</h2></header>
      {stats?<div className={styles.statGrid}>
        <div><span>Singles W–L–T</span><strong>{record(stats.singlesRecord)}</strong></div>
        <div><span>Doubles W–L–T</span><strong>{record(stats.doublesRecord)}</strong></div>
        <div><span>Matches</span><strong>{stats.careerMatchesPlayed}</strong></div>
        <div><span>Seasons</span><strong>{stats.seasonsPlayed}</strong></div>
      </div>:<p>Career statistics are not available.</p>}
      {playerId?<Link href={'/players?player='+encodeURIComponent(playerId)}>View full player history</Link>:null}
    </section>}
    {performance&&playerId?<Link className={styles.historyLink} href={'/players?player='+encodeURIComponent(playerId)}>View full player history</Link>:null}
    {comparison?<TeammateComparison key={comparison.own.id+':'+comparison.teamName+':'+comparison.seasonName} data={comparison}/>:null}
    <nav className={styles.primary} aria-label="Profile shortcuts">
      {teamId?<Link href={'/teams/'+encodeURIComponent(teamId)}><b>My Team</b><span>{teamName}</span></Link>:null}
      <Link href="/matchday"><b>Matchday</b><span>Your next Clash</span></Link>
      {role==='Captain'&&captainTeamId?<Link href="/captain"><b>Captain tools</b><span>Roster & team controls</span></Link>:null}
      {role==='Commissioner'?<Link href="/office"><b>Commissioner Office</b><span>League administration</span></Link>:null}
    </nav>
    <section className={styles.settings} aria-label="Account and preference shortcuts">
      <header><span>Settings</span><strong>Account & preferences</strong></header>
      <nav>
        <Link href="/account/notifications"><span><b>Notifications</b><small>Matchday and team alerts</small></span><i aria-hidden="true">›</i></Link>
        <Link href="/account?manage=1"><span><b>Account settings</b><small>{email}</small></span><i aria-hidden="true">›</i></Link>
      </nav>
      <div style={{padding:'0 14px 12px'}}><InstallTeamClashCard/></div>
      <DeviceSignOutForm action={signOutAction} className={styles.signOut}/>
    </section>
  </section>;
}
