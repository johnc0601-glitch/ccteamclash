import {shirtSizes} from "../office/familyTypes";
import type {RegistrationInput} from "./registrationTypes";
const obj=(x:unknown):Record<string,unknown>=>{if(!x||typeof x!=="object"||Array.isArray(x))throw Error("Expected an object.");return x as Record<string,unknown>;};
const str=(v:unknown,max:number,required=true)=>{if(typeof v!=="string"||v.length>max||(required&&!v.trim()))throw Error("Missing or invalid text.");return v.trim();};
const bool=(v:unknown)=>{if(typeof v!=="boolean")throw Error("Explicit true/false required.");return v;};
export function parseRegistrationBatch(raw:string):RegistrationInput[]{
 if(raw.length>200000)throw Error("File exceeds 200 KB.");
 const data:unknown=JSON.parse(raw);if(!Array.isArray(data)||data.length<1||data.length>50)throw Error("Use an array of 1–50 families.");
 const emails=new Set<string>();
 return data.map((entry,i)=>{try{
 const f=obj(entry);const guardian_name=str(f.guardian_name,120),email=str(f.email,254).toLowerCase(),phone=str(f.phone??"",40,false),email_opt_in=bool(f.email_opt_in);
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||emails.has(email))throw Error("Invalid or duplicate email.");emails.add(email);
 if(!Array.isArray(f.children)||f.children.length<1||f.children.length>8)throw Error("Enter 1–8 children.");
 const names=new Set<string>();const children=f.children.map(k=>{const c=obj(k),name=str(c.name,120),birth_year=c.birth_year,requested=bool(c.requested),returning=bool(c.returning);
 if(typeof birth_year!=="number"||!Number.isInteger(birth_year)||birth_year<1900||birth_year>new Date().getFullYear())throw Error("Birth year required.");
 const key=name.toLowerCase()+":"+birth_year;if(names.has(key))throw Error("Duplicate child.");names.add(key);
 const shirt_size=requested?str(c.shirt_size,20):null;if(shirt_size!==null&&!shirtSizes.some(s=>s===shirt_size))throw Error("Invalid shirt size.");
 return {name,birth_year,requested,returning,shirt_size};});
 const method=f.method;if(method!=="venmo"&&method!=="person"&&method!=="optout")throw Error("Choose a contribution preference.");
 if(children.some(k=>k.requested)===(method==="optout"))throw Error("Contribution preference conflicts with children selected.");
 return {guardian_name,email,phone,email_opt_in,children,method};}catch(e){throw Error("Family "+(i+1)+": "+(e instanceof Error?e.message:"Invalid record"));}});
}
