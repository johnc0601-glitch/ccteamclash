'use client';
import {useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import type {StandalonePotluck} from '@/services/matches/StandalonePotluckStore';
import {saveStandalonePotluck} from './actions';
import {PotluckMenu} from '@/components/matches/PotluckMenu';
import {PotluckManageForm} from '@/components/matches/PotluckManageForm';
import {blankPotluckItem} from '@/components/matches/PotluckItemFields';
import {buildPotluckMenu} from '@/domain/match-roster/PotluckMenu';
import {validateItems,FOOD_CATEGORIES,MAX_POTLUCK_ITEMS,type FoodCategory} from '@/domain/match-roster/PotluckInventory';
import styles from './PotluckGame.module.css';

const categoryIcons:Record<FoodCategory,string>={main:'🍖',side:'🥗',drink:'🥤',dessert:'🍪',supplies:'🍽️'};
function ownDraft(data:StandalonePotluck){
 const own=data.personal;
 return {response:own?.category==='none'?'none':own?.items.length?'bringing':'',items:own?.items??[]};
}
function guessCategory(item:string):FoodCategory{
 if(/ice|water|tea|drink|soda/i.test(item))return 'drink';
 if(/napkin|plate|fork|utensil|cup|supply/i.test(item))return 'supplies';
 return 'side';
}
export function StandalonePotluckGame({matchId,data}:{matchId:string;data:StandalonePotluck}){
 const router=useRouter();
 const {playerId,participants,contributions,needs,homeAttending,awayAttending,canManage}=data;
 const isAttending=data.personal?.status==='Playing'&&Boolean(playerId);
 const matchDate=new Date(data.date+'T12:00:00Z').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'});
 const matchHref='/matches/'+encodeURIComponent(matchId);
 const [role,setRole]=useState<'player'|'captain'>(canManage&&!playerId?'captain':'player');
 const [draft,setDraft]=useState(()=>ownDraft(data));
 const [message,setMessage]=useState('');
 const [pending,setPending]=useState(false);
 const [print,setPrint]=useState(false);
 const menu=buildPotluckMenu(participants,contributions);
 const answered=menu.contributingCount+menu.none.length;
 const coverage=menu.groups.filter(g=>g.items.length>0).length;
 const denominator=menu.attendingCount||1;
 const isAnswered=Boolean(data.personal?.category);
 const menuProps={teamName:data.teamName,matchDate,participants,contributions,needs,homeAttending,awayAttending,matchId};
 const switchRole=(next:'player'|'captain')=>{if(next==='player'&&role==='captain')setDraft(ownDraft(data));setRole(next);setMessage('');};
 const saveManage=async (prev:{error:string},form:FormData)=>{
  const result=await saveStandalonePotluck(prev,form);
  if(!result.error){setMessage('Team inventory updated.');router.refresh();}
  return result;
 };
 const save=async ()=>{
  const items=draft.response==='bringing'?draft.items:[];
  if(!isAttending||!playerId||pending||draft.response!=='none'&&(!items.length||!validateItems(items)))return;
  const form=new FormData();
  for(const [key,value] of Object.entries({matchId,kind:'contribution',playerId,response:draft.response,items:JSON.stringify(items)}))form.set(key,value);
  setPending(true);
  try{const result=await saveStandalonePotluck({error:''},form);setMessage(result.error||'Contribution saved. Team inventory updated.');if(!result.error)router.refresh();}
  catch{setMessage('Unable to save. Please try again.');}
  finally{setPending(false);}
 };
 const addNeeded=(item:string)=>{
  if(draft.items.length>=MAX_POTLUCK_ITEMS)return;
  setDraft(old=>({response:'bringing',items:[...(old.response==='bringing'?old.items.filter(i=>i.item.trim()):[]),{category:guessCategory(item),item,quantity:''}]}));
  setMessage('Item added to your draft. Save your contribution when ready.');
 };
 if(print&&canManage)return <main className={styles.printPage} data-cc-classic-only="true"><button className={styles.returnButton} onClick={()=>setPrint(false)}>Back to inventory</button><PotluckMenu {...menuProps} canManage printable/></main>;
 return <main className={styles.page} data-cc-classic-only="true">
  <header className={styles.hero}>
   <div className={styles.heroLine}>
    <div className={styles.crest}><img src={'/themes/clash86/teams/'+data.homeTeamId+'.webp'} alt={data.teamName}/></div>
    <div><p className={styles.kicker}>Round {data.round} · Home match</p><h1>Team Potluck</h1><p className={styles.matchup}>{data.awayName} @ {data.teamName}</p><p className={styles.date}>{matchDate} · {data.course}</p></div>
   </div>
   <Link className={styles.returnButton} href={matchHref}>Back to Matchday</Link>
  </header>
  {canManage&&playerId?<div className={styles.toolbar}><div className={styles.roles} aria-label="Potluck view"><button aria-pressed={role==='player'} onClick={()=>switchRole('player')}>Player view</button><button aria-pressed={role==='captain'} onClick={()=>switchRole('captain')}>Captain view</button></div></div>:null}
  <section className={styles.hud} aria-label="Team preparation progress">
   <div className={styles.progressCard}>
    <div className={styles.progressHeading}><div><p>TEAM RESPONSE</p><strong>{answered}<small> / {menu.attendingCount}</small></strong></div><span className={styles.percent}>{Math.round(answered/denominator*100)}%</span></div>
    <div className={styles.progressTrack} aria-label={answered+' of '+menu.attendingCount+' responded'}><span style={{width:menu.contributingCount/denominator*100+'%'}}/><span style={{width:menu.none.length/denominator*100+'%'}}/></div>
    <div className={styles.metrics}><span><i/>{menu.contributingCount} bringing</span><span><i/>{menu.none.length} none</span><span><i/>{menu.unanswered.length} awaiting</span></div>
   </div>
   <div className={styles.hudStat}><span>CONFIRMED PLAYERS</span><strong>{homeAttending+awayAttending}</strong><small>{homeAttending} home · {awayAttending} away</small></div>
   <div className={styles.hudStat}><span>INVENTORY</span><strong>{menu.itemCount}</strong><small>{coverage} of 5 categories represented</small></div>
  </section>
  {message?<p className={styles.status} role="status">{message}</p>:null}
  <div className={styles.columns}>
   <div className={styles.actionColumn}>
    <section className={styles.panel}>
     <div className={styles.sectionHeading}><div><p className={styles.kicker}>Team requests</p><h2>Still needed</h2></div><span className={styles.counter}>{needs.length}</span></div>
     {needs.length?<div className={styles.needs}>{needs.map((need,i)=><div key={i} className={styles.need}><span className={styles.needIcon}>{categoryIcons[guessCategory(need)]}</span><strong>{need}</strong>{role==='player'&&isAttending?<button type="button" disabled={draft.items.length>=MAX_POTLUCK_ITEMS} onClick={()=>addNeeded(need)}>+ Add</button>:null}</div>)}</div>:<p className={styles.muted}>No items currently requested.</p>}
     <p className={styles.subtle}>{role==='player'&&isAttending?'Add a needed item or bring anything else.':'The captain maintains this list.'}</p>
    </section>
    {role==='player'&&isAttending?<section className={styles.panel}>
     <div className={styles.sectionHeading}><div><p className={styles.kicker}>Your contribution</p><h2>{isAnswered?'Edit your items':'Choose your items'}</h2></div><span className={isAnswered?styles.complete:styles.waiting}>{isAnswered?'Answered':'Not answered'}</span></div>
     <div className={styles.attendance}><span>✓</span> Attending · Yes</div>
     <form className={styles.form} onSubmit={e=>{e.preventDefault();void save();}}>
      <fieldset disabled={pending} style={{border:0,padding:0,margin:0,minWidth:0,display:'grid',gap:12}}>
      <div className={styles.choices} role="group" aria-label="Contribution response"><button type="button" aria-pressed={draft.response==='bringing'} onClick={()=>setDraft(old=>({response:'bringing',items:old.items.length?old.items:[blankPotluckItem()]}))}>🎒 Bringing items</button><button type="button" aria-pressed={draft.response==='none'} onClick={()=>setDraft(old=>({...old,response:'none'}))}>None</button></div>
      {draft.response==='bringing'?<div className={styles.editItems}>{draft.items.map((item,i)=><div key={i} className={styles.editCard}>
       <div className={styles.editHeading}><span>{categoryIcons[item.category]}</span><strong>Item {i+1}</strong><button aria-label={'Remove item '+(i+1)} type="button" onClick={()=>setDraft(old=>({...old,items:old.items.filter((_,index)=>index!==i)}))}>Remove</button></div>
       <label>Category<select value={item.category} onChange={e=>{const category=e.target.value as FoodCategory;setDraft(old=>({...old,items:old.items.map((it,index)=>index===i?{...it,category}:it)}));}}>{FOOD_CATEGORIES.map(c=><option value={c.value} key={c.value}>{c.label}</option>)}</select></label>
       <label>Item<input required maxLength={120} placeholder="e.g. Hot dogs" value={item.item} onChange={e=>{const value=e.target.value;setDraft(old=>({...old,items:old.items.map((it,index)=>index===i?{...it,item:value}:it)}));}}/></label>
       <label>Amount <span className={styles.optional}>(optional)</span><input maxLength={80} placeholder="e.g. 2 trays or 24" value={item.quantity} onChange={e=>{const value=e.target.value;setDraft(old=>({...old,items:old.items.map((it,index)=>index===i?{...it,quantity:value}:it)}));}}/></label>
      </div>)}<button type="button" className={styles.addItem} disabled={draft.items.length>=MAX_POTLUCK_ITEMS} onClick={()=>setDraft(old=>({...old,items:[...old.items,blankPotluckItem()]}))}>+ Add another item</button></div>:null}
      <button type="submit" className={styles.primary} disabled={pending||!(draft.response==='none'||draft.response==='bringing'&&draft.items.length>0&&validateItems(draft.items))}>{pending?'Saving…':'Save contribution'}</button>
      </fieldset>
     </form>
     <p className={styles.subtle}>Amounts may be left blank. Edit food contributions even after attendance closes.</p>
    </section>:role==='captain'&&canManage?<section className={styles.panel}><div className={styles.sectionHeading}><h2>Captain tools</h2></div><PotluckManageForm key={JSON.stringify(needs)} {...menuProps} action={saveManage}/><button className={styles.primary} onClick={()=>setPrint(true)}>Preview printable inventory</button><p className={styles.subtle}>Food only — attendance and official rosters remain unchanged.</p></section>:<section className={styles.panel}><h2>Your contribution</h2><p>Mark your Matchday attendance Yes before adding a potluck contribution.</p><Link href={matchHref}>Open Matchday attendance</Link></section>}
   </div>
   <section className={styles.inventory} aria-label="Shared team inventory">
    <div className={styles.sectionHeading}><div><p className={styles.kicker}>Shared inventory</p><h2>What we’re bringing</h2></div><span className={styles.counter}>{menu.itemCount}</span></div>
    <div className={styles.inventoryGrid}>
     {menu.groups.map(group=><section key={group.value} className={styles.slot} data-category={group.value}><div className={styles.slotHead}><span className={styles.slotIcon}>{categoryIcons[group.value as FoodCategory]}</span><h3>{group.label}</h3><span className={styles.slotCount}>{group.items.length}</span></div>
      {group.items.length?<ul>{group.items.map((item,i)=><li key={item.playerId+'-'+i}><div className={styles.itemMain}><strong>{item.item}</strong>{item.quantity?<span className={styles.amount}>{item.quantity}</span>:null}</div><small>{item.playerName}</small></li>)}</ul>:<p className={styles.empty}>No items pledged yet</p>}
     </section>)}
    </div>
    {role==='captain'&&canManage?<div className={styles.followup}><h3>Follow up</h3><div><strong>None ({menu.none.length})</strong><p>{menu.none.map(p=>p.playerName).join(', ')||'None recorded'}</p></div><div><strong>Awaiting response ({menu.unanswered.length})</strong><p>{menu.unanswered.map(p=>p.playerName).join(', ')||'All answered'}</p></div></div>:null}
    <p className={styles.subtle}>Menu quantities are optional. Counts show pledged items and responses, not guaranteed meal servings.</p>
   </section>
  </div>
  <p className={styles.footer}>Food planning only. Your attendance and official roster are managed separately.</p>
 </main>;
}
