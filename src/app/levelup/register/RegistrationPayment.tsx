"use client";
import {useState} from "react";
import {shirtSizes} from "../office/familyTypes";
import styles from "./register.module.css";
export const merchandiseFee=25;
export const venmoHandle="johnc0601";
export const venmoProfile="https://venmo.com/u/"+venmoHandle;
export type MerchandiseChoice={id:string;label:string;requested:boolean;shirtSize:string};
export type PaymentChoice="venmo"|"person"|"optout";
export default function RegistrationPayment({childrenChoices,onChange,payment,onPaymentChange,submitted=false,registrationReference}:{childrenChoices:MerchandiseChoice[];onChange:(choices:MerchandiseChoice[])=>void;payment:PaymentChoice;onPaymentChange:(choice:PaymentChoice)=>void;submitted?:boolean;registrationReference?:string}){
 const requested=childrenChoices.filter(c=>c.requested).length;
 const total=requested*merchandiseFee;
 const effectivePayment=requested===0?"optout":payment==="optout"?"person":payment;
 const choose=(id:string,requested:boolean)=>{const next=childrenChoices.map(c=>c.id===id?{...c,requested}:c);onChange(next);if(!next.some(c=>c.requested))onPaymentChange("optout");else if(payment==="optout")onPaymentChange("person");};
 return <section className={styles.payment}>
 <h2>Support Level Up</h2><p>Registration is required and participation is free. A suggested $25 contribution per child supports Level Up Disc Golf. League shirts and discs are thank-you gifts for contributing families.</p>
 {childrenChoices.map(c=><div key={c.id} className={styles.child}><label><input type="checkbox" checked={c.requested} disabled={submitted} onChange={e=>choose(c.id,e.target.checked)}/> {c.label} — contribute $25</label>{c.requested&&<label>Shirt size<select required disabled={submitted} value={c.shirtSize} onChange={e=>onChange(childrenChoices.map(x=>x.id===c.id?{...x,shirtSize:e.target.value}:x))}><option value="">Select a size</option>{shirtSizes.map(s=><option key={s}>{s}</option>)}</select></label>}</div>)}
 <div className={styles.total}><span>Suggested contribution</span><strong>${total.toFixed(2)}</strong></div>
 {requested>0?<fieldset disabled={submitted}><legend>How would you like to contribute?</legend><label><input type="radio" name="levelup-payment" checked={effectivePayment==="venmo"} onChange={()=>onPaymentChange("venmo")}/> Venmo</label><label><input type="radio" name="levelup-payment" checked={effectivePayment==="person"} onChange={()=>onPaymentChange("person")}/> Donate in person</label></fieldset>:<p>No contribution selected. Your child can still participate.</p>}
 {effectivePayment==="venmo"&&requested>0&&<div className={styles.venmo}><strong>John Carroll · @{venmoHandle}</strong><p>After registration, send ${total.toFixed(2)} using Venmo. Confirm the recipient, and keep the payment note private. Use your registration reference, not your child's name.</p>{submitted&&registrationReference?<><p>Payment note: Level Up {registrationReference}</p><a className={styles.payButton} href={venmoProfile} target="_blank" rel="noopener noreferrer">Open Venmo</a><p>Contributions are confirmed manually by the league.</p></>:<p>Venmo becomes available after successful registration.</p>}</div>}
 </section>;
}
