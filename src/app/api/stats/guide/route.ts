import {statsGuide} from '@/services/aiStats/StatsGuide';

export const dynamic='force-dynamic';
export function GET(){
  if(process.env.AI_STATS_CENTER_ENABLED!=='true')return new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
  return Response.json(statsGuide,{headers:{'Cache-Control':'public, max-age=0, s-maxage=60','Access-Control-Allow-Origin':'*','X-Content-Type-Options':'nosniff'}});
}
