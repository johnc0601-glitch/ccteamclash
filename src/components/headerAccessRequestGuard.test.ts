import test from 'node:test';
import assert from 'node:assert/strict';
import {createAccessRequestGuard,shouldRefreshAccess} from './headerAccessRequestGuard';
test('a response from the previous session cannot overwrite new access',()=>{
 const guard=createAccessRequestGuard();
 const old=guard.begin();guard.invalidate();
 const next=guard.begin();
 assert.equal(guard.current(old),false);
 assert.equal(guard.current(next),true);
 guard.invalidate();assert.equal(guard.current(next),false);
});
test('out-of-order background refreshes cannot overwrite newer state',()=>{
 const guard=createAccessRequestGuard();const first=guard.begin(),second=guard.begin();
 assert.equal(guard.current(first),false);assert.equal(guard.current(second),true);
});

test('passive refresh events coalesce without delaying explicit invalidation',()=>{
 assert.equal(shouldRefreshAccess({inFlight:false,lastSuccess:null,now:1000}),true);
 assert.equal(shouldRefreshAccess({inFlight:true,lastSuccess:null,now:1000}),false);
 assert.equal(shouldRefreshAccess({inFlight:false,lastSuccess:1000,now:1100}),false);
 assert.equal(shouldRefreshAccess({inFlight:false,lastSuccess:1000,now:6000}),true);
 assert.equal(shouldRefreshAccess({inFlight:true,lastSuccess:1000,now:1100,force:true}),false);
 assert.equal(shouldRefreshAccess({inFlight:false,lastSuccess:1000,now:1100,force:true}),true);
});
