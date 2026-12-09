import {readStatsSnapshot} from '@/services/aiStats/StatsSnapshotReader';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
export async function GET(request:Request){
  if(process.env.AI_STATS_API_ENABLED!=='true')return Response.json({error:'Stats gateway unavailable'},{status:404,headers});
  const params=new URL(request.url).searchParams;
  if([...params.keys()].some(k=>k!=='index'&&k!=='revision')||params.getAll('index').length>1||params.getAll('revision').length>1)return Response.json({error:'Invalid archive request'},{status:400,headers});
  const raw=params.get('index')??'0';
  const revision=params.get('revision');
  if(!/^(0|[1-9][0-9]?)$/.test(raw)||Number(raw)>33||(revision!==null&&!/^[a-f0-9]{64}$/.test(revision))||(Number(raw)>0&&revision===null))return Response.json({error:'Invalid archive request'},{status:400,headers});
  const data=await readStatsSnapshot({resource:'archive',filters:{},limit:1,offset:Number(raw),revision,download:false});
  if(data.status==='ok')return Response.json(data,{headers});
  const status=data.status==='disabled'?404:data.status==='invalid'?400:data.status==='revision_changed'?409:data.status==='rate_limited'?429:data.status==='too_large'?413:503;
  return Response.json({error:status===409?'Dataset changed. Restart the download.':status===429?'Shared gateway budget reached.':'Archive unavailable.'},{status,headers:status===429?{...headers,'Retry-After':'60'}:headers});
}
