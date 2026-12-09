import assert from 'node:assert/strict';
import test from 'node:test';
import {isPublicThemeRoute, isMatchThemeRoute, resolveAppearance, shouldApplyClash86, effectiveAppearance, usesSemanticTheme, THEME_REGISTRY, DEFAULT_APPEARANCE} from './clash86Appearance';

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

test('only an explicit retro preference opts in', () => {
  for (const value of [null, '', 'classic', 'invalid']) assert.equal(resolveAppearance(value), 'classic');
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
 for(const route of ['/matches/round-3','/matches/round-3/preparation','/captain','/captain/scouting','/captain/free-agents']){
  assert.equal(effectiveAppearance(route,'clash86',false),'clash86',route);
  assert.equal(effectiveAppearance(route,'clash86',true),'classic',route);
 }
});

test('Christmas Clash is opt-in, uses shared routes and preserves Classic safeguards', () => {
  assert.equal(resolveAppearance('christmas'), 'christmas');
  for (const route of ['/', '/schedule', '/matchday', '/matches/round-3', '/players', '/league', '/captain', '/matches/round-3/preparation']) {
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
