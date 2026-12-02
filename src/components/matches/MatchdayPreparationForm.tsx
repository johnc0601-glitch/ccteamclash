'use client';

import {useState} from 'react';
import {POTLUCK_CATEGORIES, changePreparationAttendance, validatePreparation, type PreparationResponse, type PotluckCategory} from '@/domain/match-roster/MatchdayPreparation';
import styles from './MatchdayPreparationForm.module.css';

export function MatchdayPreparationForm({matchId,isHome,initial,attendanceOpen,potluckOpen,saveAction}:{
  matchId:string;
  isHome:boolean;
  initial:PreparationResponse;
  attendanceOpen:boolean;
  potluckOpen:boolean;
  saveAction:(formData:FormData)=>void|Promise<void>;
}) {
  const [response,setResponse] = useState(initial);
  const playing = response.status === 'Playing';
  const editMenu = isHome && potluckOpen && playing;
  const editRounds = attendanceOpen && playing;
  const lockedMenuOnly = !attendanceOpen && editMenu;
  const validation = lockedMenuOnly ? validatePreparation({...response,singlesAvailable:true,doublesAvailable:true},true) : validatePreparation(response,isHome);
  return <form action={saveAction} className={styles.form}>
    <input type="hidden" name="matchId" value={matchId}/>
    <input type="hidden" name="status" value={response.status}/>
    <input type="hidden" name="menuOnly" value={String(lockedMenuOnly)}/>
    <input type="hidden" name="singlesAvailable" value={String(response.singlesAvailable)}/>
    <input type="hidden" name="doublesAvailable" value={String(response.doublesAvailable)}/>
    <input type="hidden" name="category" value={response.category}/>
    <input type="hidden" name="item" value={response.item}/>
    <h3>Are you playing?</h3>
    <div className={styles.attendance}>
      {(['Playing','NotPlaying'] as const).map(status=><button key={status} type="button" aria-pressed={response.status===status} disabled={!attendanceOpen} data-status={status} onClick={()=>setResponse(r=>changePreparationAttendance(r,status))}>{status==='Playing'?'Yes':'No'}</button>)}
    </div>
    <fieldset disabled={!editRounds}>
      <legend>Round availability</legend>
      <label><input type="checkbox" checked={response.singlesAvailable} disabled={response.singlesAvailable&&!response.doublesAvailable} onChange={e=>setResponse(r=>({...r,singlesAvailable:e.target.checked}))}/> Singles</label>
      <label><input type="checkbox" checked={response.doublesAvailable} disabled={response.doublesAvailable&&!response.singlesAvailable} onChange={e=>setResponse(r=>({...r,doublesAvailable:e.target.checked}))}/> Doubles</label>
      <small>Select one or both rounds.</small>
    </fieldset>
    {isHome ? <fieldset disabled={!editMenu}>
      <legend>Matchday potluck</legend>
      <small>Choose a contribution, including None.</small>
      <div className={styles.categories}>
        {POTLUCK_CATEGORIES.map(category=><label key={category.value}><input type="radio" name="categoryChoice" checked={response.category===category.value} onChange={()=>setResponse(r=>({...r,category:category.value as PotluckCategory,item:''}))}/>{category.label}</label>)}
      </div>
      {response.category && response.category!=='none' ? <label className={styles.item}>What are you bringing? <input maxLength={120} value={response.item} onChange={e=>setResponse(r=>({...r,item:e.target.value}))} placeholder="Enter item" required={editMenu}/></label> : null}
    </fieldset> : null}
    {!attendanceOpen ? <small>Player attendance and round responses closed Friday at noon.</small> : null}
    <button className={styles.save} type="submit" disabled={(!attendanceOpen&&!editMenu)||Boolean(validation)}>{lockedMenuOnly?'Update potluck contribution':'Save Matchday response'}</button>
  </form>;
}
