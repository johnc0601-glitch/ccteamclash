"use server";
import {createClient} from "@supabase/supabase-js";
import {createHmac} from "node:crypto";
import {isIP} from "node:net";
import {headers} from "next/headers";
import {revalidatePath} from "next/cache";
import {adminClient,configured} from "../office/database";
import {sendPutterEmails} from "./emails";
type Input={request_id:string;name:string;email:string;qty:number;method:"venmo"|"cash"};
type Result={ok:true;id:string;qty:number;total_cents:number;receipt:"sent"|"failed"|"previous"}|{ok:false;error:string};
const ready=()=>configured()&&Boolean(process.env.LEVELUP_PUTTER_GATEWAY_KEY&&(process.env.LEVELUP_RESEND_API_KEY||process.env.RESEND_API_KEY))&&process.env.LEVELUP_PUTTERS_READY==="true";
function client(key?:string){return createClient(process.env.LEVELUP_SUPABASE_URL!,process.env.LEVELUP_SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:"no-store"}),...(key?{headers:{"x-levelup-intake":key}}:{})}});}
export async function putterAvailable(){try{if(!ready()){console.warn("Level Up putter availability configuration", {database:configured(), gateway:Boolean(process.env.LEVELUP_PUTTER_GATEWAY_KEY), mail:Boolean(process.env.LEVELUP_RESEND_API_KEY||process.env.RESEND_API_KEY), enabled:process.env.LEVELUP_PUTTERS_READY==="true"});return false;}const {data,error}=await client().rpc("levelup_putter_status");if(error){console.warn("Level Up putter availability RPC failed",{code:error.code});return false;}if(data!==true)console.info("Level Up putter availability closed",{statusType:typeof data});return data===true;}catch{console.warn("Level Up putter availability request failed");return false;}}
export async function submitPutter(input:Input,trap:string):Promise<Result>{
 try{
 if(!ready()||trap||!input||typeof input.name!=="string"||typeof input.email!=="string"||typeof input.request_id!=="string"||!(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.request_id))||!Number.isInteger(input.qty)||input.qty<1||input.qty>10||!["venmo","cash"].includes(input.method))return {ok:false,error:"Please check your order details."};
 const name=input.name.trim(),email=input.email.trim().toLowerCase();
 if(!name||name.length>120||email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||/[\r\n]/.test(name+email))return {ok:false,error:"Please enter a valid name and email."};
 const key=process.env.LEVELUP_PUTTER_GATEWAY_KEY!;
 const ip=(await headers()).get("x-vercel-forwarded-for")?.trim()??"";
 if(!isIP(ip))return {ok:false,error:"Ordering is unavailable. Please email Level Up."};
 const bucket=createHmac("sha256",key).update("putters:"+ip).digest("hex");
 const {data,error}=await client(key).rpc("levelup_putter_submit",{c:{request_id:input.request_id,name,email,qty:input.qty,method:input.method},p_bucket:bucket});
 if(error||!data)return {ok:false,error:"Your order could not be confirmed. Please retry using the same form or contact Level Up."};
 if(data.error)return {ok:false,error:data.error==="stock"?"Not enough putters remain. Try a smaller quantity.":data.error==="rate"?"Too many attempts. Please try again later.":"Ordering is closed."};
 const receipt=data.created?await sendPutterEmails({id:String(data.id),name,email,qty:Number(data.qty),total_cents:Number(data.total_cents),method:input.method}):"previous";
 return {ok:true,id:String(data.id),qty:Number(data.qty),total_cents:Number(data.total_cents),receipt};
 }catch{return {ok:false,error:"We could not confirm your order. Please retry using the same form or contact Level Up."};}
}
type Command={kind:"load"}|{kind:"open";accepting:boolean}|{kind:"paid"|"collected"|"cancel";id:string};
export async function putterAdmin(c:Command){
 try{const db=await adminClient();if(!db)return {ok:false as const,error:"Administrator access required."};
 if(c.kind==="open"&&c.accepting&&!ready())return {ok:false as const,error:"Launch configuration is not ready."};
 const {data,error}=await db.rpc("levelup_putter_admin",{c});if(error||!data)return {ok:false as const,error:"Unable to read or update the order."};
 revalidatePath("/levelup/office/putters");revalidatePath("/levelup/putters");return {ok:true as const,data};
 }catch{return {ok:false as const,error:"Order administration unavailable."};}
}
