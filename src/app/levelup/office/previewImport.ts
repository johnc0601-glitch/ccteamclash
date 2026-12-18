import type { OfficeData } from "./types";

// Browser-only parser. Never send private records to the server in demo mode.
export function parsePreview(raw:string):OfficeData{
 if(raw.length>2_000_000)throw Error("Preview file too large.");
 const d=JSON.parse(raw) as OfficeData;
 const names=["seasons","events","players","registrations","attendance","measurements"] as const;
 if(!d||names.some(k=>!Array.isArray(d[k])||d[k].length>10000))throw Error("Invalid Level Up preview file.");
 const id=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f-]{36}$/i.test(v);
 const str=(v:unknown,max:number):v is string=>typeof v==="string"&&v.length<=max;
 const unique=(values:string[])=>new Set(values).size===values.length;
 const year=(v:number)=>Number.isInteger(v)&&v>=2026&&v<=2100;
 const metric=(v:number|null,max:number)=>v===null||(typeof v==="number"&&Number.isFinite(v)&&v>0&&v<=max);
 if(!d.seasons.every(s=>id(s.id)&&year(s.year)&&["Spring","Fall"].includes(s.term))||!unique(d.seasons.map(s=>s.id))||!unique(d.seasons.map(s=>s.year+":"+s.term)))throw Error("Invalid seasons.");
 if(!d.players.every(p=>id(p.id)&&str(p.display_name,120)&&p.display_name.trim())||!unique(d.players.map(p=>p.id)))throw Error("Invalid players.");
 const seasons=new Set(d.seasons.map(s=>s.id)),players=new Set(d.players.map(p=>p.id));
 if(!d.events.every(e=>id(e.id)&&seasons.has(e.season_id)&&Number.isInteger(e.slot)&&e.slot>=1&&e.slot<=8&&str(e.course,150)&&(e.event_date===null||/^\d{4}-\d{2}-\d{2}$/.test(e.event_date))&&typeof e.finalized==="boolean")||!unique(d.events.map(e=>e.id))||!unique(d.events.map(e=>e.season_id+":"+e.slot))||d.seasons.some(s=>d.events.filter(e=>e.season_id===s.id).length!==8))throw Error("Each season must contain eight unique event slots.");
 if(!d.registrations.every(r=>seasons.has(r.season_id)&&players.has(r.player_id))||!unique(d.registrations.map(r=>r.season_id+":"+r.player_id)))throw Error("Invalid registrations.");
 const reg=new Set(d.registrations.map(r=>r.season_id+":"+r.player_id)),events=new Map(d.events.map(e=>[e.id,e.season_id]));
 if(!d.attendance.every(a=>events.get(a.event_id)===a.season_id&&reg.has(a.season_id+":"+a.player_id)&&typeof a.present==="boolean")||!unique(d.attendance.map(a=>a.event_id+":"+a.player_id)))throw Error("Invalid attendance.");
 if(!d.measurements.every(m=>players.has(m.player_id)&&year(m.year)&&metric(m.distance_ft,3000)&&metric(m.forehand_mph,150)&&metric(m.backhand_mph,150)&&[m.distance_ft,m.forehand_mph,m.backhand_mph].some(v=>v!==null))||!unique(d.measurements.map(m=>m.player_id+":"+m.year)))throw Error("Invalid annual assessments.");
 // Whitelist fields: exclude any guardian/contact data or unrelated columns.
 return {seasons:d.seasons.map(({id,year,term})=>({id,year,term})),events:d.events.map(({id,season_id,slot,course,event_date,finalized})=>({id,season_id,slot,course,event_date,finalized})),players:d.players.map(({id,display_name})=>({id,display_name})),registrations:d.registrations.map(({season_id,player_id})=>({season_id,player_id})),attendance:d.attendance.map(({season_id,event_id,player_id,present})=>({season_id,event_id,player_id,present})),measurements:d.measurements.map(({player_id,year,distance_ft,forehand_mph,backhand_mph,updated_at})=>({player_id,year,distance_ft,forehand_mph,backhand_mph,updated_at:typeof updated_at==="string"?updated_at:null}))};
}
