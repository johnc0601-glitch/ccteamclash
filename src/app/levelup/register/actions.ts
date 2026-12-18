"use server";
import {createClient} from "@supabase/supabase-js";
import {revalidatePath} from "next/cache";
import {headers} from "next/headers";
import {createHmac} from "node:crypto";
import {isIP} from "node:net";
import {adminClient,configured} from "../office/database";
import type {RegistrationInput,RegistrationReview,ReviewCommand} from "./registrationTypes";
import {parseRegistrationBatch} from "./registrationImport";
import {sendRegistrationReceipt} from "./receipt";
const enabled=()=>process.env.LEVELUP_REGISTRATION_READY==="true"&&Boolean(process.env.LEVELUP_REGISTRATION_GATEWAY_KEY);
function publicClient(gatewayKey?:string){if(!configured())throw Error("Unavailable");return createClient(process.env.LEVELUP_SUPABASE_URL!,process.env.LEVELUP_SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false},...(gatewayKey?{global:{headers:{"x-levelup-intake":gatewayKey}}}:{})});}
export async function registrationStatus():Promise<{open:boolean;label:string}>{
 try{const {data,error}=await publicClient().rpc("levelup_registration_status");if(error||!data)throw Error();return {open:enabled()&&data.open===true,label:String(data.label)};}catch{return {open:false,label:"Spring 2027"};}
}
export async function submitRegistration(input:RegistrationInput,trap:string):Promise<{ok:true;reference:string;receipt:"disabled"|"sent"|"failed"}|{ok:false;error:string}>{
 try{if(!enabled()||trap||JSON.stringify(input).length>16000)return {ok:false,error:"Registration is unavailable."};
 const key=process.env.LEVELUP_REGISTRATION_GATEWAY_KEY!;
 const requestHeaders=await headers();const ip=(requestHeaders.get("x-vercel-forwarded-for")??"").trim();
 if(!isIP(ip))return {ok:false,error:"Registration is unavailable. Please contact Level Up."};
 const bucket=createHmac("sha256",key).update(ip).digest("hex");const db=publicClient(key);
 const allowance=await db.rpc("levelup_registration_reserve",{p_bucket:bucket});if(allowance.error||allowance.data!==true)return {ok:false,error:"Too many registration attempts or registration is closed. Please try again later."};
 const normalized=parseRegistrationBatch(JSON.stringify([input]))[0];
 const {data,error}=await db.rpc("levelup_registration_submit",{c:normalized});if(error||!data)return {ok:false,error:"Registration could not be submitted. Check your entries; if you already submitted, contact Level Up."};const reference=String(data);const receipt=await sendRegistrationReceipt(normalized.email,reference);return {ok:true,reference,receipt};}catch{return {ok:false,error:"Registration unavailable. Please try again later."};}
}
export async function loadRegistrationReview():Promise<{ok:true;data:RegistrationReview}|{ok:false;error:string}>{
 try{const db=await adminClient();if(!db)return {ok:false,error:"Administrator access required."};const {data,error}=await db.rpc("levelup_registration_review");if(error||!data)throw Error();return {ok:true,data:{...data,canOpen:enabled()}};}catch{return {ok:false,error:"Unable to load registration requests."};}
}
export async function reviewRegistration(c:ReviewCommand):Promise<{ok:true}|{ok:false;error:string}>{
 try{const db=await adminClient();if(!db)return {ok:false,error:"Administrator access required."};if(c.kind==="window"&&c.open&&!enabled())return {ok:false,error:"Public registration is disabled until launch checks are complete."};
 const {error}=await db.rpc("levelup_registration_admin",{c});if(error)return {ok:false,error:"Not saved. Check returning-player matches, duplicate players, and family links."};revalidatePath("/levelup/office");revalidatePath("/levelup/register");return {ok:true};}catch{return {ok:false,error:"Unable to save."};}
}

export async function importRegistrations(seasonId:string,raw:string):Promise<{ok:true;count:number}|{ok:false;error:string}>{
 try{const db=await adminClient();if(!db)return {ok:false,error:"Administrator access required."};const batch=parseRegistrationBatch(raw);const {data,error}=await db.rpc("levelup_registration_import",{p_season:seasonId,p_batch:batch});if(error||typeof data!=="number")return {ok:false,error:"No records imported. Check for existing requests, duplicate emails, and invalid fields."};revalidatePath("/levelup/office");return {ok:true,count:data};}catch{return {ok:false,error:"Invalid import or unavailable Office."};}
}
