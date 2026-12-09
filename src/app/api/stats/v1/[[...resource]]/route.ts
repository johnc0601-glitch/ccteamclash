import type {SupabaseClient} from '@supabase/supabase-js';
import {createAdminClient} from '@/lib/supabase/admin';
import {parseStatsRequest} from '@/services/aiStats/StatsRequest';

export const runtime='nodejs';
export const dynamic='force-dynamic';

function failure(status: number, error: string, extra: Record<string,unknown> = {}) {
  return Response.json({error,...extra},{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}

export async function GET(request: Request, context: {params: Promise<{resource?: string[]}>}) {
  // Both this environment flag and the private DB exposure gate must be enabled.
  if(process.env.AI_STATS_API_ENABLED !== 'true') return failure(404,'Stats gateway unavailable');
  const url=new URL(request.url);
  if(url.search.length>2048) return failure(400,'Query too long');
  let parsed: ReturnType<typeof parseStatsRequest>;
  try {
    const {resource=[]}=await context.params;
    parsed=parseStatsRequest(resource,url.searchParams);
  } catch {
    return failure(400,'Invalid resource, filter or pagination. See the API directory.');
  }
  try {
    const db=createAdminClient() as unknown as SupabaseClient;
    const {data,error}=await db.rpc('read_ai_stats_v1',{
      p_resource:parsed.resource,p_filters:parsed.filters,p_limit:parsed.limit,
      p_offset:parsed.offset,p_revision:parsed.revision,
    });
    if(error || !data || typeof data!=='object' || Array.isArray(data)) return failure(503,'Stats temporarily unavailable');
    switch(data.status) {
      case 'disabled': return failure(404,'Stats gateway unavailable');
      case 'unavailable': return failure(503,'Stats temporarily unavailable');
      case 'invalid': return failure(400,'Invalid request');
      case 'revision_changed': return failure(409,'Dataset changed. Restart pagination.',{revision:data.revision});
      case 'too_large': return failure(413,'Response too large. Use a smaller limit.');
      case 'ok': break;
      default: return failure(503,'Stats temporarily unavailable');
    }
    if(typeof data.revision!=='string' || !/^[a-f0-9]{64}$/.test(data.revision)) return failure(503,'Stats temporarily unavailable');
    const body=JSON.stringify(data);
    if(Buffer.byteLength(body,'utf8')>1500000) return failure(413,'Response too large. Use a smaller limit.');
    const headers: Record<string,string>={
      'Content-Type':'application/json; charset=utf-8',
      // Short shared cache only; purge cached responses if withdrawing data.
      'Cache-Control':'public, max-age=0, s-maxage=60, must-revalidate',
      'X-Content-Type-Options':'nosniff',
      'Access-Control-Allow-Origin':'*',
      'X-Stats-Revision':data.revision,
    };
    if(parsed.download) headers['Content-Disposition']='attachment; filename="ccteamclash-'+parsed.resource+'-'+data.revision.slice(0,12)+'-'+parsed.offset+'.json"';
    return new Response(body,{headers});
  } catch {
    return failure(503,'Stats temporarily unavailable');
  }
}
