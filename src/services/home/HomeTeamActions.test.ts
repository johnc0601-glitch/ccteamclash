import test from 'node:test';
import assert from 'node:assert/strict';
import {preparationTasks,organizationTasks,unansweredPolls,type PreparationTaskInput} from './HomeTeamActions';
import type {OrganizationData} from '@/services/clubhouse/OrganizationStore';
const input:PreparationTaskInput={matchId:'m/1',response:{status:'Unconfirmed',singlesAvailable:false,doublesAvailable:false,category:'',item:''},attendanceOpen:true,potluckOpen:true,isHome:true,deadline:'2026-12-04T17:00:00Z'};
test('attendance takes priority, closed attendance is not prompted, and No clears tasks',()=>{
 assert.deepEqual(preparationTasks(input).map(x=>x.kind),['attendance']);
 assert.equal(preparationTasks(input)[0].href,'/matches/m%2F1/preparation');
 assert.deepEqual(preparationTasks({...input,attendanceOpen:false}),[]);
 assert.deepEqual(preparationTasks({...input,response:{...input.response,status:'NotPlaying'}}),[]);
});
test('home potluck remains actionable after attendance lock and explicit None completes it',()=>{
 const yes={...input,response:{...input.response,status:'Playing' as const,singlesAvailable:true,doublesAvailable:true}};
 assert.deepEqual(preparationTasks({...yes,attendanceOpen:false}).map(x=>x.kind),['potluck']);
 assert.deepEqual(preparationTasks({...yes,response:{...yes.response,category:'none'}}),[]);
 assert.deepEqual(preparationTasks({...yes,isHome:false}),[]);
 assert.deepEqual(preparationTasks({...yes,potluckOpen:false}),[]);
 assert.deepEqual(preparationTasks({...yes,response:{...yes.response,singlesAvailable:false,doublesAvailable:false}}).map(x=>x.kind),['rounds','potluck']);
});
const org:OrganizationData={canManage:false,canVote:true,announcements:[{id:'a',title:'New update',body:'Private body',pinned:true,createdAt:'2026-12-02T12:00:00Z',author:'Captain'}],polls:[
 {id:'voted',question:'Answered',anonymous:true,closed:false,closesAt:'2026-12-05T00:00:00Z',myChoice:1,resultsVisible:true,options:[]},
 {id:'closed',question:'Closed',anonymous:true,closed:true,closesAt:'2026-12-05T00:00:00Z',myChoice:null,resultsVisible:true,options:[]},
 {id:'expired',question:'Expired',anonymous:true,closed:false,closesAt:'2026-12-01T00:00:00Z',myChoice:null,resultsVisible:false,options:[]},
 {id:'open',question:'Vote now',anonymous:true,closed:false,closesAt:'2026-12-04T00:00:00Z',myChoice:null,resultsVisible:false,options:[]}
]};
test('only unread announcements and unvoted, unexpired polls appear; no ballot details leak',()=>{
 const now=new Date('2026-12-02T15:00:00Z');
 const a=organizationTasks(org,null,now);
 assert.deepEqual(a.map(x=>x.kind),['announcement','poll']);
 assert.equal(a[1].href,'/clubhouse#poll-open');
 assert.equal(a[0].detail,'New update');
 assert.equal(a[0].href,'/clubhouse#announcement-a');
 assert.equal(unansweredPolls(org,now).length,1);
 assert.ok(!JSON.stringify(a).includes('Private body'));
 assert.deepEqual(organizationTasks(org,'2026-12-02T12:00:00Z',now).map(x=>x.kind),['poll']);
 assert.deepEqual(organizationTasks({...org,canVote:false},'2026-12-02T12:00:00Z',now),[]);
});

test('invalid deadlines fall back to the Friday noon instruction',()=>{
 assert.match(preparationTasks({...input,deadline:'unknown'})[0].detail,/Friday noon/);
});
