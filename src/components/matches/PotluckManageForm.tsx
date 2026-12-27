'use client';
import {useActionState,useState} from 'react';
import {useFormStatus} from 'react-dom';
import type {PotluckParticipant,PotluckContribution} from '@/domain/match-roster/PotluckMenu';
import {isFoodCategory,validateItems,type PotluckItem} from '@/domain/match-roster/PotluckInventory';
import {PotluckItemFields,blankPotluckItem} from './PotluckItemFields';
import {PotluckGameItemFields,PotluckResponseButtons} from './PotluckGameControls';
import styles from './PotluckMenu.module.css';
type Action=(previous:{error:string},form:FormData)=>Promise<{error:string}>;
function SaveButton({disabled=false}:{disabled?:boolean}){const {pending}=useFormStatus();return <button type="submit" disabled={pending||disabled}>{pending?'Saving…':'Save'}</button>;}
export function PotluckManageForm({matchId,participants,contributions,needs,action,gameStyle=false}:{matchId:string;participants:PotluckParticipant[];contributions:PotluckContribution[];needs:string[];action:Action;gameStyle?:boolean}){
 const [chosen,setChosen]=useState('');
 const [needState,needAction]=useActionState(action,{error:''});
 const player=participants.find(p=>p.playerId===chosen);
 return <div className={styles.manage} data-game={gameStyle||undefined}>
  <details><summary>Manage player contributions</summary>
   <label>Attending player<select value={chosen} onChange={e=>setChosen(e.target.value)}><option value="">Select player</option>{participants.filter(p=>p.status==='Playing').map(p=><option key={p.playerId} value={p.playerId}>{p.playerName}</option>)}</select></label>
   {player?<ContributionForm key={player.playerId+JSON.stringify(contributions)} player={player} contributions={contributions} matchId={matchId} action={action} gameStyle={gameStyle}/>:null}
  </details>
  <details><summary>Edit items still needed</summary>
   <form action={needAction}>
    <input type="hidden" name="kind" value="needs"/><input type="hidden" name="matchId" value={matchId}/>
    <label>One item per line<textarea name="needs" defaultValue={needs.join('\n')} rows={4} placeholder="e.g. Ice, napkins, 24 rolls"/></label>
    {needState.error?<p role="alert">{needState.error}</p>:null}<SaveButton/>
   </form>
  </details>
 </div>;
}
function ContributionForm({player,contributions,matchId,action,gameStyle}:{player:PotluckParticipant;contributions:PotluckContribution[];matchId:string;action:Action;gameStyle:boolean}){
 const own=contributions.filter(c=>c.playerId===player.playerId);
 const [response,setResponse]=useState(own.some(c=>c.category!=='none')?'bringing':own.some(c=>c.category==='none')?'none':'unanswered');
 const [items,setItems]=useState<PotluckItem[]>(own.flatMap(c=>isFoodCategory(c.category)?[{category:c.category,item:c.item,quantity:c.quantity??''}]:[]));
 const [state,submit]=useActionState(action,{error:''});
 const chooseResponse=(value:string)=>{setResponse(value);if(value==='bringing'&&!items.length)setItems([blankPotluckItem()]);};
 return <form action={submit}>
  <input type="hidden" name="matchId" value={matchId}/><input type="hidden" name="kind" value="contribution"/><input type="hidden" name="playerId" value={player.playerId}/><input type="hidden" name="items" value={JSON.stringify(response==='bringing'?items:[])}/>
  {gameStyle?<><input type="hidden" name="response" value={response}/><PotluckResponseButtons value={response} onChange={chooseResponse} allowUnanswered/></>:<label>Response<select name="response" value={response} onChange={e=>chooseResponse(e.target.value)}><option value="unanswered">Unanswered</option><option value="none">None</option><option value="bringing">Bringing something</option></select></label>}
  {response==='bringing'?(gameStyle?<PotluckGameItemFields items={items} onChange={setItems}/>:<PotluckItemFields items={items} onChange={setItems}/>):null}
  {state.error?<p role="alert">{state.error}</p>:null}<SaveButton disabled={response==='bringing'&&(!items.length||!validateItems(items))}/>
 </form>
}
