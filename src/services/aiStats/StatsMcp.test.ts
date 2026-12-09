import test from 'node:test';
import assert from 'node:assert/strict';
import {handleMcpMessage,parseToolCall,tools} from './StatsMcp';
import type {StatsRequest} from './StatsRequest';

const version='2025-11-25';
const revision='a'.repeat(64);
const request=(method:string,params?:unknown)=>({jsonrpc:'2.0',id:1,method,params});
const calls:StatsRequest[]=[];
const reader=async (parsed:StatsRequest)=>{calls.push(parsed);return {status:'ok',revision,data:[{name:'Test'}]};};
const send=(method:string,params?:unknown)=>handleMcpMessage(request(method,params),reader,version);
test('initializes supported version with tools only',async()=>{
  const result=await send('initialize',{protocolVersion:version,clientInfo:{name:'test',version:'1'},capabilities:{}});
  assert.equal(result.status,200);
  const body=result.body as {result:{protocolVersion:string;capabilities:Record<string,unknown>}};
  assert.equal(body.result.protocolVersion,version);
  assert.deepEqual(Object.keys(body.result.capabilities),['tools']);
});
test('accepts initialized notification without response',async()=>{
  assert.deepEqual(await handleMcpMessage({jsonrpc:'2.0',method:'notifications/initialized'},reader,version),{status:202,body:null});
});
test('lists three read-only tools',async()=>{
  const result=await send('tools/list');
  assert.equal((result.body as {result:{tools:unknown[]}}).result.tools.length,3);
  assert.ok(tools.every(t=>t.annotations.readOnlyHint&&!t.annotations.destructiveHint));
});
test('player search and record filtering share the stats contract',async()=>{
  const parsed=parseToolCall('search_players',{q:'smith',current_team_id:'team'});
  assert.deepEqual(parsed.filters,{q:'smith',current_team_id:'team'});
  assert.equal(parsed.limit,50);
  const r=await send('tools/call',{name:'get_stats_records',arguments:{resource:'history',filters:{season_id:'s'},limit:100,offset:100,revision}});
  assert.equal(r.status,200);
  assert.equal(calls.at(-1)?.offset,100);
  assert.equal(calls.at(-1)?.revision,revision);
});
test('rejects arbitrary resources, fields, paging and parameter collisions',()=>{
  for(const args of [{resource:'profiles'},{resource:'__proto__'},{resource:'players',filters:{email:'x'}},{resource:'history',limit:101},{resource:'history',offset:50},{resource:'history',filters:{limit:'10'}},{resource:'history',filters:{season_id:1}}])
    assert.throws(()=>parseToolCall('get_stats_records',args));
});
test('disabled snapshot cannot return records',async()=>{
  const result=await handleMcpMessage(request('tools/call',{name:'get_stats_directory'}),async()=>({status:'disabled'}),version);
  assert.equal((result.body as {result:{isError:boolean}}).result.isError,true);
});
test('revision conflicts instruct the AI to restart',async()=>{
  const result=await handleMcpMessage(request('tools/call',{name:'get_stats_directory'}),async()=>({status:'revision_changed'}),version);
  assert.match(JSON.stringify(result.body),/Restart pagination/);
});
test('rejects batch requests and unsupported header versions',async()=>{
  assert.equal((await handleMcpMessage([],reader,version)).status,400);
  assert.equal((await handleMcpMessage(request('ping'),reader,'1900-01-01')).status,400);
});
test('oversized responses are not returned',async()=>{
  const result=await handleMcpMessage(request('tools/call',{name:'get_stats_directory'}),async()=>({status:'ok',revision,data:'x'.repeat(250001)}),version);
  assert.equal((result.body as {result:{isError:boolean}}).result.isError,true);
});
