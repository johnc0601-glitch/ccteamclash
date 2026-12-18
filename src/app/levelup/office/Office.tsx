"use client";
import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { importHistorical, mutateOffice } from "./actions";
import { parsePreview } from "./previewImport";
import EventManager from "./EventManager";
import FamilyManager from "./FamilyManager";
import RegistrationReview from "./RegistrationReview";
import { validMeasurement, type Command, type OfficeData, type Season } from "./types";
import styles from "./office.module.css";

const uid=()=>crypto.randomUUID();
const emptyFields={distance:"",forehand:"",backhand:""};
const sampleCourses=["Arrowhead Park","Harbor Church","Avalon Oaks","Leland","Castle Hayne F9","Good Hops","UNCW","Castle Hayne B9"];
const demoSeasons:Season[]=[{id:"spring26",year:2026,term:"Spring"},{id:"fall26",year:2026,term:"Fall"},{id:"demo",year:2027,term:"Spring"}];
const demoSeed:OfficeData={
 seasons:demoSeasons,
 events:demoSeasons.flatMap(season=>sampleCourses.map((course,i)=>({id:season.id+"-event-"+(i+1),season_id:season.id,slot:i+1,course,event_date:null,finalized:season.year===2026}))),
 players:[{id:"p1",display_name:"Sample player A"},{id:"p2",display_name:"Sample player B"},{id:"p3",display_name:"Sample player C"},{id:"p4",display_name:"Sample player D"}],
 registrations:demoSeasons.flatMap(season=>["p1","p2","p3","p4"].map(player_id=>({season_id:season.id,player_id}))),
 attendance:[{season_id:"demo",event_id:"demo-event-1",player_id:"p1",present:true},{season_id:"demo",event_id:"demo-event-1",player_id:"p2",present:true},{season_id:"fall26",event_id:"fall26-event-1",player_id:"p1",present:true}],
 measurements:[
  {player_id:"p1",year:2026,updated_at:"2026-11-01T12:00:00Z",distance_ft:125,forehand_mph:24,backhand_mph:28},
  {player_id:"p1",year:2027,updated_at:"2027-11-01T12:00:00Z",distance_ft:152,forehand_mph:28,backhand_mph:34},
  {player_id:"p2",year:2026,updated_at:"2026-11-01T12:00:00Z",distance_ft:110,forehand_mph:null,backhand_mph:25},
  {player_id:"p3",year:2026,updated_at:"2026-11-01T12:00:00Z",distance_ft:null,forehand_mph:31,backhand_mph:35}
 ]
};
function applyDemo(d:OfficeData,c:Command):OfficeData{
 switch(c.kind){
  case "draft":return {...d,drafts:[...(d.drafts??[]).filter(x=>x.event_id!==c.event_id),c]};
  case "season":{if(d.seasons.some(s=>s.year===c.year&&s.term===c.term))throw Error("Season already exists.");const id=uid();return {...d,seasons:[...d.seasons,{id,year:c.year,term:c.term}],events:[...d.events,...Array.from({length:8},(_,i)=>({id:uid(),season_id:id,slot:i+1,course:"",event_date:null,finalized:false}))]};}
  case "event":return {...d,events:d.events.map(e=>e.id===c.event_id?{...e,course:c.course,event_date:c.event_date}:e)};
  case "finalize":return {...d,events:d.events.map(e=>e.id===c.event_id?{...e,finalized:c.finalized}:e)};
  case "newPlayer":{const id=uid();return {...d,players:[...d.players,{id,display_name:c.display_name}],registrations:[...d.registrations,{season_id:c.season_id,player_id:id}]};}
  case "enroll":return {...d,registrations:[...d.registrations,{season_id:c.season_id,player_id:c.player_id}]};
  case "checkin":return {...d,attendance:[...d.attendance.filter(a=>!(a.event_id===c.event_id&&a.player_id===c.player_id)),{season_id:c.season_id,event_id:c.event_id,player_id:c.player_id,present:c.present}]};
  case "measure":{const old=d.measurements.find(m=>m.player_id===c.player_id&&m.year===c.year);return {...d,measurements:[...d.measurements.filter(m=>m.player_id!==c.player_id||m.year!==c.year),{player_id:c.player_id,year:c.year,updated_at:new Date().toISOString(),distance_ft:c.distance_ft??old?.distance_ft??null,forehand_mph:c.forehand_mph??old?.forehand_mph??null,backhand_mph:c.backhand_mph??old?.backhand_mph??null}]};}
 }
}
const dateLabel=(date:string|null)=>date?new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"}).format(new Date(date+"T12:00:00Z")):"Date TBD";
const metrics=[["distance_ft","Distance","ft"],["forehand_mph","Forehand","mph"],["backhand_mph","Backhand","mph"]] as const;

