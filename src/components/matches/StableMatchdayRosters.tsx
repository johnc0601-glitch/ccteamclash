/* eslint-disable @next/next/no-img-element -- Keep official logos in their native proportions. */
import Link from 'next/link';
import type {PublicMatchday,PublicMatchdayTeam} from '@/services/matches/MatchdayService';
import type {OfficialSnapshotState} from '@/domain/match-roster/MatchRosterSnapshot';
import type {MatchAttendanceSummary} from '@/services/matches/MatchdayPreparationStore';
import type {LaunchPlayer} from '@/domain/launch/LaunchData';
import type {RosterPhase} from '@/services/matches/StableMatchday';
import {getMatchRosterLockAt} from '@/domain/match-roster/MatchRosterLock';
import styles from './MatchdayRosterReview.module.css';

type Props={matchday:PublicMatchday;phase:RosterPhase;date:string|null;official?:OfficialSnapshotState;rosterUnavailable?:boolean;counts?:MatchAttendanceSummary|null;players?:Pick<LaunchPlayer,'id'|'gender'>[];manageHref?:string};
function TeamCard({team,side,phase,official,rosterUnavailable,counts,players}:Omit<Props,'matchday'|'date'|'manageHref'>&{team:PublicMatchdayTeam;side:'away'|'home'}){
  const frozen=phase==='locked';
  const snapshot=frozen&&official?.status==='complete'?official.rosters.find(row=>row.teamId===team.id):undefined;
  const totals=phase==='review'?counts?.teams.find(row=>row.teamId===team.id):undefined;
  const names=frozen?snapshot?.players.map(p=>({id:p.playerId,name:p.playerNameSnapshot})):rosterUnavailable?undefined:team.roster.map(p=>({id:p.id,name:p.name}));
  const genders=new Map(players?.map(p=>[p.id,p.gender]));
  const knownGender=snapshot&&snapshot.players.every(p=>['Male','Female'].includes(genders.get(p.playerId)??''));
  const count=frozen?snapshot?.players.length:phase==='review'?totals?.yes:names?.length;
  return <article className={styles.teamCard} data-side={side}>
    <header className={styles.teamHead}>{team.logo?<img src={team.logo} alt="" data-cc-team-logo={team.id}/>:null}<div><span>{side}</span><h3>{team.name}</h3></div></header>
    <div className={styles.teamBody}>
      <div className={styles.numberBlock}><strong data-cc-type="numeric">{count??'—'}</strong><span>{frozen?'Official roster':phase==='review'?'Confirmed available':'Season roster'}</span></div>
      {frozen&&snapshot&&knownGender?<div className={styles.split}><span>Men <b>{snapshot.players.filter(p=>genders.get(p.playerId)==='Male').length}</b></span><span>Women <b>{snapshot.players.filter(p=>genders.get(p.playerId)==='Female').length}</b></span></div>
      :totals?<div className={styles.split}><span>No <b>{totals.no}</b></span><span>Unconfirmed <b>{totals.unknown}</b></span></div>
      :<div className={styles.pending}>{frozen?'Official snapshot '+(snapshot?'available':'pending'):phase==='review'?'Totals unavailable':phase==='postponed'?'Awaiting new date':phase==='cancelled'?'Match cancelled':'Match totals available Friday at noon'}</div>}
      {names?<details className={styles.rosterList}><summary>{frozen?'View official roster':'View season roster'}</summary>{names.length?<ul>{[...names].sort((a,b)=>a.name.localeCompare(b.name,'en',{sensitivity:'base'})).map(p=><li key={p.id}>{p.name}</li>)}</ul>:<p className={styles.note}>No rostered players.</p>}</details>:null}
    </div>
  </article>;
}
export function StableMatchdayRosters(props:Props){
  const {matchday,phase,date,manageHref}=props;
  const locked=phase==='locked';
  const lockAt=date?getMatchRosterLockAt(date):undefined;
  const day=lockAt?new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'long',month:'long',day:'numeric'}).format(lockAt):'Friday';
  const label=locked?'Locked':phase==='review'?'Captain review':phase==='postponed'?'Postponed':phase==='cancelled'?'Cancelled':'Before lock';
  return <section id="app-match-rosters" className={styles.panel} data-stable-matchday-rosters aria-label="Match rosters">
    <div className={styles.sectionHead}><h2>{locked?'Official match rosters':phase==='review'?'Match availability':'Match rosters'}</h2><span className={styles.stateLabel} data-locked={locked}>{label}</span></div>
    <p className={styles.deadline}>{locked?'Official roster lock · '+day+' at 3 PM ET':phase==='postponed'?'New deadlines will follow the rescheduled fixture.':phase==='cancelled'?'This fixture has been cancelled.':phase==='review'?'Player responses closed · rosters lock at 3 PM ET':'Player responses close '+day+' at noon · rosters lock at 3 PM ET'}</p>
    <div className={styles.rosterGrid}><TeamCard {...props} team={matchday.awayTeam} side="away"/><TeamCard {...props} team={matchday.homeTeam} side="home"/></div>
    {manageHref?<div className={styles.rolePanel}><Link href={manageHref}>Manage team roster →</Link></div>:null}
    <p className={styles.note}>{locked?'Official roster at lock, not actual participation.':phase==='review'?'Individual responses are private on this page. These totals are not the official roster.':'Season membership does not guarantee Matchday attendance.'}</p>
  </section>;
}
