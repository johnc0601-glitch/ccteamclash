import {filtersByResource} from './StatsRequest';

type JsonObject=Record<string,unknown>;
type FetchPage=(path:string)=>Promise<unknown>;
function object(value:unknown):value is JsonObject{return !!value&&typeof value==='object'&&!Array.isArray(value);}
const resources=Object.keys(filtersByResource);
const chunkSize=750000,maxBytes=25000000;
export async function downloadArchive(fetchPage:FetchPage,onProgress:(completed:number,total:number)=>void=()=>{}){
  let revision:string|undefined,generated_at:string|undefined,total=0,count=0;
  let bytes:Uint8Array<ArrayBuffer>|undefined;
  for(let index=0;index===0||index<count;index++){
    const params=new URLSearchParams({index:String(index)});
    if(revision)params.set('revision',revision);
    const page=await fetchPage('/api/stats/v1/archive?'+params);
    if(!object(page)||page.status!=='ok')throw new Error('The archive is unavailable.');
    if(page.schema_version!==1||page.encoding!=='base64'||page.index!==index||page.chunk_size!==chunkSize||typeof page.chunk!=='string'||page.chunk.length>1000000)throw new Error('Invalid archive chunk.');
    if(index===0){
      if(typeof page.revision!=='string'||!/^[a-f0-9]{64}$/.test(page.revision)||typeof page.generated_at!=='string'||typeof page.total_bytes!=='number'||!Number.isSafeInteger(page.total_bytes)||page.total_bytes<1||page.total_bytes>maxBytes||page.chunk_count!==Math.ceil(page.total_bytes/chunkSize))throw new Error('Invalid archive manifest.');
      revision=page.revision;generated_at=page.generated_at;total=page.total_bytes;count=page.chunk_count as number;
      bytes=new Uint8Array(total);onProgress(0,total);
    }
    if(page.revision!==revision||page.generated_at!==generated_at||page.total_bytes!==total||page.chunk_count!==count||!bytes)throw new Error('Dataset changed. Restart the download.');
    const decoded=atob(page.chunk);
    if(decoded.length!==Math.min(chunkSize,total-index*chunkSize))throw new Error('Incomplete archive chunk.');
    for(let i=0;i<decoded.length;i++)bytes[index*chunkSize+i]=decoded.charCodeAt(i);
    onProgress(Math.min((index+1)*chunkSize,total),total);
  }
  if(!bytes||!revision||!generated_at)throw new Error('Empty archive.');
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  if(digest!==revision)throw new Error('Archive checksum mismatch. Restart the download.');
  const raw:unknown=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(!object(raw)||raw.schema_version!==1||Object.keys(raw).some(k=>k!=='schema_version'&&!resources.includes(k)))throw new Error('Invalid dataset schema.');
  const counts:Record<string,number>={},data:Record<string,unknown[]>={};
  for(const name of resources){
    const rows=raw[name];
    if(!Array.isArray(rows)||rows.some(row=>!object(row)))throw new Error('Invalid dataset resource.');
    counts[name]=rows.length;data[name]=rows;
  }
  return {schema_version:1,revision,generated_at,counts,data};
}
