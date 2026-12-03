import test from 'node:test';
import assert from 'node:assert/strict';
import {isAppleMobile,resolveInstallMode,withDeadline} from './appInstallPolicy';
test('recognizes iPhone and desktop-mode iPad, but not Mac or Android',()=>{
 assert.equal(isAppleMobile('iPhone','iPhone',5),true);
 assert.equal(isAppleMobile('MacIntel','Safari',5),true);
 assert.equal(isAppleMobile('MacIntel','Safari',0),false);
 assert.equal(isAppleMobile('Linux','Android',5),false);
});
test('dedicated app install state never confuses a website shortcut with app installation',()=>{
 const input={appSurface:true,standalone:false,prompt:false,appleMobile:true};
 assert.equal(resolveInstallMode(input),'ios');
 assert.equal(resolveInstallMode({...input,prompt:true}),'prompt');
 assert.equal(resolveInstallMode({...input,standalone:true}),'installed');
 assert.equal(resolveInstallMode({...input,standalone:true,appSurface:false}),'external');
 assert.equal(resolveInstallMode({...input,appleMobile:false}),'manual');
});
test('device setup deadline resolves or rejects without hanging',async()=>{
 assert.equal(await withDeadline(Promise.resolve(3),100),3);
 await assert.rejects(withDeadline(new Promise(()=>{}),5),/timed out/);
});
