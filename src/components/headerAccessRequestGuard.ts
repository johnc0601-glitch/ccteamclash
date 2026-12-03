/** Invalidate older responses whenever identity or a refresh changes. */
export function createAccessRequestGuard(){
 let generation=0;
 return {
  begin:()=>++generation,
  invalidate:()=>{generation++;},
  current:(request:number)=>request===generation,
 };
}

/** Suppress overlapping passive events and recently successful reads. Explicit invalidations bypass the window. */
export function shouldRefreshAccess({inFlight,lastSuccess,now,force=false}:{inFlight:boolean;lastSuccess:number|null;now:number;force?:boolean}){
 return force||(!inFlight&&(lastSuccess===null||now-lastSuccess>=5000||now<lastSuccess));
}
