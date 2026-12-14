"use client";
import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { mutateOffice } from "./actions";
import { validMeasurement, type Command, type OfficeData, type Season } from "./types";
import styles from "./office.module.css";

const uid=()=>crypto.randomUUID();
const emptyFields={distance:"",forehand:"",backhand:""};
const demoSeed:OfficeData={
 seasons:[{id:"demo",year:2027,term:"Spring"}],
 events:Array.from({length:8},(_,i)=>({id:"event-"+(i+1),season_id:"demo",slot:i+1,course:"",event_date:null,finalized:false})),
 players:[{id:"p1",display_name:"Sample player A"},{id:"p2",display_name:"Sample player B"},{id:"p3",display_name:"Sample player C"}],
 registrations:["p1","p2","p3"].map(player_id=>({season_id:"demo",player_id})),attendance:[],measurements:[]
};
function applyDemo(d:OfficeData,c:Command):OfficeData{
 switch(c.kind){
  case "season":{if(d.seasons.some(s=>s.year===c.year&&s.term===c.term))throw Error("Season already exists.");const id=uid();return {...d,seasons:[...d.seasons,{id,year:c.year,term:c.term}],events:[...d.events,...Array.from({length:8},(_,i)=>({id:uid(),season_id:id,slot:i+1,course:"",event_date:null,finalized:false}))]};}
  case "event":return {...d,events:d.events.map(e=>e.id===c.event_id?{...e,course:c.course,event_date:c.event_date}:e)};
  case "finalize":return {...d,events:d.events.map(e=>e.id===c.event_id?{...e,finalized:c.finalized}:e)};
  case "newPlayer":{const id=uid();return {...d,players:[...d.players,{id,display_name:c.display_name}],registrations:[...d.registrations,{season_id:c.season_id,player_id:id}]};}
  case "enroll":return {...d,registrations:[...d.registrations,{season_id:c.season_id,player_id:c.player_id}]};
  case "checkin":return {...d,attendance:[...d.attendance.filter(a=>!(a.event_id===c.event_id&&a.player_id===c.player_id)),{season_id:c.season_id,event_id:c.event_id,player_id:c.player_id,present:c.present}]};
  case "measure":return {...d,measurements:[...d.measurements,{id:c.id,season_id:c.season_id,event_id:c.event_id,player_id:c.player_id,recorded_at:new Date().toISOString(),distance_ft:c.distance_ft,forehand_mph:c.forehand_mph,backhand_mph:c.backhand_mph}]};
 }
}
const dateLabel=(date:string|null)=>date?new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"}).format(new Date(date+"T12:00:00Z")):"Date TBD";
const metrics=[["distance_ft","Distance","ft"],["forehand_mph","Forehand","mph"],["backhand_mph","Backhand","mph"]] as const;

