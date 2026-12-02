'use server';

import {revalidatePath} from 'next/cache';
import {redirect} from 'next/navigation';
import {createAdminClient} from '@/lib/supabase/admin';
import {getPreparationContext,readPreparation} from '@/services/matches/MatchdayPreparationStore';
import {authorizePreparationSave} from '@/domain/match-roster/PreparationServerPolicy';
import {POTLUCK_CATEGORIES,type PreparationResponse,type PotluckCategory} from '@/domain/match-roster/MatchdayPreparation';

export async function saveMatchdayPreparation(formData:FormData){
  const matchId=read(formData,'matchId');
  if(!matchId)redirect('/schedule');
  const path='/matches/'+encodeURIComponent(matchId)+'/preparation';
  let message='';
  try{
    const context=await getPreparationContext(matchId);
    const saved=await readPreparation(matchId);
    if(!context||!saved)throw new Error('Preparation is not available.');
    const status=read(formData,'status');
    const category=read(formData,'category');
    if(status!=='Playing'&&status!=='NotPlaying')throw new Error('Choose Yes or No.');
    const submitted:PreparationResponse={
      status,singlesAvailable:read(formData,'singlesAvailable')==='true',
      doublesAvailable:read(formData,'doublesAvailable')==='true',
      category:POTLUCK_CATEGORIES.some(c=>c.value===category)?category as PotluckCategory:'',
      item:read(formData,'item'),
    };
    const result=authorizePreparationSave(context.access,submitted,saved.initial);
    if(!result.ok){message=result.message;}
    else{
      const response=result.response;
      const {error}=await (createAdminClient() as any).rpc('save_launch_match_preparation',{
        actor_user_id:context.user.id,target_match_id:matchId,target_team_id:context.access.teamId,
        response_status:response.status,singles:response.singlesAvailable,doubles:response.doublesAvailable,
        food_category:response.category||null,food_item:response.item,
      });
      if(error){console.error('Preparation transaction failed',error.code);message='Response could not be saved. Please reload and try again.';}
    }
  }catch{
    message='Preparation is unavailable or could not be saved. Please reload and try again.';
  }
  if(message)redirect(path+'?error='+encodeURIComponent(message));
  revalidatePath(path);
  revalidatePath('/matches/[id]','page');
  revalidatePath('/teams/[id]','page');
  revalidatePath('/');
  redirect(path+'?saved=1');
}
function read(data:FormData,key:string){const value=data.get(key);return typeof value==='string'?value.trim():'';}
