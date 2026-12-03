'use server';

import {revalidatePath} from 'next/cache';
import {redirect} from 'next/navigation';
import {getPreparationContext} from '@/services/matches/MatchdayPreparationStore';
import {authorizePreparationSave} from '@/domain/match-roster/PreparationServerPolicy';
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
      const submitted:PreparationResponse={
        status,singlesAvailable:singles==='true',doublesAvailable:doubles==='true',
        category:POTLUCK_CATEGORIES.some(c=>c.value===category)?category as PotluckCategory:'',
        item:read(formData,'item'),
      };
      const result=authorizePreparationSave(context.access,submitted,context.raw.personal);
      if(!result.ok){message=result.message;}
      else{
        const response=result.response;
        const {error}=await (context.client as any).rpc('save_own_matchday_preparation',{
          target_match_id:matchId,p_status:response.status,p_singles:response.singlesAvailable,
          p_doubles:response.doublesAvailable,p_category:response.category,p_item:response.item,p_menu_only:result.menuOnly,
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
