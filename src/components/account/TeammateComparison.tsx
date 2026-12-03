'use client';
import {useState} from 'react';
import type {TeamComparison,ComparisonPlayer} from '@/services/playerProfiles/TeamComparison';
import styles from './PersonalPerformance.module.css';

const dash='—';
const number=(v:number|null)=>v===null?dash:String(v);
const record=(r:{wins:number;losses:number;ties:number})=>[r.wins,r.losses,r.ties].join('–');
const winRate=(p:ComparisonPlayer)=>p.winRate===null?dash:p.winRate.toFixed(1)+'%';
const rating=(p:ComparisonPlayer)=>p.ci===null?dash:String(p.ci)+(p.provisional?'*':'');
const change=(p:ComparisonPlayer)=>p.ciGain===null?dash:(p.ciGain>0?'+':'')+p.ciGain;
const metrics:[string,(p:ComparisonPlayer)=>string][]=[
 ['Current CI',rating],['PDGA rating',p=>number(p.pdga)],['Season record',p=>record(p.record)],
 ['Singles W–L–T',p=>record(p.singles)],['Doubles W–L–T',p=>record(p.doubles)],
 ['Win rate',winRate],['Matchdays',p=>String(p.matchdays)],['Individual results',p=>String(p.contests)],
 ['Recorded CI change',change],['Rated results',p=>p.ratedContests+' / '+p.contests]
];
export function TeammateComparison({data}:{data:TeamComparison}){
 const [selected,setSelected]=useState('');
 const other=data.teammates.find(p=>p.id===selected);
 return <article className={styles.card} aria-label="Compare with a teammate">
  <header><span>{data.teamName} · {data.seasonName}</span><h2>Teammate comparison</h2></header>
  {data.teammates.length?<><label className={styles.compareLabel}>Choose a teammate
   <select value={other?.id??''} onChange={e=>setSelected(e.target.value)}>
    <option value="">Select player</option>
    {data.teammates.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
   </select>
  </label>
  {other?<table className={styles.compareTable}>
   <thead><tr><th scope="col">Statistic</th><th scope="col">You</th><th scope="col">{other.name}</th></tr></thead>
   <tbody>{metrics.map(([label,format])=><tr key={label}><th scope="row">{label}</th><td>{format(data.own)}</td><td>{format(other)}</td></tr>)}</tbody>
  </table>:<p className={styles.note}>Compare your season results with anyone on your current active roster.</p>}
  <small>Published results only. Ties count as half a win. Recorded CI change may be incomplete; rated results show coverage. * Provisional CI.</small></>:<p className={styles.note}>No other active teammates are available for comparison.</p>}
 </article>;
}
