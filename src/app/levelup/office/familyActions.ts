"use server";
import { adminClient } from "./database";
import { revalidatePath } from "next/cache";
import { validFamilyCommand,type FamilyCommand,type FamilyData } from "./familyTypes";
import type { Result } from "./types";
export async function loadFamilies():Promise<{ok:true;data:FamilyData}|{ok:false;error:string}>{
 try{const db=await adminClient();if(!db)return {ok:false,error:"Administrator access required."};
 const {data,error}=await db.rpc("levelup_families_load");if(error||!data)return {ok:false,error:"Unable to load family records."};
 return {ok:true,data:data as FamilyData};}catch{return {ok:false,error:"Unable to load family records."};}
}
export async function writeFamily(c:FamilyCommand):Promise<Result>{
 try{const db=await adminClient();if(!db)return {ok:false,error:"Administrator access required."};
 if(!validFamilyCommand(c))return {ok:false,error:"Check the information entered."};
 const {error}=await db.rpc("levelup_families_write",{c});
 if(error)return {ok:false,error:"Not saved. Check for duplicate email or player, an existing family link, or invalid merchandise status."};
 revalidatePath("/levelup/office");return {ok:true};}catch{return {ok:false,error:"Unable to save."};}
}
