export type Season = {id:string;year:number;term:"Spring"|"Fall"};
export type Event = {id:string;season_id:string;slot:number;course:string;event_date:string|null;finalized:boolean};
export type Player = {id:string;display_name:string};
export type Registration = {season_id:string;player_id:string};
export type Attendance = {season_id:string;event_id:string;player_id:string;present:boolean};
export type Measurement = {player_id:string;year:number;updated_at:string|null;distance_ft:number|null;forehand_mph:number|null;backhand_mph:number|null};
export type EventDraft = {event_id:string;title:string;course:string;event_date:string|null;recap:string;album_url:string};
export type OfficeData = {seasons:Season[];events:Event[];players:Player[];registrations:Registration[];attendance:Attendance[];measurements:Measurement[];drafts?:EventDraft[]};
export type Command =
 | ({kind:"draft"} & EventDraft)
 | {kind:"season";year:number;term:Season["term"]}
 | {kind:"event";event_id:string;course:string;event_date:string|null}
 | {kind:"finalize";event_id:string;finalized:boolean}
 | {kind:"newPlayer";season_id:string;display_name:string}
 | {kind:"enroll";season_id:string;player_id:string}
 | {kind:"checkin";season_id:string;event_id:string;player_id:string;present:boolean}
 | {kind:"measure";player_id:string;year:number;distance_ft:number|null;forehand_mph:number|null;backhand_mph:number|null};
export type Result = {ok:true}|{ok:false;error:string};
export const metricValid=(x:number|null,max:number)=>x===null||(typeof x==="number"&&Number.isFinite(x)&&x>0&&x<=max);
export function validMeasurement(c:Extract<Command,{kind:"measure"}>){return Number.isInteger(c.year)&&c.year>=2026&&c.year<=2100&&metricValid(c.distance_ft,3000)&&metricValid(c.forehand_mph,150)&&metricValid(c.backhand_mph,150)&&[c.distance_ft,c.forehand_mph,c.backhand_mph].some(x=>x!==null);}
