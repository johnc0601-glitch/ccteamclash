import test from 'node:test';
import assert from 'node:assert/strict';
import {invalidatePublishedResult,runResultSupplement,RESULT_CACHE_TAGS,RESULT_SURFACE_PATHS} from './resultPublicationRefresh';
test('canonical publication invalidates both surfaces including match aliases',()=>{
 const tags:string[]=[],paths:string[]=[],errors:string[]=[];
 invalidatePublishedResult('match/a',{tag:t=>tags.push(t),path:(p,type)=>paths.push(p+(type?':'+type:'')),onError:a=>errors.push(a)});
 assert.deepEqual(tags,[...RESULT_CACHE_TAGS]);
 assert.deepEqual(paths.slice(0,RESULT_SURFACE_PATHS.length),[...RESULT_SURFACE_PATHS]);
 assert.ok(paths.includes('/matches/[id]:page'));
 assert.ok(paths.includes('/matches/match%2Fa'));
 assert.ok(paths.includes('/teams/[id]:page'));
 assert.deepEqual(errors,[]);
});
test('refresh failure does not prevent remaining invalidations',()=>{
 const tags:string[]=[],paths:string[]=[],errors:string[]=[];
 invalidatePublishedResult('m',{tag:t=>{if(t==='public:homepage')throw Error('cache');tags.push(t);},path:p=>paths.push(p),onError:a=>errors.push(a)});
 assert.deepEqual(errors,['public:homepage']);
 assert.ok(tags.includes('public:stats'));
 assert.ok(paths.includes('/account'));
});
test('supplemental error is reported without failing committed result',async()=>{
 const calls:string[]=[];
 await runResultSupplement('playoffs',async()=>{throw Error('unavailable');},a=>calls.push(a));
 await runResultSupplement('pulse',async()=>{calls.push('pulse');},a=>calls.push(a));
 assert.deepEqual(calls,['playoffs','pulse']);
});
