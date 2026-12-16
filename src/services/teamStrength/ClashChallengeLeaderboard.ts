import {evaluateClashChoice} from './ClashChallengeHistory';
import {roundHomeSpreadLine,type SpreadVoteChoice} from './SpreadVote';

export type LeaderboardPick={profileId:string;matchId:string;round:number;choice:SpreadVoteChoice;line:number|null;homeScore:number|null;awayScore:number|null};
export type LeaderboardRow={name:string;mine:boolean;rank:number;total:number;rounds:Record<number,number>};

export function leaderboardLine(value:unknown):number|null{
  if(value==null)return null;
  const number=Number(value);
  const line=roundHomeSpreadLine(number);
  return line===number&&line!==0?line:null;
}

// Only settled picks contribute, including to participation visibility.
// A missing round cell is different from zero correct picks.
export function rankChallengePicks(picks:LeaderboardPick[],names:ReadonlyMap<string,string>,viewerId:string|null):LeaderboardRow[]{
  const entries=new Map<string,LeaderboardRow>();
  const seen=new Set<string>();
  for(const pick of picks){
    const outcome=evaluateClashChoice(pick.choice,pick.line,pick.homeScore,pick.awayScore);
    if(outcome!=='correct'&&outcome!=='incorrect'&&outcome!=='push')continue;
    const key=JSON.stringify([pick.profileId,pick.matchId]);
    if(seen.has(key))continue;
    seen.add(key);
    const name=names.get(pick.profileId);
    if(!name)continue;
    const entry:LeaderboardRow=entries.get(pick.profileId)??{name,mine:viewerId===pick.profileId,rank:0,total:0,rounds:{}};
    const points=outcome==='correct'?1:0;
    entry.rounds[pick.round]=(entry.rounds[pick.round]??0)+points;
    entry.total+=points;
    entries.set(pick.profileId,entry);
  }
  const sorted=[...entries.values()].sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name));
  return sorted.map((entry,i)=>({...entry,rank:i===0||entry.total!==sorted[i-1].total?i+1:sorted.findIndex(row=>row.total===entry.total)+1}));
}
