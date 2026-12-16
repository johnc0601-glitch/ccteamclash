"use client";
import { useRef,useState } from "react";
import { springRecapForSlot } from "../seasonArchive";
import { mutateOffice } from "./actions";
import type { Event,Season,EventDraft } from "./types";
import styles from "./office.module.css";

type Photo={id:string;src:string;caption:string;alt:string;visible:boolean;position:number};
type Draft={title:string;course:string;date:string;recap:string;album:string;cover:string|null;photos:Photo[]};
const finaleRecap="Fourteen young disc golfers took part in the final recorded event of the fall season at Castle Hayne Park. The Back 9 finale brought the 2026 fall schedule to a close. Thank you to all the players and families who joined Level Up this year.";
const isFinale=(season:Season,event:Event)=>season.year===2026&&season.term==="Fall"&&event.slot===8;
const seed=(season:Season,event:Event):Draft=>{
 const archived=season.year===2026&&season.term==="Spring"?springRecapForSlot(event.slot):undefined;
 return {title:isFinale(season,event)?"Castle Hayne Back 9 Finale":event.course||"Event "+event.slot,course:event.course,date:event.event_date??archived?.date??"",recap:archived?.recap??(isFinale(season,event)?finaleRecap:""),album:archived?.albumUrl&&safeAlbum(archived.albumUrl)?archived.albumUrl:"",cover:null,photos:[]};
};
async function processPhoto(file:File):Promise<string>{
 if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>25*1024*1024)throw Error("Use JPEG, PNG or WebP photos under 25 MB.");
 const bitmap=await createImageBitmap(file,{imageOrientation:"from-image"});
 try{
  if(!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>60_000_000)throw Error("Image dimensions are too large.");
  const scale=Math.min(1,1800/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext("2d");if(!ctx)throw Error("Image processing unavailable.");
  ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  // Re-encoding pixels discards the original EXIF/GPS metadata.
  return canvas.toDataURL("image/jpeg",.82);
 }finally{bitmap.close();}
}
function safeAlbum(s:string){try{const u=new URL(s);return u.protocol==="https:"&&["photos.google.com","photos.app.goo.gl"].includes(u.hostname)&&!u.username&&!u.password;}catch{return false;}}
export default function EventManager({season,events,count,actual,live,savedDrafts}:{season:Season;events:Event[];count:(id:string)=>number;actual:boolean;live:boolean;savedDrafts:EventDraft[]}){
 const [drafts,setDrafts]=useState<Record<string,Draft>>(()=>Object.fromEntries(savedDrafts.map(d=>[d.event_id,{title:d.title,course:d.course,date:d.event_date??"",recap:d.recap,album:d.album_url,cover:null,photos:[]}])));
 const [slots,setSlots]=useState<Record<string,number>>({});
 const [preview,setPreview]=useState(false);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const [approved,setApproved]=useState<Record<string,boolean>>({});
 const lock=useRef(false);
 const slot=slots[season.id]??(season.year===2026&&season.term==="Fall"?8:1);
 const event=events.find(e=>e.slot===slot);
 const draft=event?(drafts[event.id]??seed(season,event)):null;
 const attendees=event?(actual?count(event.id):isFinale(season,event)?14:count(event.id)):0;
 const totalPhotos=Object.values(drafts).reduce((sum,d)=>sum+d.photos.length,0);
 function edit(patch:Partial<Draft>){if(!event)return;setDrafts(old=>({...old,[event.id]:{...(old[event.id]??seed(season,event)),...patch}}));setApproved(old=>({...old,[event.id]:false}));}
 function patchPhoto(id:string,patch:Partial<Photo>){if(!draft)return;const photos=draft.photos.map(p=>p.id===id?{...p,...patch}:p);edit({photos,cover:photos.some(p=>p.id===draft.cover&&p.visible)?draft.cover:photos.find(p=>p.visible)?.id??null});}
 function move(id:string,delta:number){if(!draft)return;const photos=[...draft.photos],i=photos.findIndex(p=>p.id===id),j=i+delta;if(i<0||j<0||j>=photos.length)return;[photos[i],photos[j]]=[photos[j],photos[i]];edit({photos});}
 async function addFiles(files:File[]){
  if(!event||!draft||lock.current)return;
  lock.current=true;setBusy(true);setNotice("");
  const allowed=Math.min(12-draft.photos.length,40-totalPhotos),incoming:Photo[]=[];let failed=0;
  try{
   for(const file of files.slice(0,Math.max(0,allowed))){try{const src=await processPhoto(file);incoming.push({id:crypto.randomUUID(),src,caption:"",alt:"",visible:false,position:50});}catch{failed++;}}
   setDrafts(old=>{const current=old[event.id]??seed(season,event);return {...old,[event.id]:{...current,photos:[...current.photos,...incoming]}};});
   setApproved(old=>({...old,[event.id]:false}));
   setNotice(incoming.length+" photo(s) added privately."+ (failed?" "+failed+" file(s) could not be processed.":"")+(files.length>Math.max(0,allowed)?" Preview limit: 12 per event, 40 per session.":""));
  }finally{lock.current=false;setBusy(false);}
 }
 if(!event||!draft)return <p>No event selected.</p>;
 const cover=draft.photos.find(p=>p.id===draft.cover&&p.visible);
 const gallery=draft.photos.filter(p=>p.visible);
 const albumOk=!draft.album||safeAlbum(draft.album);
 const ready=!!draft.title.trim()&&!!draft.course.trim()&&albumOk&&gallery.every(p=>p.alt.trim())&&(!gallery.length||!!approved[event.id]);
 return <div className={styles.eventManager}>
 <div className={styles.managerIntro}><div><p className={styles.eyebrow}>EVENTS / {season.term.toUpperCase()} {season.year}</p><h2>Event &amp; photo manager</h2><p>Draft and preview event recaps before publishing.</p></div><span className={styles.draftPill}>PRIVATE PREVIEW</span></div>
 <p className={styles.localNote}>{live?"Event text and album links can be saved privately. Selected photos stay in this browser tab until external hosting is configured. Nothing is publicly published.":"Photos and edits stay in this browser tab. Nothing is uploaded or publicly published."}</p>
 <nav className={styles.eventCards} aria-label="Choose an event">{events.map(e=>{const saved=drafts[e.id];const c=saved?.photos.find(p=>p.id===saved.cover&&p.visible);return <button type="button" key={e.id} className={e.id===event.id?styles.activeEvent:""} aria-pressed={e.id===event.id} disabled={busy} onClick={()=>{setSlots(old=>({...old,[season.id]:e.slot}));setNotice("");setPreview(false);}}>{c?<img src={c.src} alt="" style={{objectPosition:"center "+c.position+"%"}}/>:<span className={styles.eventCardIcon}>↗</span>}<span>EVENT {e.slot}</span><strong>{saved?.title??(isFinale(season,e)?"Castle Hayne Back 9 Finale":e.course||"Course TBD")}</strong><small>{!actual&&isFinale(season,e)?14:count(e.id)} attended · Draft</small></button>;})}</nav>
 <div className={styles.managerIntro}><div><p className={styles.eyebrow}>EVENT {event.slot} OF 8</p><h2>{draft.title}</h2></div><div className={styles.count}><strong>{attendees}</strong><span>attended{!actual&&!isFinale(season,event)?" (sample)":""}</span></div></div>
 <div className={styles.seasonPills}><button type="button" className={!preview?styles.selected:""} aria-pressed={!preview} disabled={busy} onClick={()=>setPreview(false)}>Edit event</button><button type="button" className={preview?styles.selected:""} aria-pressed={preview} disabled={busy} onClick={()=>setPreview(true)}>Preview recap</button></div>
 {!preview?<fieldset disabled={busy} className={styles.managerFields}>
 <div className={styles.editGrid}><label>Event title<input value={draft.title} maxLength={150} onChange={e=>edit({title:e.target.value})}/></label><label>Course<input value={draft.course} maxLength={150} onChange={e=>edit({course:e.target.value})}/></label><label>Event date<input type="date" value={draft.date} onChange={e=>edit({date:e.target.value})}/></label></div>
 <label>Recap<textarea rows={6} maxLength={8000} value={draft.recap} onChange={e=>edit({recap:e.target.value})}/></label>
 <label>Google Photos album (optional)<input type="url" value={draft.album} placeholder="https://photos.app.goo.gl/..." maxLength={2000} onChange={e=>edit({album:e.target.value})}/></label>{!albumOk&&<p role="alert">Enter an HTTPS Google Photos link.</p>}
 <div className={styles.managerIntro}><h3>Photographs · {draft.photos.length}/12</h3><span className={styles.draftPill}>{gallery.length} selected</span></div>
 <label className={styles.uploadZone}>Choose photographs<input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={e=>{const files=Array.from(e.currentTarget.files??[]);e.currentTarget.value="";void addFiles(files);}}/><small>JPEG, PNG or WebP · resized to 1,800 px · metadata removed</small></label>
 <div className={styles.photoGrid}>{draft.photos.map((p,i)=><article key={p.id} className={styles.photoCard}><img src={p.src} alt={p.alt||"Private photo preview"} style={{objectPosition:"center "+p.position+"%"}}/><span className={styles.draftPill}>{draft.cover===p.id?"COVER":p.visible?"SELECTED":"PRIVATE"}</span><label>Alt text<input value={p.alt} maxLength={200} onChange={e=>patchPhoto(p.id,{alt:e.target.value})} placeholder="Describe the photograph"/></label><label>Caption<input value={p.caption} maxLength={300} onChange={e=>patchPhoto(p.id,{caption:e.target.value})}/></label><label>Crop position<input type="range" min={0} max={100} value={p.position} onChange={e=>patchPhoto(p.id,{position:Number(e.target.value)})}/></label><div className={styles.photoActions}><button type="button" onClick={()=>{edit({cover:p.id,photos:draft.photos.map(x=>x.id===p.id?{...x,visible:true}:x)});}}>Set cover</button><button type="button" onClick={()=>patchPhoto(p.id,{visible:!p.visible})}>{p.visible?"Hide":"Add to gallery"}</button><button type="button" aria-label="Move earlier" disabled={i===0} onClick={()=>move(p.id,-1)}>↑</button><button type="button" aria-label="Move later" disabled={i===draft.photos.length-1} onClick={()=>move(p.id,1)}>↓</button><button type="button" onClick={()=>{if(!window.confirm("Remove this local photo?"))return;const photos=draft.photos.filter(x=>x.id!==p.id);edit({photos,cover:draft.cover===p.id?photos.find(x=>x.visible)?.id??null:draft.cover});}}>Remove</button></div></article>)}</div>
 <label className={styles.permissionCheck}><input type="checkbox" checked={!!approved[event.id]} onChange={e=>setApproved(old=>({...old,[event.id]:e.target.checked}))}/> I have checked permission for every selected photograph before publication.</label>
 </fieldset>:<div className={styles.recapPreview}><p className={styles.eyebrow}>{season.term} {season.year} · {draft.date||"Date not confirmed"}</p><h2>{draft.title||"Untitled event"}</h2><p>{draft.course} · {attendees} attended</p>{cover?<img className={styles.previewCover} src={cover.src} alt={cover.alt||"Cover preview"} style={{objectPosition:"center "+cover.position+"%"}}/>:<div className={styles.previewPlaceholder}>Cover photo to be selected</div>}<p className={styles.previewRecap}>{draft.recap||"Recap to be added."}</p><div className={styles.previewGallery}>{gallery.map(p=><figure key={p.id}><img src={p.src} alt={p.alt||"Gallery preview"}/>{p.caption&&<figcaption>{p.caption}</figcaption>}</figure>)}</div>{draft.album&&albumOk&&<p>Google Photos album link added (not opened in private preview).</p>}</div>}
 <div className={styles.managerBottom}><button type="button" disabled={busy} onClick={async()=>{if(!live){setNotice("Draft retained in this tab only. Reloading clears it.");return;}if(!draft.title.trim()||!draft.course.trim()||!albumOk){setNotice("Complete the title, course and valid album link first.");return;}setBusy(true);try{const result=await mutateOffice({kind:"draft",event_id:event.id,title:draft.title,course:draft.course,event_date:draft.date||null,recap:draft.recap,album_url:draft.album});setNotice(result.ok?"Event text and album link saved privately. Photos remain local.":result.error);}catch{setNotice("Unable to save event draft.");}finally{setBusy(false);}}}>{live?"Save private draft":"Keep local draft"}</button><button type="button" disabled title="Requires private storage and publishing authorization">Publish</button><span>{ready?"Draft passes preview checks.":"Complete the event details, alt text and photo permissions before publishing."}</span></div>
 <p role="status" aria-live="polite">{busy?"Processing photos…":notice}</p>
 </div>;
}
