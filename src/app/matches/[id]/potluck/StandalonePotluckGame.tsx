'use client';
import {useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import type {StandalonePotluck} from '@/services/matches/StandalonePotluckStore';
import {saveStandalonePotluck} from './actions';
import {PotluckMenu} from '@/components/matches/PotluckMenu';
import {CompactPotluckInventory} from '@/components/matches/CompactPotluckInventory';
import {PotluckSummaryStrip} from '@/components/matches/PotluckSummaryStrip';
import {PotluckSectionLayout} from '@/components/matches/PotluckSectionLayout';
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
export function StandalonePotluckGame({matchId,data,canEmailTeam=false}:{matchId:string;data:StandalonePotluck;canEmailTeam?:boolean}){
 const router=useRouter();
 const {playerId,participants,contributions,needs,canManage}=data;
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
 const isAnswered=Boolean(data.personal?.category);
 const menuProps={teamName:data.teamName,matchDate,participants,contributions,needs,matchId,showAttendanceTotals:false};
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
 const captainView=role==='captain'&&canManage;
 const contribution=(data.readOnly?<section className={styles.panel}><h2>Read-only inventory</h2><p>{data.date?'This match is complete. Contributions are closed.':'A new match date has not been confirmed. Contributions are paused.'}</p>{canManage?<button className={styles.primary} onClick={()=>setPrint(true)}>Preview printable inventory</button>:null}</section>:role==='player'&&canContribute?<section className={styles.panel}>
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
    </section>:role==='captain'&&canManage?<section className={styles.panel}><div className={styles.sectionHeading}><h2>Captain tools</h2></div><PotluckManageForm key={JSON.stringify(needs)} {...menuProps} managerPlayers={data.managerPlayers??participants} action={saveManage} gameStyle/>{canEmailTeam?<Link className={styles.attendanceLink} href={'/captain/email?match='+encodeURIComponent(matchId)} prefetch={false}>Email team</Link>:null}<button className={styles.primary} onClick={()=>setPrint(true)}>Preview printable inventory</button><p className={styles.subtle}>Adding a meal for a player confirms their attendance while captain attendance is open. Official roster selections are not changed.</p></section>:<section className={styles.panel}><h2>Your contribution</h2><p>Player attendance is closed. Contact your captain if you need to confirm attendance.</p><Link className={styles.attendanceLink} href={matchHref}>Open Matchday attendance</Link></section>);
 const requests=(<section className={styles.panel}>
     <div className={styles.sectionHeading}><div><h2>{data.readOnly?'Recorded requests':'Still needed'}</h2></div><span className={styles.counter}>{needs.length}</span></div>
     {needs.length?<div className={styles.needs}>{needs.map((need,i)=><div key={i} className={styles.need}><span className={styles.needIcon}>{categoryIcons[guessCategory(need)]}</span><strong>{need}</strong>{role==='player'&&canContribute?<button type="button" aria-pressed={neededSelected(need)} aria-label={neededSelected(need)?'Remove '+need+' from draft':'Add '+need+' to draft'} disabled={!neededSelected(need)&&draft.response==='bringing'&&draft.items.length>=MAX_POTLUCK_ITEMS} onClick={()=>addNeeded(need)}>{neededSelected(need)?'✓ Added':'+ Add'}</button>:null}</div>)}</div>:<p className={styles.muted}>No items currently requested.</p>}
     {!data.readOnly?<p className={styles.subtle}>{role==='player'&&canContribute?'Add a needed item or bring anything else.':'The captain maintains this list.'}</p>:null}
    </section>);
 const inventory=(<section className={styles.inventory} aria-label="Shared team inventory">
    <CompactPotluckInventory menu={menu} readOnly={data.readOnly}/>
    {role==='captain'&&canManage&&menu.none.length>0?<div className={styles.followup}><strong>Not bringing anything ({menu.none.length})</strong><p>{menu.none.map(p=>p.playerName).join(', ')}</p></div>:null}
    {captainView?<p className={styles.subtle}>Menu quantities are optional. Counts show pledged items and responses, not guaranteed meal servings.</p>:null}
   </section>);
 const summary=(<PotluckSummaryStrip key={role} menu={menu} showUnansweredPlayers={role==='captain'&&canManage}/>);
 const feedback=(<>{message?<p className={styles.status} role="status">{message}</p>:null}
  {message==='Sign in again to save your potluck.'?<Link className={styles.returnButton} href={accountSignInHref(shareHref)}>Sign in and return to potluck</Link>:null}</>);
 return <main className={styles.page}>
  <header className={styles.hero}>
   <div className={styles.heroLine}>
    <div className={styles.crest}>{data.homeLogo?<img src={data.homeLogo} alt={data.teamName} data-cc-team-logo={data.homeTeamId}/>:<span aria-label={data.teamName}>{data.teamName.split(/\s+/).map(word=>word[0]).join('').slice(0,3)}</span>}</div>
    <div><p className={styles.kicker}>Round {data.round} · Home match</p><h1>Team Potluck</h1><p className={styles.matchup}>{data.awayName} @ {data.teamName}</p><p className={styles.date}>{matchDate}{data.course?' · '+data.course:''}</p></div>
   </div>
   <Link className={styles.returnButton} href={matchHref}>Back to Matchday</Link>
  </header>
  {canManage&&playerId?<div className={styles.toolbar}><div className={styles.roles} aria-label="Potluck view"><button type="button" data-view="player" aria-pressed={role==='player'} onClick={()=>switchRole('player')}><span aria-hidden="true">{role==='player'?'✓':'○'}</span> Player view</button><button type="button" data-view="captain" aria-pressed={role==='captain'} onClick={()=>switchRole('captain')}><span aria-hidden="true">{role==='captain'?'✓':'○'}</span> Captain view</button></div></div>:null}
  <PotluckSectionLayout captainView={captainView} hasRequests={needs.length>0} columnsClassName={styles.columns} stackClassName={styles.actionColumn} requests={requests} inventory={inventory} contribution={contribution} summary={summary} feedback={feedback}/>
  {!data.readOnly?<p className={styles.footer}>Confirming attendance does not select you for the official match roster.</p>:null}
 </main>;
}
