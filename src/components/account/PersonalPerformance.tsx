import type {PersonalPerformance as Model} from '@/services/playerProfiles/PersonalPerformance';
import styles from './PersonalPerformance.module.css';
const record=(r:{wins:number;losses:number;ties:number})=>[r.wins,r.losses,r.ties].join('–');
const signed=(n:number|null)=>n===null?'—':n>0?'+'+n:String(n);
const date=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)?new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(v+'T12:00:00Z')):v;
const percent=(v:number|null)=>v===null?'—':Math.round(v)+'%';
export function PersonalPerformance({data}:{data:Model}){
 const values=[0,...data.movement.map(m=>m.runningDelta).filter((v):v is number=>v!==null)];
 const max=Math.max(...values,1),min=Math.min(...values,-1);
 const points=values.map((v,i)=>[12+i*276/Math.max(1,values.length-1),12+(max-v)*88/(max-min)]);
 return <section className={styles.section} aria-label="Personal performance">
  <article className={styles.card}>
   <header><span>{data.seasonName}</span><h2>Season performance</h2></header>
   <div className={styles.grid}><Stat label="Overall W–L–T" value={record(data.seasonRecord)}/><Stat label="Win rate" value={percent(data.seasonWinPercentage)}/><Stat label="Singles W–L–T" value={record(data.seasonSingles)}/><Stat label="Doubles W–L–T" value={record(data.seasonDoubles)}/></div>
   <small>{data.seasonMatchdays} team matchdays played · Ties count as half a win.</small>
  </article>
  <article className={styles.card}>
   <header><span>Clash Index</span><h2>Season CI movement</h2></header>
   <div className={styles.grid}><Stat label={data.ciComplete?'Season change':'Recorded change'} value={signed(data.ciMovement)}/><Stat label="Rated results" value={data.ciRatedContests+' / '+data.ciContests}/><Stat label="Singles change" value={signed(data.ciSingles)}/><Stat label="Doubles change" value={signed(data.ciDoubles)}/></div>
   {data.ciComplete&&points.length>1?<><svg viewBox="0 0 300 112" className={styles.chart} role="img" aria-label={'Cumulative earned CI change from zero to '+signed(data.ciMovement)}>
     <line x1="12" y1={12+max*88/(max-min)} x2="288" y2={12+max*88/(max-min)} stroke="currentColor" strokeDasharray="3 4" opacity=".3"/>
     <polyline points={points.map(p=>p.join(',')).join(' ')} fill="none" stroke="var(--cc-gold,#c89b2b)" strokeWidth="3" strokeLinejoin="round"/>
     {points.map(([x,y],i)=><circle key={i} cx={x} cy={y} r="3.5" fill="var(--cc-gold,#c89b2b)"/>)}
   </svg><div className={styles.axis}><span>Season start · 0</span><strong>{signed(data.ciMovement)}</strong></div></>:<p className={styles.note}>{data.ciRatedContests?'Some published results have no rating fact. Complete progression is unavailable.':'CI progression will appear after rated results are published.'}</p>}
   <small>Earned change from published contests only; excludes preseason reseeds and manual rating adjustments.</small>
   {data.movement.length?<details><summary>Matchday CI breakdown</summary><div className={styles.list}>{[...data.movement].reverse().map(m=><div key={m.matchId} className={styles.result}><div><b>{m.opponent}</b><small>{date(m.date)} · {m.rated}/{m.contests} rated</small></div><strong>{signed(m.delta)}</strong></div>)}</div></details>:null}
  </article>
  <article className={styles.card}>
   <header><span>Published results</span><h2>Recent matches</h2></header>
   {data.recent.length?<div className={styles.list}>{data.recent.map(r=><div key={r.id} className={styles.result}><div><b>{r.opponents.join(' & ')||r.opponent}</b><small>{date(r.date)} · {r.format} · {r.opponent}</small>{r.partners.length?<small>Partner: {r.partners.join(', ')}</small>:null}</div><div className={styles.outcome} data-outcome={r.outcome}><b>{r.outcome}</b><small>CI {signed(r.delta)}</small></div></div>)}</div>:<p className={styles.note}>No published individual results this season.</p>}
  </article>
  <article className={styles.card}>
   <header><span>League history</span><h2>Career performance</h2></header>
   <div className={styles.grid}><Stat label="Overall W–L–T" value={record(data.careerRecord)}/><Stat label="Win rate" value={percent(data.careerWinPercentage)}/><Stat label="Singles W–L–T" value={record(data.careerSingles)}/><Stat label="Doubles W–L–T" value={record(data.careerDoubles)}/></div>
   <small>{data.careerContests} individual results recorded.</small>
  </article>
 </section>;
}
function Stat({label,value}:{label:string;value:string}){return <div className={styles.stat}><span>{label}</span><strong>{value}</strong></div>}
