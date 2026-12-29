import test from 'node:test';
import assert from 'node:assert/strict';
import {isAuthRefreshConflict,refreshClaimsWithRetry} from './authRefreshConflict';
const conflict={status:409,code:'conflict'};
test('only concurrent auth refresh conflicts qualify',()=>{
  assert.equal(isAuthRefreshConflict(conflict),true);
  for(const other of [null,{}, {status:409,code:'other'}, {status:401,code:'conflict'}, {code:'refresh_token_not_found'}]) assert.equal(isAuthRefreshConflict(other),false);
});
test('a transient refresh conflict retries once and recovers',async()=>{
 let reads=0,pauses=0;
 await refreshClaimsWithRetry(async()=>({error:++reads===1?conflict:null}),async()=>{pauses++});
 assert.equal(reads,2);assert.equal(pauses,1);
});
test('persistent conflicts and unrelated failures do not retry indefinitely',async()=>{
 let reads=0;
 await assert.rejects(refreshClaimsWithRetry(async()=>{reads++;throw conflict},async()=>{}),e=>e===conflict);
 assert.equal(reads,2);
 reads=0;const missing={code:'refresh_token_not_found'};
 await assert.rejects(refreshClaimsWithRetry(async()=>{reads++;return {error:missing}},async()=>{}),e=>e===missing);
 assert.equal(reads,1);
});
