"use client";
import {useState} from "react";
import type {RegistrationInput} from "../register/registrationTypes";
import {parseRegistrationBatch} from "../register/registrationImport";
import {importRegistrations} from "../register/actions";
import type {Season} from "./types";
import styles from "./office.module.css";
export default function RegistrationImport({season,onImported}:{season:Season;onImported:()=>void}){
 const [batch,setBatch]=useState<RegistrationInput[]>([]);const [message,setMessage]=useState("");const [busy,setBusy]=useState(false);
 async function save(){if(!batch.length||busy||!window.confirm("Queue "+batch.length+" family registrations for "+season.term+" "+season.year+"? No emails will be sent."))return;setBusy(true);try{const r=await importRegistrations(season.id,JSON.stringify(batch));if(r.ok){setBatch([]);setMessage(r.count+" families queued for review.");onImported();}else setMessage(r.error);}catch{setMessage("Import failed.");}finally{setBusy(false);}}
 return <section className={styles.familyForm}><h3>Import completed registrations</h3><p>Upload reviewed JSON prepared from completed paper or digital forms. Check names, contact details, donation choices and shirt sizes before importing. Files are not uploaded to the server until you confirm.</p><label>Choose registration JSON<input type="file" accept=".json,application/json" disabled={busy} onChange={async e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value="";setBatch([]);setMessage("");if(!file)return;try{if(file.size>200000)throw Error("File exceeds 200 KB.");setBatch(parseRegistrationBatch(await file.text()));}catch(err){setMessage(err instanceof Error?err.message:"Invalid file.");}}}/></label>
 {batch.length>0&&<><p>{batch.length} families · {batch.reduce((n,f)=>n+f.children.length,0)} children · {season.term} {season.year}</p><div className={styles.tableWrap}><table><thead><tr><th>Guardian / email</th><th>Children</th><th>Contribution</th></tr></thead><tbody>{batch.map(f=><tr key={f.email}><td>{f.guardian_name}<br/>{f.email}</td><td>{f.children.map(k=><p key={k.name+k.birth_year}>{k.name} ({k.birth_year}) · {k.returning?"returning":"new"} · {k.requested?k.shirt_size:"opt out"}</p>)}</td><td>{f.method} · ${f.children.filter(k=>k.requested).length*25}</td></tr>)}</tbody></table></div><button type="button" disabled={busy} onClick={()=>void save()}>Queue for review</button><button type="button" disabled={busy} onClick={()=>setBatch([])}>Clear preview</button></>}
 <p role="status">{busy?"Importing…":message}</p></section>;
}
