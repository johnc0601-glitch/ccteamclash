import {buildPotluckMenu,type PotluckParticipant,type PotluckContribution} from '@/domain/match-roster/PotluckMenu';
import {PrintPotluckButton} from './PrintPotluckButton';
import styles from './PotluckMenu.module.css';

export function PotluckMenu({teamName,matchDate,participants,contributions,canManage=false,printable=false,printHref}:{
  teamName:string; matchDate:string; participants:PotluckParticipant[]; contributions:PotluckContribution[];
  canManage?:boolean; printable?:boolean; printHref?:string;
}) {
  const menu=buildPotluckMenu(participants,contributions);
  return <section className={styles.menu} data-printable={printable} aria-label="Matchday potluck menu">
    <header><div><small>{teamName} · Home match</small><h2>Matchday potluck</h2><p>{matchDate}</p></div>
      {printable && canManage ? <PrintPotluckButton/> : canManage && printHref ? <a className={styles.print} href={printHref}>Print Potluck Menu</a> : null}
    </header>
    <div className={styles.metrics}>
      <div><strong>{menu.contributingCount}</strong><span>Contributing</span></div>
      <div><strong>{menu.none.length}</strong><span>None</span></div>
      <div><strong>{menu.unanswered.length}</strong><span>Unanswered</span></div>
    </div>
    {menu.groups.map(group=><section key={group.value} className={styles.group}>
      <h3>{group.label}<span>{group.items.length}</span></h3>
      {group.items.length ? <ul>{group.items.map(item=><li key={item.playerId}><strong>{item.item}</strong><span>{item.playerName}</span></li>)}</ul> : <p>No contributions yet.</p>}
    </section>)}
    {canManage ? <div className={styles.followUp}>
      <section><h3>None ({menu.none.length})</h3><p>{menu.none.map(p=>p.playerName).join(', ')||'None recorded'}</p></section>
      <section><h3>Awaiting a potluck response ({menu.unanswered.length})</h3><p>{menu.unanswered.map(p=>p.playerName).join(', ')||'All attending players have answered'}</p></section>
    </div> : null}
    <small>Only players marked Yes appear in these totals. Potluck contributions do not change official match rosters.</small>
  </section>;
}
