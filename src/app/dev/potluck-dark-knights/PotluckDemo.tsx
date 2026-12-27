'use client';
import {useState} from 'react';
import {PotluckMenu} from '@/components/matches/PotluckMenu';
import {PotluckItemFields,blankPotluckItem} from '@/components/matches/PotluckItemFields';
import {parseItems,parseNeeds,validateItems,isFoodCategory,type PotluckItem} from '@/domain/match-roster/PotluckInventory';
import type {PotluckContribution,PotluckParticipant} from '@/domain/match-roster/PotluckMenu';
import styles from './PotluckDemo.module.css';

const matchId='dark-knights-potluck-demo';
const playerId='demo-you';
const matchDate='Sunday, January 3, 2027';
const participants:PotluckParticipant[]=[{playerId,playerName:'You (test player)',status:'Playing'},...Array.from({length:14},(_,i)=>({playerId:'demo-'+(i+1),playerName:'Demo player '+String(i+1).padStart(2,'0'),status:'Playing' as const}))];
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
export function PotluckDemo(){
 const [role,setRole]=useState<'player'|'captain'>('player');
 const [contributions,setContributions]=useState(initialContributions);
 const [needs,setNeeds]=useState(initialNeeds);
 const [message,setMessage]=useState('');
 const [print,setPrint]=useState(false);
 const [resetKey,setResetKey]=useState(0);
 const own=contributions.filter(c=>c.playerId===playerId);
 const saveManage=async (_prev:{error:string},form:FormData)=>{
  if(read(form,'kind')==='needs'){
   const next=parseNeeds(read(form,'needs'));
   if(!next)return {error:'Use up to 20 lines of 120 characters each.'};
   setNeeds(next);
  }else{
   const id=read(form,'playerId'),response=read(form,'response'),items=parseItems(read(form,'items'));
   if(!participants.some(p=>p.playerId===id)||!items||!['bringing','none','unanswered'].includes(response)||(response==='bringing')!==Boolean(items.length))return {error:'Select an attending player and valid items.'};
   setContributions(old=>replaceContribution(old,id,response,items));
  }
  setMessage('Test inventory updated.');return {error:''};
 };
 const reset=()=>{setContributions(initialContributions);setNeeds(initialNeeds);setMessage('Sample inventory restored.');setResetKey(k=>k+1);};
 const menuProps={teamName:'Dark Knights',matchDate,participants,contributions,needs,awayAttending:16,matchId};
 if(print)return <main className={styles.printPage} data-cc-classic-only="true"><button className={styles.returnButton} onClick={()=>setPrint(false)}>Back to test page</button><PotluckMenu {...menuProps} canManage printable/></main>;
 return <main className={styles.page} data-cc-classic-only="true">
  <header className={styles.hero}>
   <span className={styles.test}>Interactive test · Sample data only</span>
   <h1>Dark Knights Potluck</h1>
   <p>Riptide @ Dark Knights</p><p className={styles.date}>{matchDate} · Castle Hayne Park</p>
  </header>
  <div className={styles.toolbar}>
   <div className={styles.roles} aria-label="Test as">
    <button aria-pressed={role==='player'} onClick={()=>{setRole('player');setMessage('')}}>Player view</button>
    <button aria-pressed={role==='captain'} onClick={()=>{setRole('captain');setMessage('')}}>Captain view</button>
   </div>
   <button className={styles.reset} onClick={reset}>Reset sample data</button>
  </div>
  {message?<p className={styles.status} role="status">{message}</p>:null}
  <div className={styles.content}>
   {role==='player'?<MyContribution key={resetKey+JSON.stringify(own)} contributions={own} onSave={(response,items)=>{setContributions(old=>replaceContribution(old,playerId,response,items));setMessage('Your test contribution was saved. The menu is updated.');}}/>:<section className={styles.card}><h2>Captain tools</h2><p>Use the menu to manage player contributions and items still needed. No player attendance or rosters can be changed here.</p><button className={styles.primary} onClick={()=>setPrint(true)}>Preview printable menu</button></section>}
   <PotluckMenu key={resetKey} {...menuProps} canManage={role==='captain'} manageAction={role==='captain'?saveManage:undefined}/>
  </div>
  <p className={styles.footer}>All names, commitments and attendance totals are fictional. Changes exist only on this page until you refresh; nothing is sent to the league database.</p>
 </main>;
}
function MyContribution({contributions,onSave}:{contributions:PotluckContribution[];onSave:(response:string,items:PotluckItem[])=>void}){
 const [response,setResponse]=useState(contributions.some(c=>c.category==='none')?'none':contributions.length?'bringing':'');
 const [items,setItems]=useState<PotluckItem[]>(contributions.flatMap(c=>isFoodCategory(c.category)?[{category:c.category,item:c.item,quantity:c.quantity??''}]:[]));
 const valid=response==='none'||response==='bringing'&&items.length>0&&validateItems(items);
 return <section className={styles.card}>
  <h2>My contribution</h2><div className={styles.attendance}><strong>Attending: Yes</strong><span>Already confirmed in the attendance system</span></div>
  <form className={styles.form} onSubmit={e=>{e.preventDefault();if(valid)onSave(response,response==='bringing'?items:[]);}}>
    <fieldset><legend>What are you bringing?</legend>
     <label className={styles.choice}><input type="radio" name="contribution" checked={response==='bringing'} onChange={()=>{setResponse('bringing');if(!items.length)setItems([blankPotluckItem()]);}}/> Bringing something</label>
     <label className={styles.choice}><input type="radio" name="contribution" checked={response==='none'} onChange={()=>setResponse('none')}/> None</label>
    </fieldset>
    {response==='bringing'?<PotluckItemFields items={items} onChange={setItems}/>:null}
    <button className={styles.primary} type="submit" disabled={!valid}>Save contribution</button>
  </form>
  <p className={styles.hint}>You can edit this after the Friday attendance deadline.</p>
 </section>;
}
