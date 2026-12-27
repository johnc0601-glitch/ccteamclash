'use client';
import {useState} from 'react';
import {PotluckMenu} from '@/components/matches/PotluckMenu';
import {PotluckManageForm} from '@/components/matches/PotluckManageForm';
import {blankPotluckItem} from '@/components/matches/PotluckItemFields';
import {PotluckGameItemFields,PotluckResponseButtons,POTLUCK_CATEGORY_ICONS as categoryIcons} from '@/components/matches/PotluckGameControls';
import {buildPotluckMenu} from '@/domain/match-roster/PotluckMenu';
import {parseItems,parseNeeds,validateItems,isFoodCategory,MAX_POTLUCK_ITEMS,type FoodCategory,type PotluckItem} from '@/domain/match-roster/PotluckInventory';
import type {PotluckContribution,PotluckParticipant} from '@/domain/match-roster/PotluckMenu';
import styles from './PotluckGame.module.css';

const matchId='dark-knights-potluck-demo';
const playerId='demo-you';
const matchDate='Sunday, January 3, 2027';
const initialParticipants:PotluckParticipant[]=[{playerId,playerName:'You (test player)',status:'Unconfirmed'},...Array.from({length:14},(_,i)=>({playerId:'demo-'+(i+1),playerName:'Demo player '+String(i+1).padStart(2,'0'),status:'Playing' as const}))];
const initialContributions:PotluckContribution[]=[
 {playerId:'demo-1',category:'main',item:'Pulled pork',quantity:'2 trays'},
 {playerId:'demo-1',category:'supplies',item:'Serving utensils',quantity:'2 sets'},
 {playerId:'demo-2',category:'main',item:'Hot dogs',quantity:'24'},
 {playerId:'demo-3',category:'side',item:'Baked beans',quantity:'1 tray'},
 {playerId:'demo-4',category:'side',item:'Coleslaw',quantity:'12 servings'},
 {playerId:'demo-5',category:'drink',item:'Bottled water',quantity:'24 bottles'},
 {playerId:'demo-6',category:'drink',item:'Sweet tea',quantity:'2 gallons'},
 {playerId:'demo-7',category:'dessert',item:'Cookies',quantity:'24'},
 {playerId:'demo-8',category:'supplies',item:'Paper plates',quantity:'40'},
 {playerId:'demo-9',category:'side',item:'Chips',quantity:'3 bags'},
 ...[10,11,12].map(i=>({playerId:'demo-'+i,category:'none' as const,item:''}))
];
const initialNeeds=['Ice','Hot dog buns','Napkins'];
const read=(data:FormData,name:string)=>String(data.get(name)??'');
function replaceContribution(all:PotluckContribution[],id:string,response:string,items:PotluckItem[]){
 const next=all.filter(c=>c.playerId!==id);
 if(response==='bringing')return [...next,...items.map(item=>({...item,playerId:id}))];
 if(response==='none')return [...next,{playerId:id,category:'none' as const,item:''}];
 return next;
}
function ownDraft(contributions:PotluckContribution[]){
 const own=contributions.filter(c=>c.playerId===playerId);
 return {response:own.some(c=>c.category==='none')?'none':own.length?'bringing':'',
  items:own.flatMap(c=>isFoodCategory(c.category)?[{category:c.category,item:c.item,quantity:c.quantity??''}]:[])};
}
function guessCategory(item:string):FoodCategory{
 if(/ice|water|tea|drink|soda/i.test(item))return 'drink';
 if(/napkin|plate|fork|utensil|cup|supply/i.test(item))return 'supplies';
 return 'side';
}
export function PotluckGame(){
 const [role,setRole]=useState<'player'|'captain'>('player');
 const [participants,setParticipants]=useState(initialParticipants);
 const [contributions,setContributions]=useState(initialContributions);
 const [needs,setNeeds]=useState(initialNeeds);
 const [draft,setDraft]=useState(()=>ownDraft(initialContributions));
 const [message,setMessage]=useState('');
 const [print,setPrint]=useState(false);
 const [resetKey,setResetKey]=useState(0);
 const menu=buildPotluckMenu(participants,contributions);
 const answered=menu.contributingCount+menu.none.length;
 const coverage=menu.groups.filter(g=>g.items.length>0).length;
 const own=contributions.filter(c=>c.playerId===playerId);
 const isAnswered=own.length>0;
 const isAttending=participants.some(p=>p.playerId===playerId&&p.status==='Playing');
 const menuProps={teamName:'Dark Knights',matchDate,participants,contributions,needs,awayAttending:16,matchId};
 const switchRole=(next:'player'|'captain')=>{if(next==='player'&&role==='captain')setDraft(ownDraft(contributions));setRole(next);setMessage('');};
 const saveManage=async (_prev:{error:string},form:FormData)=>{
  if(read(form,'kind')==='needs'){
   const next=parseNeeds(read(form,'needs'));if(!next)return {error:'Use up to 20 lines of 120 characters each.'};setNeeds(next);
  }else{
   const id=read(form,'playerId'),response=read(form,'response'),items=parseItems(read(form,'items'));
   if(!participants.some(p=>p.playerId===id&&p.status==='Playing')||!items||!['bringing','none','unanswered'].includes(response)||(response==='bringing')!==Boolean(items.length))return {error:'Select an attending player and valid items.'};
   setContributions(old=>replaceContribution(old,id,response,items));
  }
  setMessage('Test inventory updated.');return {error:''};
 };
 const reset=()=>{setParticipants(initialParticipants);setContributions(initialContributions);setNeeds(initialNeeds);setDraft(ownDraft(initialContributions));setResetKey(k=>k+1);setMessage('Sample inventory restored.');};
 const save=()=>{const items=draft.response==='bringing'?draft.items:[];if(draft.response!=='none'&&(!items.length||!validateItems(items)))return;setParticipants(old=>old.map(p=>p.playerId===playerId?{...p,status:'Playing'}:p));setContributions(old=>replaceContribution(old,playerId,draft.response,items));setMessage(isAttending?'Contribution saved. Team inventory updated.':'Contribution saved. Your attendance is confirmed.');};
 const neededSelected=(item:string)=>draft.response==='bringing'&&draft.items.some(entry=>entry.item.trim().toLowerCase()===item.trim().toLowerCase());
 const addNeeded=(item:string)=>{
  const selected=neededSelected(item);
  if(!selected&&draft.response==='bringing'&&draft.items.length>=MAX_POTLUCK_ITEMS)return;
  setDraft(old=>{
   const existing=old.response==='bringing'?old.items:[];
   const index=existing.findIndex(entry=>entry.item.trim().toLowerCase()===item.trim().toLowerCase());
   return {response:'bringing',items:index>=0?existing.filter((_,i)=>i!==index):[...existing.filter(entry=>entry.item.trim()),{category:guessCategory(item),item,quantity:''}]};
  });
  setMessage(selected?'Item removed from your draft.':'Item added to your draft. Save your contribution when ready.');
 };
 if(print)return <main className={styles.printPage} data-cc-classic-only="true"><button className={styles.returnButton} onClick={()=>setPrint(false)}>Back to inventory</button><PotluckMenu {...menuProps} canManage printable/></main>;
 return <main className={styles.page} data-cc-classic-only="true">
  <header className={styles.hero}>
   <div className={styles.heroLine}>
    <div className={styles.crest}><img src="https://iwyssbrekhwkjnlagxzc.supabase.co/storage/v1/object/public/team-logos/teams/dark-knights/logo.jpg" alt="Dark Knights"/></div>
    <div><p className={styles.kicker}>Round 4 · Home match</p><h1>Team Potluck</h1><p className={styles.matchup}>Riptide @ Dark Knights</p><p className={styles.date}>January 3 · Castle Hayne Park</p></div>
   </div>
   <span className={styles.test}>Interactive test · Fictional data</span>
  </header>
  <div className={styles.toolbar}>
   <div className={styles.roles} aria-label="Test as"><button type="button" data-view="player" aria-pressed={role==='player'} onClick={()=>switchRole('player')}><span aria-hidden="true">{role==='player'?'✓':'○'}</span> Player view</button><button type="button" data-view="captain" aria-pressed={role==='captain'} onClick={()=>switchRole('captain')}><span aria-hidden="true">{role==='captain'?'✓':'○'}</span> Captain view</button></div>
   <button className={styles.reset} onClick={reset}>Reset demo</button>
  </div>
  <section className={styles.hud} aria-label="Team preparation progress">
   <div className={styles.progressCard}>
    <div className={styles.progressHeading}><div><p>TEAM RESPONSE</p><strong>{answered}<small> / {menu.attendingCount}</small></strong></div><span className={styles.percent}>{Math.round(answered/menu.attendingCount*100)}%</span></div>
    <div className={styles.progressTrack} aria-label={answered+' of '+menu.attendingCount+' responded'}><span style={{width:menu.contributingCount/menu.attendingCount*100+'%'}}/><span style={{width:menu.none.length/menu.attendingCount*100+'%'}}/></div>
    <div className={styles.metrics}><span><i/>{menu.contributingCount} bringing</span><span><i/>{menu.none.length} none</span><span><i/>{menu.unanswered.length} awaiting</span></div>
   </div>
   <div className={styles.hudStat}><span>EXPECTED PLAYERS</span><strong>{menu.attendingCount+16}</strong><small>{menu.attendingCount} home · 16 away (sample)</small></div>
   <div className={styles.hudStat}><span>INVENTORY</span><strong>{menu.itemCount}</strong><small>{coverage} of 5 categories represented</small></div>
  </section>
  {message?<p className={styles.status} role="status">{message}</p>:null}
  <div className={styles.columns}>
   <div className={styles.actionColumn}>
    {role==='player'?<section className={styles.panel}>
     <div className={styles.sectionHeading}><div><p className={styles.kicker}>Your contribution</p><h2>{isAnswered?'Edit your items':'Choose your items'}</h2></div><span className={isAnswered?styles.complete:styles.waiting}>{isAnswered?'Answered':'Not answered'}</span></div>
     {isAttending?<div className={styles.attendance}><span>✓</span> Attending · Yes</div>:<p className={styles.subtle}>Saving your response also confirms your Matchday attendance.</p>}
     <form className={styles.form} onSubmit={e=>{e.preventDefault();save();}}>
      <PotluckResponseButtons value={draft.response} onChange={response=>setDraft(old=>({response,items:response==='bringing'&&!old.items.length?[blankPotluckItem()]:old.items}))}/>
      {draft.response==='bringing'?<PotluckGameItemFields items={draft.items} onChange={items=>setDraft(old=>({...old,items}))}/>:null}
      <button type="submit" className={styles.primary} disabled={!(draft.response==='none'||draft.response==='bringing'&&draft.items.length>0&&validateItems(draft.items))}>Save contribution</button>
     </form>
     <p className={styles.subtle}>Amounts may be left blank. Edit food contributions even after attendance closes.</p>
    </section>:<section className={styles.panel}><div className={styles.sectionHeading}><h2>Captain tools</h2></div><PotluckManageForm key={resetKey} {...menuProps} action={saveManage} gameStyle/><button className={styles.primary} onClick={()=>setPrint(true)}>Preview printable inventory</button><p className={styles.subtle}>Captain food edits do not confirm other players’ attendance or change official roster selections.</p></section>}
    <section className={styles.panel}>
     <div className={styles.sectionHeading}><div><p className={styles.kicker}>Team requests</p><h2>Still needed</h2></div><span className={styles.counter}>{needs.length}</span></div>
     {needs.length?<div className={styles.needs}>{needs.map((need,i)=><div key={i} className={styles.need}><span className={styles.needIcon}>{categoryIcons[guessCategory(need)]}</span><strong>{need}</strong>{role==='player'?<button type="button" aria-pressed={neededSelected(need)} aria-label={neededSelected(need)?'Remove '+need+' from draft':'Add '+need+' to draft'} disabled={!neededSelected(need)&&draft.response==='bringing'&&draft.items.length>=MAX_POTLUCK_ITEMS} onClick={()=>addNeeded(need)}>{neededSelected(need)?'✓ Added':'+ Add'}</button>:null}</div>)}</div>:<p className={styles.muted}>No items currently requested.</p>}
     <p className={styles.subtle}>{role==='player'?'Add a needed item or bring anything else.':'The captain maintains this list.'}</p>
    </section>
   </div>
   <section className={styles.inventory} aria-label="Shared team inventory">
    <div className={styles.sectionHeading}><div><p className={styles.kicker}>Shared inventory</p><h2>What we’re bringing</h2></div><span className={styles.counter}>{menu.itemCount}</span></div>
    <div className={styles.inventoryGrid}>
     {menu.groups.map(group=><section key={group.value} className={styles.slot} data-category={group.value}><div className={styles.slotHead}><span className={styles.slotIcon}>{categoryIcons[group.value as FoodCategory]}</span><h3>{group.label}</h3><span className={styles.slotCount}>{group.items.length}</span></div>
      {group.items.length?<ul>{group.items.map((item,i)=><li key={item.playerId+'-'+i}><div className={styles.itemMain}><strong>{item.item}</strong>{item.quantity?<span className={styles.amount}>{item.quantity}</span>:null}</div><small>{item.playerName}</small></li>)}</ul>:<p className={styles.empty}>No items pledged yet</p>}
     </section>)}
    </div>
    {role==='captain'?<div className={styles.followup}><h3>Follow up</h3><div><strong>None ({menu.none.length})</strong><p>{menu.none.map(p=>p.playerName).join(', ')||'None recorded'}</p></div><div><strong>Awaiting response ({menu.unanswered.length})</strong><p>{menu.unanswered.map(p=>p.playerName).join(', ')||'All answered'}</p></div></div>:null}
    <p className={styles.subtle}>Menu quantities are optional. Counts show pledged items and responses, not guaranteed meal servings.</p>
   </section>
  </div>
  <p className={styles.footer}>Test only. All names, commitments and attendance totals are fictional. Refresh or reset to restore the demo; no league data is changed.</p>
 </main>;
}
