import test from 'node:test';
import assert from 'node:assert/strict';
import {scheduleEasternDate, splitRoundByRelevance} from './roundVisibility';
import type {MatchStatus} from '../../domain/schedule/Match';
const match=(id:string,scheduledDate:string|undefined,lifecycle:MatchStatus='Scheduled')=>({id,scheduledDate,lifecycle});
test('past dates collapse even when legacy lifecycle is Scheduled; mixed rounds retain future fixtures',()=>{
 const fixtures=[match('old1','2026-12-05'),match('old2','2026-12-05'),match('rescheduled','2027-01-23')];
 const result=splitRoundByRelevance(fixtures,'2026-12-29');
 assert.deepEqual(result.earlier.map(m=>m.id),['old1','old2']);
 assert.deepEqual(result.active.map(m=>m.id),['rescheduled']);
 assert.equal(splitRoundByRelevance(fixtures,'2027-01-24').active.length,0);
});
test('today, postponed, rain-delayed and date-TBD matches stay visible; terminal fixtures do not',()=>{
 const fixtures=[match('today','2026-12-29'),match('postponed','2026-12-01','Postponed'),match('rain','2026-12-02','Rain Delay'),match('tbd',undefined),match('cancelled','2027-01-01','Cancelled'),match('completed','2027-01-01','Completed')];
 assert.deepEqual(splitRoundByRelevance(fixtures,'2026-12-29').active.map(m=>m.id),['today','postponed','rain','tbd']);
});
test('default visibility switches at Eastern calendar midnight',()=>{
 assert.equal(scheduleEasternDate(new Date('2027-01-01T02:30:00Z')),'2026-12-31');
 assert.equal(scheduleEasternDate(new Date('2027-01-01T05:01:00Z')),'2027-01-01');
});
