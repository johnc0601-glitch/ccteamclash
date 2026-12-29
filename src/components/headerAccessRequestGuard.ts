/** Invalidate older responses whenever identity or a refresh changes. */
export function createAccessRequestGuard(){
 let generation=0;
 return {
  begin:()=>++generation,
  invalidate:()=>{generation++;},
  current:(request:number)=>request===generation,
 };
}

/** Coalesce overlapping reads; explicit invalidations bypass only the cooldown. */
export function shouldRefreshAccess({inFlight,lastSuccess,now,force=false}:{inFlight:boolean;lastSuccess:number|null;now:number;force?:boolean}){
 return !inFlight&&(force||lastSuccess===null||now-lastSuccess>=5000||now<lastSuccess);
}
