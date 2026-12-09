import 'server-only';
import {gatewayDatabaseAllowed} from './GatewayEnvironment';
import type {SupabaseClient} from '@supabase/supabase-js';
import {createClient} from '@/lib/supabase/server';
import {createAdminClient} from '@/lib/supabase/admin';
import {SupabaseLaunchRepository} from '@/domain/launch/SupabaseLaunchRepository';

export type GatewayAction='status'|'refresh'|'enable_refresh'|'disable_refresh'|'enable_api'|'disable_api'|'enable_mcp'|'disable_mcp'|'disable_all';
export type GatewayState={
  status:string; release_ready:boolean; refresh_enabled:boolean; api_enabled:boolean; mcp_enabled:boolean;
  revision:string|null;previous_revision:string|null;generated_at:string|null;last_checked_at:string|null;
  usage_day:string;requests:number;api_requests:number;mcp_requests:number;bytes:number;daily_limit:number;minute_limit:number;byte_limit:number;
};
export async function manageGateway(action:GatewayAction):Promise<GatewayState|null>{
  if(!gatewayDatabaseAllowed(process.env))return null;
  try{
    // Recheck authorization for every read and mutation; layout alone is insufficient.
    const supabase=await createClient();
    const {data:{user},error}=await supabase.auth.getUser();
    if(error||!user)return null;
    const profile=await new SupabaseLaunchRepository(supabase).getProfileByUserId(user.id);
    if(profile?.role!=='Commissioner'||profile.status!=='Approved')return null;
    if(action==='enable_api'&&process.env.AI_STATS_API_ENABLED!=='true')return null;
    if(action==='enable_mcp'&&(process.env.AI_STATS_API_ENABLED!=='true'||process.env.AI_STATS_MCP_ENABLED!=='true'))return null;
    const db=createAdminClient() as unknown as SupabaseClient;
    const {data,error:rpcError}=await db.rpc('manage_ai_stats_v1',{p_action:action});
    if(rpcError||!data||typeof data!=='object'||Array.isArray(data)||typeof data.release_ready!=='boolean')return null;
    return data as GatewayState;
  }catch{return null;}
}
