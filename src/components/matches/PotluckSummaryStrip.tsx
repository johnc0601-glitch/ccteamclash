import type {buildPotluckMenu} from '@/domain/match-roster/PotluckMenu';
import styles from './PotluckSummaryStrip.module.css';

type Menu = ReturnType<typeof buildPotluckMenu>;

export function PotluckSummaryStrip({menu,homeAttending,awayAttending,sample=false}:{
  menu:Menu;homeAttending:number;awayAttending:number;sample?:boolean;
}) {
  const bringing=menu.contributingCount;
  const none=menu.none.length;
  const answered=bringing+none;
  const attending=menu.attendingCount;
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
        <span><i aria-hidden="true"/>{menu.unanswered.length} awaiting</span>
      </div>
    </div>
    <div className={styles.attendance}>
      <strong>{homeAttending+awayAttending} {sample?'expected':'confirmed'}</strong>
      <span>{homeAttending} home · {awayAttending} away{sample?' (sample)':''}</span>
    </div>
  </section>;
}
