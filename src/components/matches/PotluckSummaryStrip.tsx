import type {buildPotluckMenu} from '@/domain/match-roster/PotluckMenu';
import styles from './PotluckSummaryStrip.module.css';

type Menu = ReturnType<typeof buildPotluckMenu>;

export function PotluckSummaryStrip({menu,showUnansweredPlayers=false}:{menu:Menu;showUnansweredPlayers?:boolean}) {
  const bringing=menu.contributingCount;
  const none=menu.none.length;
  const answered=bringing+none;
  const attending=menu.attendingCount;
  const unanswered=menu.unanswered.length;
  const denominator=attending||1;
  const percent=Math.round(answered/denominator*100);
  return <section className={styles.summary} aria-label="Team preparation progress">
    <div className={styles.response}>
      <div className={styles.heading}>
        <h2>Home team response</h2>
        <div className={styles.completion}><strong>{answered}/{attending}</strong><span>{percent}%</span></div>
      </div>
      <div className={styles.track} role="progressbar" aria-label="Home team potluck responses" aria-valuemin={0} aria-valuemax={Math.max(1,attending)} aria-valuenow={answered} aria-valuetext={answered+' of '+attending+' responded'}>
        <span style={{width:bringing/denominator*100+'%'}}/>
        <span style={{width:none/denominator*100+'%'}}/>
      </div>
      <div className={styles.breakdown}>
        <span><i aria-hidden="true"/>{bringing} bringing</span>
        <span><i aria-hidden="true"/>{none} none</span>
        {showUnansweredPlayers&&unanswered>0?<details className={styles.unansweredDetails}>
          <summary className={styles.unansweredToggle}><i aria-hidden="true"/>{unanswered} not answered <span className={styles.chevron} aria-hidden="true">⌄</span></summary>
          <ul className={styles.unansweredList} aria-label="Attending players who have not answered the potluck question">
            {[...menu.unanswered].sort((a,b)=>a.playerName.localeCompare(b.playerName)).map(player=><li key={player.playerId}>{player.playerName}</li>)}
          </ul>
        </details>:<span className={styles.unansweredCount}><i aria-hidden="true"/>{unanswered} not answered</span>}
      </div>
    </div>
  </section>;
}
