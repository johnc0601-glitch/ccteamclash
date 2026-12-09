import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {downloadArchive} from './StatsArchive';
import {filtersByResource} from './StatsRequest';
function fixture(){
  const raw:Record<string,unknown>={schema_version:1,...Object.fromEntries(Object.keys(filtersByResource).map(name=>[name,name==='history'?[{name:'é'.repeat(400000)}]:[]]))};
  const bytes=Buffer.from(JSON.stringify(raw));
  const revision=createHash('sha256').update(bytes).digest('hex');
  const paths:string[]=[];
  const fetcher=async(path:string)=>{
    paths.push(path);
    const url=new URL(path,'https://example.test');
    const index=Number(url.searchParams.get('index'));
    if(index>0)assert.equal(url.searchParams.get('revision'),revision);
    return {status:'ok',schema_version:1,encoding:'base64',index,revision,generated_at:'2026-12-09T00:00:00Z',total_bytes:bytes.length,chunk_size:750000,chunk_count:Math.ceil(bytes.length/750000),chunk:bytes.subarray(index*750000,(index+1)*750000).toString('base64')};
  };
  return {raw,bytes,revision,paths,fetcher};
}
test('archive reconstructs two chunks including Unicode and empty resources',async()=>{
  const f=fixture();
  const result=await downloadArchive(f.fetcher);
  assert.equal(f.paths.length,2);
  assert.equal(result.revision,f.revision);
  assert.equal(result.data.history.length,1);
  assert.deepEqual(result.data.history,f.raw.history);
  assert.equal(Object.keys(result.data).length,15);
});
test('changed revision aborts whole download',async()=>{
  const f=fixture();
  await assert.rejects(downloadArchive(async path=>{const p=await f.fetcher(path);return p.index===1?{...p,revision:'b'.repeat(64)}:p;}),/changed/);
});
test('wrong checksum rejects archive',async()=>{
  const f=fixture();
  await assert.rejects(downloadArchive(async path=>{const p=await f.fetcher(path);return {...p,chunk:(p.chunk[0]==='A'?'B':'A')+p.chunk.slice(1)};}),/checksum/);
});
test('truncated chunk and unavailable gateway rejected',async()=>{
  const f=fixture();
  await assert.rejects(downloadArchive(async path=>({...await f.fetcher(path),chunk:''})),/Incomplete/);
  await assert.rejects(downloadArchive(async()=>({status:'disabled'})),/unavailable/);
});
