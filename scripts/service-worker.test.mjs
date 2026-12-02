import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../public/sw.js',import.meta.url),'utf8');
function worker(){
  const listeners=new Map(), notifications=[], opened=[];
  const self={
    location:{origin:'https://pilot.example.test'},
    addEventListener:(name,handler)=>listeners.set(name,handler),
    registration:{showNotification:async(title,options)=>notifications.push({title,options})},
    clients:{matchAll:async()=>[],openWindow:async url=>opened.push(url)},
  };
  vm.runInNewContext(source,{self,URL,Response,Promise});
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
