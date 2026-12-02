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
