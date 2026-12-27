'use client';

import {useActionState,useState} from 'react';
import {useFormStatus} from 'react-dom';
import {changePreparationAttendance, validatePreparation, type PreparationResponse} from '@/domain/match-roster/MatchdayPreparation';
import {responseItems,type PotluckItem} from '@/domain/match-roster/PotluckInventory';
import {PotluckItemFields,blankPotluckItem} from './PotluckItemFields';
import styles from './MatchdayPreparationForm.module.css';

export function MatchdayPreparationForm({matchId,isHome,initial,attendanceOpen,potluckOpen,saveAction}:{
  matchId:string;
  isHome:boolean;
  initial:PreparationResponse;
  attendanceOpen:boolean;
  potluckOpen:boolean;
  saveAction:(previous:{error:string},formData:FormData)=>Promise<{error:string}>;
}) {
  const [state,submitAction]=useActionState(saveAction,{error:''});
  return <form action={submitAction} className={styles.form}>
    <PreparationFields matchId={matchId} isHome={isHome} initial={initial} attendanceOpen={attendanceOpen} potluckOpen={potluckOpen} saveError={state.error}/>
  </form>;
}

function PreparationFields({matchId,isHome,initial,attendanceOpen,potluckOpen,saveError}:{
  matchId:string;isHome:boolean;initial:PreparationResponse;attendanceOpen:boolean;potluckOpen:boolean;saveError:string;
}) {
  const {pending}=useFormStatus();
  const [response,setResponse] = useState(initial);
  const items=responseItems(response);
  const changeItems=(next:PotluckItem[])=>setResponse(r=>({...r,category:next[0]?.category??'',item:next[0]?.item??'',items:next}));
  const playing = response.status === 'Playing';
  const editMenu = isHome && potluckOpen && playing;
  const editRounds = attendanceOpen && playing;
  const lockedMenuOnly = !attendanceOpen && editMenu;
  const validation = lockedMenuOnly ? validatePreparation({...response,singlesAvailable:true,doublesAvailable:true},true) : validatePreparation(response,isHome);
  return <>
    <input type="hidden" name="matchId" value={matchId}/>
    <input type="hidden" name="status" value={response.status}/>
    <input type="hidden" name="menuOnly" value={String(lockedMenuOnly)}/>
    <input type="hidden" name="singlesAvailable" value={String(response.singlesAvailable)}/>
    <input type="hidden" name="doublesAvailable" value={String(response.doublesAvailable)}/>
    <input type="hidden" name="category" value={response.category}/>
    <input type="hidden" name="item" value={response.item}/>
    <input type="hidden" name="items" value={JSON.stringify(items)}/>
    <h3>Are you playing?</h3>
    <div className={styles.attendance}>
      {(['Playing','NotPlaying'] as const).map(status=><button key={status} type="button" aria-pressed={response.status===status} disabled={!attendanceOpen||pending} data-status={status} onClick={()=>setResponse(r=>changePreparationAttendance(r,status))}>{status==='Playing'?'Yes':'No'}</button>)}
    </div>
    <fieldset disabled={!editRounds||pending}>
      <legend>Round availability</legend>
      <label><input type="checkbox" checked={response.singlesAvailable} disabled={response.singlesAvailable&&!response.doublesAvailable} onChange={e=>setResponse(r=>({...r,singlesAvailable:e.target.checked}))}/> Singles</label>
      <label><input type="checkbox" checked={response.doublesAvailable} disabled={response.doublesAvailable&&!response.singlesAvailable} onChange={e=>setResponse(r=>({...r,doublesAvailable:e.target.checked}))}/> Doubles</label>
      <small>{playing?'Select one or both rounds. At least one round must remain selected.':'Select Yes to choose your rounds.'}</small>
    </fieldset>
    {isHome ? <fieldset disabled={!editMenu||pending}>
      <legend>Matchday potluck</legend>
      <small>{playing?'List what you are bringing, or choose None.':'Select Yes to choose a contribution.'}</small>
      <div className={styles.categories}>
       <label><input type="radio" name="potluckMode" checked={response.category!==''&&response.category!=='none'} onChange={()=>changeItems(items.length?items:[blankPotluckItem()])}/>Bringing something</label>
       <label><input type="radio" name="potluckMode" checked={response.category==='none'} onChange={()=>setResponse(r=>({...r,category:'none',item:'',items:[]}))}/>None</label>
      </div>
      {response.category!=='none'&&response.category!==''?<PotluckItemFields items={items} onChange={next=>changeItems(next.length?next:[blankPotluckItem()])}/>:null}
    </fieldset> : null}
    {!attendanceOpen ? <small>Player attendance and round responses closed Friday at noon Eastern. {editMenu?'You can still update your potluck contribution.':''}</small> : null}
    {(attendanceOpen||editMenu)&&validation?<p className={styles.hint} role="status">{validation}</p>:null}
    {saveError&&!pending?<p className={styles.saveError} role="alert">{saveError}</p>:null}
    <button className={styles.save} type="submit" disabled={pending||(!attendanceOpen&&!editMenu)||Boolean(validation)} aria-busy={pending}>{pending?'Saving…':lockedMenuOnly?'Update potluck contribution':'Save Matchday response'}</button>
  </>;
}
