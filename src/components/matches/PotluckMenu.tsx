import {buildPotluckMenu,type PotluckParticipant,type PotluckContribution} from '@/domain/match-roster/PotluckMenu';
import {PotluckManageForm} from './PotluckManageForm';
import {PrintPotluckButton} from './PrintPotluckButton';
import styles from './PotluckMenu.module.css';

export function PotluckMenu({teamName,matchDate,participants,contributions,canManage=false,printable=false,printHref,needs=[],homeAttending,awayAttending=0,showAttendanceTotals=true,matchId,manageAction}:{
  teamName:string; matchDate:string; participants:PotluckParticipant[]; contributions:PotluckContribution[];
  canManage?:boolean; printable?:boolean; printHref?:string; needs?:string[]; homeAttending?:number; awayAttending?:number; showAttendanceTotals?:boolean; matchId?:string; manageAction?:(previous:{error:string},form:FormData)=>Promise<{error:string}>;
}) {
  const menu=buildPotluckMenu(participants,contributions);
  const homeCount=homeAttending??menu.attendingCount;
  return <section className={styles.menu} data-printable={printable} aria-label="Matchday potluck menu">
    <header><div><small>{teamName} · Home match</small><h2>Matchday potluck</h2><p>{matchDate}</p></div>
      {printable && canManage ? <PrintPotluckButton/> : canManage && printHref ? <a className={styles.print} href={printHref}>Print Potluck Menu</a> : null}
    </header>
    {showAttendanceTotals?<div className={styles.expected}><strong>{homeCount+awayAttending} confirmed players</strong><small>{homeCount} home · {awayAttending} away · Not an official roster or meal count</small></div>:null}
    <div className={styles.metrics}>
      <div><strong>{menu.contributingCount}</strong><span>Contributing</span></div>
      <div><strong>{menu.none.length}</strong><span>None</span></div>
      <div><strong>{menu.unanswered.length}</strong><span>Unanswered</span></div>
    </div>
    {needs.length?<section className={styles.group}><h3>Still needed</h3><ul>{needs.map((need,i)=><li key={i}>{need}</li>)}</ul></section>:null}
    <small>{menu.itemCount} items pledged</small>
    {menu.groups.map(group=><section key={group.value} className={styles.group}>
      <h3>{group.label}<span>{group.items.length}</span></h3>
      {group.items.length ? <ul>{group.items.map((item,i)=><li key={item.playerId+'-'+i}><strong>{item.item}{item.quantity?' · '+item.quantity:''}</strong><span>{item.playerName}</span></li>)}</ul> : <p>No contributions yet.</p>}
    </section>)}
    {canManage ? <div className={styles.followUp}>
      <section><h3>None ({menu.none.length})</h3><p>{menu.none.map(p=>p.playerName).join(', ')||'None recorded'}</p></section>
      <section><h3>Awaiting a potluck response ({menu.unanswered.length})</h3><p>{menu.unanswered.map(p=>p.playerName).join(', ')||'All attending players have answered'}</p></section>
    </div> : null}
    {!printable&&canManage&&matchId&&manageAction?<PotluckManageForm matchId={matchId} participants={participants} contributions={contributions} needs={needs} action={manageAction}/>:null}
    <small>Only players marked Yes appear in these totals. Potluck contributions do not change official match rosters.</small>
  </section>;
}
