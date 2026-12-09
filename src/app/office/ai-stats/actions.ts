'use server';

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
