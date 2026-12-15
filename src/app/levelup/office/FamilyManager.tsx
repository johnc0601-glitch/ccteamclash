"use client";
import {useEffect,useState,type FormEvent} from "react";
import {useRouter} from "next/navigation";
import {loadFamilies,writeFamily} from "./familyActions";
import {emptyFamilyData,shirtSizes,type FamilyCommand,type FamilyData,type Family,type Merchandise} from "./familyTypes";
import type {OfficeData,Season} from "./types";
import styles from "./office.module.css";
const blank={guardian_name:"",email:"",phone:"",email_opt_in:false};
const blankMerch=(season_id:string,player_id:string):Merchandise=>({season_id,player_id,paid:false,shirt_size:null,shirt_distributed:false,disc_distributed:false});
function SizeSelect({value,onChange,disabled=false}:{value:string|null;onChange:(v:string|null)=>void;disabled?:boolean}){return <select value={value??""} onChange={e=>onChange(e.target.value||null)} disabled={disabled}><option value="">Size not recorded</option>{shirtSizes.map(s=><option key={s}>{s}</option>)}</select>;}
export default function FamilyManager({season,office,demo}:{season:Season;office:OfficeData;demo:boolean}){
 const router=useRouter();
 const [data,setData]=useState<FamilyData>(emptyFamilyData);
 const [loaded,setLoaded]=useState(demo);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [view,setView]=useState<"families"|"merchandise">("families");
 const [selected,setSelected]=useState("");
 const [editing,setEditing]=useState(false);
 const [form,setForm]=useState(blank);
 const [playerId,setPlayerId]=useState("");
 const [name,setName]=useState("");
 const [birth,setBirth]=useState("");
 const [size,setSize]=useState<string|null>(null);
 const [search,setSearch]=useState("");
 const [filter,setFilter]=useState<"all"|"paid"|"unpaid"|"remaining">("all");
 const [demoRegistrations,setDemoRegistrations]=useState<{season_id:string;player_id:string}[]>([]);
 const [demoPlayers,setDemoPlayers]=useState<{id:string;display_name:string}[]>([]);
 useEffect(()=>{if(demo)return;let alive=true;void loadFamilies().then(r=>{if(!alive)return;if(r.ok){setData(r.data);setLoaded(true);}else setMessage(r.error);});return()=>{alive=false;};},[demo]);
 const players=[...office.players,...demoPlayers];
 const regs=[...office.registrations,...demoRegistrations];
 const family=data.families.find(f=>f.id===selected);
 const linked=data.family_players.filter(p=>p.family_id===selected);
 const roster=players.filter(p=>regs.some(r=>r.season_id===season.id&&r.player_id===p.id)).sort((a,b)=>a.display_name.localeCompare(b.display_name));
 const rows=roster.map(p=>({player:p,record:data.merchandise.find(m=>m.season_id===season.id&&m.player_id===p.id)}));
 const paid=rows.filter(r=>r.record?.paid);
 const missingSize=paid.filter(r=>!r.record?.shirt_size).length;
 const shirtsLeft=paid.filter(r=>!r.record?.shirt_distributed).length,discsLeft=paid.filter(r=>!r.record?.disc_distributed).length;
 const eligiblePlayers=players.filter(p=>!data.family_players.some(l=>l.player_id===p.id&&l.family_id!==selected)).sort((a,b)=>a.display_name.localeCompare(b.display_name));
 function open(f?:Family){setSelected(f?.id??"");setForm(f?{guardian_name:f.guardian_name,email:f.email,phone:f.phone??"",email_opt_in:f.email_opt_in}:blank);setEditing(true);setPlayerId("");setName("");setBirth("");setSize(null);}
 function applyLocal(c:FamilyCommand){
 if(c.kind==="family"){const email=c.email.trim().toLowerCase();if(data.families.some(f=>f.email===email&&f.id!==c.family_id))throw Error("Duplicate email.");const id=c.family_id??crypto.randomUUID();setData(old=>({...old,families:[...old.families.filter(f=>f.id!==id),{id,guardian_name:c.guardian_name.trim(),email,phone:c.phone||null,email_opt_in:c.email_opt_in}]}));setSelected(id);return;}
 if(c.kind==="register"){const id=c.player_id??crypto.randomUUID();if(!c.player_id&&players.some(p=>p.display_name.trim().toLowerCase()===c.display_name.trim().toLowerCase()))throw Error("Possible duplicate player; choose the existing player.");if(!c.player_id)setDemoPlayers(old=>[...old,{id,display_name:c.display_name.trim()}]);if(!regs.some(r=>r.season_id===c.season_id&&r.player_id===id))setDemoRegistrations(old=>[...old,{season_id:c.season_id,player_id:id}]);setData(old=>{const link=old.family_players.find(p=>p.player_id===id);const m=old.merchandise.find(r=>r.season_id===c.season_id&&r.player_id===id);return {...old,family_players:[...old.family_players.filter(p=>p.player_id!==id),{player_id:id,family_id:c.family_id,birth_year:c.birth_year??link?.birth_year??null}],merchandise:[...old.merchandise.filter(r=>!(r.season_id===c.season_id&&r.player_id===id)),{...(m??blankMerch(c.season_id,id)),shirt_size:m?.shirt_distributed?m.shirt_size:c.shirt_size??m?.shirt_size??null}]};});return;}
 const {kind,...m}=c;setData(old=>({...old,merchandise:[...old.merchandise.filter(r=>!(r.season_id===m.season_id&&r.player_id===m.player_id)),m]}));
 }
 async function save(c:FamilyCommand,done?:()=>void){if(busy)return;setBusy(true);setMessage("");try{if(demo){applyLocal(c);setMessage("Updated in local demo only.");done?.();return;}const r=await writeFamily(c);if(!r.ok){setMessage(r.error);return;}const refreshed=await loadFamilies();if(refreshed.ok){setData(refreshed.data);if(c.kind==="family"&&!c.family_id)setSelected(refreshed.data.families.find(f=>f.email===c.email.trim().toLowerCase())?.id??"");}setMessage(refreshed.ok?"Saved.":"Saved, but could not reload records. Reopen this page.");done?.();router.refresh();}catch(e){setMessage(e instanceof Error&&demo?e.message:"Unable to save.");}finally{setBusy(false);}}
 const saveGuardian=(e:FormEvent)=>{e.preventDefault();void save({kind:"family",family_id:family?.id??null,...form},()=>setEditing(false));};
 const register=(e:FormEvent)=>{e.preventDefault();if(!family)return;void save({kind:"register",family_id:family.id,season_id:season.id,player_id:playerId||null,display_name:name,birth_year:birth?Number(birth):null,shirt_size:size},()=>{setPlayerId("");setName("");setBirth("");setSize(null);});};
 function updateMerch(m:Merchandise,patch:Partial<Merchandise>){const next={...m,...patch};if(!next.paid&&(next.shirt_distributed||next.disc_distributed)){if(!window.confirm("Clear both merchandise distribution confirmations as well?"))return;next.shirt_distributed=false;next.disc_distributed=false;}void save({kind:"merchandise",...next});}
 const rowMatch=(r:typeof rows[number])=>r.player.display_name.toLowerCase().includes(search.toLowerCase())&&(filter==="all"||filter==="paid"&&r.record?.paid||filter==="unpaid"&&!r.record?.paid||filter==="remaining"&&r.record?.paid&&(!r.record.shirt_distributed||!r.record.disc_distributed));
 if(!loaded)return <section><h2>Families</h2><p>{message||"Loading private records…"}</p><button type="button" onClick={()=>router.refresh()}>Reload</button></section>;
 return <div className={styles.familyManager}>
 <p className={styles.eyebrow}>PRIVATE OFFICE · {season.term} {season.year}</p><h2>Families &amp; registration</h2><p>Registration is required to participate. The optional $25 contribution supports Level Up; shirt and disc thank-you gifts are tracked separately. Contributions are handled outside this website.</p>
 {demo&&<p className={styles.localNote}>Local demo only. Do not enter real family information in this preview. Changes disappear on reload.</p>}
 <nav className={styles.seasonPills} aria-label="Family tools"><button type="button" className={view==="families"?styles.selected:""} onClick={()=>{setView("families");setSearch("");}}>Families</button><button type="button" className={view==="merchandise"?styles.selected:""} onClick={()=>{setView("merchandise");setSearch("");}}>Shirts &amp; discs</button></nav>
 {view==="families"?<>
 <div className={styles.managerIntro}><label>Find family<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Parent or email"/></label><button type="button" disabled={busy} onClick={()=>open()}>Add family</button></div>
 <div className={styles.familyList}>{data.families.filter(f=>(f.guardian_name+" "+f.email).toLowerCase().includes(search.toLowerCase())).map(f=><button type="button" key={f.id} className={f.id===selected?styles.selected:""} disabled={busy} onClick={()=>{open(f);setEditing(false);}}><strong>{f.guardian_name}</strong><small>{f.email} · {data.family_players.filter(p=>p.family_id===f.id).length} linked</small></button>)}</div>
 {editing&&<form className={styles.familyForm} onSubmit={saveGuardian}><h3>{family?"Edit family":"New family"}</h3><label>Parent / guardian<input required maxLength={120} value={form.guardian_name} onChange={e=>setForm({...form,guardian_name:e.target.value})}/></label><label>Email<input type="email" required maxLength={254} value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label><label>Phone (optional)<input type="tel" maxLength={40} value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></label><label className={styles.permissionCheck}><input type="checkbox" checked={form.email_opt_in} onChange={e=>setForm({...form,email_opt_in:e.target.checked})}/> Parent opted in to league emails</label><button disabled={busy}>Save family</button><button type="button" disabled={busy} onClick={()=>setEditing(false)}>Cancel</button></form>}
 {family&&!editing&&<section className={styles.familyForm}><div className={styles.managerIntro}><div><h3>{family.guardian_name}</h3><p>{family.email}{family.phone?" · "+family.phone:""}</p><small>{family.email_opt_in?"Email opt-in recorded":"No email opt-in recorded"}</small></div><button type="button" onClick={()=>open(family)}>Edit</button></div><h3>Linked children</h3>{linked.map(l=><p key={l.player_id}>{players.find(p=>p.id===l.player_id)?.display_name??"Player"} · {regs.some(r=>r.player_id===l.player_id&&r.season_id===season.id)?"Registered this season":"Not registered this season"}</p>)}
 <form onSubmit={register}><h3>Register for {season.term} {season.year}</h3><label>Existing or new player<select value={playerId} onChange={e=>{setPlayerId(e.target.value);setBirth(String(data.family_players.find(l=>l.player_id===e.target.value)?.birth_year??""));setName("");setSize(null);}}><option value="">New child</option>{eligiblePlayers.map(p=><option key={p.id} value={p.id}>{p.display_name}</option>)}</select></label>{!playerId&&<label>Child name<input required maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label>}<label>Birth year (if known)<input type="number" min={1900} max={new Date().getFullYear()} value={birth} onChange={e=>setBirth(e.target.value)}/></label><label>Shirt size<SizeSelect value={size} onChange={setSize}/></label><button disabled={busy}>Register player</button></form></section>}
 </>:<>
 <div className={styles.bestGrid}><article><small>Registered</small><strong>{rows.length}</strong></article><article><small>Contributed · $25 each</small><strong>{paid.length}</strong><span>${paid.length*25} confirmed</span></article><article><small>Shirts / discs remaining</small><strong>{shirtsLeft} / {discsLeft}</strong><span>{missingSize} paid players need size</span></article></div>
 <h3>Shirt order counts · confirmed contributors only</h3><div className={styles.tableWrap}><table><thead><tr><th>Size</th><th>Total</th><th>Not distributed</th></tr></thead><tbody>{shirtSizes.map(s=>{const matching=paid.filter(r=>r.record?.shirt_size===s);return matching.length?<tr key={s}><th>{s}</th><td>{matching.length}</td><td>{matching.filter(r=>!r.record?.shirt_distributed).length}</td></tr>:null;})}{missingSize>0&&<tr><th>Size missing</th><td>{missingSize}</td><td>{missingSize}</td></tr>}</tbody></table></div>
 <div className={styles.managerIntro}><label>Find player<input type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label><label>Show<select value={filter} onChange={e=>setFilter(e.target.value as typeof filter)}><option value="all">All registered</option><option value="paid">Paid</option><option value="unpaid">Not confirmed</option><option value="remaining">Merchandise remaining</option></select></label></div>
 <div className={styles.merchRows}>{rows.filter(rowMatch).map(({player,record})=>{const m=record??blankMerch(season.id,player.id);return <article key={player.id} className={styles.merchRow}><div><strong>{player.display_name}</strong><small>{record?m.paid?"Donation received":m.contribution_choice==="optout"?"Opted out":m.contribution_choice==="venmo"?"Venmo selected":m.contribution_choice==="person"?"In person selected":"Not confirmed":"Contribution unrecorded"}</small></div><label><input type="checkbox" checked={m.paid} disabled={busy} onChange={e=>updateMerch(m,{paid:e.target.checked})}/> $25 received</label><label>Shirt size<SizeSelect value={m.shirt_size} disabled={busy||m.shirt_distributed} onChange={v=>updateMerch(m,{shirt_size:v})}/></label><label><input type="checkbox" checked={m.shirt_distributed} disabled={busy||!m.paid||!m.shirt_size} onChange={e=>updateMerch(m,{shirt_distributed:e.target.checked})}/> Shirt given</label><label><input type="checkbox" checked={m.disc_distributed} disabled={busy||!m.paid} onChange={e=>updateMerch(m,{disc_distributed:e.target.checked})}/> Disc given</label></article>;})}</div>
 </>}
 <p aria-live="polite" role="status">{busy?"Saving…":message}</p>
 </div>;
}
