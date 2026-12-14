import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { OfficeData } from "./types";
export const configured = () => Boolean(process.env.LEVELUP_SUPABASE_URL && process.env.LEVELUP_SUPABASE_PUBLISHABLE_KEY);
export async function officeClient(){
  const url=process.env.LEVELUP_SUPABASE_URL;
  const key=process.env.LEVELUP_SUPABASE_PUBLISHABLE_KEY;
  if(!url||!key||new URL(url).hostname==="iwyssbrekhwkjnlagxzc.supabase.co"||new URL(url).hostname==="smnhoxujttckdvjsrhsz.supabase.co"||(process.env.NEXT_PUBLIC_SUPABASE_URL&&new URL(url).hostname===new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname)) throw new Error("Separate Level Up database configuration required.");
  const jar=await cookies();
  return createServerClient(url,key,{
    cookieOptions:{name:"levelup-office-auth",path:"/levelup",sameSite:"lax",secure:process.env.NODE_ENV==="production"},
    cookies:{getAll:()=>jar.getAll(),setAll:(items)=>{try{items.forEach(({name,value,options})=>jar.set(name,value,{...options,path:"/levelup"}));}catch{/* RSC may not write cookies; sign-in/actions can. */}}}
  });
}
export async function adminClient(){
  const db=await officeClient();
  const {data:{user},error}=await db.auth.getUser();
  if(error||!user)return null;
  const member=await db.from("levelup_admins").select("user_id").eq("user_id",user.id).maybeSingle();
  if(member.error||!member.data)return null;
  return db;
}
export async function loadOffice(db:NonNullable<Awaited<ReturnType<typeof adminClient>>>):Promise<OfficeData>{
  async function all(table:string,order:string[]){const output:unknown[]=[];for(let offset=0;;offset+=500){let q=db.from(table).select("*");for(const column of order)q=q.order(column);const {data,error}=await q.range(offset,offset+499);if(error)throw new Error("Unable to read Level Up records.");output.push(...data);if(data.length<500)return output;}}
  const [seasons,events,players,registrations,attendance,measurements]=await Promise.all([
    all("levelup_seasons",["year","term","id"]),all("levelup_events",["season_id","slot"]),all("levelup_players",["display_name","id"]),all("levelup_registrations",["season_id","player_id"]),all("levelup_attendance",["event_id","player_id"]),all("levelup_annual_measurements",["year","player_id"])
  ]);
  return {seasons,events,players,registrations,attendance,measurements} as OfficeData;
}
