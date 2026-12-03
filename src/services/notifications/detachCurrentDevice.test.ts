import test from 'node:test';
import assert from 'node:assert/strict';
import {detachCurrentDevice} from './detachCurrentDevice';
test('sign-out cleanup removes the exact current endpoint and local subscription',async()=>{
 const endpoints:string[]=[];let local=0;
 assert.deepEqual(await detachCurrentDevice({endpoint:'current-device',unsubscribe:async()=>{local++;return true;}},async endpoint=>{endpoints.push(endpoint);return true;}),{serverRemoved:true,localRemoved:true});
 assert.deepEqual(endpoints,['current-device']);assert.equal(local,1);
});
test('server failure still attempts local revocation, and reports incomplete cleanup',async()=>{
 assert.deepEqual(await detachCurrentDevice({endpoint:'device',unsubscribe:async()=>true},async()=>{throw Error('unavailable');}),{serverRemoved:false,localRemoved:true});
 assert.deepEqual(await detachCurrentDevice({endpoint:'device',unsubscribe:async()=>false},async()=>false),{serverRemoved:false,localRemoved:false});
});
test('no browser subscription requires no server write',async()=>{
 assert.deepEqual(await detachCurrentDevice(null,async()=>assert.fail('unexpected write')),{serverRemoved:true,localRemoved:true});
});
