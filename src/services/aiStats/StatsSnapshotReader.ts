import 'server-only';
import {gatewayDatabaseAllowed} from './GatewayEnvironment';
import type {SupabaseClient} from '@supabase/supabase-js';
import {createAdminClient} from '@/lib/supabase/admin';
import type {StatsRequest} from './StatsRequest';

export type StatsResponse = {status:string; revision?:string; [key:string]:unknown};
export async function readStatsSnapshot(parsed:StatsRequest | (Omit<StatsRequest,'resource'> & {resource:'archive'}), channel:'api'|'mcp'='api'):Promise<StatsResponse> {
  if(!gatewayDatabaseAllowed(process.env)||process.env.AI_STATS_API_ENABLED !== 'true') return {status:'disabled'};
  try {
    const db=createAdminClient() as unknown as SupabaseClient;
    const {data,error}=await db.rpc('read_ai_stats_v1',{
      p_resource:parsed.resource,p_filters:parsed.filters,p_limit:parsed.limit,
      p_offset:parsed.offset,p_revision:parsed.revision,p_channel:channel,
    });
    if(error || !data || typeof data!=='object' || Array.isArray(data)) return {status:'unavailable'};
    if(data.status==='ok' && (typeof data.revision!=='string' || !/^[a-f0-9]{64}$/.test(data.revision))) return {status:'unavailable'};
    if(Buffer.byteLength(JSON.stringify(data),'utf8')>1500000) return {status:'too_large'};
    return data as StatsResponse;
  } catch {
    return {status:'unavailable'};
  }
}
