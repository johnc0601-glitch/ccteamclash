// Run actual Next route handlers using next dev, without database credentials.
// Full production-build smoke can be run separately with verified staging configuration.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';

const port=39721;
const base='http://127.0.0.1:'+port;
async function run(name,flags,checks){
  const env={...process.env,...flags,PORT:String(port),HOSTNAME:'127.0.0.1'};
  // Never allow this smoke test to reach a database, even if inherited CI secrets exist.
  delete env.NEXT_PUBLIC_SUPABASE_URL;
  delete env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  delete env.SUPABASE_SERVICE_ROLE_KEY;
  env.VERCEL_ENV='preview';
  const server=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','-H','127.0.0.1','-p',String(port)],{env,stdio:['ignore','pipe','pipe']});
  let logs='';
  server.stdout.on('data',b=>{logs=(logs+b).slice(-4000);});
  server.stderr.on('data',b=>{logs=(logs+b).slice(-4000);});
  try{
    let ready=false;
    for(let i=0;i<160;i++){
      if(server.exitCode!==null)throw new Error('Next server exited: '+logs);
      try{await fetch(base+'/api/stats/v1',{signal:AbortSignal.timeout(5000)});ready=true;break;}catch{}
      await sleep(250);
    }
    assert.ok(ready,'Next server did not start');
    for(const [path,status,options] of checks){
      const result=await fetch(base+path,{redirect:'manual',...options,signal:AbortSignal.timeout(30000)});
      assert.equal(result.status,status,name+' '+path);
      if(path.startsWith('/api/stats')&&status!==200)assert.match(result.headers.get('cache-control')??'',/no-store/);
      const body=await result.text();
      if(status!==200)assert.doesNotMatch(body,/"data":\s*\[/);
      if(path==='/api/stats/guide'&&status===200)assert.equal(Object.keys(JSON.parse(body).resources).length,15);
      console.log(name+' '+path+' '+status);
    }
  }finally{
    if(server.exitCode===null){const exited=once(server,'exit');server.kill('SIGTERM');await exited;}
  }
}
const mcp={method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json, text/event-stream'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'get_stats_directory',arguments:{}}})};
await run('disabled',{AI_STATS_API_ENABLED:'false',AI_STATS_MCP_ENABLED:'false',AI_STATS_CENTER_ENABLED:'false'},[
  ['/api/stats/v1',404],['/api/stats/v1/players',404],['/api/stats/v1/archive?index=0',404],['/api/stats/guide',404],['/stats/ai',404],['/mcp',404,mcp]
]);
await run('documentation-only',{AI_STATS_API_ENABLED:'false',AI_STATS_MCP_ENABLED:'false',AI_STATS_CENTER_ENABLED:'true'},[
  ['/api/stats/guide',200],['/api/stats/v1',404],['/mcp',404,mcp]
]);
await run('missing-db-binding',{AI_STATS_API_ENABLED:'true',AI_STATS_MCP_ENABLED:'true',AI_STATS_CENTER_ENABLED:'false'},[
  ['/api/stats/v1',404],['/api/stats/v1/archive?index=0',404]
]);
console.log('Next route HTTP smoke checks passed.');
