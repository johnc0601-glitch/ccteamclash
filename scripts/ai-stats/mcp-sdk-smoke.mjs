import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createMcpTransport} from '../../src/services/aiStats/StatsMcpTransport.ts';

const prefix=process.env.AI_STATS_MCP_TEST_PREFIX;
if(!prefix)throw new Error('Set AI_STATS_MCP_TEST_PREFIX to the isolated pinned SDK install.');
const resolve=createRequire(join(prefix,'package.json')).resolve;
const {Client}=await import(pathToFileURL(resolve('@modelcontextprotocol/sdk/client/index.js')).href);
const {StreamableHTTPClientTransport}=await import(pathToFileURL(resolve('@modelcontextprotocol/sdk/client/streamableHttp.js')).href);
const revision='a'.repeat(64);
const calls=[];
let enabled=true;
const transport=createMcpTransport(async request=>{
  calls.push(request);
  return {status:'ok',revision,schema_version:1,resource:request.resource,data:[{id:'fixture',name:'Test player'}]};
},()=>enabled);
const server=createServer(async(req,res)=>{
  try{
    const chunks=[];for await(const chunk of req)chunks.push(chunk);
    const body=Buffer.concat(chunks);
    const method=req.method??'GET';
    const headers=new Headers();
    for(const [key,value] of Object.entries(req.headers)){
      if(Array.isArray(value))for(const item of value)headers.append(key,item);
      else if(value!==undefined)headers.set(key,value);
    }
    const request=new Request('http://127.0.0.1'+(req.url??'/mcp'),{method,headers,...(method==='POST'?{body}: {})});
    const response=await (method==='POST'?transport.POST(request):method==='DELETE'?transport.DELETE(request):transport.GET(request));
    res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
  }catch{res.writeHead(500);res.end();}
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const url=new URL('http://127.0.0.1:'+server.address().port+'/mcp');
const client=new Client({name:'cctc-independent-sdk-smoke',version:'1.0.0'},{capabilities:{}});
try{
  await client.connect(new StreamableHTTPClientTransport(url));
  const result=await client.listTools();
  assert.equal(result.tools.length,3);
  const data=await client.callTool({name:'search_players',arguments:{q:'Test'}});
  assert.equal(data.isError??false,false);
  assert.equal(JSON.parse(data.content[0].text).data[0].id,'fixture');
  assert.equal(calls.at(-1).filters.q,'Test');
  const invalid=await client.callTool({name:'get_stats_records',arguments:{resource:'profiles'}});
  assert.equal(invalid.isError,true);
  enabled=false;
  assert.equal((await fetch(url)).status,404);
  console.log('Official MCP SDK: connected, discovered tools, retrieved fixture data, rejected private resource and disabled access.');
}finally{await client.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
