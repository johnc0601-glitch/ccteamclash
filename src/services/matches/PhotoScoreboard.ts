import type {ResultContestInput} from '@/domain/results/MatchResult';
import type {WhiteboardImportPlayer, WhiteboardImportMatch, WhiteboardAward} from './TCWhiteboardImport';

export type BoardRound = 'Singles' | 'Doubles';
export type BoardKind = 'played' | 'women' | 'short' | 'noShow' | 'penalty' | 'other' | 'unknown';
export type BoardWinner = 'Home' | 'Away' | 'Tie' | 'Unknown';
export type BoardRow = {
  round: BoardRound; kind: BoardKind; hole: string;
  homeNames: string[]; awayNames: string[]; homeIds: string[]; awayIds: string[];
  winner: BoardWinner; result: string; homeStrokes: string; awayStrokes: string;
  points: string; note: string;
};
export type PhotoBoard = {homeLabel: string; awayLabel: string; homeFinal: string; awayFinal: string; rows: BoardRow[]; warnings: string[]};
export const emptyBoard = (): PhotoBoard => ({homeLabel:'',awayLabel:'',homeFinal:'',awayFinal:'',rows:[],warnings:[]});
export const emptyRow = (round:BoardRound):BoardRow => ({round,kind:'unknown',hole:'',homeNames:[''],awayNames:[''],homeIds:[],awayIds:[],winner:'Unknown',result:'',homeStrokes:'',awayStrokes:'',points:'',note:''});
const obj=(v:unknown):Record<string,unknown>=>v && typeof v==='object' && !Array.isArray(v)?v as Record<string,unknown>:{};
const str=(v:unknown,max=200)=>typeof v==='string'?v.trim().slice(0,max):'';
const names=(v:unknown)=>Array.isArray(v)?v.slice(0,3).map(x=>str(x,100)):[];
const kinds:BoardKind[]=['played','women','short','noShow','penalty','other','unknown'];
const winners:BoardWinner[]=['Home','Away','Tie','Unknown'];
export function parsePhotoBoard(value:unknown):PhotoBoard {
  const d=obj(value);
  if(!Array.isArray(d.rows)||d.rows.length>100)throw new Error('Invalid scoreboard extraction.');
  return {
    homeLabel:str(d.homeLabel),awayLabel:str(d.awayLabel),homeFinal:str(d.homeFinal,10),awayFinal:str(d.awayFinal,10),
    warnings:Array.isArray(d.warnings)?d.warnings.slice(0,30).map(x=>str(x,300)).filter(Boolean):[],
    rows:d.rows.map(raw=>{
      const r=obj(raw);
      if(r.round!=='Singles'&&r.round!=='Doubles')throw new Error('Unknown scoreboard round.');
      return {round:r.round,kind:kinds.includes(r.kind as BoardKind)?r.kind as BoardKind:'unknown',hole:str(r.hole,20),
        homeNames:names(r.homeNames),awayNames:names(r.awayNames),homeIds:[],awayIds:[],
        winner:winners.includes(r.winner as BoardWinner)?r.winner as BoardWinner:'Unknown',
        result:str(r.result),homeStrokes:str(r.homeStrokes,10),awayStrokes:str(r.awayStrokes,10),points:str(r.points,10),note:str(r.note,300)};
    })
  };
}
const norm=(s:string)=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function suggestedPlayer(name:string, teamId:string, players:readonly WhiteboardImportPlayer[]):string {
  const n=norm(name);if(!n)return '';
  const roster=players.filter(p=>p.teamId===teamId&&!p.outsideLockedRoster);
  const exact=roster.filter(p=>norm(p.name)===n);
  if(exact.length===1)return exact[0].id;
  if(exact.length>1)return '';
  const parts=n.split(' ');
  if(parts.length!==2||parts[1].length!==1||parts[0].length<2)return '';
  const matches=roster.filter(p=>{const pnames=norm(p.name).split(' ');return pnames[0]===parts[0]&&pnames.at(-1)?.startsWith(parts[1]);});
  return matches.length===1?matches[0].id:'';
}
export function matchPhotoNames(board:PhotoBoard,match:WhiteboardImportMatch,players:readonly WhiteboardImportPlayer[]):PhotoBoard {
  return {...board,rows:board.rows.map(r=>({...r,
    homeIds:r.homeNames.map(n=>suggestedPlayer(n,match.homeTeamId||'',players)),
    awayIds:r.awayNames.map(n=>suggestedPlayer(n,match.awayTeamId||'',players))}))};
}
const half=(s:string)=>s.trim()&&Number.isFinite(Number(s))&&Number(s)>=0&&Number.isInteger(Number(s)*2)?Number(s):null;
const strokes=(s:string)=>!s.trim()?undefined:/^\d+$/.test(s)&&Number(s)<=1000?Number(s):null;
export function compilePhotoBoard(board:PhotoBoard,match:WhiteboardImportMatch,players:readonly WhiteboardImportPlayer[]) {
  const errors:string[]=[];const contests:ResultContestInput[]=[];const awards:WhiteboardAward[]=[];
  const totals={Singles:{Home:0,Away:0},Doubles:{Home:0,Away:0}};
  const seen=new Set<string>();const used=new Set<string>();let singles=0,doubles=0;
  if(!match.homeTeamId||!match.awayTeamId)errors.push('Both scheduled teams are required.');
  if(!board.rows.length)errors.push('Add scoreboard rows.');
  if(!board.rows.some(r=>r.round==='Singles')||!board.rows.some(r=>r.round==='Doubles'))errors.push('Review both rounds; add missing rows or use the existing editor for exceptional formats.');
  for(const [i,r] of board.rows.entries()){
    const prefix=r.round+' row '+(i+1)+': ';
    if(r.kind==='unknown'||r.winner==='Unknown'){errors.push(prefix+'Choose scoring type and outcome.');continue;}
    if(r.kind==='played'){
      const count=r.homeIds.length;
      if((count!==1&&count!==2)||r.awayIds.length!==count||(r.round==='Singles'&&count!==1)){errors.push(prefix+'Choose equal 1v1 or 2v2 players. Triples need separate review.');continue;}
      const ids=[...r.homeIds,...r.awayIds];
      const selected=ids.map((id,j)=>players.find(p=>p.id===id&&p.teamId===(j<count?match.homeTeamId:match.awayTeamId)));
      if(selected.some(p=>!p)||new Set(ids).size!==ids.length){errors.push(prefix+'Resolve all players on their correct team.');continue;}
      if(ids.some(id=>seen.has(r.round+'|'+id))){errors.push(prefix+'Player repeated in this round.');continue;}
      const hs=strokes(r.homeStrokes),as=strokes(r.awayStrokes);
      if(hs===null||as===null||(hs===undefined)!==(as===undefined)){errors.push(prefix+'Enter both stroke totals or leave both blank.');continue;}
      if(r.round==='Doubles'&&hs!==undefined&&as!==undefined&&hs!==as&&r.winner!==(hs<as?'Home':'Away')){errors.push(prefix+'Winner conflicts with stroke totals.');continue;}
      if(r.round==='Doubles'&&hs!==undefined&&hs===as&&r.winner!=='Tie'&&!r.result.trim()){errors.push(prefix+'Record the playoff result for tied strokes.');continue;}
      ids.forEach(id=>seen.add(r.round+'|'+id));
      const format=count===1?'Singles':'Doubles',position=count===1?++singles:++doubles;
      const points=count;const home=r.winner==='Home'?points:r.winner==='Tie'?points/2:0;
      totals[r.round].Home+=home;totals[r.round].Away+=points-home;
      contests.push({id:match.id+'-scoreboard-'+format.toLowerCase()+'-'+position,format,position,
        homeOutcome:r.winner==='Home'?'W':r.winner==='Away'?'L':'T',awayOutcome:r.winner==='Away'?'W':r.winner==='Home'?'L':'T',
        homeScore:null,awayScore:null,players:ids.map((playerId,j)=>({playerId,side:j<count?'Home':'Away',slot:(j%count+1) as 1|2,teamId:(j<count?match.homeTeamId:match.awayTeamId)||''})),
        sourceDetails:{sourceMatchId:'scoreboard-'+match.id,sourceRound:r.round,card:i+1,startingHole:r.hole||undefined,resultText:r.result||undefined,homeStrokes:hs,awayStrokes:as}});
    }else{
      const p=half(r.points);
      if(r.winner==='Tie'||p===null||p<=0||!r.note.trim()){errors.push(prefix+'Choose awarded team, positive half-point amount and explanation.');continue;}
      const category=r.kind==='women'?'WomenBonus':r.kind==='noShow'?'NoShow':r.kind==='penalty'?'Penalty':'Other';
      const side=r.winner as 'Home'|'Away';
      if(r.kind==='women'){
        const ids=side==='Home'?r.homeIds:r.awayIds, raw=side==='Home'?r.homeNames:r.awayNames;
        const team=side==='Home'?match.homeTeamId:match.awayTeamId;
        if(!Number.isInteger(p)||ids.length!==p||ids.some(id=>!players.some(q=>q.id===id&&q.teamId===team))||new Set(ids).size!==ids.length){
          errors.push(prefix+'Select one distinct participating woman per awarded point; use Other for an unverified category.');continue;
        }
        const opp=side==='Home'?r.awayIds:r.homeIds;
        if(opp.some(Boolean)){errors.push(prefix+'Unopposed participation row must have no opponent.');continue;}
        if(ids.some(id=>seen.has(r.round+'|'+id))){errors.push(prefix+'Participant already recorded in this round.');continue;}
        ids.forEach(id=>seen.add(r.round+'|'+id));
        const key=r.round+'|'+side+'|'+ids.slice().sort().join(',');
        if(used.has(key)){errors.push(prefix+'Duplicate participation award.');continue;}used.add(key);
        const verifiedNames=ids.map(id=>players.find(q=>q.id===id)!.name).join(', ');
        awards.push({side,category,points:p,note:r.round+': '+r.note+' — participants: '+verifiedNames+(raw.some(Boolean)?' (board: '+raw.filter(Boolean).join(', ')+')':'')});
      }else awards.push({side,category,points:p,note:r.round+': '+r.note});
      totals[r.round][side]+=p;
    }
  }
  const homeScore=totals.Singles.Home+totals.Doubles.Home,awayScore=totals.Singles.Away+totals.Doubles.Away;
  if(half(board.homeFinal)!==homeScore||half(board.awayFinal)!==awayScore)errors.push('Calculated totals must match the verified final score entered above.');
  if(!contests.length)errors.push('At least one played contest is needed for this publication workflow.');
  return {errors,contests,awards,totals,homeScore,awayScore};
}
