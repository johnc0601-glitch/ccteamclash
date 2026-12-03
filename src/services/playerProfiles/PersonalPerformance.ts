import type {PublicPlayerView,PublicPlayerHistory} from '@/services/public/PublicPlayerService';
import type {RecordSummary} from '@/services/statistics';

export type CiMatchMovement={matchId:string;date:string;opponent:string;delta:number|null;runningDelta:number|null;rated:number;contests:number};
export type RecentPlayerResult={id:string;date:string;format:'Singles'|'Doubles';outcome:'Win'|'Loss'|'Tie';opponent:string;opponents:string[];partners:string[];delta:number|null};
export type PersonalMatchday={id:string;date:string;opponent:string;record:RecordSummary;delta:number|null;results:RecentPlayerResult[]};
export type PersonalPerformance={
 seasonName:string;seasonRecord:RecordSummary;seasonSingles:RecordSummary;seasonDoubles:RecordSummary;seasonMatchdays:number;seasonWinPercentage:number|null;
 careerRecord:RecordSummary;careerSingles:RecordSummary;careerDoubles:RecordSummary;careerContests:number;careerWinPercentage:number|null;
 ciMovement:number|null;ciSingles:number|null;ciDoubles:number|null;ciComplete:boolean;ciRatedContests:number;ciContests:number;movement:CiMatchMovement[];recent:RecentPlayerResult[];matchdays:PersonalMatchday[];
};
const empty=():RecordSummary=>({wins:0,losses:0,ties:0});
const add=(a:RecordSummary,b:RecordSummary):RecordSummary=>({wins:a.wins+b.wins,losses:a.losses+b.losses,ties:a.ties+b.ties});
const decisions=(r:RecordSummary)=>r.wins+r.losses+r.ties;
const pct=(r:RecordSummary)=>decisions(r)?(r.wins+r.ties/2)/decisions(r)*100:null;
const validDelta=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value);

export function buildPersonalPerformance(view:PublicPlayerView,history:readonly PublicPlayerHistory[]):PersonalPerformance{
 const current=view.currentStatistics,career=view.careerStatistics;
 const seasonRecord=current?.overallRecord??empty(),seasonSingles=current?.singlesRecord??empty(),seasonDoubles=current?.doublesRecord??empty();
 // Archived summaries are historical-only; canonical career statistics already
 // include current results. Count individual results consistently, not team dates.
 const archivedOnly=career.seasonId==='historical';
 const careerRecord=archivedOnly?add(career.overallRecord,seasonRecord):career.overallRecord;
 const careerSingles=archivedOnly?add(career.singlesRecord,seasonSingles):career.singlesRecord;
 const careerDoubles=archivedOnly?add(career.doublesRecord,seasonDoubles):career.doublesRecord;
 const seen=new Set<string>();
 const currentHistory=history.filter(e=>{
   if(!view.currentSeasonId||e.seasonId!==view.currentSeasonId||seen.has(e.id))return false;
   seen.add(e.id);return true;
 }).sort((a,b)=>a.date.localeCompare(b.date)||a.challengeId.localeCompare(b.challengeId)||a.id.localeCompare(b.id));
 const groups=new Map<string,{matchId:string;date:string;opponent:string;entries:PublicPlayerHistory[]}>();
 for(const e of currentHistory){
   if(!e.challengeId)continue;
   const g=groups.get(e.challengeId)??{matchId:e.challengeId,date:e.date,opponent:e.opponentTeamName,entries:[]};
   g.entries.push(e);groups.set(e.challengeId,g);
 }
 const rated=currentHistory.filter(e=>validDelta(e.ciDelta));
 const totalContests=decisions(seasonRecord);
 const complete=totalContests>0&&currentHistory.length===totalContests&&rated.length===totalContests;
 let sum=0;let uninterrupted=true;
 const movement=Array.from(groups.values()).map(g=>{
   const known=g.entries.filter(e=>validDelta(e.ciDelta));
   const delta=known.length===g.entries.length?known.reduce((n,e)=>n+(e.ciDelta as number),0):null;
   if(delta===null)uninterrupted=false;
   else sum+=delta;
   return {matchId:g.matchId,date:g.date,opponent:g.opponent,delta,runningDelta:uninterrupted?sum:null,rated:known.length,contests:g.entries.length};
 });
 const toResult=(e:PublicPlayerHistory):RecentPlayerResult=>({id:e.id,date:e.date,format:e.format,outcome:e.outcome,opponent:e.opponentTeamName,opponents:e.opponentPlayerNames,partners:e.partnerPlayerNames,delta:validDelta(e.ciDelta)?e.ciDelta:null});
 const matchdays=Array.from(groups.values()).map(g=>({id:g.matchId,date:g.date,opponent:g.opponent,record:g.entries.reduce((r,e)=>({wins:r.wins+(e.outcome==='Win'?1:0),losses:r.losses+(e.outcome==='Loss'?1:0),ties:r.ties+(e.outcome==='Tie'?1:0)}),empty()),delta:g.entries.every(e=>validDelta(e.ciDelta))?g.entries.reduce((n,e)=>n+(e.ciDelta as number),0):null,results:g.entries.map(toResult).sort((a,b)=>a.format===b.format?0:a.format==='Singles'?-1:1)})).reverse();
 const knownSum=(format?:'Singles'|'Doubles')=>{
   const entries=rated.filter(e=>!format||e.format===format);
   return entries.length?entries.reduce((n,e)=>n+(e.ciDelta as number),0):null;
 };
 return {seasonName:view.currentSeasonName,seasonRecord,seasonSingles,seasonDoubles,seasonMatchdays:current?.matchesPlayed??0,seasonWinPercentage:pct(seasonRecord),
 careerRecord,careerSingles,careerDoubles,careerContests:decisions(careerRecord),careerWinPercentage:pct(careerRecord),
 ciMovement:knownSum(),ciSingles:knownSum('Singles'),ciDoubles:knownSum('Doubles'),ciComplete:complete,ciRatedContests:rated.length,ciContests:totalContests,movement,
 recent:[...currentHistory].reverse().slice(0,8).map(toResult),matchdays};
}
