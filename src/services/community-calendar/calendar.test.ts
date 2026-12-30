import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarDates, easternDate, isFeaturedCalendarEvent, partitionDayEvents, onDate, registrationState, shiftMonth, sortEvents, isUpcoming, needsVerification, withinPilot, type CalendarEvent} from './calendar';
import {clubSources, externalEvents} from './catalog';

const example: CalendarEvent = {id:'multi',title:'Two-day tournament',category:'tournament',host:'Organizer',course:'Course',locality:'Town',region:'Region',startDate:'2027-02-20',endDate:'2027-02-21',source:'Disc Golf Scene',url:'https://www.discgolfscene.com/tournaments/NC'};
test('calendar is Eastern-date anchored at UTC midnight and handles year rollover',()=>{
  assert.equal(easternDate(new Date('2027-01-01T02:30:00Z')),'2026-12-31');
  assert.equal(shiftMonth('2026-12',1),'2027-01');
  assert.equal(shiftMonth('2027-01',-1),'2026-12');
  assert.equal(calendarDates('2027-01')[0],'2026-12-27');
  assert.equal(calendarDates('2027-01').at(-1),'2027-02-06');
  assert.equal(calendarDates('2027-01').length,42);
});
test('multi-day tournament appears on both dates; cancelled and completed are not upcoming',()=>{
  assert.ok(onDate(example,'2027-02-20'));
  assert.ok(onDate(example,'2027-02-21'));
  assert.ok(!onDate(example,'2027-02-22'));
  assert.ok(isUpcoming(example,'2027-02-21'));
  assert.ok(!isUpcoming({...example,status:'cancelled'},'2027-02-21'));
  assert.ok(!isUpcoming({...example,status:'completed'},'2027-02-21'));
});
test('opening-date snapshots never auto-promise open registration',()=>{
  const event={...example,registration:'opening' as const,opensOn:'2027-01-11',checkedOn:'2027-01-10'};
  assert.equal(registrationState(event,'2027-01-10'),'opening');
  assert.equal(registrationState(event,'2027-01-11'),'check');
  assert.equal(registrationState({...example,registration:'waitlist',closesOn:'2027-02-18'},'2027-02-19'),'closed');
});
test('external catalogue is unique, source-linked, checked and sorted without mutation',()=>{
  assert.equal(new Set(externalEvents.map(event=>event.id)).size,externalEvents.length);
  for(const event of externalEvents){assert.ok(event.url.startsWith('https://'));assert.match(event.startDate,/^\d{4}-\d{2}-\d{2}$/);assert.equal(event.checkedOn,'2026-12-29');assert.ok(!event.endDate||event.endDate>=event.startDate);}
  assert.ok(clubSources.some(club=>club.name==='JDC of NC'));
  const sorted=sortEvents(externalEvents);
  assert.notEqual(sorted,externalEvents);
  assert.ok(sorted.every((event,i)=>i===0||sorted[i-1].startDate<=event.startDate));
});

import {duplicateEvent,mergeEvents,validateCalendarEvent} from './maintenance';
test('verification windows and stale registration are conservative',()=>{ const event={...example,startDate:'2027-01-12',endDate:'2027-01-12',registration:'open' as const,checkedOn:'2027-01-02'};assert.equal(needsVerification(event,'2027-01-05'),true);assert.equal(registrationState(event,'2027-01-05'),'check');assert.equal(needsVerification({...event,checkedOn:'2027-01-05'},'2027-01-05'),false);assert.equal(needsVerification({...event,source:'CCTeamClash'},'2027-01-05'),false);assert.ok(withinPilot(event));assert.ok(!withinPilot({...event,startDate:'2027-04-01',endDate:'2027-04-01'}));});
test('validated edits override seeds, retain cancellation, and prevent duplicate dates',()=>{const changed=validateCalendarEvent({...example,status:'cancelled'});assert.equal(mergeEvents([example],[changed])[0].status,'cancelled');assert.ok(duplicateEvent({...example,id:'other'},[example]));assert.throws(()=>validateCalendarEvent({...example,url:'javascript:alert(1)'}));assert.throws(()=>validateCalendarEvent({...example,startDate:'2027-02-30'}));assert.throws(()=>validateCalendarEvent({...example,category:'clash'}));});

import {CLUB_GROUPS,calendarMarker,clubForHost,markersForEvents,organizerIdentity,organizerMarker} from './groups';
test('club colors stay consistent across weekly and monthly events and aliases',()=>{
 const weekly={...example,category:'weekly' as const,host:'Pleasure Island Disc Golf 458'};
 const monthly={...weekly,category:'monthly' as const,host:'PIDGC'};
 assert.equal(calendarMarker(weekly).id,'pleasure-island');
 assert.equal(calendarMarker(weekly).color,calendarMarker(monthly).color);
 assert.equal(organizerIdentity('Pleasure Island Disc Golf Club').id,organizerIdentity(monthly.host).id);
 assert.equal(markersForEvents([weekly,monthly]).length,1);
 assert.notEqual(calendarMarker({...weekly,host:'Tuesday Night Glow Dubs'}).color,calendarMarker(weekly).color);
 assert.equal(new Set(CLUB_GROUPS.map(group=>group.color)).size,CLUB_GROUPS.length);
 assert.equal(clubForHost('Unverified host near Kure Beach'),undefined);
 assert.equal(calendarMarker({...weekly,host:'Unknown organizer'}).id,'other');
 assert.equal(calendarMarker({...monthly,category:'tournament'}).id,'tournament');
 assert.equal(organizerMarker({...monthly,category:'tournament'}).id,'pleasure-island');
 assert.equal(calendarMarker({...monthly,category:'clash',host:'CCTeamClash'}).id,'clash');
});

test('Clash and tournament events share feature priority without counting Clash as club dots',()=>{
 const club={...example,id:'weekly',category:'weekly' as const,title:'A clubhouse league'};
 const clash={...example,id:'clash-1',category:'clash' as const,title:'Team Clash matchup',host:'CCTeamClash'};
 const clash2={...clash,id:'clash-2'};
 const groups=partitionDayEvents([club,clash,example,clash2]);
 assert.equal(groups.clash.length,2);assert.equal(groups.tournaments.length,1);assert.deepEqual(groups.clubEvents,[club]);
 assert.equal(isFeaturedCalendarEvent(clash),true);assert.equal(isFeaturedCalendarEvent(example),true);
 assert.equal(sortEvents([club,clash,example,clash2]).at(-1)?.id,club.id);
 assert.equal(markersForEvents(groups.clubEvents).some(marker=>marker.id==='clash'),false);
});


test('the four recurring pilot groups have visibly separated marker colors',()=>{
 const hosts=['Tuesday Night Glow Dubs','Leland Disc Golf Club','Pleasure Island Disc Golf Club','Monday League'];
 const colors=hosts.map(host=>calendarMarker({...example,category:'weekly',host}).color);
 const rgb=(color:string)=>[1,3,5].map(i=>Number.parseInt(color.slice(i,i+2),16));
 for(let i=0;i<colors.length;i++)for(let j=i+1;j<colors.length;j++){
   const a=rgb(colors[i]),b=rgb(colors[j]);
   assert.ok(Math.hypot(...a.map((v,k)=>v-b[k]))>=100,
     `Marker colors for ${hosts[i]} and ${hosts[j]} are too close`);
 }
});
