import type {Candidate,Coverage,Fixture,Snapshot} from './PreviewDesk';
import {classifyRecapCoverage} from './Coverage';
import {archivedMeetings,archiveRecord,recordText,type ArchivedMatch} from '@/services/matches/MatchBriefingData';
import {TeamStatistics} from '@/services/statistics/TeamStatistics';
import type {ChallengeResult} from '@/services/statistics/StatisticsTypes';
import {parseMagazine} from '@/app/stories/round-4-magazine/magazineData';

export type PlayerRow={id:string;name:string;gender:string;active:boolean;clash_index:number|null;clash_index_provisional:boolean|null;pdga_rating:number|null;pdga_rating_effective_date:string|null};
export type StoryRow={slug:string;category:string;round_id:string|null;body:unknown;image:string|null};
export type MatchRow={id:string;round_id:string;public_slug:string|null;date:string|null;time:string|null;status:string;away_team_id:string;home_team_id:string;course_id:string|null};
export type RoundRow={id:string;number:number};
export type MembershipRow={player_id:string;team_id:string};
export type HistoryRow={deduplication_key:string;season_name:string;season_id:string;player_id:string;opponent_team_id:string;match_format:string;outcome:string};
export type PreviewRow={match_id:string;excerpt:string|null};
export type FactsInput={captured:string;seasonId:string;season:string;year:number;rounds:RoundRow[];matches:MatchRow[];teams:{id:string;name:string}[];courses:{id:string;name:string}[];players:PlayerRow[];memberships:MembershipRow[];results:ChallengeResult[];archive:ArchivedMatch[];history:HistoryRow[];stories:StoryRow[];previews:PreviewRow[]};
const normalize=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[’']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function resolveName(name:string,players:PlayerRow[],memberships:MembershipRow[]){
 const candidates=players.filter(p=>normalize(p.name)===normalize(name));
 if(candidates.length===1)return candidates[0];
 const members=candidates.filter(p=>p.active&&memberships.some(m=>m.player_id===p.id));
 return members.length===1?members[0]:undefined;
}
const fullName=(text:string,name:string)=>(' '+normalize(text)+' ').includes(' '+normalize(name)+' ');
function blocks(body:unknown):string[]{return Array.isArray(body)?body.filter((x):x is string=>typeof x==='string'):[];}
/** Exact named headings within formal player sections; a name in the prose
 * or a recap opponent never becomes a spotlight by accident. */
