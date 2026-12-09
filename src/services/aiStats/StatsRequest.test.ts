import test from 'node:test';
import assert from 'node:assert/strict';
import {parseStatsRequest} from './StatsRequest';

const parse=(resource:string[],query='')=>parseStatsRequest(resource,new URLSearchParams(query));
const revision='a'.repeat(64);
test('directory and default page',()=>{
  assert.equal(parse([]).resource,'directory');
  assert.equal(parse(['players']).limit,100);
});
test('valid filters, revision and paged download',()=>{
  assert.deepEqual(parse(['history'],'season_id=s&player_id=p&limit=500&offset=500&revision='+revision+'&download=1'),{
    resource:'history',filters:{season_id:'s',player_id:'p'},limit:500,offset:500,revision,download:true,
  });
});
test('rejects unknown paths and prototype keys',()=>{
  for(const path of [['profiles'],['attendance'],['players','extra'],['__proto__'],['constructor']]) assert.throws(()=>parse(path));
});
test('rejects duplicate and unapproved filters',()=>{
  for(const q of ['email=x','id=x&id=y','__proto__=x','q=','q=%00','q='+ 'a'.repeat(121)]) assert.throws(()=>parse(['players'],q));
});
test('rejects invalid pagination, revisions and download flags',()=>{
  for(const q of ['limit=0','limit=501','limit=-1','limit=1e2','offset=100001','offset=1','revision=invalid','download=yes']) assert.throws(()=>parse(['history'],q));
});
test('directory cannot request downloads or arbitrary filters',()=>{
  for(const q of ['limit=1','offset=0','download=1','q=hi']) assert.throws(()=>parse([],q));
});
