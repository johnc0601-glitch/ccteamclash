import test from 'node:test';
import assert from 'node:assert/strict';
import {requestStatisticsSnapshot} from './requestStatisticsSnapshot';
import {readAllPages,readIdBatches} from './readAllPages';
test('parallel and subsequent reads share a request-local load',async()=>{
 let calls=0;const source={async getPublishedChallengeResults(){calls++;return [];}};
 const first=requestStatisticsSnapshot(source);
 await Promise.all([first.getPublishedChallengeResults(),first.getPublishedChallengeResults()]);
 await first.getPublishedChallengeResults();
 assert.equal(calls,1);
 await requestStatisticsSnapshot(source).getPublishedChallengeResults();
 assert.equal(calls,2);
});
test('failed snapshot is retryable',async()=>{
 let calls=0;const snapshot=requestStatisticsSnapshot({async getPublishedChallengeResults(){if(++calls===1)throw Error('offline');return [];}});
 await assert.rejects(snapshot.getPublishedChallengeResults(),/offline/);
 assert.deepEqual(await snapshot.getPublishedChallengeResults(),[]);
});
test('pagination does not stop on an unexpectedly short page or swallow errors',async()=>{
 const data=[1,2,3,4,5];
 assert.deepEqual(await readAllPages(async(start)=>({data:data.slice(start,start+2),error:null}),4),data);
 await assert.rejects(readAllPages(async(start)=>start?{data:null,error:Error('page failed')}:{data:[1],error:null}),/page failed/);
});
test('ID batches deduplicate and skip empty inputs',async()=>{
 const batches:string[][]=[];
 const read=async(ids:string[])=>{batches.push(ids);return ids;};
 assert.deepEqual(await readIdBatches(['a','b','a','c'],read,2),['a','b','c']);
 assert.deepEqual(batches,[['a','b'],['c']]);
 assert.deepEqual(await readIdBatches([],read),[]);
});
