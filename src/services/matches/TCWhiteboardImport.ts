import type {ResultContestInput} from '@/domain/results/MatchResult';

export type WhiteboardImportPlayer = {id: string; name: string; teamId: string; pdgaNumber?: string; outsideLockedRoster?: boolean};
export type WhiteboardImportMatch = {
  id: string;
  date: string | null;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeTeamName: string;
  awayTeamName: string;
};
export type WhiteboardPenalty = {
  round: number;
  against: 'Home' | 'Away';
  credited: 'Home' | 'Away';
  points: number;
  note: string;
};
export type WhiteboardAward = {
  side: 'Home' | 'Away';
  category: 'WomenBonus' | 'NoShow' | 'Penalty' | 'Other';
  points: number;
  note: string;
};
export type WhiteboardIdentity = {key: string; name: string; teamId: string; playerId: string};
export type WhiteboardSourceSlot = {contestId:string; side:'Home'|'Away'; slot:1|2; key:string; name:string; teamId:string};
export type WhiteboardReview = {
  sourceSlots: WhiteboardSourceSlot[];
  sourceErrors: string[];
  matchVerified: boolean;
  identities: WhiteboardIdentity[];
  sourceMatchId: string;
  homeScore: number;
  awayScore: number;
  contests: ResultContestInput[];
  errors: string[];
  warnings: string[];
  aliasMatches: string[];
  penalties: WhiteboardPenalty[];
  awards: WhiteboardAward[];
  roundAdjustments: Array<{round: number; away: number; home: number}>;
};

