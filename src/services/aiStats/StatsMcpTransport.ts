import {handleMcpMessage} from './StatsMcp';
import type {StatsRequest} from './StatsRequest';
import type {StatsResponse} from './StatsSnapshotReader';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
type Reader=(parsed:StatsRequest)=>Promise<StatsResponse>;
export function createMcpTransport(read:Reader, enabled:()=>boolean){
function originAllowed(request:Request){
  const origin=request.headers.get('origin');
  if(origin===null)return true;
  // Explicit browser origins only; server-to-server clients generally omit Origin.
  const allowed=new Set(['https://ccteamclash.com','https://app.ccteamclash.com',...(process.env.AI_STATS_MCP_ORIGINS??'').split(',').map(s=>s.trim()).filter(Boolean)]);
  return allowed.has(origin);
}
function guard(request:Request){
  if(!enabled())return new Response(null,{status:404,headers});
  if(!originAllowed(request))return new Response(null,{status:403,headers});
  return null;
}
function rpcError(status:number,code:number,message:string){
  return Response.json({jsonrpc:'2.0',id:null,error:{code,message}},{status,headers});
}
async function readBody(request:Request):Promise<unknown>{
  const max=16384;
  const length=request.headers.get('content-length');
  if(length!==null&&(!/^\d+$/.test(length)||Number(length)>max))throw new RangeError('Body too large');
  if(!request.body)throw new SyntaxError('Missing body');
  const reader=request.body.getReader();
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let size=0,text='';
  try{
    while(true){
      const next=await reader.read();
      if(next.done)break;
      size+=next.value.byteLength;
      if(size>max){await reader.cancel();throw new RangeError('Body too large');}
      text+=decoder.decode(next.value,{stream:true});
    }
    text+=decoder.decode();
    return JSON.parse(text);
  }finally{reader.releaseLock();}
}
async function POST(request:Request){
  const blocked=guard(request);if(blocked)return blocked;
  const type=request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if(type!=='application/json')return new Response(null,{status:415,headers});
  const accept=request.headers.get('accept')??'';
  const media=accept.split(',').map(s=>s.split(';')[0].trim().toLowerCase());
  if(!media.includes('application/json')||!media.includes('text/event-stream'))return new Response(null,{status:406,headers});
  let message:unknown;
  try{message=await readBody(request);}
  catch(error){return error instanceof RangeError?rpcError(413,-32600,'Request too large'):rpcError(400,-32700,'Parse error');}
  const result=await handleMcpMessage(message,read,request.headers.get('mcp-protocol-version'));
  return result.body===null?new Response(null,{status:result.status,headers}):Response.json(result.body,{status:result.status,headers});
}
function GET(request:Request){return guard(request)??new Response(null,{status:405,headers:{...headers,Allow:'POST'}});}
function DELETE(request:Request){return guard(request)??new Response(null,{status:405,headers:{...headers,Allow:'POST'}});}

return {POST,GET,DELETE};
}
