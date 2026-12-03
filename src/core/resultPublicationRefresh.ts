/** One policy for canonical result publication on the website and app.
 * Invalidate live caches before supplemental processing, then refresh extras.
 * This is intentionally not a cross-deployment cache or a database mutation.
 */
export const RESULT_CACHE_TAGS=['public:clash-pulse','public:homepage','public:schedule','public:stats','public:players','public:teams','public:match-feed'] as const;
export const RESULT_SURFACE_PATHS=['/','/standings','/stats','/players','/teams','/schedule','/playoffs','/league','/matchday','/account','/captain','/captain/scouting','/clubhouse'] as const;
export type ResultInvalidators={tag:(tag:string)=>void;path:(path:string,type?:'page')=>void;onError:(area:string,error:unknown)=>void};
export function invalidatePublishedResult(matchId:string,ops:ResultInvalidators){
 const safe=(area:string,work:()=>void)=>{try{work();}catch(error){ops.onError(area,error);}};
 for(const tag of RESULT_CACHE_TAGS)safe(tag,()=>ops.tag(tag));
 for(const path of RESULT_SURFACE_PATHS)safe(path,()=>ops.path(path));
 // Both old IDs and canonical slugs resolve to the dynamic match route.
 safe('/matches/[id]',()=>ops.path('/matches/[id]','page'));
 safe('/teams/[id]',()=>ops.path('/teams/[id]','page'));
 safe('/matches/'+encodeURIComponent(matchId),()=>ops.path('/matches/'+encodeURIComponent(matchId)));
}
export async function runResultSupplement(name:string,work:()=>Promise<unknown>,onError:(area:string,error:unknown)=>void){
 try{await work();}catch(error){onError(name,error);}
}
