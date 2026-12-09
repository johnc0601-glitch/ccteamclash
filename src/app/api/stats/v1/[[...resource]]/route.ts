import {readStatsSnapshot} from '@/services/aiStats/StatsSnapshotReader';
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
    const data=await readStatsSnapshot(parsed);
    switch(data.status) {
      case 'disabled': return failure(404,'Stats gateway unavailable');
      case 'unavailable': return failure(503,'Stats temporarily unavailable');
      case 'rate_limited': return Response.json({error:'Gateway request budget reached'},{status:429,headers:{'Cache-Control':'no-store','Retry-After':'60'}});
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
      // Recheck disclosure and budget gates on every data request.
      'Cache-Control':'private, no-store, max-age=0',
      'Vercel-CDN-Cache-Control':'no-store',
      'CDN-Cache-Control':'no-store',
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
