import test from 'node:test';
import assert from 'node:assert/strict';
import {downloadDataset} from './StatsDownload';
import {filtersByResource} from './StatsRequest';

const rev='a'.repeat(64);
function fixture(rows=501){
  const counts=Object.fromEntries(Object.keys(filtersByResource).map(name=>[name,name==='history'?rows:0]));
  const paths:string[]=[];
  const fetcher=async(path:string)=>{
    paths.push(path);
    if(path==='/api/stats/v1')return {status:'ok',schema_version:1,revision:rev,generated_at:'2026-12-09T00:00:00Z',counts};
    const url=new URL(path,'https://example.test');
    const offset=Number(url.searchParams.get('offset'));
    const length=Math.min(500,rows-offset);
    assert.equal(url.searchParams.get('revision'),rev);
    return {status:'ok',revision:rev,resource:'history',total:rows,offset,data:Array.from({length},(_,i)=>({id:offset+i})),next_offset:offset+length<rows?offset+length:null};
  };
  return {fetcher,paths};
}
test('complete download combines pages and preserves revision',async()=>{
  const {fetcher,paths}=fixture();
  const progress:number[]=[];
  const data=await downloadDataset(fetcher,n=>progress.push(n));
  assert.equal(data.data.history.length,501);
  assert.equal(data.revision,rev);
  assert.equal(paths.length,3);
  assert.deepEqual(progress,[0,500,501]);
});
test('empty resources are retained without extra requests',async()=>{
  const {fetcher,paths}=fixture(0);
  const data=await downloadDataset(fetcher);
  assert.equal(Object.keys(data.data).length,15);
  assert.equal(paths.length,1);
});
test('revision change rejects the entire export',async()=>{
  const {fetcher}=fixture();
  await assert.rejects(downloadDataset(async path=>{const r=await fetcher(path);return path.includes('offset=500')?{...r,revision:'b'.repeat(64)}:r;}),/changed/);
});
test('malformed page cannot silently truncate export',async()=>{
  const {fetcher}=fixture();
  await assert.rejects(downloadDataset(async path=>{const r=await fetcher(path);return path.includes('offset=0')?{...r,data:[]}:r;}),/invalid page/);
});
test('disabled gateway fails without downloading records',async()=>{
  await assert.rejects(downloadDataset(async()=>({status:'disabled'})),/unavailable/);
});
