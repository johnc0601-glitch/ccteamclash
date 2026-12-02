import test from 'node:test';
import assert from 'node:assert/strict';
import {createAccessRequestGuard} from './headerAccessRequestGuard';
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
