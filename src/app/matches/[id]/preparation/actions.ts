'use server';

import {revalidatePath} from 'next/cache';
import {redirect} from 'next/navigation';
import {getPreparationContext} from '@/services/matches/MatchdayPreparationStore';
import {authorizePreparationSave} from '@/domain/match-roster/PreparationServerPolicy';
import {parseItems,parseNeeds,responseItems} from '@/domain/match-roster/PotluckInventory';
import {POTLUCK_CATEGORIES,type PreparationResponse,type PotluckCategory} from '@/domain/match-roster/MatchdayPreparation';

export async function saveMatchdayPreparation(_previous:{error:string},formData:FormData):Promise<{error:string}>{
  const matchId=read(formData,'matchId');
  if(!matchId)return {error:'Matchday is missing. Open Matchday again before saving.'};
  const path='/matches/'+encodeURIComponent(matchId)+'/preparation';
  let message='';
  try{
    const context=await getPreparationContext(matchId);
    if(!context?.access||!context.raw.personal)throw new Error('Preparation is not available.');
    const status=read(formData,'status'),category=read(formData,'category');
    const singles=read(formData,'singlesAvailable'),doubles=read(formData,'doublesAvailable'),menuOnly=read(formData,'menuOnly');
    if((status!=='Playing'&&status!=='NotPlaying')||![singles,doubles,menuOnly].every(v=>v==='true'||v==='false')){
      message='Invalid Matchday response.';
    }else if(menuOnly==='false'&&!context.access.attendanceOpen){
      message='Player attendance and round responses closed Friday at noon. Reload to edit potluck only.';
    }else if(menuOnly==='true'&&context.access.attendanceOpen){
      message='Matchday timing changed. Reload to update your response.';
    }else{
      const items=parseItems(read(formData,'items'));
      if(!items)return {error:'Enter valid contributions and quantities.'};
      const submitted:PreparationResponse={
        status,singlesAvailable:singles==='true',doublesAvailable:doubles==='true',
        category:POTLUCK_CATEGORIES.some(c=>c.value===category)?category as PotluckCategory:'',
        item:read(formData,'item'),items,
      };
      const result=authorizePreparationSave(context.access,submitted,context.raw.personal);
      if(!result.ok){message=result.message;}
      else{
        const response=result.response;
        const {error}=await (context.client as any).rpc('save_own_potluck_inventory',{
          target_match_id:matchId,p_status:response.status,p_singles:response.singlesAvailable,
          p_doubles:response.doublesAvailable,p_category:response.category,p_items:responseItems(response),p_menu_only:result.menuOnly,
        });
        if(error){console.error('Preparation transaction failed',error.code);message='We could not confirm your save. Your entries are still here. Check your connection and try again.';}
      }
    }
  }catch{
    message='We could not confirm your save. Your entries are still here. Check your connection or reopen Matchday if the problem continues.';
  }
  // Keep the controlled form mounted for validation or transaction failures.
  if(message)return {error:message};
  revalidatePath(path);
  revalidatePath('/matches/[id]','page');
  revalidatePath('/teams/[id]','page');
  revalidatePath('/');
  revalidatePath('/clubhouse');
  redirect(path+'?saved=1');
}
function read(data:FormData,key:string){const value=data.get(key);return typeof value==='string'?value.trim():'';}

export async function managePotluck(_previous:{error:string},formData:FormData):Promise<{error:string}>{
 const matchId=read(formData,'matchId'),kind=read(formData,'kind');
 try{
  const context=await getPreparationContext(matchId);
  if(!context?.menuAllowed||!context.raw.canManage)return {error:'Only the hosting captain or commissioner can manage this potluck.'};
  if(kind==='needs'){
   const needs=parseNeeds(read(formData,'needs'));
   if(!needs)return {error:'Use up to 20 lines with 120 characters each.'};
   const {error}=await (context.client as any).rpc('manage_potluck_needs',{target_match_id:matchId,p_needs:needs});
   if(error)throw error;
  }else if(kind==='contribution'){
   const items=parseItems(read(formData,'items')),response=read(formData,'response'),playerId=read(formData,'playerId');
   if(!items||!['bringing','none','unanswered'].includes(response)||(response==='bringing')!==Boolean(items.length)||!context.raw.menu?.some(p=>p.playerId===playerId))return {error:'Choose an attending player and a valid contribution.'};
   const {error}=await (context.client as any).rpc('manage_potluck_contribution',{target_match_id:matchId,target_player_id:playerId,p_response:response,p_items:items});
   if(error)throw error;
  }else return {error:'Unknown potluck action.'};
 }catch{return {error:'Unable to save the potluck change. Please reload and try again.'};}
 revalidatePath('/matches/'+encodeURIComponent(matchId)+'/preparation');
 redirect('/matches/'+encodeURIComponent(matchId)+'/preparation?menu=1&saved=1#potluck-menu');
}
