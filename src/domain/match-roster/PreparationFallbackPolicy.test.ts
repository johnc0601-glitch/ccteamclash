import test from 'node:test';
import assert from 'node:assert/strict';
import {requiresPrivatePreparation} from './PreparationFallbackPolicy';
test('database private attendance takes precedence over deployment flags',()=>{
 assert.equal(requiresPrivatePreparation({privateAttendance:true},false),true);
 assert.equal(requiresPrivatePreparation({privateAttendance:true},true),true);
});
test('explicit legacy match remains compatible, missing RPC fails closed during release',()=>{
 assert.equal(requiresPrivatePreparation({privateAttendance:false},true),false);
 assert.equal(requiresPrivatePreparation(null,true),true);
 assert.equal(requiresPrivatePreparation(null,false),false);
});
test('failed aggregate read cannot enable legacy edits or reveal player lists',()=>{
 assert.equal(requiresPrivatePreparation(null,false,true),true);
 assert.equal(requiresPrivatePreparation({privateAttendance:false},false,true),true);
});
