/** Invalidate older responses whenever identity or a refresh changes. */
export function createAccessRequestGuard(){
 let generation=0;
 return {
  begin:()=>++generation,
  invalidate:()=>{generation++;},
  current:(request:number)=>request===generation,
 };
}