export function explicitSpotlightNames(body:string[]):string[]{
 const names:string[]=[];let group=false;
 for(const line of body.flatMap(x=>x.replace(/\\n/g,'\n').split(/\r?\n/))){
  if(/^(?:#{1,6}\s*)?players to watch\s*[—–-]/i.test(line.trim())){group=true;continue;}
  if(/^(?:#{1,6}\s|:::|\*\*What to watch:|What to watch:)/i.test(line.trim())){group=false;continue;}
  if(!group)continue;
  const m=line.trim().match(/^(?:\*\*)?(.+?)\s+[—–-]\s+CI\s+(?:\d+(?:\.\d+)?|not verified|unavailable)\s*(?:\*\*)?$/i);
  if(m)names.push(m[1].trim());
 }
 return names;
}
export function buildCoverage(input:FactsInput){
 const rows:Coverage[]=[];const unresolved:string[]=[];
 const rounds=new Map(input.rounds.map(r=>[r.id,r.number]));
 const matches=new Map(input.matches.map(m=>[m.id,m]));
 const add=(id:string,round:number,url:string,kind:Coverage['kind'])=>{if(!rows.some(r=>r.id===id&&r.round===round&&r.url===url&&r.kind===kind))rows.push({id,round,url,kind});};
 const preview=(body:string[],round:number,url:string)=>{
  const featured=explicitSpotlightNames(body);
  const ids=new Set<string>();
  for(const name of featured){const candidate=resolveName(name,input.players,input.memberships);if(candidate){add(candidate.id,round,url,'spotlight');ids.add(candidate.id);}else unresolved.push('Round '+round+' · '+name+' · '+url);}
  for(const p of input.players)if(!ids.has(p.id)&&body.some(l=>fullName(l,p.name)))add(p.id,round,url,'preview mention');
 };
 for(const s of input.stories){
  const round=rounds.get(s.round_id??'')??Number(s.slug.match(/-round-(\d+)-(?:preview|recap)$/)?.[1]??0);
  if(!round)continue;
  const url='/stories/'+s.slug,body=blocks(s.body);
  if(s.category==='Match Preview'||s.slug.endsWith('-preview'))preview(body,round,url);
  else if(s.category==='Match Recap'||s.slug.endsWith('-recap')){
   for(const p of input.players)if(body.some(l=>fullName(l,p.name)))add(p.id,round,url,classifyRecapCoverage(body,p.name));
  }
 }
 for(const row of input.previews){const m=matches.get(row.match_id),round=m&&rounds.get(m.round_id);if(m&&round&&row.excerpt)preview([row.excerpt],round,'/matches/'+(m.public_slug??m.id));}
 return {coverage:rows,unresolved:[...new Set(unresolved)]};
}
function aggregate(rows:{format:string;outcome:string}[]):(string|number)[][]{
 const counts=new Map<string,number>();for(const r of rows){const k=r.format+'|'+r.outcome;counts.set(k,(counts.get(k)??0)+1);}return [...counts.entries()].sort().map(([k,n])=>[...k.split('|'),n]);
}
const yearOf=(s:string)=>Number(s.match(/20\d{2}/)?.[0]??0);
export function buildLiveFacts(input:FactsInput):Snapshot{
 const teamNames=new Map(input.teams.map(t=>[t.id,t.id==='kb'&&t.name==='KB'?'Kure Beach':t.name])),courseNames=new Map(input.courses.map(c=>[c.id,c.name])),rounds=new Map(input.rounds.map(r=>[r.id,r.number]));
 const current=input.results.filter(r=>r.seasonId===input.seasonId&&r.status==='Published'&&r.date);
 const allMatches=input.matches.filter(m=>rounds.has(m.round_id)&&teamNames.has(m.away_team_id)&&teamNames.has(m.home_team_id));
 const isReferenceSeason=input.year===2026;
 const activeMatches=allMatches.filter(m=>!isReferenceSeason||rounds.get(m.round_id)!>=4);
 const stats=new TeamStatistics();
 const priorArchive=input.archive.filter(a=>yearOf(a.season_name)<input.year);
 const fixtures:Fixture[]=activeMatches.map(m=>{
  const away=teamNames.get(m.away_team_id)!,home=teamNames.get(m.home_team_id)!;
  const prior=current.filter(r=>r.challengeId!==m.id&&!!m.date&&r.date<m.date);
  const side=(id:string)=>{const s=stats.calculate(id,input.seasonId,prior);return {record:recordText(s.record),points:s.pointsFor,available:s.pointsFor+s.pointsAgainst};};
  // Historical records use IDs/known team names; KB and Kure Beach are the same team.
  const historicalName=(n:string)=>normalize(n)==='kure beach'?'KB':n;
  const meetings=archivedMeetings(priorArchive,historicalName(away),historicalName(home)),record=archiveRecord(meetings);
  return {number:rounds.get(m.round_id)!,id:m.id,public_slug:m.public_slug??m.id,date:m.date??'',time:m.time??'',status:m.status,away,home,course:courseNames.get(m.course_id??'')??'Course TBD',away_id:m.away_team_id,home_id:m.home_team_id,season_id:input.seasonId,awayRecord:side(m.away_team_id).record,homeRecord:side(m.home_team_id).record,awayPoints:side(m.away_team_id),homePoints:side(m.home_team_id),series:{away:record.wins,home:record.losses,ties:record.ties,meetings:meetings.map(x=>({season:x.label,away:x.awayScore,home:x.homeScore}))}};
 }).sort((a,b)=>a.number-b.number||a.date.localeCompare(b.date)||a.time.localeCompare(b.time)||a.public_slug.localeCompare(b.public_slug));
 const historicByPlayer=new Map<string,HistoryRow[]>(),seen=new Set<string>();
 for(const row of input.history){if(!row.player_id||!row.opponent_team_id||yearOf(row.season_name)>=input.year||row.season_id===input.seasonId||seen.has(row.deduplication_key))continue;seen.add(row.deduplication_key);historicByPlayer.set(row.player_id,[...(historicByPlayer.get(row.player_id)??[]),row]);}
 const players:Candidate[]=input.memberships.flatMap(m=>{
  const p=input.players.find(x=>x.id===m.player_id);
  if(!p?.active||!teamNames.has(m.team_id))return [];
  const archived=new Map<string,number>();for(const a of historicByPlayer.get(p.id)??[]){if(!['W','L','T'].includes(a.outcome))continue;const k=[a.opponent_team_id,a.match_format,a.outcome].join('|');archived.set(k,(archived.get(k)??0)+1);}
  const forRound:Record<number,(string|number)[][]>={};
  for(const f of fixtures.filter(f=>f.away_id===m.team_id||f.home_id===m.team_id)){
   const played=current.filter(r=>!!f.date&&r.date<f.date&&r.challengeId!==f.id).flatMap(r=>r.playerResults.filter(pick=>pick.playerId===p.id));
   forRound[f.number]=aggregate(played.map(r=>({format:r.format,outcome:r.outcome==='Win'?'W':r.outcome==='Loss'?'L':'T'})));
  }
  return [{id:p.id,name:p.name,team:teamNames.get(m.team_id)!,gender:p.gender,ci:p.clash_index===null||!Number.isFinite(Number(p.clash_index))?null:Math.round(Number(p.clash_index)),provisional:p.clash_index_provisional,pdga:p.pdga_rating,pdgaEffectiveDate:p.pdga_rating_effective_date,current:[],currentByRound:forRound,archive:[...archived.entries()].sort().map(([k,n])=>[...k.split('|'),n])}];
 });
 const ledger=buildCoverage(input);
 // Preserve the actual approved magazine as a reference, not as a second public story.
 const ref=isReferenceSeason?input.stories.find(s=>s.slug==='2026-27-round-4-preview'):undefined;
 const body=blocks(ref?.body),edition=parseMagazine(body),round4=fixtures.filter(f=>f.number===4);
 const usable=!!edition&&edition.chapters.length===round4.length&&edition.chapters.every(c=>round4.some(f=>f.public_slug===c.slug));
 const round4Ids:Record<string,string>={};
 if(usable)for(const group of edition!.chapters.flatMap(c=>c.groups))for(const pick of group.players){
  const player=resolveName(pick.name,input.players,input.memberships);if(player)round4Ids[pick.name]=player.id;
 }
 return {captured:input.captured,season:input.season,seasonId:input.seasonId,live:true,body:usable?body:[],fixtures,players,round4Ids,coverage:ledger.coverage,unresolved:ledger.unresolved,coverageNote:'Live published preview headings are matched to player IDs. Only explicit Players to Watch spotlights trigger repeat warnings; recap recognition and preview mentions are informational, opponent-only mentions do not count. Check ambiguous names and aliases manually.'};
}