type Dict = Record<string, unknown>;
const object = (x: unknown): Dict => x !== null && typeof x === 'object' && !Array.isArray(x) ? x as Dict : {};
const list = (x: unknown): unknown[] => Array.isArray(x) ? x : [];
const string = (x: unknown): string => typeof x === 'string' ? x.trim() : '';
const score = (x: unknown): number | null => typeof x === 'number' && Number.isFinite(x) && x >= 0 && Number.isInteger(x * 2) ? x : null;
const simplify = (x: string) => x.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
  .replace(/["“][^"”]*["”]/g, ' ').replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g, ' ');
const coreName = (x: string) => simplify(x).replace(/\b(jr|sr|ii|iii)\b/g, '').trim();
export const whiteboardIdentityKey = (teamId: string, name: string) => teamId + '|' + simplify(name);
const approx = (a: number, b: number) => Math.abs(a-b)<0.001;

function identity(whiteboardName: string, pdgaNumber: number | null, side: 'Home'|'Away', teamId: string,
  candidates: readonly WhiteboardImportPlayer[], warnings: string[], errors: string[], overrides: Record<string, string>, identities: WhiteboardIdentity[], sourcePlayerId = ''): string {
  const teamPlayers = candidates.filter(p => p.teamId===teamId);
  const lockedPlayers = teamPlayers.filter(p => !p.outsideLockedRoster);
  const legacyKey = whiteboardIdentityKey(teamId, whiteboardName);
  const key = sourcePlayerId ? teamId + '|source:' + sourcePlayerId : legacyKey;
  const override = Object.prototype.hasOwnProperty.call(overrides, key) ? overrides[key] : overrides[legacyKey];
  const pdgaMatch = pdgaNumber ? teamPlayers.filter(p => p.pdgaNumber && Number(p.pdgaNumber) === pdgaNumber) : [];
  if (override && teamPlayers.some(p => p.id === override) && (pdgaMatch.length === 0 || (pdgaMatch.length === 1 && pdgaMatch[0].id === override))) {
    if(pdgaNumber&&pdgaMatch.length===0)warnings.push('Manually confirmed unmatched PDGA number '+pdgaNumber+': '+whiteboardName);
    if (teamPlayers.find(p => p.id === override)?.outsideLockedRoster) warnings.push('Commissioner-selected player outside locked roster: ' + whiteboardName + ' → ' + teamPlayers.find(p => p.id === override)!.name);
    identities.push({key, name: whiteboardName, teamId, playerId: override});
    return override;
  }
  if(pdgaNumber&&pdgaMatch.length!==1){
    errors.push((pdgaMatch.length?'Ambiguous':'Unmatched')+' '+side+' player PDGA number '+pdgaNumber+': '+whiteboardName+' — confirm identity manually.');
    identities.push({key,name:whiteboardName,teamId,playerId:''});
    return '';
  }
  if(override&&!teamPlayers.some(p=>p.id===override)){
    errors.push('Invalid '+side+' player selection: '+whiteboardName);
    identities.push({key,name:whiteboardName,teamId,playerId:''});
    return '';
  }
  if (pdgaMatch.some(p => p.outsideLockedRoster)) {
    errors.push('Player outside locked roster requires explicit selection: ' + whiteboardName);
    identities.push({key,name:whiteboardName,teamId,playerId:''});
    return '';
  }
  let matches = pdgaMatch;
  if (matches.length===0) {
    matches = lockedPlayers.filter(p => simplify(p.name)===simplify(whiteboardName)
      || coreName(p.name)===coreName(whiteboardName));
  }
  if (matches.length===0 && teamPlayers.some(p => p.outsideLockedRoster && (simplify(p.name)===simplify(whiteboardName) || coreName(p.name)===coreName(whiteboardName)))) {
    errors.push('Player outside locked roster requires explicit selection: ' + whiteboardName);
    identities.push({key,name:whiteboardName,teamId,playerId:''});
    return '';
  }
  if (matches.length===0) {
    const parts=coreName(whiteboardName).split(' ');
    const first=parts[0]||'', surname=parts[parts.length-1]||'';
    matches=lockedPlayers.filter(p=>{
      const candidate=coreName(p.name).split(' ');
      const candidateSurname=candidate[candidate.length-1] || '';
      const surnameMatches=surname.length===1
        ? candidateSurname.startsWith(surname) : candidateSurname===surname;
      return surnameMatches && first.length>0
        && candidate[0]?.[0]===first[0];
    });
  }
  if (matches.length!==1) {
    errors.push((matches.length ? 'Ambiguous' : 'Unmatched') + ' ' + side + ' player: ' + whiteboardName);
    identities.push({key, name: whiteboardName, teamId, playerId: ''});
    return '';
  }
  const winner=matches[0];
  if (simplify(whiteboardName)!==simplify(winner.name) && coreName(whiteboardName)!==coreName(winner.name)) {
    warnings.push('Name alias: ' + whiteboardName + ' → ' + winner.name);
  }
  identities.push({key, name: whiteboardName, teamId, playerId: winner.id});
  return winner.id;
}

/**
 * Read-only adaptation of tcwhiteboard.match/v1 to the existing commissioner
 * Results editor. Does not persist, publish, adjust scores or modify CI.
 *
 * Special 1v1 matches played during the doubles round are Singles contests
 * because the website's result model determines CI from contest format.
 * Missing/bonus team points are reported for review, never assigned a reason.
 */
export function prepareWhiteboardImport(
  payload: unknown,
  expected: WhiteboardImportMatch,
  candidates: readonly WhiteboardImportPlayer[],
  overrides: Record<string, string> = {},
): WhiteboardReview {
  const identities: WhiteboardIdentity[] = [];
  const errors: string[] = [], identityErrors:string[] = [], warnings: string[] = [], aliasMatches: string[] = [];
  const sourceSlots:WhiteboardSourceSlot[]=[];
  const source=object(payload), match=object(source.match);
  const home=object(match.home), away=object(match.away);
  const sourceMatchId=string(match.id);
  if(source.schema!=='tcwhiteboard.match/v1') errors.push('Not a supported TC Whiteboard match/v1 results file.');
  if (string(match.status).toLowerCase()!=='final') errors.push('TC Whiteboard match is not finalized.');
  if (!sourceMatchId) errors.push('TC Whiteboard match ID is missing.');
  if (!expected.homeTeamId || !expected.awayTeamId) errors.push('Select a scheduled match with both assigned teams.');
  if (string(match.date)!==expected.date) errors.push('File date does not match the selected website match.');
  const homeName=string(home.name),awayName=string(away.name);
  if (simplify(homeName)!==simplify(expected.homeTeamName) ||
      simplify(awayName)!==simplify(expected.awayTeamName)) {
    errors.push('Home/away teams do not match this website match; check selection.');
  }
  const officialHome=score(home.points), officialAway=score(away.points);
  if (officialHome===null || officialAway===null) errors.push('Official final totals must be valid half-point scores.');

  const matchVerified = errors.length===0;
  const rounds=list(source.rounds);
  if (rounds.length!==2 || new Set(rounds.map(row => string(object(row).name).toLowerCase())).size !== 2) errors.push('Expected both completed singles and doubles rounds.');
  const contests: ResultContestInput[]=[];
  const penalties: WhiteboardPenalty[]=[];
  const awards: WhiteboardAward[]=[];
  const roundAdjustments: WhiteboardReview['roundAdjustments']=[];
  let nextSingles=1, nextDoubles=1, summedHome=0, summedAway=0;
  const knownPlayers=new Map<string,{side:'Home'|'Away';format:string}>();
  const sourceIdentities = new Map<string, {name: string; pdga: number | null; resolvedId: string}>();

  for(const [roundIndex, roundRaw] of rounds.entries()){
    const round=object(roundRaw), title=string(round.name).toLowerCase();
    const currentFormat=title==='singles'?'Singles':title==='doubles'?'Doubles':null;
    if(!currentFormat){errors.push('Unknown round format: '+string(round.name));continue;}
    const reported=object(round.points), reportedAway=score(reported.away),reportedHome=score(reported.home);
    if(reportedAway===null || reportedHome===null){errors.push('Round '+(roundIndex+1)+' has invalid totals.');continue;}
    let playedAway=0,playedHome=0;
    const matchups=list(round.matchups);
    if (!matchups.length) errors.push('Round '+(roundIndex+1)+' has no matchups.');
    for(const [index,matchupRaw] of matchups.entries()){
      const matchup=object(matchupRaw), h=object(matchup.home),a=object(matchup.away), result=object(matchup.result);
      const homePlayers=list(h.players).map(object), awayPlayers=list(a.players).map(object);
      const pHome=score(h.points),pAway=score(a.points);
      if(pHome===null||pAway===null){errors.push('Invalid points in round '+(roundIndex+1)+' card '+(index+1));continue;}
      playedHome+=pHome;playedAway+=pAway;
      const oneOnOne=homePlayers.length===1 && awayPlayers.length===1;
      const twoOnTwo=homePlayers.length===2 && awayPlayers.length===2;
      if((currentFormat==='Singles' && !oneOnOne) || (currentFormat==='Doubles' && !oneOnOne && !twoOnTwo)){
        errors.push('Unsupported player count in round '+(roundIndex+1)+' card '+(index+1));
        continue;
      }
      if(result.forfeitedBy!==null&&result.forfeitedBy!==undefined){
        errors.push('Forfeit requires manual review in round '+(roundIndex+1)+' card '+(index+1));
        continue;
      }
      const format=oneOnOne?'Singles':'Doubles';
      const maxPoints=format==='Singles'?1:2;
      if(!approx(pHome+pAway,maxPoints)){
        errors.push('Unexpected contest point total in round '+(roundIndex+1)+' card '+(index+1));
        continue;
      }
      const rawWinner=result.winner;
      const winner=rawWinner===null?'':string(rawWinner);
      if(!Object.prototype.hasOwnProperty.call(result,'winner')||(rawWinner!==null&&typeof rawWinner!=='string')||!['home','away',''].includes(winner)){errors.push('Invalid winner in round '+(roundIndex+1)+' card '+(index+1));continue;}
      if ((winner==='home' && (pHome!==maxPoints||pAway!==0)) || (winner==='away'&&(pAway!==maxPoints||pHome!==0))
        || (winner===''&&(pHome!==maxPoints/2||pAway!==maxPoints/2))){
        errors.push('Winner/points disagreement in round '+(roundIndex+1)+' card '+(index+1));
        continue;
      }
      if(currentFormat==='Doubles'&&oneOnOne)
        warnings.push('Round 2 card '+(index+1)+' is 1v1. Imported as Singles for player W/L and CI.');
      const pos=format==='Singles'?nextSingles++:nextDoubles++;
      const id=expected.id+'-tcwhiteboard-'+format.toLowerCase()+'-'+pos;
      const players: ResultContestInput['players'] = [];
      for(const [side, sourcePlayers, teamId] of [
        ['Home',homePlayers,expected.homeTeamId],
        ['Away',awayPlayers,expected.awayTeamId],
      ] as const){
        for(const [slot, sourcePlayer] of sourcePlayers.entries()){
          const name=string(sourcePlayer.name);
          if(!name){errors.push('Missing player name in round '+(roundIndex+1)+' card '+(index+1));continue;}
          const number=sourcePlayer.pdgaNumber;
          const parsed=typeof number==='string'&&/^\d+$/.test(number.trim())?Number(number.trim()):number;
          const pdga=typeof parsed==='number'&&Number.isSafeInteger(parsed)&&parsed>0?parsed:null;
          if(number!==null&&number!==undefined&&number!==''&&number!==0&&pdga===null){errors.push('Invalid PDGA number for '+name);continue;}
          const sourcePlayerId=string(sourcePlayer.id);
          sourceSlots.push({contestId:id,side,slot:(slot+1) as 1|2,key:sourcePlayerId?teamId+'|source:'+sourcePlayerId:whiteboardIdentityKey(teamId||'',name),name,teamId:teamId||''});
          const previousCount=warnings.length;
          const resolvedId=identity(name,pdga,side,teamId||'',candidates,warnings,identityErrors,overrides,identities,string(sourcePlayer.id));
          if(warnings.length>previousCount) aliasMatches.push(warnings[warnings.length-1]);
          const sourceId = string(sourcePlayer.id);
          if (sourceId) {
            const sourceKey = teamId + '|source:' + sourceId;
            const prior = sourceIdentities.get(sourceKey);
            if (prior && (simplify(prior.name) !== simplify(name) || prior.pdga !== pdga || prior.resolvedId !== resolvedId)) {
              errors.push('Conflicting player records for source identity: ' + name);
            } else {
              sourceIdentities.set(sourceKey, {name, pdga, resolvedId});
            }
          }
          if(!resolvedId)continue;
          // A player may legitimately take singles in both rounds when a
          // special 1v1 is used during the doubles round.
          const encounterKey=side+'|round-'+roundIndex+'|'+resolvedId;
          if(knownPlayers.has(encounterKey)){
            identityErrors.push('Player repeated in '+format+': '+name);
          }
          knownPlayers.set(encounterKey,{side,format});
          players.push({playerId:resolvedId,teamId:teamId||'',side,slot:(slot+1) as 1|2});
        }
      }
      contests.push({
        id,format,position:pos,
        homeOutcome:winner==='home'?'W':winner==='away'?'L':'T',
        awayOutcome:winner==='away'?'W':winner==='home'?'L':'T',
        homeScore:null,awayScore:null,players,
        sourceDetails: {
          sourceMatchId, sourceRound: currentFormat,
          card: typeof matchup.card === 'number' && Number.isInteger(matchup.card) ? matchup.card : index + 1,
          startingHole: typeof matchup.startingHole === 'number' ? String(matchup.startingHole) : string(matchup.startingHole) || undefined,
          resultText: string(result.text) || undefined,
          homeStrokes: typeof h.strokes === 'number' && Number.isFinite(h.strokes) ? h.strokes : undefined,
          awayStrokes: typeof a.strokes === 'number' && Number.isFinite(a.strokes) ? a.strokes : undefined,
        },
      });
    }
    summedHome+=reportedHome;summedAway+=reportedAway;
    const diffAway=reportedAway-playedAway,diffHome=reportedHome-playedHome;
    // TC Whiteboard v1 exports now include round.penalties. For new
    // exports, these entries MUST reconcile exactly with team-only points.
    // Earlier files without the field remain in manual-review mode.
    const penaltyFieldPresent = Object.prototype.hasOwnProperty.call(round,'penalties');
    if(penaltyFieldPresent && !Array.isArray(round.penalties)){
      errors.push('Round '+(roundIndex+1)+' penalties must be an array.');
    }
    let documentedAway=0,documentedHome=0;
    for(const [penaltyIndex, raw] of (Array.isArray(round.penalties) ? round.penalties : []).entries()){
      const penalty=object(raw),against=string(penalty.against).toLowerCase();
      const amount=score(penalty.points), note=string(penalty.note);
      const expectedTeam=against==='home'?string(home.id):against==='away'?string(away.id):'';
      if(!expectedTeam || string(penalty.teamId)!==expectedTeam || amount===null || amount<=0 || !note){
        errors.push('Round '+(roundIndex+1)+' penalty '+(penaltyIndex+1)+' has invalid team, amount or explanation.');
        continue;
      }
      const credited: 'Home'|'Away' = against==='home'?'Away':'Home';
      const penaltyRecord: WhiteboardPenalty = {
        round:roundIndex+1, against:against==='home'?'Home':'Away', credited,
        points:amount, note,
      };
      penalties.push(penaltyRecord);
      if(credited==='Away')documentedAway+=amount;else documentedHome+=amount;
      // Categorization here is intentionally limited to known, exact 2026-27
      // rule descriptions. Preserve the full original note for review.
      // If an exporter changes its language, default to Other rather than
      // silently manufacturing a women's or no-show penalty.
      const n=note.toLowerCase().replace(/\s+/g,' ').trim();
      if(n==='short female' && approx(amount,1)){
        awards.push({side:credited, category:'WomenBonus',points:1,note:'Round '+(roundIndex+1)+': '+note});
      } else if(n==='missing female and rostered player' && approx(amount,1.5)){
        awards.push({side:credited, category:'WomenBonus',points:1,note:'Round '+(roundIndex+1)+': '+note+' (missing female portion)'});
        awards.push({side:credited, category:'NoShow',points:0.5,note:'Round '+(roundIndex+1)+': '+note+' (rostered-player no-show portion; commissioner confirmation required)'});
        warnings.push('Round '+(roundIndex+1)+' 1.5 points split by current league rules as missing female +1 and rostered no-show +0.5. Confirm before saving.');
      } else {
        awards.push({side:credited,category:'Other',points:amount,note:'Round '+(roundIndex+1)+': '+note});
        warnings.push('Round '+(roundIndex+1)+' penalty '+JSON.stringify(note)+' is unclassified; commissioner must verify its category.');
      }
    }
    if(penaltyFieldPresent && (!approx(documentedAway,diffAway) || !approx(documentedHome,diffHome))){
      errors.push('Round '+(roundIndex+1)+' penalty ledger does not match team points outside matchups.');
    }
    if(diffAway<-.001||diffHome<-.001) errors.push('Round '+(roundIndex+1)+' reported fewer points than its matchups.');
    if(!Number.isInteger(diffAway*2)||!Number.isInteger(diffHome*2))
      errors.push('Round '+(roundIndex+1)+' adjustment is not a half-point increment.');
    if(!penaltyFieldPresent && (diffAway>0||diffHome>0))
      warnings.push('Round '+(roundIndex+1)+' contains unattributed team points: Away +'+diffAway+', Home +'+diffHome+'. Older export has no penalty ledger; commissioner must supply the reason.');
    roundAdjustments.push({round:roundIndex+1,away:diffAway,home:diffHome});
  }
  if(officialHome!==null&&!approx(summedHome,officialHome)) errors.push('Rounds do not sum to official home final.');
  if(officialAway!==null&&!approx(summedAway,officialAway)) errors.push('Rounds do not sum to official away final.');
  if(contests.length===0)errors.push('No supported played matchups.');
  return {identities: [...new Map(identities.map(item => [item.key, item])).values()],sourceMatchId,homeScore:officialHome??0,awayScore:officialAway??0,
    contests,sourceSlots,matchVerified,sourceErrors:[...new Set(errors)],errors:[...new Set([...errors,...identityErrors])],warnings:[...new Set(warnings)],aliasMatches:[...new Set(aliasMatches)],penalties,awards,roundAdjustments};
}


// Editable commissioner accounting is distinct from the original source export.
export type PointRound = 'Singles'|'Doubles';
export type PenaltyEditRow = {awardedTeamId: string; category: WhiteboardAward['category']; points: string; note: string; round?: PointRound};
export type PointLedgerRow = {awardedTeamId:string; category:WhiteboardAward['category']; points:number; note?:string|null};

/** Preserve round amounts in the existing grouped ledger without a schema migration. */
export function encodeRoundPointNote(round:PointRound|undefined,points:number,note:string):string {
  return round?'[CCROUND '+round+' '+points+'] '+note.trim():note.trim();
}
export function expandRoundPointLedger(ledger:readonly PointLedgerRow[]):PenaltyEditRow[]{
  return ledger.flatMap(row=>{
    const note=row.note||'';
    const pattern=/\\[CCROUND (Singles|Doubles) (\\d+(?:\\.5)?)\\] /g;
    const matches=[...note.matchAll(pattern)];
    if(matches.length&&matches[0].index===0){
      const total=matches.reduce((s,m)=>s+Number(m[2]),0);
      if(Math.abs(total-row.points)<.001&&matches.every(m=>Number(m[2])>0)){
        return matches.map((m,i)=>({awardedTeamId:row.awardedTeamId,category:row.category,points:m[2],round:m[1] as PointRound,note:note.slice(m.index!+m[0].length,matches[i+1]?.index??note.length).replace(/;\\s*$/,'').trim()}));
      }
    }
    // Old grouped notes spanning two rounds cannot safely be split by guessing.
    const old=[...note.matchAll(/\\bRound ([12]):/gi)];
    const round=old.length===1?(old[0][1]==='1'?'Singles':'Doubles'):undefined;
    return [{awardedTeamId:row.awardedTeamId,category:row.category,points:String(row.points),note,round}];
  });
}
export function roundAwardTotals(rows:readonly PenaltyEditRow[],round:PointRound,homeId:string,awayId:string){
  const sum=(id:string)=>rows.filter(r=>r.round===round&&r.awardedTeamId===id).reduce((s,r)=>s+Number(r.points),0);
  return {home:sum(homeId),away:sum(awayId)};
}
export function preparePenaltyEdits(rows: readonly PenaltyEditRow[], homeTeamId: string, awayTeamId: string, homeContestPoints: number, awayContestPoints: number) {
  const grouped = new Map<string, {awardedTeamId:string; category:WhiteboardAward['category']; points:number; note:string}>();
  for (const row of rows) {
    const points = Number(row.points);
    if (![homeTeamId, awayTeamId].includes(row.awardedTeamId) || !['NoShow','WomenBonus','Penalty','Other'].includes(row.category) ||
        !row.points.trim() || !Number.isFinite(points) || points <= 0 || !Number.isInteger(points * 2) || !row.note.trim()) {
      return {ok:false as const, message:'Every adjustment needs a team, category, positive half-point amount and explanation.'};
    }
    if(row.round!==undefined&&row.round!=='Singles'&&row.round!=='Doubles')return {ok:false as const,message:'Invalid adjustment round.'};
    const note=encodeRoundPointNote(row.round,points,row.note);
    const key = row.awardedTeamId + '|' + row.category;
    const existing = grouped.get(key);
    grouped.set(key, existing ? {...existing, points:existing.points+points, note:existing.note+'; '+note} :
      {awardedTeamId:row.awardedTeamId,category:row.category,points,note});
  }
  const ledger = [...grouped.values()];
  return {ok:true as const, ledger,
    homeScore:homeContestPoints+ledger.filter(p=>p.awardedTeamId===homeTeamId).reduce((sum,p)=>sum+p.points,0),
    awayScore:awayContestPoints+ledger.filter(p=>p.awardedTeamId===awayTeamId).reduce((sum,p)=>sum+p.points,0)};
}


export const resultVacancyKey = (contestId: string, side: 'Home' | 'Away', slot: 1 | 2) => contestId + '|' + side + '|' + slot;
export function resultSlotsReviewed(contests: readonly ResultContestInput[], confirmedVacancies: ReadonlySet<string>): boolean {
  return contests.every(c => c.players.length === (c.format === 'Singles' ? 2 : 4)
    && c.players.some(p => p.playerId.trim())
    && c.players.every(p => p.playerId.trim() || confirmedVacancies.has(resultVacancyKey(c.id,p.side,p.slot))));
}


/** Fill missing slots for review only. Unresolved source players are not vacancies. */
export function hydrateImportRows(review:WhiteboardReview, match:WhiteboardImportMatch):ResultContestInput[]{
  return review.contests.map(c=>({...c,players:(['Home','Away'] as const).flatMap(side=>(c.format==='Singles'?[1] as const:[1,2] as const).map(slot=>
    c.players.find(p=>p.side===side&&p.slot===slot)??{playerId:'',teamId:(side==='Home'?match.homeTeamId:match.awayTeamId)||'',side,slot}))}));
}

/** Re-resolving one source identity must not reset previous commissioner corrections. */
export function applyIdentityCorrection(current:ResultContestInput[], next:WhiteboardReview, key:string):ResultContestInput[]{
  const slots=next.sourceSlots.filter(s=>s.key===key);
  return current.map(c=>({...c,players:c.players.map(p=>{
    const slot=slots.find(s=>s.contestId===c.id&&s.side===p.side&&s.slot===p.slot);
    if(!slot)return p;
    const resolved=next.contests.find(r=>r.id===c.id)?.players.find(x=>x.side===p.side&&x.slot===p.slot);
    return {...p,playerId:resolved?.playerId||''};
  })}));
}
export function editedBoardIssues(contests:readonly ResultContestInput[]):string[]{
  const seen=new Set<string>(),errors:string[]=[];
  for(const c of contests){
    const round=c.sourceDetails?.sourceRound??c.format;
    for(const p of c.players){
      if(!p.playerId.trim())continue;
      const key=round+'|'+p.playerId;
      if(seen.has(key))errors.push('A player appears more than once in the '+round.toLowerCase()+' round.');
      seen.add(key);
    }
  }
  return [...new Set(errors)];
}


/** A blank scoreboard position is display capacity only: it is not a contest, point, or CI result. */
export function remainingScoreboardPositions(contests:readonly ResultContestInput[],round:'Singles'|'Doubles'):number {
  const used=contests.filter(c=>(c.sourceDetails?.sourceRound??c.format)===round).reduce((n,c)=>n+(c.format==='Doubles'?2:1),0);
  return Math.max(0,18-used);
}


/** A correction proposal can always be exported, even before review is complete.
 * These issues are carried in the proposal, not silently discarded. Publication
 * remains governed by the existing result and CI guards.
 */
export function correctionReviewIssues(
  contests:readonly ResultContestInput[],
  confirmedVacancies:ReadonlySet<string>,
  pendingOutcomes:ReadonlySet<string>,
  pointsReviewed:boolean,
  penaltyEditing:boolean,
  homeScore:number|null,
  awayScore:number|null,
  homeResidual:number,
  awayResidual:number,
):string[]{
  const issues=editedBoardIssues(contests);
  const validScore=(s:number|null)=>s!==null&&Number.isFinite(s)&&s>=0&&Number.isInteger(s*2);
  if(!validScore(homeScore)||!validScore(awayScore))issues.push('Enter valid nonnegative half-point final scores.');
  if(homeResidual<0||awayResidual<0)issues.push('Final score is below the recorded matchup points.');
  if(!pointsReviewed)issues.push('Verify the additional team points and their categories.');
  if(penaltyEditing)issues.push('Apply or cancel the open penalty edits.');
  for(const contest of contests){
    const label=(contest.sourceDetails?.sourceRound??contest.format)+' · '+(contest.sourceDetails?.startingHole?'hole '+contest.sourceDetails.startingHole+' · ':'')+'row '+contest.position;
    if(pendingOutcomes.has(contest.id))issues.push(label+': choose the official winner or tie.');
    if(!contest.players.some(p=>p.playerId.trim()))issues.push(label+': no players recorded; remove the empty row or complete it.');
    if(contest.players.length!==(contest.format==='Singles'?2:4))issues.push(label+': incorrect number of player slots.');
    for(const p of contest.players){
      if(!p.playerId.trim()&&!confirmedVacancies.has(resultVacancyKey(contest.id,p.side,p.slot)))issues.push(label+': '+p.side+' player '+p.slot+' needs selection or explicit No player.');
    }
  }
  return issues;
}
