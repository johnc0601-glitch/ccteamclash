import assert from 'node:assert/strict';
import test from 'node:test';
import {isPublicThemeRoute, isMatchThemeRoute, resolveAppearance, resolvePreference, seasonalAppearance, appearanceSnapshot, deviceAppearanceSnapshot, snapshotPreference, snapshotAppearance, nextSeasonBoundary, shouldApplyClash86, effectiveAppearance, usesSemanticTheme, THEME_REGISTRY, DEFAULT_APPEARANCE} from './clash86Appearance';

test('retro theme supports existing public pages and detail routes', () => {
  for (const path of ['/', '/schedule', '/schedule/', '/matchday', '/matches/round-3', '/standings', '/stats', '/players', '/players/', '/teams/kb', '/stories/round-3-preview', '/history', '/courses', '/clash-challenge', '/clash-index', '/bring-the-clash', '/league', '/league/']) {
    assert.equal(isPublicThemeRoute(path), true, path);
    assert.equal(shouldApplyClash86(path, 'clash86', false), true, path);
    assert.equal(shouldApplyClash86(path, 'classic', false), false, path);
  }
});

test('private pages remain Classic', () => {
  for (const path of [null, '/account', '/office', '/admin', '/clubhouse', '/clash-pulse', '/office/players', '/rules', '/unknown']) {
    assert.equal(isPublicThemeRoute(path), false, String(path));
    assert.equal(shouldApplyClash86(path, 'clash86', false), false, String(path));
  }
});

test('explicit Classic-only print surfaces suppress retro without changing preference', () => {
  assert.equal(isMatchThemeRoute('/matches/round-3/'), true);
  assert.equal(isMatchThemeRoute('/schedule'), false);
  assert.equal(shouldApplyClash86('/matches/round-3', 'clash86', true), false);
  assert.equal(shouldApplyClash86('/matches/round-3', 'clash86', false), true);
  assert.equal(shouldApplyClash86('/schedule', 'clash86', true), false);
});

test('outside the seasonal window, default appearance is Classic', () => {
  const before = Date.parse('2026-12-11T12:00:00-05:00');
  for (const value of [null, '', 'classic', 'invalid']) assert.equal(resolveAppearance(value, before), 'classic');
  assert.equal(resolveAppearance('clash86'), 'clash86');
});


test('theme registry entries have unique identifiers and resolve without special cases', () => {
  assert.equal(DEFAULT_APPEARANCE, 'classic');
  assert.equal(new Set(THEME_REGISTRY.map(theme => theme.id)).size, THEME_REGISTRY.length);
  for (const theme of THEME_REGISTRY) {
    assert.match(theme.id, /^[a-z][a-z0-9-]*$/);
    assert.ok(theme.label.trim());
    assert.equal(resolveAppearance(theme.id), theme.id);
    assert.equal(effectiveAppearance('/schedule', theme.id, false), theme.id);
    assert.equal(effectiveAppearance('/matches/round-3', theme.id, true), DEFAULT_APPEARANCE);
    assert.equal(effectiveAppearance('/office', theme.id, false), DEFAULT_APPEARANCE);
  }
});


test('app league hub inherits the selected appearance while account and Office remain Classic', () => {
  assert.equal(effectiveAppearance('/league', 'clash86', false), 'clash86');
  for (const path of ['/account', '/account/notifications', '/clubhouse', '/office']) {
    assert.equal(effectiveAppearance(path, 'clash86', false), 'classic', path);
  }
});

test('signed-in Matchday and captain tools retain the theme; print marker opts out',()=>{
 for(const route of ['/matches/round-3','/matches/round-3/preparation','/matches/round-3/potluck','/captain','/captain/scouting','/captain/free-agents']){
  assert.equal(effectiveAppearance(route,'clash86',false),'clash86',route);
  assert.equal(effectiveAppearance(route,'clash86',true),'classic',route);
 }
});

test('Christmas Clash uses shared routes and preserves Classic safeguards', () => {
  assert.equal(resolveAppearance('christmas'), 'christmas');
  for (const route of ['/', '/schedule', '/matchday', '/matches/round-3', '/players', '/league', '/captain', '/matches/round-3/preparation', '/matches/round-3/potluck']) {
    assert.equal(effectiveAppearance(route, 'christmas', false), 'christmas', route);
    assert.equal(effectiveAppearance(route, 'christmas', true), 'classic', route);
  }
  for (const route of ['/account', '/office', '/clubhouse', '/unknown']) {
    assert.equal(effectiveAppearance(route, 'christmas', false), 'classic', route);
  }
  assert.equal(shouldApplyClash86('/', 'christmas', false), false);
});

test('semantic styling follows the effective appearance and leaves legacy and print routes untouched', () => {
  assert.equal(usesSemanticTheme('classic'), false);
  assert.equal(usesSemanticTheme('clash86'), false);
  assert.equal(usesSemanticTheme('christmas'), true);
  assert.equal(usesSemanticTheme(effectiveAppearance('/players', 'christmas', false)), true);
  assert.equal(usesSemanticTheme(effectiveAppearance('/office', 'christmas', false)), false);
  assert.equal(usesSemanticTheme(effectiveAppearance('/matches/round-3', 'christmas', true)), false);
});

