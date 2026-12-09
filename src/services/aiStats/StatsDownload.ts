import {filtersByResource} from './StatsRequest';

type JsonObject=Record<string,unknown>;
type FetchPage=(path:string)=>Promise<unknown>;
function object(value:unknown):value is JsonObject{return !!value&&typeof value==='object'&&!Array.isArray(value);}
function requireObject(value:unknown):JsonObject{if(!object(value)||value.status!=='ok')throw new Error('The statistics gateway is unavailable.');return value;}
const resources=Object.keys(filtersByResource);
const maxBytes=25_000_000;
export async function downloadDataset(fetchPage:FetchPage,onProgress:(completed:number,total:number)=>void=()=>{}){
  const directory=requireObject(await fetchPage('/api/stats/v1'));
  const revision=directory.revision;
  if(typeof revision!=='string'||!(/^[a-f0-9]{64}$/).test(revision)||!object(directory.counts)||typeof directory.generated_at!=='string'||directory.schema_version!==1)throw new Error('Invalid dataset directory.');
  const counts:Record<string,number>={};
  for(const name of resources){
    const count=directory.counts[name];
    if(typeof count!=='number'||!Number.isSafeInteger(count)||count<0||count>100000)throw new Error('Invalid resource count.');
    counts[name]=count;
  }
  const data:Record<string,unknown[]>={};
  let bytes=0,completed=0;
  const total=Object.values(counts).reduce((a,b)=>a+b,0);
  const encoder=new TextEncoder();
  onProgress(0,total);
  for(const name of resources){
    const rows:unknown[]=[];
    let offset=0;
    while(offset<counts[name]){
      const query=new URLSearchParams({limit:'500',offset:String(offset),revision});
      const page=requireObject(await fetchPage('/api/stats/v1/'+name+'?'+query));
      if(page.revision!==revision||page.resource!==name||page.total!==counts[name]||page.offset!==offset||!Array.isArray(page.data)||page.data.length===0||page.data.length>500||page.data.some(row=>!object(row)))throw new Error('Dataset changed or returned an invalid page. Restart the download.');
      const expected=offset+page.data.length;
      if(expected>counts[name]||(expected<counts[name]?page.next_offset!==expected:page.next_offset!==null))throw new Error('Invalid pagination; restart the download.');
      bytes+=encoder.encode(JSON.stringify(page.data)).byteLength;
      if(bytes>maxBytes)throw new Error('Dataset exceeds the browser download limit. Download individual resources instead.');
      rows.push(...page.data);
      offset=expected;completed+=page.data.length;onProgress(completed,total);
    }
    data[name]=rows;
  }
  return {schema_version:1,revision,generated_at:directory.generated_at,counts,data};
}
