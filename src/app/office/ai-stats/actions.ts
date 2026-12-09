'use server';

import {changeReview,type ReviewAction} from '@/services/aiStats/DisclosureOfficeService';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {manageGateway,type GatewayAction} from '@/services/aiStats/GatewayOfficeService';

export async function changeGateway(formData:FormData){
  const action=formData.get('action');
  const allowed:GatewayAction[]=['refresh','enable_refresh','disable_refresh','enable_api','disable_api','enable_mcp','disable_mcp','disable_all'];
  if(typeof action!=='string'||!allowed.includes(action as GatewayAction))redirect('/office/ai-stats?notice=invalid');
  const result=await manageGateway(action as GatewayAction);
  revalidatePath('/office/ai-stats');
  const notice=!result?'unavailable':result.status==='not_ready'?'not_ready':result.status==='busy'?'busy':result.status==='unchanged'?'unchanged':result.status==='refreshed'?'refreshed':result.status==='ok'?'saved':'unavailable';
  redirect('/office/ai-stats?notice='+notice);
}

export async function changePlayerReview(formData:FormData){
  const action=formData.get('review_action');
  const ids=formData.getAll('player_id');
  const allowed:ReviewAction[]=['adult_reviewed','youth_permission_reviewed','withdraw'];
  if(typeof action!=='string'||!allowed.includes(action as ReviewAction)||ids.length<1||ids.length>20||ids.some(id=>typeof id!=='string'||id.length<1||id.length>200)||new Set(ids).size!==ids.length||formData.get('attested')!=='yes'||(action==='youth_permission_reviewed'&&ids.length!==1))redirect('/office/ai-stats?review_notice=invalid#player-review');
  const result=await changeReview(ids as string[],action as ReviewAction,true);
  revalidatePath('/office/ai-stats');
  redirect('/office/ai-stats?review_notice='+(['ok','ineligible','invalid','forbidden'].includes(result)?result:'unavailable')+'#player-review');
}
