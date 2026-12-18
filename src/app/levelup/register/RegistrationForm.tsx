"use client";
import {useState,type FormEvent} from "react";
import RegistrationPayment,{type MerchandiseChoice,type PaymentChoice} from "./RegistrationPayment";
import {submitRegistration} from "./actions";
import styles from "./register.module.css";
type Kid={id:string;first:string;last:string;birth:string;returning:string;requested:boolean;shirtSize:string};
const child=(id:string):Kid=>({id,first:"",last:"",birth:"",returning:"",requested:false,shirtSize:""});
export default function RegistrationForm(){
 const [first,setFirst]=useState("");const [last,setLast]=useState("");const [email,setEmail]=useState("");const [phone,setPhone]=useState("");const [optIn,setOptIn]=useState(false);const [trap,setTrap]=useState("");
 const [kids,setKids]=useState<Kid[]>([child("first")]);const [method,setMethod]=useState<PaymentChoice>("optout");
 const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [reference,setReference]=useState("");const [receipt,setReceipt]=useState<"disabled"|"sent"|"failed">("disabled");
 const choices:MerchandiseChoice[]=kids.map((k,i)=>({id:k.id,label:(k.first+" "+k.last).trim()||"Child "+(i+1),requested:k.requested,shirtSize:k.shirtSize}));
 const update=(id:string,patch:Partial<Kid>)=>setKids(old=>old.map(k=>k.id===id?{...k,...patch}:k));
 const changeChoices=(next:MerchandiseChoice[])=>setKids(old=>old.map(k=>{const c=next.find(x=>x.id===k.id);return c?{...k,requested:c.requested,shirtSize:c.shirtSize}:k;}));
 const payment=kids.some(k=>k.requested)?method==="optout"?"person":method:"optout";
 async function submit(e:FormEvent){e.preventDefault();if(busy||reference)return;setBusy(true);setError("");try{
 const r=await submitRegistration({guardian_name:(first+" "+last).trim(),email,phone,email_opt_in:optIn,children:kids.map(k=>({name:(k.first+" "+k.last).trim(),birth_year:Number(k.birth),returning:k.returning==="yes",requested:k.requested,shirt_size:k.requested?k.shirtSize:null})),method:payment},trap);
 if(r.ok){setReference(r.reference);setReceipt(r.receipt);}else setError(r.error);
 }catch{setError("Unable to submit registration.");}finally{setBusy(false);}}
 if(reference)return <><section className={styles.payment}><h2>Registration received!</h2><p>Your registration is awaiting review by Level Up. Keep this reference for your records.</p><strong>{reference}</strong><p>{receipt==="sent"?"A confirmation email was requested.": "Save this reference; no email confirmation is guaranteed."}</p></section><RegistrationPayment childrenChoices={choices} onChange={()=>{}} payment={payment} onPaymentChange={()=>{}} submitted registrationReference={reference}/></>;
 return <form className={styles.registrationForm} onSubmit={submit}><p>Parents and guardians: register all participating children below. No donation is required to participate.</p>
 <fieldset disabled={busy}><legend>Parent or guardian</legend><label>First name<input required maxLength={60} value={first} onChange={e=>setFirst(e.target.value)}/></label><label>Last name<input required maxLength={60} value={last} onChange={e=>setLast(e.target.value)}/></label><label>Email<input required type="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Phone (optional)<input type="tel" maxLength={40} value={phone} onChange={e=>setPhone(e.target.value)}/></label><label className={styles.check}><input type="checkbox" checked={optIn} onChange={e=>setOptIn(e.target.checked)}/> Send me Level Up league updates by email.</label></fieldset>
 {kids.map((k,i)=><fieldset key={k.id} disabled={busy}><legend>Child {i+1}</legend><label>First name<input required maxLength={60} value={k.first} onChange={e=>update(k.id,{first:e.target.value})}/></label><label>Last name<input required maxLength={60} value={k.last} onChange={e=>update(k.id,{last:e.target.value})}/></label><label>Birth year<input required type="number" min={1900} max={new Date().getFullYear()} value={k.birth} onChange={e=>update(k.id,{birth:e.target.value})}/></label><label>Previously participated?<select required value={k.returning} onChange={e=>update(k.id,{returning:e.target.value})}><option value="">Select</option><option value="yes">Yes</option><option value="no">No</option></select></label>{kids.length>1&&<button type="button" onClick={()=>setKids(old=>old.filter(x=>x.id!==k.id))}>Remove child</button>}</fieldset>)}
 <button type="button" disabled={busy||kids.length>=8} onClick={()=>setKids(old=>[...old,child(crypto.randomUUID())])}>+ Add another child</button>
 <fieldset disabled={busy}><RegistrationPayment childrenChoices={choices} onChange={changeChoices} payment={payment} onPaymentChange={setMethod}/></fieldset>
 <div hidden aria-hidden="true"><label>Leave blank<input tabIndex={-1} autoComplete="off" value={trap} onChange={e=>setTrap(e.target.value)}/></label></div>
 <p>Information is kept in the private league Office and used to manage registration and attendance.</p>
 <button className={styles.payButton} type="submit" disabled={busy}>{busy?"Submitting…":"Submit registration"}</button><p role="status">{error}</p></form>;
}
