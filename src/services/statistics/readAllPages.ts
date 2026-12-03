/** Stable ordered pages. Continue until an empty page, even if the API caps
 * a requested page below our range size. Never silently accept a failed page. */
export async function readAllPages<T>(read:(from:number,to:number)=>PromiseLike<{data:T[]|null;error:unknown}>,size=500):Promise<T[]>{
 if(!Number.isInteger(size)||size<1)throw new Error('Invalid page size');
 const rows:T[]=[];
 for(let offset=0;;){
  const {data,error}=await read(offset,offset+size-1);
  if(error)throw error;
  if(!data)throw new Error('Result page was unavailable');
  if(!data.length)return rows;
  rows.push(...data);
  offset+=data.length;
 }
}

/** Bound IN-filter URL sizes. Each batch is fully paginated. */
export async function readIdBatches<T>(ids:readonly string[],read:(ids:string[])=>Promise<T[]>,size=60):Promise<T[]>{
 if(!Number.isInteger(size)||size<1)throw new Error('Invalid batch size');
 const unique=[...new Set(ids)];
 const result:T[]=[];
 for(let i=0;i<unique.length;i+=size)result.push(...await read(unique.slice(i,i+size)));
 return result;
}
