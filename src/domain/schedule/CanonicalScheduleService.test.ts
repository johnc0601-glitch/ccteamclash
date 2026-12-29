import test from 'node:test';
import assert from 'node:assert/strict';
import {CanonicalScheduleService} from './CanonicalScheduleService';
import {MockScheduleRepository} from '@/test-fixtures/MockScheduleRepository';
import {MockSeasonRepository} from '@/test-fixtures/MockSeasonRepository';
import {MockTeamRepository} from '@/test-fixtures/MockTeamRepository';
import {MockCourseRepository} from '@/test-fixtures/MockCourseRepository';
import {SeasonService} from '@/domain/season/SeasonService';
import {TeamService} from '@/services/TeamService';

const ID='summer-2026-r1-dark-ninjas';
const reference=new Date('2026-07-01T12:00:00Z');
function setup(){
 const repository=new MockScheduleRepository();
 const identityClient={from(table:string){
  assert.equal(table,'launch_schedule_matches');
  return {select(){return {in(_column:string,ids:string[]){return Promise.resolve({data:ids.map(id=>({id,public_slug:'slug-'+id})),error:null});}};}};
 }};
 const service=new CanonicalScheduleService(identityClient,repository,new SeasonService(new MockSeasonRepository()),new TeamService(new MockTeamRepository()),new MockCourseRepository());
 // The single fixture path must never enumerate the whole schedule.
 repository.getSchedules=async()=>{throw Error('full schedule scan');};
 repository.getRounds=async()=>{throw Error('all rounds scan');};
 repository.getMatches=async()=>{throw Error('all matches scan');};
 return {service,repository};
}

test('single canonical event skips league-wide reads and preserves date, roles and slug',async()=>{
 const {service}=setup();
 const event=await service.getPublishedEventById(ID,reference);
 assert.equal(event?.href,'/matches/slug-'+ID);
 assert.equal(event?.scheduledDate,'2026-07-18');
 assert.equal(event?.date,'Saturday, July 18');
 assert.equal(event?.time,'9:00 AM');
 assert.equal(event?.course,'Castle Hayne Park');
 assert.equal(event?.homeTeamId,'dark-knights');
 assert.equal(event?.awayTeamId,'ninjas');
 assert.equal(event?.lifecycle,'Scheduled');
 assert.equal(event?.bucket,'upcoming');
});

test('single canonical event preserves TBD, completed lifecycle, invalid IDs and publication guards',async()=>{
 const {service,repository}=setup();
 assert.equal(await service.getPublishedEventById('does-not-exist',reference),undefined);
 const match=(await repository.getMatch(ID))!;
 const round=(await repository.getRound(match.roundId))!;
 const schedule=(await repository.getSchedule(round.scheduleId))!;
 await repository.updateMatch({...match,date:null,status:'Postponed'});
 const tbd=await service.getPublishedEventById(ID,reference);
 assert.equal(tbd?.date,'TBD');assert.equal(tbd?.scheduledDate,undefined);
 assert.equal(tbd?.lifecycle,'Postponed');assert.equal(tbd?.time,'9:00 AM');
 await repository.updateMatch({...match,status:'Completed'});
 assert.equal((await service.getPublishedEventById(ID,reference))?.bucket,'recent');
 await repository.updateRound({...round,published:false});
 assert.equal(await service.getPublishedEventById(ID,reference),undefined);
 await repository.updateRound(round);
 await repository.updateSchedule({...schedule,published:false});
 assert.equal(await service.getPublishedEventById(ID,reference),undefined);
});
