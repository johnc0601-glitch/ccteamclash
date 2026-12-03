import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../public/sw.js',import.meta.url),'utf8');
function worker(network=async()=>{throw Error('offline');}){
  const listeners=new Map(), notifications=[], opened=[];
  const self={
    location:{origin:'https://pilot.example.test'},
    addEventListener:(name,handler)=>listeners.set(name,handler),
    registration:{showNotification:async(title,options)=>notifications.push({title,options})},
    clients:{matchAll:async()=>[],openWindow:async url=>opened.push(url)},
  };
  vm.runInNewContext(source,{self,URL,Response,Promise,fetch:network});
  async function fire(name,event){
    let work;
    listeners.get(name)({...event,waitUntil:p=>{work=p;}});
    await work;
  }
  return {listeners,notifications,opened,fire};
}
test('push links stay on the app origin and preserve valid match paths',async()=>{
  const w=worker();
  for(const url of ['//outside.example/','/\\outside.example/','https://outside.example/','/matches/test/preparation?source=push']){
    await w.fire('push',{data:{json:()=>({title:'Reminder',url})}});
  }
  assert.deepEqual(w.notifications.map(n=>n.options.data.url),['/','/','/','/matches/test/preparation?source=push']);
});
test('notification click revalidates destination',async()=>{
  const w=worker();
  await w.fire('notificationclick',{notification:{close(){},data:{url:'//outside.example/'}}});
  assert.deepEqual(w.opened,['/']);
});
test('non-navigation and form submissions are not intercepted',()=>{
  const w=worker();
  for(const request of [{mode:'navigate',method:'POST'},{mode:'cors',method:'POST'},{mode:'cors',method:'GET'}]){
    w.listeners.get('fetch')({request,respondWith(){assert.fail('Unexpected offline interception');}});
  }
});
test('malformed push payload safely falls back',async()=>{
  const w=worker();
  await w.fire('push',{data:{json:()=>null}});
  assert.equal(w.notifications[0].title,'Team Clash');
  assert.equal(w.notifications[0].options.data.url,'/');
});

test('offline document is available without caches, scripts or a previous successful visit',async()=>{
 const w=worker();let response;
 w.listeners.get('fetch')({request:{mode:'navigate',method:'GET',url:'https://pilot.example.test/account'},respondWith:p=>response=p});
 const page=await response;
 assert.equal(page.status,503);
 assert.equal(page.headers.get('Cache-Control'),'no-store');
 const html=await page.text();
 assert.match(html,/You're offline/);
 assert.match(html,/last action may not have reached/);
 assert.ok(!html.includes('/account'));
 assert.ok(!html.includes('<script'));
 assert.ok(!html.includes('_next'));
});
test('successful online navigation is returned unchanged and never cached',async()=>{
 const original=new Response('online private response',{status:200});
 const w=worker(async()=>original);let response;
 w.listeners.get('fetch')({request:{mode:'navigate',method:'GET',url:'https://pilot.example.test/clubhouse'},respondWith:p=>response=p});
 assert.equal(await response,original);
});
test('cross-origin navigations are not intercepted',()=>{
 const w=worker();
 w.listeners.get('fetch')({request:{mode:'navigate',method:'GET',url:'https://other.example.test/'},respondWith:()=>assert.fail('cross-origin navigation intercepted')});
});

test('navigation uses network without reusing browser HTTP cache',async()=>{
 const calls=[];const w=worker(async(request,options)=>{calls.push([request.url,options.cache]);return new Response('live');});
 let response;w.listeners.get('fetch')({request:{mode:'navigate',method:'GET',url:'https://pilot.example.test/account'},respondWith:p=>response=p});
 assert.equal(await (await response).text(),'live');
 assert.deepEqual(calls,[['https://pilot.example.test/account','no-store']]);
});
test('offline retry keeps the current page without embedding its private URL',async()=>{
 const w=worker();let response;
 w.listeners.get('fetch')({request:{mode:'navigate',method:'GET',url:'https://pilot.example.test/account?private=test'},respondWith:p=>response=p});
 const html=await (await response).text();
 assert.match(html,/<a href="">Retry this page<\/a>/);
 assert.ok(!html.includes('private=test'));
});
