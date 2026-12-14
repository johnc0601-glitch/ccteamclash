"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminClient, officeClient } from "./database";
import { validMeasurement, type Command, type Result } from "./types";
const failure=(error:string):Result=>({ok:false,error});
export async function login(form:FormData){
  const email=String(form.get("email")||"").trim(),password=String(form.get("password")||"");
  if(!email||!password)redirect("/levelup/office?login=failed");
  const db=await officeClient();
  const {error}=await db.auth.signInWithPassword({email,password});
  if(error)redirect("/levelup/office?login=failed");
  if(!await adminClient()){await db.auth.signOut();redirect("/levelup/office?login=failed");}
  redirect("/levelup/office");
}
export async function logout(){const db=await officeClient();await db.auth.signOut();redirect("/levelup/office");}
export async function mutateOffice(c:Command):Promise<Result>{
  try{
    const db=await adminClient();if(!db)return failure("Administrator access required.");
    let result:{error:unknown};
    switch(c.kind){
      case "season":
        if(!Number.isInteger(c.year)||c.year<2026||c.year>2100||!["Spring","Fall"].includes(c.term))return failure("Invalid season.");
        result=await db.rpc("levelup_new_season",{p_year:c.year,p_term:c.term});break;
      case "event":
        if(typeof c.course!=="string"||c.course.length>150||(c.event_date!==null&&!/^\d{4}-\d{2}-\d{2}$/.test(c.event_date)))return failure("Invalid event details.");
        result=await db.from("levelup_events").update({course:c.course.trim(),event_date:c.event_date}).eq("id",c.event_id);break;
      case "finalize":
        if(typeof c.finalized!=="boolean")return failure("Invalid event status.");
        result=await db.from("levelup_events").update({finalized:c.finalized}).eq("id",c.event_id);break;
      case "newPlayer":
        if(typeof c.display_name!=="string"||!c.display_name.trim()||c.display_name.trim().length>120)return failure("Enter a player name.");
        result=await db.rpc("levelup_add_player",{p_season:c.season_id,p_name:c.display_name});break;
      case "enroll":
        result=await db.from("levelup_registrations").insert({season_id:c.season_id,player_id:c.player_id});break;
      case "checkin":
        if(typeof c.present!=="boolean")return failure("Invalid attendance.");
        result=await db.rpc("levelup_checkin",{p_season:c.season_id,p_event:c.event_id,p_player:c.player_id,p_present:c.present});break;
      case "measure":
        if(!validMeasurement(c))return failure("Enter at least one valid positive measurement.");
        // Use the client-generated UUID for safe retries; duplicate requests cannot overwrite a measurement.
        result=await db.from("levelup_measurements").insert({id:c.id,season_id:c.season_id,event_id:c.event_id,player_id:c.player_id,distance_ft:c.distance_ft,forehand_mph:c.forehand_mph,backhand_mph:c.backhand_mph});
        if(result.error && (result.error as {code?:string}).code==="23505"){
          const existing=await db.from("levelup_measurements").select("id,season_id,event_id,player_id,distance_ft,forehand_mph,backhand_mph").eq("id",c.id).maybeSingle();
          if(existing.data && ["season_id","event_id","player_id","distance_ft","forehand_mph","backhand_mph"].every(k=>(existing.data as unknown as Record<string,unknown>)[k]===(c as unknown as Record<string,unknown>)[k]))result={error:null};
        }
        break;
      default:return failure("Unknown action.");
    }
    if(result.error)return failure("Not saved. Check for duplicate records or a finalized event, then retry.");
    revalidatePath("/levelup/office");return {ok:true};
  }catch{return failure("Not saved. Please retry.");}
}
