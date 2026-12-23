import {test} from 'node:test';
import assert from 'node:assert/strict';
import {darkKnightsSnapshot, summarizeTeam, signed} from './teamRewindSnapshot';

test('Dark Knights frozen results reconcile with the published first-half review', () => {
  const stats = summarizeTeam(darkKnightsSnapshot);
  assert.equal(stats.record, '3–0');
  assert.equal(stats.points, 66.5);
  assert.equal(stats.opponentPoints, 43);
  assert.equal(stats.pointShare.toFixed(1), '60.7');
  assert.equal(stats.averageParticipants, 20);
  assert.equal(stats.actual, 48.5);
  assert.equal(stats.expected.toFixed(1), '42.2');
  assert.equal(stats.aboveExpected, 6.3);
  assert.deepEqual(stats.formats.map(f=>f.pointShare.toFixed(1)), ['59.4', '63.0']);
  assert.equal(signed(darkKnightsSnapshot.netCi), '+93.9');
  assert.equal(signed(darkKnightsSnapshot.spotlight.gain), '+22.2');
});

import {teamRewindSnapshots, teamAccentForeground} from './teamRewindSnapshot';

test('all eight frozen team profiles reconcile with the published standings and format shares', () => {
  const expected = [
    ['dark-knights','3–0','60.7','59.4','63.0',27,20,6.3,93.92],
    ['kb','2–1','54.6','52.0','55.0',25,18,2.26,28.75],
    ['riptide','2–1','54.2','56.1','65.6',24,18,-8.47,-127.12],
    ['ninjas','1–1','59.9','55.7','58.8',25,19.5,2.17,32.55],
    ['cougar-country','1–1','55.4','55.6','58.3',24,19.5,-.33,-4.83],
    ['beast-mode','1–2','50.0','52.8','42.3',26,64/3,1.32,26.37],
    ['hayneous-og-s','1–2','37.6','39.6','35.2',29,68/3,.54,3.87],
    ['wild-turkey','0–3','33.0','32.7','28.8',24,19,-3.79,-53.51],
  ];
  const actual = teamRewindSnapshots.map(profile => {
    const stats = summarizeTeam(profile);
    return [profile.slug,stats.record,stats.pointShare.toFixed(1),...stats.formats.map(f=>f.pointShare.toFixed(1)),
      profile.uniquePlayers,stats.averageParticipants,stats.aboveExpected,profile.netCi];
  });
  assert.deepEqual(actual,expected);
});

test('every one of 11 completed fixtures has matching reciprocal team results; the postponed fixture is excluded', () => {
  const byMatch = new Map<string, {team: string; match: typeof darkKnightsSnapshot.matches[number]}[]>();
  for(const profile of teamRewindSnapshots) {
    assert.equal(new Set(profile.matches.map(m=>m.round)).size,profile.matches.length);
    for(const match of profile.matches) {
      const entry = byMatch.get(match.matchId) ?? [];
      entry.push({team:profile.name,match});
      byMatch.set(match.matchId,entry);
    }
  }
  assert.equal(byMatch.size,11);
  for (const sides of byMatch.values()) {
    assert.equal(sides.length,2);
    const [a,b] = sides;
    assert.equal(a.match.opponent,b.team);
    assert.equal(b.match.opponent,a.team);
    assert.equal(a.match.round,b.match.round);
    assert.equal(a.match.points,b.match.opponentPoints);
    assert.equal(b.match.points,a.match.opponentPoints);
  }
  const postponed = teamRewindSnapshots.filter(t=>t.postponed);
  assert.deepEqual(postponed.map(t=>[t.name,t.postponed?.opponent,t.matches.length]),
    [['Ninjas','Cougar Country',2],['Cougar Country','Ninjas',2]]);
});

test('the frozen team data contains exactly 286 rated contests and reconciles both sides', () => {
  const formats = teamRewindSnapshots.flatMap(t=>t.formats);
  assert.equal(formats.reduce((sum,f)=>sum+f.contests,0),572);
  assert.equal(formats.reduce((sum,f)=>sum+f.actual,0),286);
  assert.ok(Math.abs(formats.reduce((sum,f)=>sum+f.expected,0)-286)<.06);
});

test('team accent text has sufficient contrast on every original primary color', () => {
  function luminance(hex: string) {
    const channels = hex.replace('#','').match(/.{2}/g)!.map(c=>parseInt(c,16)/255);
    const linear = channels.map(c => c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4);
    return .2126*linear[0]+.7152*linear[1]+.0722*linear[2];
  }
  for (const profile of teamRewindSnapshots) {
    const values = [luminance(profile.primaryColor),luminance(teamAccentForeground(profile.primaryColor))].sort((a,b)=>b-a);
    assert.ok((values[0]+.05)/(values[1]+.05)>=4.5,profile.name);
  }
});
