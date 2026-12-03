import {updateClubhouseOrganization} from '@/app/clubhouse/organizationActions';
import type {OrganizationData,OrganizationPoll} from '@/services/clubhouse/OrganizationStore';
import styles from './OrganizationPanel.module.css';

const formatDate=(value:string)=>new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(new Date(value));
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());

export function OrganizationPanel({data}:{data:OrganizationData}){
 return <section id="team-updates" className={styles.section} aria-label="Team updates">
  <div className={styles.heading}><span>Private team space</span><h2>Team updates</h2></div>
  <h3 id="team-announcements">Announcements</h3>
  {data.announcements.map(a=><article id={'announcement-'+a.id} className={styles.card} key={a.id}>
   <div className={styles.meta}>{a.pinned?<b>Pinned announcement</b>:<b>Announcement</b>}<small>{formatDate(a.createdAt)}</small></div>
   <h4>{a.title}</h4><p className={styles.body}>{a.body}</p><small>{a.author}</small>
   {data.canManage?<div className={styles.tools}><ItemAction id={a.id} operation={a.pinned?'unpin':'pin'} label={a.pinned?'Unpin':'Pin'}/><ItemAction id={a.id} operation="archive" label="Archive"/></div>:null}
  </article>)}
  {!data.announcements.length?<p className={styles.empty}>No captain announcements yet.</p>:null}
  {data.canManage?<details className={styles.composer}><summary>New announcement</summary>
   <form action={updateClubhouseOrganization}>
    <input type="hidden" name="operation" value="announce"/>
    <label>Title<input name="title" required maxLength={120}/></label>
    <label>Message<textarea name="body" required maxLength={3000} rows={4}/></label>
    <button type="submit">Publish pinned announcement</button>
   </form>
  </details>:null}
  <h3 id="team-polls">Team polls</h3>
  {data.polls.map(p=><PollCard key={p.id} poll={p} canVote={data.canVote} canManage={data.canManage}/>)}
  {!data.polls.length?<p className={styles.empty}>No team polls yet.</p>:null}
  {data.canManage?<details className={styles.composer}><summary>Create a poll</summary>
   <form action={updateClubhouseOrganization}>
    <input type="hidden" name="operation" value="poll"/>
    <label>Question<input name="question" maxLength={180} required/></label>
    {Array.from({length:6},(_,i)=><label key={i}>Option {i+1}{i>1?' (optional)':''}<input name={'option'+(i+1)} maxLength={100} required={i<2}/></label>)}
    <label>Voting deadline (Eastern time, end of day)<input type="date" name="closeDate" min={today()} required/></label>
    <fieldset><legend>Ballot visibility</legend><label className={styles.radio}><input type="radio" name="visibility" value="anonymous" defaultChecked required/>Anonymous — names never shown</label><label className={styles.radio}><input type="radio" name="visibility" value="named" required/>Named — team can see choices after voting or closing</label></fieldset>
    <p className={styles.empty}>One vote per player. Players may change their vote until the deadline or captain closes the poll. Results appear after voting or closing.</p>
    <button type="submit">Publish poll</button>
   </form>
  </details>:null}
 </section>;
}
function ItemAction({id,operation,label}:{id:string;operation:string;label:string}){
 return <form action={updateClubhouseOrganization}><input type="hidden" name="id" value={id}/><button name="operation" value={operation}>{label}</button></form>;
}
function PollCard({poll:p,canVote,canManage}:{poll:OrganizationPoll;canVote:boolean;canManage:boolean}){
 const total=p.options.reduce((n,o)=>n+(o.count??0),0);
 return <article id={'poll-'+p.id} className={styles.card}>
  <div className={styles.meta}><b>{p.closed?'Closed':'Open'} · {p.anonymous?'Anonymous':'Named'} poll</b><small>{p.closed?'Voting closed':'Closes '+formatDate(p.closesAt)}</small></div>
  <h4>{p.question}</h4>
  {canVote&&!p.closed?<form action={updateClubhouseOrganization} className={styles.voteForm}>
   <input type="hidden" name="operation" value="vote"/><input type="hidden" name="id" value={p.id}/>
   <fieldset><legend>{p.myChoice?'Change your vote':'Choose one option'}</legend>
    {p.options.map(o=><label key={o.choice} className={styles.radio}><input name="choice" type="radio" value={o.choice} defaultChecked={p.myChoice===o.choice} required/>{o.label}</label>)}
   </fieldset><button type="submit">{p.myChoice?'Update vote':'Submit vote'}</button>
  </form>:null}
  {p.resultsVisible?<div className={styles.results}>
   {p.options.map(o=><div className={styles.result} key={o.choice}><div><span>{o.label}{p.myChoice===o.choice?' · Your vote':''}</span><b>{o.count??0}{total?' · '+Math.round((o.count??0)/total*100)+'%':''}</b></div><progress max={Math.max(total,1)} value={o.count??0}/>{o.voters?.length?<small>{o.voters.join(', ')}</small>:null}</div>)}
   <small>{total} {total===1?'vote':'votes'}</small>
  </div>:<p className={styles.empty}>{canVote?'Vote to view results.':'Results become available after voting closes.'}</p>}
  {canManage&&!p.closed?<div className={styles.tools}><ItemAction id={p.id} operation="close" label="Close voting now"/></div>:null}
 </article>;
}
