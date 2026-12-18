import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { OfficeData } from "./types";
export const configured = () => Boolean(process.env.LEVELUP_SUPABASE_URL && process.env.LEVELUP_SUPABASE_PUBLISHABLE_KEY);
export async function officeClient(){
 const url=process.env.LEVELUP_SUPABASE_URL,key=process.env.LEVELUP_SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key||!["iwyssbrekhwkjnlagxzc.supabase.co","smnhoxujttckdvjsrhsz.supabase.co"].includes(new URL(url).hostname)||new URL(url).protocol!=="https:")throw new Error("Level Up shared-schema configuration required.");
 const jar=await cookies();
 return createServerClient(url,key,{
 cookieOptions:{name:"levelup-office-auth",path:"/levelup",sameSite:"lax",secure:process.env.NODE_ENV==="production"},
 cookies:{getAll:()=>jar.getAll().filter(c=>c.name==="levelup-office-auth"||c.name.startsWith("levelup-office-auth.")),setAll:items=>{try{items.forEach(({name,value,options})=>jar.set(name,value,{...options,path:"/levelup"}));}catch{/* RSC cannot write refreshed cookies. */}}}
 });
}
export async function adminClient(){
 const db=await officeClient();
 const {data:{user},error}=await db.auth.getUser();
 if(error||!user)return null;
 const member=await db.rpc("levelup_office_is_admin");
 if(member.error||member.data!==true)return null;
 return db;
}
export async function loadOffice(db:NonNullable<Awaited<ReturnType<typeof adminClient>>>):Promise<OfficeData>{
 const {data,error}=await db.rpc("levelup_office_load");
 if(error||!data)throw new Error("Unable to read Level Up records.");
 return data as OfficeData;
}
