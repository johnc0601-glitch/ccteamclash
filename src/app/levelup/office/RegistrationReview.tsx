"use client";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
import {loadRegistrationReview,reviewRegistration} from "../register/actions";
import type {RegistrationReview as Review,RegistrationRequest,ReviewCommand} from "../register/registrationTypes";
import type {OfficeData,Season} from "./types";
import styles from "./office.module.css";
export default function RegistrationReview({season,office,demo}:{season:Season;office:OfficeData;demo:boolean}){
 const router=useRouter();const [data,setData]=useState<Review|null>(null);const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);
 const [selected,setSelected]=useState("");const [matches,setMatches]=useState<string[]>([]);
 useEffect(()=>{if(demo)return;let live=true;void loadRegistrationReview().then(r=>{if(!live)return;if(r.ok)setData(r.data);else setMessage(r.error);});return()=>{live=false;};},[demo]);
 const request=data?.requests.find(r=>r.id===selected);
 function inspect(r:RegistrationRequest){setSelected(r.id);setMatches(r.children.map(()=>""));}
 async function save(c:ReviewCommand){setBusy(true);setMessage("");try{const r=await reviewRegistration(c);if(!r.ok){setMessage(r.error);return;}const next=await loadRegistrationReview();if(next.ok)setData(next.data);setSelected("");setMessage("Saved.");router.refresh();}catch{setMessage("Unable to save.");}finally{setBusy(false);}}
 if(demo)return <section><h2>Registration review</h2><p>Private review is available after administrator sign-in.</p></section>;
 if(!data)return <p role="status">{message||"Loading registrations…"}</p>;
 const pending=data.requests.filter(r=>r.season_id===season.id&&r.status==="pending");const history=data.requests.filter(r=>r.season_id===season.id&&r.status!=="pending");
 return <section className={styles.familyManager}><h2>Registration review</h2><p>{season.term} {season.year} · {pending.length} pending · {history.filter(r=>r.status==="approved").length} approved</p><div className={styles.familyForm}><strong>Public registration: {data.window.is_open?data.window.label+" open":"Closed"}</strong>{!data.canOpen&&<p>Opening is disabled until launch checks are complete.</p>}<button type="button" disabled={busy||!data.canOpen||data.window.is_open} onClick={()=>void save({kind:"window",season_id:season.id,open:true})}>Open {season.term} {season.year}</button>{data.window.is_open&&data.window.season_id&&<button type="button" disabled={busy} onClick={()=>{if(data.window.season_id)void save({kind:"window",season_id:data.window.season_id,open:false});}}>Close registration</button>}</div>
 <h3>Pending requests</h3>{pending.length===0&&<p>No pending requests.</p>}<div className={styles.familyList}>{pending.map(r=><button key={r.id} type="button" disabled={busy} onClick={()=>inspect(r)}><strong>{r.guardian_name}</strong><small>{r.children.length} children · {r.method==="optout"?"No contribution":r.method==="venmo"?"Venmo selected":"In person"}</small></button>)}</div>
 {request&&request.status==="pending"&&<div className={styles.familyForm}><h3>{request.guardian_name}</h3><p>{request.email}{request.phone?" · "+request.phone:""}</p><p>Reference: {request.id}</p><p>Suggested contribution: ${request.children.filter(k=>k.requested).length*25} · {request.method}</p><p>Existing family email matches are reused. Review contact changes separately. Contributions are not automatically confirmed.</p>
 {request.children.map((k,i)=><div key={i}><strong>{k.name} · {k.birth_year}</strong><p>{k.returning?"Returning player":"New participant"} · {k.requested?k.shirt_size+" · contribution selected":"No contribution selected"}</p><label>Match player<select disabled={busy} value={matches[i]??""} onChange={e=>setMatches(old=>old.map((x,j)=>j===i?e.target.value:x))}><option value="">Choose an action</option>{!k.returning&&<option value="new">Create new player</option>}{office.players.slice().sort((a,b)=>a.display_name.localeCompare(b.display_name)).map(p=><option key={p.id} value={p.id}>{p.display_name}{p.display_name.toLowerCase()===k.name.toLowerCase()?" (name match)":""}</option>)}</select></label></div>)}
 <button type="button" disabled={busy||matches.length!==request.children.length||matches.some(x=>!x)} onClick={()=>{if(window.confirm("Approve this registration?"))void save({kind:"approve",id:request.id,matches:matches.map(x=>x==="new"?null:x)});}}>Approve registration</button><button type="button" disabled={busy} onClick={()=>{if(window.confirm("Decline this registration request?"))void save({kind:"decline",id:request.id});}}>Decline</button></div>}
 <h3>Reviewed</h3>{history.map(r=><p key={r.id}>{r.guardian_name} · {r.status} · {r.children.length} children</p>)}<p role="status">{busy?"Saving…":message}</p></section>;
}
