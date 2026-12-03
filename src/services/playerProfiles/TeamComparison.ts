import type {LaunchPlayer} from '@/domain/launch/LaunchData';
import type {PlayerStatistics,PlayerCiMovement,RecordSummary} from '@/services/statistics';

export type ComparisonPlayer={
 id:string;name:string;teamName:string;ci:number|null;provisional:boolean;pdga:number|null;
 matchdays:number;contests:number;record:RecordSummary;singles:RecordSummary;doubles:RecordSummary;
 winRate:number|null;ciGain:number|null;ratedContests:number;
};
export type TeamComparison={seasonName:string;teamName:string;own:ComparisonPlayer;teammates:ComparisonPlayer[]};
const empty=():RecordSummary=>({wins:0,losses:0,ties:0});
const count=(r:RecordSummary)=>r.wins+r.losses+r.ties;
const valid=(n:number|null|undefined):n is number=>typeof n==='number'&&Number.isFinite(n);
export function buildTeamComparison(input:{
 ownPlayerId:string;rosterIds:readonly string[];players:readonly LaunchPlayer[];
 seasonId:string;seasonName:string;teamName:string;teamNamesByPlayer?:ReadonlyMap<string,string>;
 statistics:readonly PlayerStatistics[];ciMovements:ReadonlyMap<string,PlayerCiMovement>;
}):TeamComparison|null{
 const ids=new Set(input.rosterIds);
 const stats=new Map(input.statistics.filter(s=>s.seasonId===input.seasonId).map(s=>[s.playerId,s]));
 const seen=new Set<string>();
 const rows=input.players.flatMap((p):ComparisonPlayer[]=>{
  if(!p.active||!ids.has(p.id)||seen.has(p.id))return [];
  seen.add(p.id);
  const s=stats.get(p.id);
  // Missing statistics are a failed/incomplete read, not a zero record.
  if(!s)return [];
  const record=s.overallRecord??empty(),contests=count(record);
  const movement=input.ciMovements.get(p.id);
  const rated=movement?.seasonId===input.seasonId&&valid(movement.ciGain)&&movement.ratedContests>0?movement:undefined;
  return [{id:p.id,name:p.name,teamName:input.teamNamesByPlayer?.get(p.id)??(p.id===input.ownPlayerId?input.teamName:'Team not listed'),ci:valid(p.clashIndex)?p.clashIndex:null,provisional:Boolean(p.clashIndexProvisional),pdga:valid(p.pdgaRating)?p.pdgaRating:null,
   matchdays:s.matchesPlayed,contests,record,singles:s.singlesRecord,doubles:s.doublesRecord,
   winRate:contests?(record.wins+record.ties/2)/contests*100:null,ciGain:rated?.ciGain??null,ratedContests:rated?.ratedContests??0}];
 });
 const own=rows.find(r=>r.id===input.ownPlayerId);
 if(!own)return null;
 return {seasonName:input.seasonName,teamName:input.teamName,own,teammates:rows.filter(r=>r.id!==own.id).sort((a,b)=>a.name.localeCompare(b.name,'en-US',{sensitivity:'base'})||a.id.localeCompare(b.id))};
}

/** Search roster identities by name tokens, regardless of case or accent. */
export function searchComparisonPlayers(players:readonly ComparisonPlayer[],query:string,limit=8):ComparisonPlayer[]{
 const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('en-US');
 const tokens=normalize(query).trim().split(/\s+/).filter(Boolean);
 if(!tokens.length)return [];
 return players.filter(p=>tokens.every(token=>normalize(p.name+' '+p.teamName).includes(token))).slice(0,limit);
}
