import type {FinalScoreAdjustment, FinalMatchContest, FinalMatchdayV2Snapshot} from './FinalMatchdayCanary';

export type TeamPoints = {away: number; home: number};

export type FinalScoreBreakdown = {
  playedSingles: TeamPoints;
  playedDoubles: TeamPoints;
  roundAwards: RoundScoreAward[];
  singles: TeamPoints;
  doubles: TeamPoints;
  otherAdjustments: TeamPoints;
  unitemized: TeamPoints;
  balanced: boolean;
};

export type ScoringRound = 'Singles'|'Doubles';
export type RoundScoreAward = FinalScoreAdjustment & {round:ScoringRound};
export function scoringRound(contest:FinalMatchContest):ScoringRound {
  return contest.sourceDetails?.sourceRound ?? contest.format;
}

/** Read explicit round allocations, including older single-round notes.
 * A grouped historical amount mentioning both rounds is intentionally left
 * unallocated until a commissioner supplies its actual split.
 */
export function allocatePublishedPoints(adjustment:FinalScoreAdjustment):{roundAwards:RoundScoreAward[];unallocated:number}{
  const note=adjustment.note||'';
  const matches=[...note.matchAll(/\[CCROUND (Singles|Doubles|Unassigned) (\d+(?:\.5)?)\] /g)];
  if(matches.length&&matches[0].index===0&&matches.every(m=>Number(m[2])>0)&&Math.abs(matches.reduce((s,m)=>s+Number(m[2]),0)-adjustment.points)<.001){
    const roundAwards=matches.flatMap((m,i):RoundScoreAward[]=>m[1]==='Unassigned'?[]:[{...adjustment,round:m[1] as ScoringRound,points:Number(m[2]),note:note.slice(m.index!+m[0].length,matches[i+1]?.index??note.length).replace(/;\s*$/,'').trim()}]);
    return {roundAwards,unallocated:adjustment.points-roundAwards.reduce((s,r)=>s+r.points,0)};
  }
  const legacy=[...new Set([...note.matchAll(/\bRound ([12]):/gi)].map(m=>m[1]))];
  const round=legacy.length===1?(legacy[0]==='1'?'Singles':'Doubles'):adjustment.category==='UnplayedSlot'&&legacy.length===0?'Singles':null;
  return round?{roundAwards:[{...adjustment,round}],unallocated:0}:{roundAwards:[],unallocated:adjustment.points};
}

/** Official team score and player results are separate ledgers.
 * Unplayed slots award team points but NEVER create player W/L or CI facts. */
export function buildFinalScoreBreakdown(
  snapshot: Pick<FinalMatchdayV2Snapshot, 'awayTeam' | 'homeTeam' | 'awayScore' | 'homeScore' | 'contests' | 'adjustments'>,
): FinalScoreBreakdown {
  const playedSingles=contestPoints(snapshot.contests.filter(c=>c.format==='Singles'));
  const playedDoubles=contestPoints(snapshot.contests.filter(c=>c.format==='Doubles'));
  const singles=contestPoints(snapshot.contests.filter(c=>scoringRound(c)==='Singles'));
  const doubles=contestPoints(snapshot.contests.filter(c=>scoringRound(c)==='Doubles'));
  const otherAdjustments:TeamPoints={away:0,home:0};
  const roundAwards:RoundScoreAward[]=[];
  for(const adjustment of snapshot.adjustments??[]){
    const side=adjustment.awardedTeamId===snapshot.awayTeam.id?'away':adjustment.awardedTeamId===snapshot.homeTeam.id?'home':null;
    if(!side)continue;
    const allocated=allocatePublishedPoints(adjustment);
    roundAwards.push(...allocated.roundAwards);
    for(const row of allocated.roundAwards)(row.round==='Singles'?singles:doubles)[side]+=row.points;
    otherAdjustments[side]+=allocated.unallocated;
  }
  const unitemized: TeamPoints = {
    away: snapshot.awayScore - singles.away - doubles.away - otherAdjustments.away,
    home: snapshot.homeScore - singles.home - doubles.home - otherAdjustments.home,
  };

  return {
    playedSingles,
    playedDoubles,
    roundAwards,
    singles,
    doubles,
    otherAdjustments,
    unitemized,
    balanced: Math.abs(unitemized.away) < 0.001 && Math.abs(unitemized.home) < 0.001,
  };
}

function contestPoints(contests: FinalMatchContest[]): TeamPoints {
  return contests.reduce((total, contest) => {
    // A display-only unplayed slot must not be interpreted as a played win/tie.
    if (contest.unplayed) return total;
    const winPoints = contest.format === 'Singles' ? 1 : 2;
    if (contest.awayOutcome === 'W') total.away += winPoints;
    else if (contest.homeOutcome === 'W') total.home += winPoints;
    else if (contest.awayOutcome === 'T' && contest.homeOutcome === 'T') {
      total.away += winPoints / 2;
      total.home += winPoints / 2;
    }
    return total;
  }, {away: 0, home: 0});
}

/** Fill omitted numbering for an explicitly awarded unplayed singles slot.
 * Never manufactures a contest participant, outcome or CI result. */
export function displaySinglesRows(
  contests: FinalMatchContest[],
  unplayedSlotPoints: number,
): FinalMatchContest[] {
  const played = contests.filter((contest) => scoringRound(contest) === 'Singles');
  if (!Number.isInteger(unplayedSlotPoints) || unplayedSlotPoints < 1 || played.length === 0) return played;
  const positions = new Set(played.map((contest) => contest.position));
  const finalPosition = Math.max(...played.map((contest) => contest.position));
  const gaps: FinalMatchContest[] = [];
  for (let position = 1; position <= finalPosition; position++) {
    if (!positions.has(position)) {
      gaps.push({
        id: `unplayed-display-${position}`,
        format: 'Singles',
        position,
        awayOutcome: 'T',
        homeOutcome: 'T',
        awayPlayers: [],
        homePlayers: [],
        unplayed: true,
      });
    }
  }
  // Numbering gaps alone do not prove a forfeit. Never invent extra unplayed rows.
  if (gaps.length !== unplayedSlotPoints) return played;
  return [...played, ...gaps].sort((a, b) => a.position - b.position);
}
