import {filtersByResource,parseStatsRequest,type StatsRequest} from './StatsRequest';
import type {StatsResponse} from './StatsSnapshotReader';

export const legacyVersions=['2025-11-25','2025-06-18','2025-03-26'] as const;
const annotations={readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false};
const paging={
  limit:{type:'integer',minimum:1,maximum:100,default:50},
  offset:{type:'integer',minimum:0,maximum:100000},
  revision:{type:'string',pattern:'^[a-f0-9]{64}$',description:'Use revision from prior page; required for offset > 0.'},
};
const stringFilter={type:'string',minLength:1,maxLength:120};
export const tools=[
  {name:'get_stats_directory',description:'Discover published CCTeamClash dataset resources, supported filters, counts, revision, and freshness. Call first. No private records.',
   annotations,inputSchema:{type:'object',properties:{},additionalProperties:false}},
  {name:'search_players',description:'Find published player identities by name substring and optional current team ID. Use player IDs in other queries.',
   annotations,inputSchema:{type:'object',properties:{q:stringFilter,current_team_id:stringFilter,...paging},required:['q'],additionalProperties:false}},
  {name:'get_stats_records',description:'Read a page of official league records. Use directory to discover filter fields. Join current contests to contest_players and schedule by IDs. Historical history is per player; do not double-count doubles when calculating team totals. Read current and historical CI separately. Follow next_offset and keep revision fixed.',
   annotations,inputSchema:{type:'object',properties:{resource:{type:'string',enum:Object.keys(filtersByResource)},filters:{type:'object',additionalProperties:stringFilter},...paging},required:['resource'],additionalProperties:false}},
];
function isObject(value:unknown):value is Record<string,unknown> {
  return !!value && typeof value==='object' && !Array.isArray(value);
}
function onlyKeys(obj:Record<string,unknown>,keys:string[]) {
  if(Object.keys(obj).some(k=>!keys.includes(k))) throw new Error('Unknown argument');
}
export function parseToolCall(name:string, input:unknown):StatsRequest {
  const args=input===undefined?{}:input;
  if(!isObject(args)) throw new Error('Arguments must be an object');
  if(name==='get_stats_directory') {
    onlyKeys(args,[]);
    return parseStatsRequest([],new URLSearchParams());
  }
  const params=new URLSearchParams();
  let resource:string;
  if(name==='search_players'){
    onlyKeys(args,['q','current_team_id','limit','offset','revision']);
    if(typeof args.q!=='string') throw new Error('Missing player search');
    resource='players';
    params.set('q',args.q);
    if(args.current_team_id!==undefined){
      if(typeof args.current_team_id!=='string') throw new Error('Invalid team');
      params.set('current_team_id',args.current_team_id);
    }
  } else if(name==='get_stats_records'){
    onlyKeys(args,['resource','filters','limit','offset','revision']);
    if(typeof args.resource!=='string'||!Object.hasOwn(filtersByResource,args.resource)) throw new Error('Unknown resource');
    resource=args.resource;
    if(args.filters!==undefined){
      if(!isObject(args.filters)) throw new Error('Invalid filters');
      for(const [k,v] of Object.entries(args.filters)){
        if(!(filtersByResource[resource as keyof typeof filtersByResource] as readonly string[]).includes(k)||typeof v!=='string') throw new Error('Invalid filter');
        params.set(k,v);
      }
    }
  } else throw new Error('Unknown tool');
  const limit=args.limit??50;
  if(typeof limit!=='number'||!Number.isSafeInteger(limit)||limit<1||limit>100) throw new Error('Invalid page size');
  params.set('limit',String(limit));
  if(args.offset!==undefined){
    if(typeof args.offset!=='number'||!Number.isSafeInteger(args.offset)) throw new Error('Invalid offset');
    params.set('offset',String(args.offset));
  }
  if(args.revision!==undefined){
    if(typeof args.revision!=='string') throw new Error('Invalid revision');
    params.set('revision',args.revision);
  }
  if(params.toString().length>2048) throw new Error('Query too long');
  return parseStatsRequest([resource],params);
}
type Reader=(request:StatsRequest)=>Promise<StatsResponse>;
type Id=string|number|null;
const rpcError=(id:Id,code:number,message:string)=>({jsonrpc:'2.0',id,error:{code,message}});
const rpcResult=(id:Id,result:unknown)=>({jsonrpc:'2.0',id,result});
const toolError=(message:string)=>({content:[{type:'text',text:message}],isError:true});
export async function handleMcpMessage(message:unknown,read:Reader,headerVersion:string|null):Promise<{status:number;body:unknown}> {
  if(!isObject(message)||message.jsonrpc!=='2.0'||typeof message.method!=='string') return {status:400,body:rpcError(null,-32600,'Invalid Request')};
  const id=message.id;
  if(id!==undefined&&!(typeof id==='string'||(typeof id==='number'&&Number.isSafeInteger(id)))) return {status:400,body:rpcError(null,-32600,'Invalid request ID')};
  const requestId=(id??null) as Id;
  const method=message.method;
  if(headerVersion&&!legacyVersions.some(v=>v===headerVersion)) return {status:400,body:rpcError(requestId,-32600,'Unsupported protocol version')};
  if(message.params!==undefined&&!isObject(message.params)) return {status:400,body:rpcError(requestId,-32602,'Invalid params')};
  const params=message.params as Record<string,unknown>|undefined;
  if(id===undefined){
    if(method==='notifications/initialized'||method==='notifications/cancelled') return {status:202,body:null};
    return {status:400,body:null};
  }
  const ok=(result:unknown)=>({status:200,body:rpcResult(requestId,result)});
  if(method==='initialize'){
    const requested=params?.protocolVersion;
    if(typeof requested!=='string'||!isObject(params?.capabilities)||!isObject(params?.clientInfo)) return {status:400,body:rpcError(requestId,-32602,'Invalid initialize request')};
    return ok({protocolVersion:legacyVersions.some(v=>v===requested)?requested:legacyVersions[0],capabilities:{tools:{listChanged:false}},serverInfo:{name:'ccteamclash-stats',version:'0.1.0'},instructions:'Read-only official league data. Discover resources first. Keep pagination revisions fixed. Derive statistics from source records; distinguish structural points from contest points. Historical rules may differ.'});
  }
  if(method==='ping') return ok({});
  if(method==='tools/list') {
    if(params?.cursor!==undefined) return {status:200,body:rpcError(requestId,-32602,'No additional tool pages')};
    return ok({tools});
  }
  if(method==='tools/call'){
    if(typeof params?.name!=='string'||!tools.some(t=>t.name===params.name)) return {status:200,body:rpcError(requestId,-32602,'Unknown tool')};
    let parsed:StatsRequest;
    try {parsed=parseToolCall(params.name,params.arguments);}
    catch {return ok(toolError('Invalid resource, filter or pagination. Consult get_stats_directory.'));}
    try{
      const result=await read(parsed);
      if(result.status!=='ok'){
        if(result.status==='revision_changed') return ok(toolError('Dataset revision changed. Restart pagination at offset 0.'));
        if(result.status==='rate_limited') return ok(toolError('Gateway request budget reached. Try later.'));
        if(result.status==='too_large') return ok(toolError('Response too large. Reduce limit.'));
        return ok(toolError('Stats are temporarily unavailable or disabled.'));
      }
      const text=JSON.stringify(result);
      if(Buffer.byteLength(text,'utf8')>250000) return ok(toolError('Response too large for MCP. Reduce limit.'));
      return ok({content:[{type:'text',text}]});
    }catch{return ok(toolError('Stats temporarily unavailable.'));}
  }
  return {status:200,body:rpcError(requestId,-32601,'Method not found')};
}
