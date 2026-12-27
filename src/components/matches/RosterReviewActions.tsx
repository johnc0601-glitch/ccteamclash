'use client';
import {useState} from 'react';
import {reviewState,sampleRoster,sampleCounts,type ReviewRole,type ReviewStage,type SamplePlayer} from '@/services/matches/MatchdayRosterReview';
import styles from './MatchdayRosterReview.module.css';

function StatusChoices({value,onChange,disabled=false}:{value:SamplePlayer['response'];onChange:(value:SamplePlayer['response'])=>void;disabled?:boolean}){
  return <div className={styles.statusChoices}>{(['Yes','No','Unconfirmed'] as const).map(v=><button type="button" key={v} aria-pressed={value===v} disabled={disabled} onClick={()=>onChange(v)}>{v}</button>)}</div>;
}
export function RosterReviewActions({stage,role}:{stage:ReviewStage;role:ReviewRole}){
  const state=reviewState(stage);
  const [players,setPlayers]=useState(()=>sampleRoster('away'));
  const [homePlayers,setHomePlayers]=useState(()=>sampleRoster('home'));
  const [response,setResponse]=useState<SamplePlayer['response']>('Yes');
  const [singles,setSingles]=useState(true),[doubles,setDoubles]=useState(true);
  const [notice,setNotice]=useState('');
  const [unlocked,setUnlocked]=useState(false);
  function update(side:'away'|'home',id:string,patch:Partial<SamplePlayer>){
    (side==='away'?setPlayers:setHomePlayers)(prev=>prev.map(p=>p.id===id?{...p,...patch}:p));
    setNotice('');
  }
  function save(){setNotice('Saved in this design simulation only. No league records were changed.');}
  const manage=role==='captain'||role==='commissioner';
  return <aside className={styles.rolePanel} aria-label={role+' sample controls'}>
    <div className={styles.sectionHead}><h3>{role==='player'?'Your Matchday response':role==='captain'?'Captain tools':'Commissioner tools'}</h3><span className={styles.stateLabel}>Simulation</span></div>
    {role==='player'?<><p>Sample A01 · Wild Turkey</p><StatusChoices value={response} onChange={v=>{setResponse(v);if(v==='Yes'){setSingles(true);setDoubles(true);}setNotice('');}} disabled={!state.personalOpen}/>{response==='Yes'?<div className={styles.roundCheck}><label><input type="checkbox" checked={singles} disabled={!state.personalOpen||singles&&!doubles} onChange={e=>setSingles(e.target.checked)}/> Singles</label><label><input type="checkbox" checked={doubles} disabled={!state.personalOpen||doubles&&!singles} onChange={e=>setDoubles(e.target.checked)}/> Doubles</label></div>:null}<button type="button" className={styles.action} disabled={!state.personalOpen} onClick={save}>{state.personalOpen?'Save response (demo)':'Attendance closed'}</button></>:null}
    {manage?<>
      {role==='commissioner'&&state.canUnlock?<button type="button" className={styles.action} onClick={()=>{setUnlocked(!unlocked);setNotice(unlocked?'Sample roster relocked.':'Sample roster reopened for review only.');}}>{unlocked?'Relock sample roster':'Unlock sample roster'}</button>:null}
      {(state.captainOpen||unlocked)?<>{(role==='commissioner'?['away','home'] as const:['away'] as const).map(side=>{const list=side==='away'?players:homePlayers;const counts=sampleCounts(list);return <details key={side} className={styles.manageList}><summary>Manage {side==='away'?'Wild Turkey':'Hayneous OG’s'} · {counts.yes} Yes</summary><div className={styles.manageCounts}>{counts.no} No · {counts.unknown} Unconfirmed · Singles {counts.singles} · Doubles {counts.doubles}</div>{list.map(p=><div key={p.id} className={styles.manageRow}><strong>{p.name}</strong><StatusChoices value={p.response} onChange={v=>update(side,p.id,{response:v,singles:true,doubles:true})}/>{p.response==='Yes'?<div className={styles.roundCheck}><label><input type="checkbox" checked={p.singles} disabled={p.singles&&!p.doubles} onChange={e=>update(side,p.id,{singles:e.target.checked})}/> Singles</label><label><input type="checkbox" checked={p.doubles} disabled={p.doubles&&!p.singles} onChange={e=>update(side,p.id,{doubles:e.target.checked})}/> Doubles</label></div>:null}</div>)}</details>;})}<button type="button" className={styles.action} onClick={save}>Save changes (demo)</button></>:<p>{state.frozen?'The official roster is frozen.':'Match roster editing opens Friday.'}</p>}
      <div className={styles.toolList}><span>Scouting &amp; comparisons</span><span>Season-roster pickups</span>{state.captainOpen?<span>Borrow eligible women</span>:null}{state.personalOpen?<span>Email unconfirmed players</span>:null}{state.canPrint?<span>Print official rosters</span>:null}{role==='commissioner'?<span>Match projections &amp; corrections</span>:null}</div>
      <small>Linked operational tools are shown for placement; no reminders, prints, pickups, loans or actual edits run in the demo.</small>
    </>:null}
    {notice?<p role="status" className={styles.notice}>{notice}</p>:null}
  </aside>;
}
