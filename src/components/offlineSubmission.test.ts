import test from 'node:test';
import assert from 'node:assert/strict';
import {preventOfflineSubmission} from './offlineSubmission';
test('offline form submission is stopped before an action and an explanation is emitted',()=>{
 const calls:string[]=[];
 const blocked=preventOfflineSubmission({preventDefault:()=>calls.push('prevent'),stopImmediatePropagation:()=>calls.push('stop')},false,()=>calls.push('notice'));
 assert.equal(blocked,true);assert.deepEqual(calls,['prevent','stop','notice']);
});
test('online form submission proceeds normally',()=>{
 const fail=()=>assert.fail('online submit was interfered with');
 assert.equal(preventOfflineSubmission({preventDefault:fail,stopImmediatePropagation:fail},true,fail),false);
});