export default function Office({initial,demo=false}:{initial:OfficeData|null;demo?:boolean}){
 const [local,setLocal]=useState(demoSeed);
 const d=demo?local:initial!;
 const router=useRouter();
 const [pending,startTransition]=useTransition();
 const [message,setMessage]=useState("");
 const [seasonId,setSeasonId]=useState("");
 const [slot,setSlot]=useState(1);
 const [tab,setTab]=useState<"checkin"|"progress"|"grid">("checkin");
 const [search,setSearch]=useState("");
 const [playerId,setPlayerId]=useState("");
 const [fields,setFields]=useState(emptyFields);
 const [retry,setRetry]=useState<Extract<Command,{kind:"measure"}>|null>(null);
 const seasons=[...d.seasons].sort((a,b)=>b.year-a.year||Number(b.term==="Fall")-Number(a.term==="Fall"));
 const season=seasons.find(s=>s.id===seasonId)??seasons[0];
 const events=d.events.filter(e=>e.season_id===season?.id).sort((a,b)=>a.slot-b.slot);
 const event=events.find(e=>e.slot===slot);
 const roster=d.players.filter(p=>d.registrations.some(r=>r.season_id===season?.id&&r.player_id===p.id)).sort((a,b)=>a.display_name.localeCompare(b.display_name));
 const visible=roster.filter(p=>p.display_name.toLowerCase().includes(search.toLowerCase()));
 const present=(eventId:string,pid:string)=>d.attendance.some(a=>a.event_id===eventId&&a.player_id===pid&&a.present);
 const count=(eventId:string)=>d.attendance.filter(a=>a.event_id===eventId&&a.present).length;
 const player=roster.find(p=>p.id===playerId);
 const history=d.measurements.filter(m=>m.player_id===player?.id).sort((a,b)=>a.recorded_at.localeCompare(b.recorded_at)||a.id.localeCompare(b.id));
 function submit(c:Command,done?:()=>void){
  setMessage("");
  startTransition(async()=>{
   try{
    if(demo){setLocal(applyDemo(d,c));setMessage("Updated in demo.");done?.();return;}
    const result=await mutateOffice(c);
    if(!result.ok){setMessage(result.error);return;}
    setMessage("Saved.");done?.();router.refresh();
   }catch{setMessage("Not saved. Please retry.");}
  });
 }
 function changeSeason(id:string){setSeasonId(id);setSlot(1);setPlayerId("");setFields(emptyFields);setRetry(null);setSearch("");}
 function selectEvent(n:number){setSlot(n);setFields(emptyFields);setRetry(null);}
 function saveMeasurement(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(!season||!event||!player||event.finalized)return;
  const number=(v:string)=>v.trim()===""?null:Number(v);
  const c:Extract<Command,{kind:"measure"}>=retry??{kind:"measure",id:uid(),season_id:season.id,event_id:event.id,player_id:player.id,distance_ft:number(fields.distance),forehand_mph:number(fields.forehand),backhand_mph:number(fields.backhand)};
  if(!validMeasurement(c)){setMessage("Enter at least one positive measurement within the allowed range.");return;}
  setRetry(c);submit(c,()=>{setFields(emptyFields);setRetry(null);});
 }
 const saveSeason=(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();const f=new FormData(e.currentTarget);submit({kind:"season",year:Number(f.get("year")),term:String(f.get("term")) as Season["term"]});};
 return <div className={styles.office}>
  {demo&&<div className={styles.demo}><strong>DEMO · SAMPLE DATA ONLY</strong><p>Try the controls here. Changes reset on reload and are not stored. Do not enter real player information.</p></div>}
  <header className={styles.heading}><div><p className={styles.eyebrow}>LEVEL UP / OFFICE</p><h1>Attendance &amp; progress</h1><p>Eight events per season. Every check-in and measurement belongs to its own event.</p></div></header>
  <form onSubmit={saveSeason} className={styles.formRow}><label>New season <input type="number" name="year" min={2026} max={2100} defaultValue={2027} required /></label><label>Term <select name="term"><option>Spring</option><option>Fall</option></select></label><button disabled={pending}>Create eight events</button></form>
  {!season?<p>Create your first season to begin.</p>:<>
  <div className={styles.seasonRow}><label>Season <select value={season.id} onChange={e=>changeSeason(e.target.value)} disabled={pending}>{seasons.map(s=><option key={s.id} value={s.id}>{s.term} {s.year}</option>)}</select></label><strong>{events.filter(e=>e.finalized).length}/8 finalized · {roster.length} players</strong></div>
  <nav className={styles.events} aria-label="Choose an event">{events.map(e=><button type="button" className={e.slot===slot?styles.selected:""} key={e.id} onClick={()=>selectEvent(e.slot)} disabled={pending} aria-pressed={e.slot===slot}><b>{e.slot}</b><small>{e.course||"TBD"}</small><span>{e.finalized?"Closed":count(e.id)+" in"}</span></button>)}</nav>
  {event&&<section className={styles.panel}>
   <div className={styles.eventHead}><div><p className={styles.eyebrow}>EVENT {slot} OF 8</p><h2>{event.course||"Course TBD"}</h2><p>{dateLabel(event.event_date)} · {event.finalized?"Finalized":"Open for check-in"}</p></div><div className={styles.count}><strong>{count(event.id)}</strong><span>checked in</span></div></div>
   <details key={event.id}><summary>Edit course / date</summary><form className={styles.formRow} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);submit({kind:"event",event_id:event.id,course:String(f.get("course")).trim(),event_date:String(f.get("date"))||null});}}><label>Course<input name="course" maxLength={150} defaultValue={event.course}/></label><label>Date<input type="date" name="date" defaultValue={event.event_date??""}/></label><button disabled={pending}>Save event</button></form></details>
   <nav className={styles.tabs} aria-label="Office view">{([["checkin","Check in"],["progress","Throw measurements"],["grid","Season grid"]] as const).map(([key,label])=><button key={key} type="button" aria-pressed={tab===key} className={tab===key?styles.selected:""} onClick={()=>setTab(key)} disabled={pending}>{label}</button>)}</nav>
   {tab==="checkin"&&<>
    <label className={styles.search}>Search players<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Player name"/></label>
    <div className={styles.roster}>{visible.map(p=><button type="button" disabled={pending||event.finalized} key={p.id} aria-pressed={present(event.id,p.id)} className={present(event.id,p.id)?styles.present:""} onClick={()=>submit({kind:"checkin",season_id:season.id,event_id:event.id,player_id:p.id,present:!present(event.id,p.id)})}><span>{p.display_name}</span><strong>{present(event.id,p.id)?"✓ Present":"Check in"}</strong></button>)}{visible.length===0&&<p>No matching players.</p>}</div>
    <details><summary>Add or enroll a player</summary><form className={styles.formRow} onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const f=new FormData(form);submit({kind:"newPlayer",season_id:season.id,display_name:String(f.get("name")).trim()},()=>form.reset());}}><label>New player name<input name="name" maxLength={120} required disabled={pending||event.finalized}/></label><button disabled={pending||event.finalized}>Add to season</button></form>
    {d.players.some(p=>!roster.some(r=>r.id===p.id))&&<form className={styles.formRow} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);submit({kind:"enroll",season_id:season.id,player_id:String(f.get("player"))});}}><label>Returning player<select name="player" required>{d.players.filter(p=>!roster.some(r=>r.id===p.id)).map(p=><option key={p.id} value={p.id}>{p.display_name}</option>)}</select></label><button disabled={pending||event.finalized}>Enroll</button></form>}</details>
   </>}
   {tab==="progress"&&<>
    <label className={styles.search}>Choose player<select value={player?.id??""} onChange={e=>{setPlayerId(e.target.value);setFields(emptyFields);setRetry(null);}} disabled={pending}><option value="">Select a player</option>{roster.map(p=><option key={p.id} value={p.id}>{p.display_name}</option>)}</select></label>
    {player&&<><form className={styles.measureForm} onSubmit={saveMeasurement}><h3>Record a new measurement</h3><p>Enter any one or more measurements. Leave unmeasured fields blank. Each save adds a new record.</p><div className={styles.metricInputs}>{([["distance","Distance (ft)",3000],["forehand","Forehand (mph)",150],["backhand","Backhand (mph)",150]] as const).map(([key,label,max])=><label key={key}>{label}<input type="number" inputMode="decimal" min=".01" max={max} step=".01" value={fields[key]} disabled={pending||event.finalized||!!retry} onChange={e=>setFields(old=>({...old,[key]:e.target.value}))}/></label>)}</div><button disabled={pending||event.finalized}>{retry?"Retry save":"Save measurements"}</button>{retry&&!pending&&<button type="button" onClick={()=>setRetry(null)}>Edit unsaved entry</button>}</form>
    <div className={styles.bestGrid}>{metrics.map(([key,label,unit])=>{const measured=history.flatMap(m=>m[key]===null?[]:[Number(m[key])]);const best=measured.length?Math.max(...measured):null;const change=measured.length>1?measured[measured.length-1]-measured[0]:null;return <article key={key}><small>{label}</small><strong>{best===null?"—":best+" "+unit}</strong><span>Personal best</span><span>{change===null?"No comparison yet":(change>=0?"+":"")+Number(change.toFixed(2))+" "+unit+" since first record"}</span></article>;})}</div>
    <h3>Measurement history · all seasons</h3><div className={styles.tableWrap}><table><thead><tr><th>Date / event</th><th>Distance (ft)</th><th>FH (mph)</th><th>BH (mph)</th></tr></thead><tbody>{history.map(m=>{const ev=d.events.find(e=>e.id===m.event_id),s=d.seasons.find(s=>s.id===m.season_id);return <tr key={m.id}><th>{new Date(m.recorded_at).toLocaleDateString("en-US",{timeZone:"America/New_York"})}<small>{s?.term} {s?.year} · Event {ev?.slot??"?"}{ev?.course?" · "+ev.course:""}</small></th>{metrics.map(([key])=><td key={key}>{m[key]??"—"}</td>)}</tr>;})}</tbody></table>{history.length===0&&<p>No measurements recorded for this player yet.</p>}</div></>}
   </>}
   {tab==="grid"&&<><h3>Season attendance</h3><div className={styles.tableWrap}><table><thead><tr><th>Player</th>{events.map(e=><th key={e.id}>{e.slot}</th>)}<th>Total</th></tr></thead><tbody>{roster.map(p=><tr key={p.id}><th>{p.display_name}</th>{events.map(e=><td key={e.id}>{present(e.id,p.id)?"✓":e.finalized?"—":"·"}</td>)}<td>{events.filter(e=>present(e.id,p.id)).length}/8</td></tr>)}</tbody><tfoot><tr><th>Checked in</th>{events.map(e=><td key={e.id}>{count(e.id)}</td>)}<td>{events.reduce((n,e)=>n+count(e.id),0)}</td></tr></tfoot></table></div></>}
   <div className={styles.finalize}><button disabled={pending} type="button" onClick={()=>{if(!event.finalized&&!window.confirm("Finalize this event? Check-ins and new measurements will be locked until reopened."))return;submit({kind:"finalize",event_id:event.id,finalized:!event.finalized});}}>{event.finalized?"Reopen event":"Finalize event"}</button></div>
  </section>}
  </>}
  <p aria-live="polite" role="status" className={styles.status}>{pending?"Saving…":message}</p>
 </div>;
}
