import assert from 'node:assert/strict';
import test from 'node:test';
import {accountSignInHref,potluckPath,safePotluckReturnPath} from './PotluckLink';
const canonical='/matches/riptide-at-dark-knights-2026-r4/potluck';
const legacy='/matches/beast-mode-vs-hayneous-og-s-47f1a323-606f-4094-99d4-aab6cee59788/potluck';
test('valid stable identifiers and canonical slugs are safe',()=>{
 for(const p of [canonical,legacy])assert.equal(safePotluckReturnPath(p),p);
 assert.equal(potluckPath('riptide-at-dark-knights-2026-r4'),canonical);
});
test('external URLs, path traversal and encoded separators cannot redirect',()=>{
 for(const bad of [undefined,null,'https://evil.example','//evil.example','/account','/matches/../potluck','/matches/%2e%2e/potluck','/matches/a%2fb/potluck','/matches/a\\b/potluck','/matches/a/potluck?next=https://evil.example','/matches/a/potluck#x',canonical+'\n',' '+canonical,canonical+'/'])assert.equal(safePotluckReturnPath(bad),undefined,String(bad));
 assert.equal(accountSignInHref('//evil.example'),'/account');
});
test('retry preserves the safe return path',()=>{
 const url=new URL(accountSignInHref(canonical,'Invalid email or password.'),'https://ccteamclash.com');
 assert.equal(url.pathname,'/account');
 assert.equal(url.searchParams.get('next'),canonical);
 assert.equal(url.searchParams.get('error'),'Invalid email or password.');
});
