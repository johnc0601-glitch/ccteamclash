import test from 'node:test';
import assert from 'node:assert/strict';
import {safeAccountReturnPath,accountReturnSignInHref} from './AccountReturnPath';
test('approved destinations survive password login including potluck',()=>{
 for(const path of ['/office','/office/preview-desk','/captain','/captain/email','/captain/scouting','/matches/round-4/potluck']){
  assert.equal(safeAccountReturnPath(path),path);
  assert.equal(new URL(accountReturnSignInHref(path,'Try again'),'https://ccteamclash.com').searchParams.get('next'),path);
 }
});
test('external, encoded, unknown and cyclic redirects are refused',()=>{
 for(const path of ['//evil.example','https://evil.example','/office/../account','/office?next=https://evil.example','/account','/captain#x','/office%2Fpreview-desk',' /office','/office\n'])assert.equal(safeAccountReturnPath(path),undefined,path);
});
