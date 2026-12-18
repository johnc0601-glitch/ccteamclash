export const shirtSizes=["Youth XS","Youth S","Youth M","Youth L","Youth XL","Adult XS","Adult S","Adult M","Adult L","Adult XL","Adult 2XL","Adult 3XL"] as const;
export type Family={id:string;guardian_name:string;email:string;phone:string|null;email_opt_in:boolean};
export type FamilyPlayer={player_id:string;family_id:string;birth_year:number|null};
export type Merchandise={season_id:string;player_id:string;paid:boolean;contribution_choice?:"venmo"|"person"|"optout"|null;shirt_size:string|null;shirt_distributed:boolean;disc_distributed:boolean};
export type FamilyData={families:Family[];family_players:FamilyPlayer[];merchandise:Merchandise[]};
export const emptyFamilyData:FamilyData={families:[],family_players:[],merchandise:[]};
export type FamilyCommand=
 | {kind:"family";family_id:string|null;guardian_name:string;email:string;phone:string;email_opt_in:boolean}
 | {kind:"register";family_id:string;season_id:string;player_id:string|null;display_name:string;birth_year:number|null;shirt_size:string|null}
 | ({kind:"merchandise"} & Merchandise);
export function validFamilyCommand(c:FamilyCommand){
 if(!c||typeof c!=="object")return false;
 const str=(v:unknown,min:number,max:number)=>typeof v==="string"&&v.trim().length>=min&&v.length<=max;
 const size=(v:unknown)=>v===null||shirtSizes.some(s=>s===v);
 const uuid=(v:unknown)=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
 switch(c.kind){
 case "family":return (c.family_id===null||uuid(c.family_id))&&str(c.guardian_name,1,120)&&str(c.email,3,254)&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim())&&str(c.phone,0,40)&&typeof c.email_opt_in==="boolean";
 case "register":return uuid(c.family_id)&&uuid(c.season_id)&&(c.player_id===null?str(c.display_name,1,120):uuid(c.player_id))&&(c.birth_year===null||(Number.isInteger(c.birth_year)&&c.birth_year>=1900&&c.birth_year<=new Date().getFullYear()))&&size(c.shirt_size);
 case "merchandise":return uuid(c.season_id)&&uuid(c.player_id)&&size(c.shirt_size)&&typeof c.paid==="boolean"&&typeof c.shirt_distributed==="boolean"&&typeof c.disc_distributed==="boolean"&&(c.paid||(!c.shirt_distributed&&!c.disc_distributed))&&(!c.shirt_distributed||!!c.shirt_size);
 default:return false;
 }
}
