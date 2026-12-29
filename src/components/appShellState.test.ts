import assert from 'node:assert/strict';
import test from 'node:test';
import {getAppShellTabs,appTabPrefetch} from '@/components/appShellState';

function active(pathname: string, activeTeamId: string | null) {
  return getAppShellTabs(pathname, activeTeamId).filter((tab) => tab.active).map((tab) => tab.label);
}

test('routes the signed-in member current team to Team', () => {
  assert.deepEqual(active('/teams/dark-knights', 'dark-knights'), ['Team']);
});

test('routes another team and player pages to League', () => {
  assert.deepEqual(active('/teams/kure-beach', 'dark-knights'), ['League']);
  assert.deepEqual(active('/players', 'dark-knights'), ['League']);
});

test('routes clubhouse and captain pages to Team', () => {
  assert.deepEqual(active('/clubhouse', 'dark-knights'), ['Team']);
  assert.deepEqual(active('/captain/free-agents', 'dark-knights'), ['Team']);
});

test('routes Matchday and match pages to Matchday', () => {
  assert.deepEqual(active('/matchday', 'dark-knights'), ['Matchday']);
  assert.deepEqual(active('/matches/kb-at-dark-knights-2026-r1', 'dark-knights'), ['Matchday']);
});

test('routes account surfaces to Me', () => {
  assert.deepEqual(active('/account/notifications', 'dark-knights'), ['Me']);
  assert.deepEqual(active('/auth/callback', 'dark-knights'), ['Me']);
});

test('anonymous team directory remains the Team entry point', () => {
  assert.deepEqual(active('/teams', null), ['Team']);
  const team = getAppShellTabs('/teams', null).find((tab) => tab.label === 'Team');
  assert.equal(team?.href, '/teams');
});

test('preparation, print and notification destinations keep their parent tabs',()=>{
  assert.deepEqual(active('/matches/test/preparation','dark-knights'),['Matchday']);
  assert.deepEqual(active('/captain/scouting','dark-knights'),['Team']);
  assert.deepEqual(active('/account/notifications/','dark-knights'),['Me']);
});
test('guest viewing an individual team is browsing the league',()=>{
  assert.deepEqual(active('/teams/ninjas',null),['League']);
});
test('every app tab is unique and has a destination',()=>{
  const tabs=getAppShellTabs('/','dark-knights');
  assert.deepEqual(tabs.map(t=>t.label),['Home','Team','Matchday','League','Me']);
  assert.equal(new Set(tabs.map(t=>t.href)).size,5);
});


test('only exact public app destinations are prefetched; personalized and Matchday routes stay on demand',()=>{
 const guest=getAppShellTabs('/',null);
 assert.deepEqual(guest.filter(tab=>appTabPrefetch(tab.href)==='auto').map(tab=>tab.label),['Home','Team','League']);
 const member=getAppShellTabs('/','dark-knights');
 assert.deepEqual(member.filter(tab=>appTabPrefetch(tab.href)==='auto').map(tab=>tab.label),['Home','League']);
 for(const href of ['/matches/id','/matchday','/account','/captain','/office','/teams/dark-knights','/league?private=true'])assert.equal(appTabPrefetch(href),false);
});
