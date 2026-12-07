import Link from 'next/link';
import type {ChallengeHistoryMatch,ChallengeRoundState} from '@/services/teamStrength/ClashChallengeHistory';
import styles from './ClashChallenge.module.css';

type Props={
  matches:ChallengeHistoryMatch[];
  state:ChallengeRoundState;
  canPlay:boolean;
  heading?:string;
};

const score=(value:number)=>Number.isInteger(value)?String(value):value.toFixed(1);

function readableDate(date:string){
  const [year,month,day]=date.split('-').map(Number);
  if(!year||!month||!day)return 'Date TBD';
  return new Intl.DateTimeFormat('en-US',{
    month:'short',day:'numeric',timeZone:'UTC',
  }).format(new Date(Date.UTC(year,month-1,day)));
}

function outcomeLabel(outcome:ChallengeHistoryMatch['outcome']):string{
  switch(outcome){
    case 'correct':return 'Correct pick!';
    case 'incorrect':return 'Incorrect pick';
    case 'push':return 'Push — no winner';
    case 'pending':return 'Awaiting final result';
    case 'not-offered':return 'Challenge not offered';
    default:return 'No pick recorded';
  }
}

function outcomeIcon(outcome:ChallengeHistoryMatch['outcome']){
  switch(outcome){
    case 'correct':return '✓';
    case 'incorrect':return '×';
    case 'push':return '=';
    case 'pending':return '…';
    default:return '–';
  }
}

export function ClashChallengeRoundReview({matches,state,canPlay,heading}:Props){
  if(!matches.length)return <section className={styles.empty}>
    <p>No matchups are available for this round.</p>
  </section>;
  return <section className={styles.roundReview}>
    {heading?<h2 className={styles.reviewHeading}>{heading}</h2>:null}
    <div className={styles.reviewList}>
      {matches.map(match=>{
        const finalized=match.homeScore!=null&&match.awayScore!=null;
        const showProjections=state!=='future'&&match.homeLine!=null&&match.homeLine!==0;
        const favorite=showProjections?(match.homeLine!>0?match.homeName:match.awayName):null;
        const margin=finalized?match.homeScore!-match.awayScore!:null;
        // Match the grading service's half-point precision. Positive delta
        // means the home team beat the projection; negative means away.
        const delta=margin!=null&&showProjections?Math.round((margin-match.homeLine!)*2)/2:null;
        const outperformer=delta==null||delta===0?null:delta>0?match.homeName:match.awayName;
        const matchWinner=margin==null||margin===0?null:margin>0?match.homeName:match.awayName;
        const grade=canPlay&&state!=='future'?match.outcome:undefined;
        const teams=[
          {name:match.homeName,logo:match.homeLogo,points:match.homeScore,side:'home'},
          {name:match.awayName,logo:match.awayLogo,points:match.awayScore,side:'away'},
        ];
        return <article key={match.matchId} className={styles.reviewCard} data-grade={grade}>
          <div className={styles.reviewTop}>
            <span>{readableDate(match.date)}</span>
            <span>{finalized?'Final':state==='future'?'Scheduled':'Awaiting result'}</span>
          </div>
          {grade?<div className={styles.reviewGrade}>
            <span className={styles.reviewGradeIcon} aria-hidden="true">{outcomeIcon(grade)}</span>
            <span>{outcomeLabel(grade)}</span>
          </div>:null}
          <div className={styles.tiles}>
            {teams.map(team=>{
              const selected=canPlay&&state!=='future'&&match.selectedTeamName===team.name;
              return <div key={team.side} className={styles.reviewTeamTile}
                data-selected={selected} data-outperformed={outperformer===team.name}>
                {team.logo?<img src={team.logo} alt={team.name+' logo'} className={styles.logo}/>
                  :<span className={styles.logoFallback}>{team.name.slice(0,2).toUpperCase()}</span>}
                <strong>{team.name}</strong>
                {team.points!=null?<span className={styles.reviewTeamScore}>{score(team.points)}</span>
                  :<span className={styles.reviewVersus}>{team.side==='home'?'Home':'Away'}</span>}
                <div className={styles.reviewTeamFlags}>
                  {selected?<span data-flag="pick">YOUR PICK {grade==='correct'?'✓':grade==='incorrect'?'×':''}</span>:null}
                  {matchWinner===team.name?<span data-flag="winner">MATCH WINNER</span>:null}
                  {outperformer===team.name?<span data-flag="beat">BEAT PROJECTION</span>:null}
                </div>
              </div>;
            })}
          </div>
          {showProjections?<p className={styles.reviewProjection}>Original projection: {favorite} by {Math.abs(match.homeLine!).toFixed(1)}</p>:null}
          {finalized&&delta!=null?<details className={styles.insights}>
            <summary className={styles.insightsSummary}>
              <strong>{delta===0?'Projection matched exactly':'How the Challenge was decided'}</strong>
              <span className={styles.insightsChevron} aria-hidden="true">⌄</span>
            </summary>
            <p className={styles.reviewExplanation}>
              Projected: {favorite} by {Math.abs(match.homeLine!).toFixed(1)}.{' '}
              Actual: {matchWinner?matchWinner+' by '+score(Math.abs(margin!)):'Tied match'}.{' '}
              {outperformer?outperformer+' exceeded the projection by '+score(Math.abs(delta))+' points.':'Neither team exceeded the projection; this is a push.'}
            </p>
          </details>:null}
          {state==='future'?<p className={styles.reviewUpcoming}>Projections and picks will appear when this round opens.</p>
            :!canPlay?<p className={styles.reviewUpcoming}><Link href="/account">Sign in</Link> to review your picks.</p>
            :match.myChoice&&!match.selectedTeamName?<p className={styles.reviewUpcoming}>Your selection was recorded.</p>:null}
          <Link className={styles.matchLink} href={match.matchHref}>View match details</Link>
        </article>;
      })}
    </div>
  </section>;
}
