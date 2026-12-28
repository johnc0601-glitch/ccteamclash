'use client';

import {useRef,useState} from 'react';
import {previewTeamEmail,confirmTeamEmail} from './actions';
import type {TeamEmailDraft} from '@/domain/captain/TeamEmail';
import styles from './TeamEmail.module.css';

type Props={teamName:string;seasonName:string;recipientCount:number;rosterCount:number;coveredMembers:number;replyTo:string;matchId:string|null;matchDate:string|null;hasPotluck:boolean;canSend:boolean};
type Preview=Extract<Awaited<ReturnType<typeof previewTeamEmail>>,{ok:true}>;
function Coverage({recipientCount,rosterCount,coveredMembers}:{recipientCount:number;rosterCount:number;coveredMembers:number}) {
 return <div className={styles.coverage}><strong>{recipientCount} email {recipientCount===1?'recipient':'recipients'}</strong><span>{coveredMembers} of {rosterCount} roster members have eligible email accounts.</span>{coveredMembers<rosterCount?<small>{rosterCount-coveredMembers} members have no eligible verified account or have opted out.</small>:null}</div>;
}

export function TeamEmailComposer(props:Props) {
 const date=props.matchDate?new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(props.matchDate+'T12:00:00Z')):'';
 const [draft,setDraft]=useState<TeamEmailDraft>({subject:props.hasPotluck?'Team potluck'+(date?' · '+date:''):'',message:props.hasPotluck?'Hi team,\n\nPlease use the potluck link below to let us know what you plan to bring. Thanks!':'',includePotluck:props.hasPotluck,matchId:props.matchId});
 const [preview,setPreview]=useState<Preview|null>(null),[pending,setPending]=useState(false),[status,setStatus]=useState(''),[finished,setFinished]=useState(false);
 const busy=useRef(false);
 async function review(){
  if(busy.current)return;
  busy.current=true;setPending(true);setStatus('');
  try{const result=await previewTeamEmail(draft);if(result.ok)setPreview(result);else setStatus(result.message);}
  catch{setStatus('Unable to preview. Try again.');}
  finally{busy.current=false;setPending(false);}
 }
 async function send(){
  if(!preview||busy.current||!props.canSend||finished)return;
  busy.current=true;setPending(true);setStatus('');
  try{const result=await confirmTeamEmail(draft,preview.requestId);if(result.ok){setFinished(true);setStatus('Email accepted for '+result.recipientCount+' recipients. Delivery is not yet confirmed.');}else{setStatus(result.message);if(result.uncertain)setFinished(true);else setPreview(null);}}
  catch{setFinished(true);setStatus('The send status could not be confirmed. Contact the commissioner before sending again.');}
  finally{busy.current=false;setPending(false);}
 }
 return <section className={styles.panel}>
  <header><h2>{props.teamName}</h2><p>{props.seasonName}</p></header>
  <Coverage {...(preview??props)}/>
  {status?<p role="status" className={styles.status}>{status}</p>:null}
  {finished?null:preview?<div className={styles.form}>
   <h3>Review before sending</h3>
   <div className={styles.preview}><strong>Subject: {preview.subject}</strong><p>Replies go to {preview.replyTo}</p><div>{preview.text}</div></div>
   <p>Each recipient gets an individual email. No other recipient&apos;s address is shared.</p>
   <button className={styles.primary} type="button" onClick={()=>void send()} disabled={!props.canSend||pending}>{pending?'Sending…':'Send to '+preview.recipientCount+' recipients'}</button>
   <button type="button" className={styles.secondary} disabled={pending} onClick={()=>{setPreview(null);setStatus('');}}>Edit message</button>
   {!props.canSend?<p>Email sending is disabled in this preview environment.</p>:null}
  </div>:<form className={styles.form} onSubmit={e=>{e.preventDefault();void review();}}>
   <label>Subject<input maxLength={120} required value={draft.subject} onChange={e=>setDraft(old=>({...old,subject:e.target.value}))} disabled={pending}/></label>
   <label>Message<textarea rows={8} maxLength={4000} required value={draft.message} onChange={e=>setDraft(old=>({...old,message:e.target.value}))} disabled={pending}/></label>
   {props.hasPotluck?<label className={styles.choice} data-selected={draft.includePotluck}><input type="checkbox" checked={draft.includePotluck} onChange={e=>setDraft(old=>({...old,includePotluck:e.target.checked}))} disabled={pending}/> Include team potluck link</label>:null}
   <p>Sent from the league email address. Replies go to {props.replyTo}. For team logistics only.</p>
   <button className={styles.primary} type="submit" disabled={pending||!props.recipientCount}>{pending?'Preparing…':'Preview message'}</button>
  </form>}
 </section>;
}
