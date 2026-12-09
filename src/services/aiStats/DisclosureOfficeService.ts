import 'server-only';
import {createClient} from '@/lib/supabase/server';
import {gatewayDatabaseAllowed} from './GatewayEnvironment';
import type {SupabaseClient} from '@supabase/supabase-js';

export type ReviewRow={id:string;name:string;team:string|null;records:number;review_basis:string|null;approved_at:string|null};
export type ReviewAction='adult_reviewed'|'youth_permission_reviewed'|'withdraw';
export async function listReview(q:string,status:string,offset:number):Promise<{status:string;total:number;items:ReviewRow[]}|null>{
  if(!gatewayDatabaseAllowed(process.env))return null;
  try{
    const db=await createClient() as unknown as SupabaseClient;
    const {data,error}=await db.rpc('list_ai_stats_player_review_v1',{p_q:q,p_status:status,p_offset:offset});
    if(error||data?.status!=='ok'||!Array.isArray(data.items)||typeof data.total!=='number')return null;
    return data;
  }catch{return null;}
}
export async function changeReview(ids:string[],action:ReviewAction,attested:boolean):Promise<string>{
  if(!gatewayDatabaseAllowed(process.env))return 'unavailable';
  try{
    const db=await createClient() as unknown as SupabaseClient;
    const {data,error}=await db.rpc('change_ai_stats_player_review_v1',{p_ids:ids,p_action:action,p_attested:attested});
    return error?'unavailable':data?.status??'unavailable';
  }catch{return 'unavailable';}
}
