'use client';
import {useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import type {StandalonePotluck} from '@/services/matches/StandalonePotluckStore';
import {saveStandalonePotluck} from './actions';
import {PotluckMenu} from '@/components/matches/PotluckMenu';
import {PotluckManageForm} from '@/components/matches/PotluckManageForm';
import {blankPotluckItem} from '@/components/matches/PotluckItemFields';
import {PotluckGameItemFields,PotluckResponseButtons,POTLUCK_CATEGORY_ICONS as categoryIcons} from '@/components/matches/PotluckGameControls';
import {accountSignInHref,potluckSharePath} from '@/domain/match-roster/PotluckLink';
import {buildPotluckMenu} from '@/domain/match-roster/PotluckMenu';
import {validateItems,MAX_POTLUCK_ITEMS,type FoodCategory} from '@/domain/match-roster/PotluckInventory';
import styles from './PotluckGame.module.css';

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
 const canContribute=!data.readOnly&&Boolean(playerId)&&(isAttending||data.attendanceOpen);
 const matchDate=data.date?new Date(data.date+'T12:00:00Z').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'}):'Date TBD';
 const shareHref=potluckSharePath(matchId,data.publicSlug);
 const matchHref=shareHref.replace(/\/potluck$/,'');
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
  if(data.readOnly)return {error:'This inventory is read-only.'};
  const result=await saveStandalonePotluck(prev,form);
  if(!result.error){setMessage('Team inventory updated.');router.refresh();}
  return result;
 };
 const save=async ()=>{
  const items=draft.response==='bringing'?draft.items:[];
  if(!canContribute||!playerId||pending||draft.response!=='none'&&(!items.length||!validateItems(items)))return;
  const form=new FormData();
  for(const [key,value] of Object.entries({matchId,kind:'contribution',playerId,response:draft.response,items:JSON.stringify(items)}))form.set(key,value);
  setPending(true);
  try{const result=await saveStandalonePotluck({error:''},form);setMessage(result.error||(isAttending?'Contribution saved. Team inventory updated.':'Contribution saved. Your attendance is confirmed.'));if(!result.error)router.refresh();}
  catch{setMessage('Unable to save. Please try again.');}
  finally{setPending(false);}
 };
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
 if(print&&canManage)return <main className={styles.printPage} data-cc-classic-only="true"><button className={styles.returnButton} onClick={()=>setPrint(false)}>Back to inventory</button><PotluckMenu {...menuProps} canManage printable/></main>;
 return <main className={styles.page} data-cc-classic-only="true">
  <header className={styles.hero}>
   <div className={styles.heroLine}>
    <div className={styles.crest}>{data.homeLogo?<img src={data.homeLogo} alt={data.teamName}/>:<span aria-label={data.teamName}>{data.teamName.split(/\s+/).map(word=>word[0]).join('').slice(0,3)}</span>}</div>
    <div><p className={styles.kicker}>Round {data.round} · Home match</p><h1>Team Potluck</h1><p className={styles.matchup}>{data.awayName} @ {data.teamName}</p><p className={styles.date}>{matchDate}{data.course?' · '+data.course:''}</p></div>
   </div>
   <Link className={styles.returnButton} href={matchHref}>Back to Matchday</Link>
  </header>
  {canManage&&playerId?<div className={styles.toolbar}><div className={styles.roles} aria-label="Potluck view"><button type="button" data-view="player" aria-pressed={role==='player'} onClick={()=>switchRole('player')}><span aria-hidden="true">{role==='player'?'✓':'○'}</span> Player view</button><button type="button" data-view="captain" aria-pressed={role==='captain'} onClick={()=>switchRole('captain')}><span aria-hidden="true">{role==='captain'?'✓':'○'}</span> Captain view</button></div></div>:null}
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
  {message==='Sign in again to save your potluck.'?<Link className={styles.returnButton} href={accountSignInHref(shareHref)}>Sign in and return to potluck</Link>:null}
  <div className={styles.columns}>
   <div className={styles.actionColumn}>
    {data.readOnly?<section className={styles.panel}><h2>Read-only inventory</h2><p>{data.date?'This match is complete. Contributions are closed.':'A new match date has not been confirmed. Contributions are paused.'}</p>{canManage?<button className={styles.primary} onClick={()=>setPrint(true)}>Preview printable inventory</button>:null}</section>:role==='player'&&canContribute?<section className={styles.panel}>
     <div className={styles.sectionHeading}><div><p className={styles.kicker}>Your contribution</p><h2>{isAnswered?'Edit your items':'Choose your items'}</h2></div><span className={isAnswered?styles.complete:styles.waiting}>{isAnswered?'Answered':'Not answered'}</span></div>
     {isAttending?<div className={styles.attendance}><span>✓</span> Attending · Yes</div>:<p className={styles.subtle}>Saving your response also confirms your Matchday attendance.</p>}
     <form className={styles.form} onSubmit={e=>{e.preventDefault();void save();}}>
      <fieldset disabled={pending} style={{border:0,padding:0,margin:0,minWidth:0,display:'grid',gap:12}}>
      <PotluckResponseButtons value={draft.response} onChange={response=>setDraft(old=>({response,items:response==='bringing'&&!old.items.length?[blankPotluckItem()]:old.items}))}/>
      {draft.response==='bringing'?<PotluckGameItemFields items={draft.items} onChange={items=>setDraft(old=>({...old,items}))}/>:null}
      <button type="submit" className={styles.primary} disabled={pending||!(draft.response==='none'||draft.response==='bringing'&&draft.items.length>0&&validateItems(draft.items))}>{pending?'Saving…':'Save contribution'}</button>
      </fieldset>
     </form>
     <p className={styles.subtle}>Amounts may be left blank. Edit food contributions even after attendance closes.</p>
    </section>:role==='captain'&&canManage?<section className={styles.panel}><div className={styles.sectionHeading}><h2>Captain tools</h2></div><PotluckManageForm key={JSON.stringify(needs)} {...menuProps} action={saveManage} gameStyle/><button className={styles.primary} onClick={()=>setPrint(true)}>Preview printable inventory</button><p className={styles.subtle}>Captain food edits do not confirm other players’ attendance or change official roster selections.</p></section>:<section className={styles.panel}><h2>Your contribution</h2><p>Player attendance is closed. Contact your captain if you need to confirm attendance.</p><Link className={styles.attendanceLink} href={matchHref}>Open Matchday attendance</Link></section>}
    <section className={styles.panel}>
     <div className={styles.sectionHeading}><div><p className={styles.kicker}>Team requests</p><h2>{data.readOnly?'Recorded requests':'Still needed'}</h2></div><span className={styles.counter}>{needs.length}</span></div>
     {needs.length?<div className={styles.needs}>{needs.map((need,i)=><div key={i} className={styles.need}><span className={styles.needIcon}>{categoryIcons[guessCategory(need)]}</span><strong>{need}</strong>{role==='player'&&canContribute?<button type="button" aria-pressed={neededSelected(need)} aria-label={neededSelected(need)?'Remove '+need+' from draft':'Add '+need+' to draft'} disabled={!neededSelected(need)&&draft.response==='bringing'&&draft.items.length>=MAX_POTLUCK_ITEMS} onClick={()=>addNeeded(need)}>{neededSelected(need)?'✓ Added':'+ Add'}</button>:null}</div>)}</div>:<p className={styles.muted}>No items currently requested.</p>}
     {!data.readOnly?<p className={styles.subtle}>{role==='player'&&canContribute?'Add a needed item or bring anything else.':'The captain maintains this list.'}</p>:null}
    </section>
   </div>
   <section className={styles.inventory} aria-label="Shared team inventory">
    <div className={styles.sectionHeading}><div><p className={styles.kicker}>Shared inventory</p><h2>{data.readOnly?'Recorded contributions':'What we’re bringing'}</h2></div><span className={styles.counter}>{menu.itemCount}</span></div>
    <div className={styles.inventoryGrid}>
     {menu.groups.map(group=><section key={group.value} className={styles.slot} data-category={group.value}><div className={styles.slotHead}><span className={styles.slotIcon}>{categoryIcons[group.value as FoodCategory]}</span><h3>{group.label}</h3><span className={styles.slotCount}>{group.items.length}</span></div>
      {group.items.length?<ul>{group.items.map((item,i)=><li key={item.playerId+'-'+i}><div className={styles.itemMain}><strong>{item.item}</strong>{item.quantity?<span className={styles.amount}>{item.quantity}</span>:null}</div><small>{item.playerName}</small></li>)}</ul>:<p className={styles.empty}>No items pledged yet</p>}
     </section>)}
    </div>
    {role==='captain'&&canManage?<div className={styles.followup}><h3>{data.readOnly?'Response summary':'Follow up'}</h3><div><strong>None ({menu.none.length})</strong><p>{menu.none.map(p=>p.playerName).join(', ')||'None recorded'}</p></div><div><strong>Awaiting response ({menu.unanswered.length})</strong><p>{menu.unanswered.map(p=>p.playerName).join(', ')||'All answered'}</p></div></div>:null}
    <p className={styles.subtle}>Menu quantities are optional. Counts show pledged items and responses, not guaranteed meal servings.</p>
   </section>
  </div>
  {!data.readOnly?<p className={styles.footer}>Confirming attendance does not select you for the official match roster.</p>:null}
 </main>;
}