export default function Office({initial,demo=false}:{initial:OfficeData|null;demo?:boolean}){
 const [local,setLocal]=useState(demoSeed);
 const [historical,setHistorical]=useState(false);
 const [importStatus,setImportStatus]=useState<{kind:"loading"|"success"|"error";text:string}|null>(null);
 const d=demo?local:initial!;
 const router=useRouter();
 const [pending,startTransition]=useTransition();
 const [message,setMessage]=useState("");
 const [seasonId,setSeasonId]=useState("");
 const [slot,setSlot]=useState(1);
 const [tab,setTab]=useState<"overview"|"events"|"checkin"|"progress"|"grid"|"families">("checkin");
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
 const annualRoster=d.players.filter(p=>d.registrations.some(r=>r.player_id===p.id&&d.seasons.some(s=>s.id===r.season_id&&s.year===season?.year))).sort((a,b)=>a.display_name.localeCompare(b.display_name));
 const player=annualRoster.find(p=>p.id===playerId)??annualRoster[0];
 const history=d.measurements.filter(m=>m.player_id===player?.id).sort((a,b)=>a.year-b.year);
 const assessment=history.find(m=>m.year===season?.year);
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
  e.preventDefault();if(!season||!player)return;
  const number=(v:string)=>v.trim()===""?null:Number(v);
  const c:Extract<Command,{kind:"measure"}>=retry??{kind:"measure",year:season.year,player_id:player.id,distance_ft:number(fields.distance),forehand_mph:number(fields.forehand),backhand_mph:number(fields.backhand)};
  if(!validMeasurement(c)){setMessage("Enter at least one positive measurement within the allowed range.");return;}
  if(!retry&&assessment&&metrics.some(([k])=>c[k]!==null&&assessment[k]!==null&&c[k]!==assessment[k])&&!window.confirm("Correct an existing annual measurement? Prior years will not change."))return;
  setRetry(c);submit(c,()=>{setFields(emptyFields);setRetry(null);});
 }
 const saveSeason=(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();const f=new FormData(e.currentTarget);submit({kind:"season",year:Number(f.get("year")),term:String(f.get("term")) as Season["term"]});};
 return <div className={styles.office}>
  {demo&&<div className={styles.demo}><strong>{historical?"PRIVATE LOCAL PREVIEW · 2026 HISTORY":"DEMO · SAMPLE DATA ONLY"}</strong><p>{historical?"Historical records are loaded into this browser tab only. Edits are temporary. No records are uploaded or stored on the website.":"Choose the downloaded Level Up JSON file to view historical records. Changes reset on reload."}</p>
  <label className={styles.importLabel}>Open private Level Up preview file<input type="file" accept=".json,application/json,text/plain" disabled={pending||importStatus?.kind==="loading"} onChange={async e=>{const input=e.currentTarget;const file=input.files?.[0];if(!file)return;setImportStatus({kind:"loading",text:"Reading "+file.name+"…"});try{if(file.size>2000000)throw Error("Preview file too large.");const imported=parsePreview(await file.text());setLocal(imported);setHistorical(true);changeSeason(imported.seasons.find(s=>s.term==="Fall")?.id??imported.seasons[0]?.id??"");setTab("grid");setImportStatus({kind:"success",text:"Loaded "+imported.players.length+" player records · "+imported.events.length+" events · "+imported.attendance.filter(a=>a.present).length+" check-ins."});}catch(err){setImportStatus({kind:"error",text:"Import failed: "+(err instanceof Error?err.message:"Unable to read file.")+" Choose the prepared .json file again."});}finally{input.value="";}}}/></label>
  {importStatus&&<p className={styles.importNotice+" "+styles[importStatus.kind]} role={importStatus.kind==="error"?"alert":"status"}>{importStatus.text}</p>}
  {historical&&<button type="button" disabled={pending} onClick={()=>{setLocal(demoSeed);setHistorical(false);changeSeason("");setTab("checkin");setImportStatus(null);setMessage("Sample data restored.");}}>Clear historical preview</button>}</div>}
  {!demo&&d.seasons.length===0&&d.players.length===0&&<div className={styles.demo}><strong>IMPORT 2026 HISTORICAL RECORDS</strong><p>Choose the reviewed private JSON file. This one-time import stores records permanently in the restricted Level Up schema. No parent contact information or photographs are included.</p><label>Historical JSON file<input type="file" accept=".json,application/json" disabled={pending} onChange={async e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value="";if(!file)return;try{if(file.size>750000)throw Error("Historical file is too large.");const raw=await file.text();const reviewed=parsePreview(raw);if(!window.confirm("Permanently import "+reviewed.players.length+" player records, "+reviewed.events.length+" events and "+reviewed.attendance.filter(a=>a.present).length+" check-ins into Level Up?"))return;startTransition(async()=>{try{const result=await importHistorical(raw);setMessage(result.ok?"Historical records imported.":result.error);if(result.ok){setTab("grid");router.refresh();}}catch{setMessage("Import failed.");}});}catch{setMessage("Invalid historical JSON file.");}}}/></label></div>}
  <header className={styles.heading}><div><p className={styles.eyebrow}>LEVEL UP / OFFICE</p><h1>Level Up Office</h1><p>Manage events, photographs, attendance and annual player development.</p></div></header>
  <form onSubmit={saveSeason} className={styles.formRow}><label>New season <input type="number" name="year" min={2026} max={2100} defaultValue={2027} required /></label><label>Term <select name="term"><option>Spring</option><option>Fall</option></select></label><button disabled={pending}>Create eight events</button></form>
  {!season?<p>Create your first season to begin.</p>:<>
  <div className={styles.seasonRow}><div className={styles.seasonPills} role="group" aria-label="Choose season">{seasons.map(s=><button key={s.id} type="button" className={s.id===season.id?styles.selected:""} aria-pressed={s.id===season.id} disabled={pending} onClick={()=>changeSeason(s.id)}>{s.term} {s.year}</button>)}</div><strong>{events.filter(e=>e.finalized).length}/8 finalized · {roster.length} players</strong></div>
   <nav className={styles.tabs} aria-label="Office view">{([["overview","Overview"],["events","Events"],["checkin","Attendance"],["progress","Players"],["families","Families"]] as const).map(([key,label])=>{const active=tab===key||(key==="checkin"&&tab==="grid");return <button key={key} type="button" aria-pressed={active} className={active?styles.selected:""} onClick={()=>setTab(key)} disabled={pending}>{label}</button>;})}</nav>
   {(tab==="checkin"||tab==="grid")&&<nav className={styles.seasonPills} aria-label="Attendance view"><button type="button" className={tab==="checkin"?styles.selected:""} aria-pressed={tab==="checkin"} onClick={()=>setTab("checkin")}>Check in</button><button type="button" className={tab==="grid"?styles.selected:""} aria-pressed={tab==="grid"} onClick={()=>setTab("grid")}>Season grid</button></nav>}
   {tab==="overview"&&<section className={styles.panel}><p className={styles.eyebrow}>{season.term} {season.year} · {demo&&!historical?"Sample records":"Season records"}</p><h2>Season overview</h2><div className={styles.bestGrid}><article><small>Events finalized</small><strong>{events.filter(e=>e.finalized).length}/8</strong></article><article><small>Registered players</small><strong>{roster.length}</strong></article><article><small>Attendances</small><strong>{events.reduce((n,e)=>n+count(e.id),0)}</strong></article></div><div className={styles.seasonPills}><button type="button" onClick={()=>setTab("events")}>Manage events &amp; photos</button><button type="button" onClick={()=>setTab("checkin")}>Record attendance</button><button type="button" onClick={()=>setTab("progress")}>Annual skills</button></div></section>}
   <section hidden={tab!=="events"} className={styles.panel}><EventManager key={historical?"historical":demo?"sample":"live"} season={season} events={events} count={count} actual={!demo||historical} live={!demo} savedDrafts={d.drafts??[]}/></section>
   {tab==="families"&&<section className={styles.panel}><FamilyManager key={historical?"historical":demo?"sample":"live"} season={season} office={d} demo={demo}/><RegistrationReview key={season.id} season={season} office={d} demo={demo}/></section>}

  {tab==="checkin"&&<nav className={styles.events} aria-label="Choose an event">{events.map(e=><button type="button" className={e.slot===slot?styles.selected:""} key={e.id} onClick={()=>selectEvent(e.slot)} disabled={pending} aria-pressed={e.slot===slot}><b>{e.slot}</b><small>{e.course||"TBD"}</small><span>{count(e.id)+" in"+(e.finalized?" · Closed":"")}</span></button>)}</nav>}
  {event&&(tab==="checkin"||tab==="grid"||tab==="progress")&&<section className={styles.panel}>
   {tab==="checkin"&&<><div className={styles.eventHead}><div><p className={styles.eyebrow}>EVENT {slot} OF 8</p><h2>{event.course||"Course TBD"}</h2><p>{dateLabel(event.event_date)} · {event.finalized?"Finalized":"Open for check-in"}</p></div><div className={styles.count}><strong>{count(event.id)}</strong><span>checked in</span></div></div>
   <details key={event.id}><summary>Edit course / date</summary><form className={styles.formRow} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);submit({kind:"event",event_id:event.id,course:String(f.get("course")).trim(),event_date:String(f.get("date"))||null});}}><label>Course<input name="course" maxLength={150} defaultValue={event.course}/></label><label>Date<input type="date" name="date" defaultValue={event.event_date??""}/></label><button disabled={pending}>Save event</button></form></details></>}

   {tab==="checkin"&&<>
    <label className={styles.search}>Search players<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Player name"/></label>
    <div className={styles.roster}>{visible.map(p=><button type="button" disabled={pending||event.finalized} key={p.id} aria-pressed={present(event.id,p.id)} className={present(event.id,p.id)?styles.present:""} onClick={()=>submit({kind:"checkin",season_id:season.id,event_id:event.id,player_id:p.id,present:!present(event.id,p.id)})}><span>{p.display_name}</span><strong className={styles.attendancePill}>{present(event.id,p.id)?"✓ Present":event.finalized?"Absent":"Check in"}</strong></button>)}{visible.length===0&&<p>No matching players.</p>}</div>
    <details><summary>Add or enroll a player</summary><form className={styles.formRow} onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const f=new FormData(form);submit({kind:"newPlayer",season_id:season.id,display_name:String(f.get("name")).trim()},()=>form.reset());}}><label>New player name<input name="name" maxLength={120} required disabled={pending||event.finalized}/></label><button disabled={pending||event.finalized}>Add to season</button></form>
    {d.players.some(p=>!roster.some(r=>r.id===p.id))&&<form className={styles.formRow} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);submit({kind:"enroll",season_id:season.id,player_id:String(f.get("player"))});}}><label>Returning player<select name="player" required>{d.players.filter(p=>!roster.some(r=>r.id===p.id)).map(p=><option key={p.id} value={p.id}>{p.display_name}</option>)}</select></label><button disabled={pending||event.finalized}>Enroll</button></form>}</details>
   </>}
   {tab==="progress"&&<>
    <label className={styles.search}>Annual assessment · {season.year}<select value={player?.id??""} onChange={e=>{setPlayerId(e.target.value);setFields(emptyFields);setRetry(null);}} disabled={pending}>{annualRoster.map(p=><option key={p.id} value={p.id}>{p.display_name}</option>)}</select></label>
    {player&&<><form className={styles.measureForm} onSubmit={saveMeasurement}><h3>{season.year} annual assessment</h3><p>{assessment?"An assessment exists for this year. Enter only missing measurements or corrections; blank fields preserve saved values.":"Record distance and both throwing speeds once this year. Leave unmeasured fields blank."} Spring and fall share the same annual assessment.</p><div className={styles.metricInputs}>{([["distance","Distance (ft)",3000],["forehand","Forehand (mph)",150],["backhand","Backhand (mph)",150]] as const).map(([key,label,max])=><label key={key}>{label}<input type="number" inputMode="decimal" min=".01" max={max} step=".01" value={fields[key]} placeholder={String(assessment?.[key==="distance"?"distance_ft":key==="forehand"?"forehand_mph":"backhand_mph"]??"")} disabled={pending||!!retry} onChange={e=>setFields(old=>({...old,[key]:e.target.value}))}/></label>)}</div><button disabled={pending}>{retry?"Retry save":"Save annual assessment"}</button>{retry&&!pending&&<button type="button" onClick={()=>setRetry(null)}>Edit unsaved entry</button>}</form>
    <div className={styles.bestGrid}>{metrics.map(([key,label,unit])=>{const measured=history.flatMap(m=>m[key]===null?[]:[Number(m[key])]);const best=measured.length?Math.max(...measured):null;const change=measured.length>1?measured[measured.length-1]-measured[0]:null;return <article key={key}><small>{label}</small><strong>{best===null?"—":best+" "+unit}</strong><span>Personal best</span><span>{change===null?"No comparison yet":(change>=0?"+":"")+Number(change.toFixed(2))+" "+unit+" since first record"}</span></article>;})}</div>
    <h3>Measurement history · by year</h3><div className={styles.tableWrap}><table><thead><tr><th>Year</th><th>Distance (ft)</th><th>FH (mph)</th><th>BH (mph)</th></tr></thead><tbody>{history.map(m=>{return <tr key={m.year}><th>{m.year}</th>{metrics.map(([key])=><td key={key}>{m[key]??"—"}</td>)}</tr>;})}</tbody></table>{history.length===0&&<p>No measurements recorded for this player yet.</p>}</div></>}
   </>}
   {tab==="grid"&&<><h3>Season attendance</h3><div className={styles.tableWrap}><table><thead><tr><th>Player</th>{events.map(e=><th key={e.id}>{e.slot}</th>)}<th>Total</th></tr></thead><tbody>{roster.map(p=><tr key={p.id}><th>{p.display_name}</th>{events.map(e=><td key={e.id}><span className={present(e.id,p.id)?styles.gridPresent:styles.gridEmpty}>{present(e.id,p.id)?"✓":e.finalized?"—":"·"}</span></td>)}<td>{events.filter(e=>present(e.id,p.id)).length}/8</td></tr>)}</tbody><tfoot><tr><th>Checked in</th>{events.map(e=><td key={e.id}>{count(e.id)}</td>)}<td>{events.reduce((n,e)=>n+count(e.id),0)}</td></tr></tfoot></table></div></>}
   {tab==="checkin"&&<div className={styles.finalize}><button disabled={pending} type="button" onClick={()=>{if(!event.finalized&&!window.confirm("Finalize this event? Check-ins will be locked until reopened."))return;submit({kind:"finalize",event_id:event.id,finalized:!event.finalized});}}>{event.finalized?"Reopen event":"Finalize event"}</button></div>}
  </section>}
  </>}
  <p aria-live="polite" role="status" className={styles.status}>{pending?"Saving…":message}</p>
 </div>;
}
