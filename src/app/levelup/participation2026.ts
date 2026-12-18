// Public aggregate figures only, calculated from checked attendance cells in the
// supplied 2026 spring and fall workbooks. No youth or guardian identities.
export const courses = ["Arrowhead Park","Harbor Church","Avalon Oaks","Leland","Castle Hayne · Front 9","Good Hops","Castle Hayne · Back 9","UNCW"] as const;
export const spring = { players:35, perfect:3, counts:[18,16,18,15,19,23,15,13] };
export const fall = { players:35, perfect:2, counts:[13,10,14,15,19,12,14,18] };
export const annual = { players:47, returning:23, seasons:2, sessions: spring.counts.length+fall.counts.length, visits:spring.counts.reduce((a,b)=>a+b,0)+fall.counts.reduce((a,b)=>a+b,0) };
export const total = (counts: readonly number[]) => counts.reduce((a,b)=>a+b,0);