test('seasonal default follows Eastern midnight boundaries and does not repeat annually', () => {
  const start = Date.parse('2026-12-12T05:00:00Z');
  const end = Date.parse('2027-01-01T05:00:00Z');
  assert.equal(seasonalAppearance(start - 1), 'classic');
  assert.equal(seasonalAppearance(start), 'christmas');
  assert.equal(seasonalAppearance(end - 1), 'christmas');
  assert.equal(seasonalAppearance(end), 'classic');
  assert.equal(seasonalAppearance(Date.parse('2027-12-12T05:00:00Z')), 'classic');
  assert.equal(nextSeasonBoundary(start - 1), start);
  assert.equal(nextSeasonBoundary(start), end);
  assert.equal(nextSeasonBoundary(end), null);
});

test('manual choices override the seasonal default before, during and after', () => {
  const start = Date.parse('2026-12-12T05:00:00Z');
  const end = Date.parse('2027-01-01T05:00:00Z');
  for (const theme of THEME_REGISTRY) {
    for (const now of [start-1,start,end-1,end]) assert.equal(resolveAppearance(theme.id,now),theme.id);
  }
  for (const stored of [null,'automatic','','invalid']) {
    assert.equal(resolvePreference(stored),'automatic');
    assert.equal(resolveAppearance(stored,start),'christmas');
    assert.equal(resolveAppearance(stored,end),'classic');
  }
});

test('automatic snapshot is distinct from manual selection and protected routes remain Classic', () => {
  const now = Date.parse('2026-12-20T12:00:00-05:00');
  const auto = appearanceSnapshot(null,now);
  assert.equal(auto,'automatic:christmas');
  assert.equal(snapshotPreference(auto),'automatic');
  assert.equal(snapshotAppearance(auto),'christmas');
  assert.equal(snapshotPreference(appearanceSnapshot('christmas',now)),'christmas');
  assert.equal(snapshotPreference(appearanceSnapshot('classic',now)),'classic');
  assert.equal(snapshotAppearance(appearanceSnapshot(null,Date.parse('2027-01-01T05:00:00Z'))),'classic');
  for (const route of ['/office','/account','/clubhouse','/unknown']) assert.equal(effectiveAppearance(route,snapshotAppearance(auto),false),'classic');
  assert.equal(effectiveAppearance('/matches/round-3',snapshotAppearance(auto),true),'classic');
});

test('holiday launch temporarily supersedes older choices and honors newly selected preferences', () => {
  const start = Date.parse('2026-12-12T05:00:00Z');
  const end = Date.parse('2027-01-01T05:00:00Z');
  for (const theme of THEME_REGISTRY) {
    assert.equal(deviceAppearanceSnapshot(theme.id, null, start - 1), theme.id);
    assert.equal(deviceAppearanceSnapshot(theme.id, null, start), 'automatic:christmas');
    assert.equal(deviceAppearanceSnapshot(theme.id, null, end - 1), 'automatic:christmas');
    assert.equal(deviceAppearanceSnapshot(theme.id, null, end), theme.id);
    assert.equal(deviceAppearanceSnapshot(theme.id, 'true', start), theme.id);
    assert.equal(deviceAppearanceSnapshot(theme.id, 'true', end), theme.id);
  }
  for (const stored of [null, 'automatic', '', 'invalid']) {
    for (const override of [null, 'true']) {
      assert.equal(deviceAppearanceSnapshot(stored, override, start), 'automatic:christmas');
      assert.equal(deviceAppearanceSnapshot(stored, override, end), 'automatic:classic');
    }
  }
  assert.equal(deviceAppearanceSnapshot('classic', 'invalid', start), 'automatic:christmas');
});

test('standalone potluck follows every registered appearance but print and development pages stay Classic',()=>{
 for(const theme of THEME_REGISTRY){
  assert.equal(effectiveAppearance('/matches/riptide-at-dark-knights-2026-r4/potluck',theme.id,false),theme.id);
  assert.equal(effectiveAppearance('/matches/riptide-at-dark-knights-2026-r4/potluck/',theme.id,true),'classic');
  for(const route of ['/dev/potluck-dark-knights','/dev/potluck-dark-knights-game','/matches/x/potluck/unknown','/captain/email']){
   assert.equal(effectiveAppearance(route,theme.id,false),'classic');
  }
 }
});


test('New Year restores the standard appearance for automatic visitors without erasing saved choices', () => {
  const newYear = Date.parse('2027-01-01T00:00:00-05:00');
  const later = Date.parse('2027-01-05T12:00:00-05:00');
  for (const now of [newYear, later]) {
    assert.equal(deviceAppearanceSnapshot(null, null, now), 'automatic:classic');
    assert.equal(deviceAppearanceSnapshot('classic', null, now), 'classic');
    assert.equal(deviceAppearanceSnapshot('clash86', null, now), 'clash86');
    assert.equal(deviceAppearanceSnapshot('christmas', 'true', now), 'christmas');
  }
});
