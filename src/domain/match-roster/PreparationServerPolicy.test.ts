import assert from 'node:assert/strict';
import test from 'node:test';
import {getPreparationAccess,authorizePreparationSave} from './PreparationServerPolicy';
import type {AttendanceActor,AttendanceMatch} from './MatchAttendance';
import type {PreparationResponse} from './MatchdayPreparation';
const actor:AttendanceActor={profileId:'p',profileStatus:'Approved',profileRole:'Player',playerId:'a',teamId:'home',captainTeamId:null,playerName:'A',playerActive:true};
const match:AttendanceMatch={id:'m',homeTeamId:'home',awayTeamId:'away',date:'2026-12-05',status:'Scheduled'};
const yes:PreparationResponse={status:'Playing',singlesAvailable:true,doublesAvailable:true,category:'none',item:''};
const before=new Date('2026-12-04T16:59:00Z');
const after=new Date('2026-12-04T20:01:00Z');
test('requires approved active member of participating pilot team',()=>{
 assert.equal(getPreparationAccess(actor,match,undefined,before),null);
 assert.equal(getPreparationAccess({...actor,profileStatus:'Pending'},match,'home',before),null);
 assert.equal(getPreparationAccess({...actor,teamId:'other'},match,'other',before),null);
 assert.ok(getPreparationAccess(actor,match,'home',before)?.attendanceOpen);
});
test('after lock only potluck may change, not rounds or attendance',()=>{
 const access=getPreparationAccess(actor,match,'home',after)!;
 assert.equal(access.attendanceOpen,false);
 const result=authorizePreparationSave(access,{...yes,singlesAvailable:false,category:'side',item:'Beans'},yes);
 assert.ok(result.ok);
 if(result.ok){assert.equal(result.menuOnly,true);assert.equal(result.response.singlesAvailable,true);assert.equal(result.response.item,'Beans');}
 assert.equal(authorizePreparationSave(access,{...yes,status:'NotPlaying'},yes).ok,false);
});
test('away player cannot save potluck after lock',()=>{
 const access=getPreparationAccess({...actor,teamId:'away'},match,'away',after)!;
 assert.equal(authorizePreparationSave(access,yes,yes).ok,false);
});

test('league-wide release permits both participating teams, not outsiders or inactive players',()=>{
 const home=getPreparationAccess(actor,match,undefined,before,true);
 const away=getPreparationAccess({...actor,teamId:'away'},match,undefined,before,true);
 assert.ok(home?.attendanceOpen&&home.potluckOpen);
 assert.ok(away?.attendanceOpen);assert.equal(away.potluckOpen,false);
 assert.equal(getPreparationAccess({...actor,teamId:'other'},match,undefined,before,true),null);
 assert.equal(getPreparationAccess({...actor,playerActive:false},match,undefined,before,true),null);
 assert.equal(getPreparationAccess({...actor,profileStatus:'Suspended'},match,undefined,before,true),null);
 assert.equal(getPreparationAccess(undefined,match,undefined,before,true),null);
});
test('away player cannot retain forged home-only potluck data',()=>{
 const access=getPreparationAccess({...actor,teamId:'away'},match,undefined,before,true)!;
 const result=authorizePreparationSave(access,{...yes,category:'main',item:'BBQ'},yes);
 assert.equal(result.ok,true);
 if(result.ok){assert.equal(result.response.category,'');assert.equal(result.response.item,'');assert.equal(result.menuOnly,false);}
});
test('completed or cancelled match and undated postponement reject all preparation writes',()=>{
 for(const event of [{...match,status:'Completed' as const},{...match,status:'Cancelled' as const},{...match,status:'Postponed' as const,date:null}]){
  const access=getPreparationAccess(actor,event,undefined,before,true)!;
  assert.equal(access.attendanceOpen,false);assert.equal(access.potluckOpen,false);
  assert.equal(authorizePreparationSave(access,yes,yes).ok,false);
 }
});
test('Friday noon stops player edits exactly; home menu-only saves preserve stored rounds',()=>{
 const access=getPreparationAccess(actor,match,undefined,new Date('2026-12-04T17:00:00Z'),true)!;
 assert.equal(access.attendanceOpen,false);
 const current={...yes,doublesAvailable:false};
 const result=authorizePreparationSave(access,{...yes,singlesAvailable:false,category:'side',item:'Beans'},current);
 assert.equal(result.ok,true);
 if(result.ok){assert.equal(result.menuOnly,true);assert.equal(result.response.singlesAvailable,true);assert.equal(result.response.doublesAvailable,false);}
 assert.equal(authorizePreparationSave(access,yes,{...yes,status:'Unconfirmed'}).ok,false);
});
test('post-noon multiple contribution saves preserve existing rounds',()=>{
 const access=getPreparationAccess(actor,match,'home',after)!;
 const current={...yes,doublesAvailable:false};
 const result=authorizePreparationSave(access,{...yes,category:'side',item:'Beans',items:[{category:'side',item:'Beans',quantity:'1 tray'},{category:'drink',item:'Water',quantity:'24'}]},current);
 assert.ok(result.ok);
 if(result.ok){assert.equal(result.response.items?.length,2);assert.equal(result.response.doublesAvailable,false);assert.equal(result.menuOnly,true);}
});
