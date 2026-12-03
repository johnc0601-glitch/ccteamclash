'use client';
import {useId,useState} from 'react';
import type {TeamComparison,ComparisonPlayer} from '@/services/playerProfiles/TeamComparison';
import styles from './PersonalPerformance.module.css';

const dash='—';
const number=(v:number|null)=>v===null?dash:String(v);
type RecordSummary=ComparisonPlayer['record'];
type ComparisonMode='overall'|'singles'|'doubles';
const record=(r:RecordSummary)=>[r.wins,r.losses,r.ties].join('–');
const total=(r:RecordSummary)=>r.wins+r.losses+r.ties;
const rate=(r:RecordSummary)=>total(r)?(r.wins+r.ties/2)/total(r)*100:null;
const percentage=(v:number|null)=>v===null?dash:v.toFixed(1)+'%';
const rating=(p:ComparisonPlayer)=>p.ci===null?dash:String(p.ci)+(p.provisional?'*':'');
const change=(p:ComparisonPlayer)=>p.ciGain===null?dash:(p.ciGain>0?'+':'')+p.ciGain;
const modes=[{id:'overall',label:'Overall'},{id:'singles',label:'Singles'},{id:'doubles',label:'Doubles'}] as const;
const formatRecord=(p:ComparisonPlayer,mode:ComparisonMode)=>mode==='overall'?p.record:p[mode];

export function TeammateComparison({data}:{data:TeamComparison}){
 const [selected,setSelected]=useState('');
 const [mode,setMode]=useState<ComparisonMode>('overall');
 const groupId=useId();
 const other=data.teammates.find(p=>p.id===selected);
 const ownRecord=formatRecord(data.own,mode);
 const otherRecord=other?formatRecord(other,mode):null;
 const metrics:[string,(p:ComparisonPlayer)=>string][]=mode==='overall'?[
  ['Season W–L–T',p=>record(p.record)],['Matchdays',p=>String(p.matchdays)],
  ['Individual results',p=>String(p.contests)],['Recorded CI change',change],
  ['Rated results',p=>p.ratedContests+' / '+p.contests],['PDGA rating',p=>number(p.pdga)]
 ]:[
  ['W–L–T',p=>record(formatRecord(p,mode))],['Individual results',p=>String(total(formatRecord(p,mode)))]
 ];
 return <details className={styles.card} aria-label="Compare with a teammate">
  <summary className={styles.comparisonSummary}>Teammate comparison <small>{data.teamName}</small></summary>
  {data.teammates.length?<div className={styles.comparisonBody}>
   <label className={styles.compareLabel}>Choose a teammate
    <select value={other?.id??''} onChange={e=>setSelected(e.target.value)}>
     <option value="">Select player</option>
     {data.teammates.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
    </select>
   </label>
   {other&&otherRecord?<>
    <div className={styles.comparisonIdentity}>
     {[data.own,other].map((p,i)=><div key={p.id}><small>{i===0?'You':p.name}</small><strong>{rating(p)}</strong><span>Current CI</span></div>)}
    </div>
    <fieldset className={styles.comparisonModes}><legend>Performance · {data.seasonName}</legend>
     {modes.map(m=><label key={m.id} data-active={mode===m.id}><input type="radio" name={groupId} value={m.id} checked={mode===m.id} onChange={()=>setMode(m.id)}/>{m.label}</label>)}
    </fieldset>
    <div className={styles.compareRates} aria-label="Win rate comparison">
     <strong>Win rate</strong>
     <Rate name="You" value={rate(ownRecord)}/>
     <Rate name={other.name} value={rate(otherRecord)}/>
    </div>
    <table className={styles.compareTable}>
     <thead><tr><th scope="col">Statistic</th><th scope="col">You</th><th scope="col">{other.name}</th></tr></thead>
     <tbody>{metrics.map(([label,format])=><tr key={label}><th scope="row">{label}</th><td>{format(data.own)}</td><td>{format(other)}</td></tr>)}</tbody>
    </table>
    <small>Published season results only. W–L–T means wins, losses, ties. Ties count as half a win. Win rate is unavailable without played results. Recorded CI change may be incomplete; rated results show coverage. * Provisional CI.</small>
   </>:<p className={styles.note}>Compare your season results with a player on your active team roster.</p>}
  </div>:<p className={styles.note}>No other active teammates are available for comparison.</p>}
 </details>;
}

function Rate({name,value}:{name:string;value:number|null}){
 return <div className={styles.compareRate}><div><span>{name}</span><b>{percentage(value)}</b></div>
  {value!==null?<div className={styles.rateTrack} aria-hidden="true"><span style={{width:Math.max(0,Math.min(100,value))+'%'}}/></div>:<small>No recorded results</small>}
 </div>;
}
