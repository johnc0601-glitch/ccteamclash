'use server';
import {createClient} from '@/lib/supabase/server';
import {revalidatePath} from 'next/cache';
import {parseItems,parseNeeds} from '@/domain/match-roster/PotluckInventory';

const read=(data:FormData,key:string)=>String(data.get(key)??'').trim();
export async function saveStandalonePotluck(_previous:{error:string},form:FormData):Promise<{error:string}>{
 const matchId=read(form,'matchId'),kind=read(form,'kind');
 if(!matchId)return {error:'Matchday is missing.'};
 try{
  const db=await createClient();
  const {data:{user}}=await db.auth.getUser();
  if(!user)return {error:'Sign in again to save your potluck.'};
  if(kind==='needs'){
   const needs=parseNeeds(read(form,'needs'));
   if(!needs)return {error:'Use up to 20 lines of 120 characters each.'};
   const {error}=await (db as any).rpc('save_standalone_potluck_needs',{target_match_id:matchId,p_needs:needs});
   if(error)throw error;
  }else if(kind==='contribution'||kind==='captain-contribution'){
   const playerId=read(form,'playerId'),response=read(form,'response'),items=parseItems(read(form,'items'));
   if(!playerId||!items||!['bringing','none','unanswered'].includes(response)||(response==='bringing')!==Boolean(items.length))return {error:'Choose a valid response and item(s).'};
   const {error}=await (db as any).rpc(kind==='captain-contribution'?'save_standalone_potluck_captain_contribution':'save_standalone_potluck_contribution',{target_match_id:matchId,target_player_id:playerId,p_response:response,p_items:items});
   if(error)throw error;
  }else return {error:'Unknown potluck action.'};
 }catch(error){
  if(typeof error==='object'&&error!==null&&'message' in error&&error.message==='Player responses closed Friday at noon.')return {error:'Attendance closed Friday at noon. Contact your captain to confirm attendance.'};
  if(typeof error==='object'&&error!==null&&'message' in error&&error.message==='Captain attendance is closed.')return {error:'Captain attendance is closed. You can still edit food for players already attending.'};
  return {error:'Unable to save. Check your access and connection, then try again.'};
 }
 revalidatePath('/matches/'+encodeURIComponent(matchId)+'/potluck');
 if(kind==='contribution'||kind==='captain-contribution')revalidatePath('/matches/'+encodeURIComponent(matchId));
 return {error:''};
}
