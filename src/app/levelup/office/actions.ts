"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminClient, officeClient } from "./database";
import { parsePreview } from "./previewImport";
import { validMeasurement, type Command, type Result } from "./types";
const failure=(error:string):Result=>({ok:false,error});
export async function login(form:FormData){
  const email=String(form.get("email")||"").trim(),password=String(form.get("password")||"");
  if(!email||!password)redirect("/levelup/office?login=failed");
  const db=await officeClient();
  const {error}=await db.auth.signInWithPassword({email,password});
  if(error)redirect("/levelup/office?login=failed");
  if(!await adminClient()){await db.auth.signOut({scope:"local"});redirect("/levelup/office?login=failed");}
  redirect("/levelup/office");
}
export async function logout(){const db=await officeClient();await db.auth.signOut({scope:"local"});redirect("/levelup/office");}
export async function mutateOffice(c:Command):Promise<Result>{
  try{
    const db=await adminClient();if(!db)return failure("Administrator access required.");
    switch(c.kind){
      case "season":
        if(!Number.isInteger(c.year)||c.year<2026||c.year>2100||!["Spring","Fall"].includes(c.term))return failure("Invalid season.");
        break;
      case "event":
        if(typeof c.course!=="string"||c.course.length>150||(c.event_date!==null&&!/^\d{4}-\d{2}-\d{2}$/.test(c.event_date)))return failure("Invalid event details.");
        break;
      case "finalize":
        if(typeof c.finalized!=="boolean")return failure("Invalid event status.");
        break;
      case "newPlayer":
        if(typeof c.display_name!=="string"||!c.display_name.trim()||c.display_name.trim().length>120)return failure("Enter a player name.");
        break;
      case "enroll":
        break;
      case "checkin":
        if(typeof c.present!=="boolean")return failure("Invalid attendance.");
        break;
      case "measure":
        if(!validMeasurement(c))return failure("Enter at least one valid positive measurement.");
        break;
      case "draft":
        if(typeof c.title!=="string"||!c.title.trim()||c.title.length>150||typeof c.course!=="string"||!c.course.trim()||c.course.length>150||typeof c.recap!=="string"||c.recap.length>8000||typeof c.album_url!=="string"||c.album_url.length>2000||(c.album_url&&!/^https:\/\/(photos\.google\.com|photos\.app\.goo\.gl)\//.test(c.album_url))||(c.event_date!==null&&!/^\d{4}-\d{2}-\d{2}$/.test(c.event_date)))return failure("Invalid event draft.");
        break;
      default:return failure("Unknown action.");
    }
    const result=await db.rpc("levelup_office_write",{c});
    if(result.error)return failure("Not saved. Check for duplicate records or a finalized event, then retry.");
    revalidatePath("/levelup/office");return {ok:true};
  }catch{return failure("Not saved. Please retry.");}
}

export async function importHistorical(raw:string):Promise<Result>{
 try{
  const db=await adminClient();if(!db)return failure("Administrator access required.");
  if(typeof raw!=="string"||raw.length>750000)return failure("Historical file is too large.");
  let data;try{data=parsePreview(raw);}catch{return failure("Historical file failed validation.");}
  const {error}=await db.rpc("levelup_office_import",{p_data:data});
  if(error)return failure("Import rejected. The historical import requires an empty database and valid records.");
  revalidatePath("/levelup/office");return {ok:true};
 }catch{return failure("Historical import could not be completed.");}
}
