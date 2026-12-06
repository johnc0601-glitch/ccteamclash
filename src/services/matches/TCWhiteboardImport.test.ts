import assert from 'node:assert/strict';
import test from 'node:test';
import {resultSlotsReviewed, resultVacancyKey, preparePenaltyEdits, prepareWhiteboardImport, type WhiteboardImportMatch, type WhiteboardImportPlayer} from './TCWhiteboardImport';

const match: WhiteboardImportMatch = {
  id:'beast-at-riptide',date:'2026-10-17',
  homeTeamId:'riptide',awayTeamId:'beast-mode',
  homeTeamName:'Riptide',awayTeamName:'Beast Mode',
};
const players: WhiteboardImportPlayer[] = [
  {id:'ben-grubbs',name:'Ben Grubbs',teamId:'beast-mode'},
  {id:'misti-lee',name:'Misti Lee',teamId:'beast-mode'},
  {id:'luke-hahn',name:'Luke Hahn',teamId:'beast-mode'},
  {id:'justin-brady',name:'Justin Brady',teamId:'riptide'},
  {id:'currie-istre',name:'Currie Istre',teamId:'riptide'},
  {id:'dillon-blunier',name:'Dillon Blunier',teamId:'riptide'},
  {id:'javan-2',name:'Javan Smith',teamId:'riptide'},
];
const player=(name:string)=>({name,pdgaNumber:null});
function fixture(){
  return {
    schema:'tcwhiteboard.match/v1',
    match: {
      id:'f4m09qxvri1hredzcoafzbst',status:'final',
      date:'2026-10-17',home:{name:'Riptide',points:2},
      away:{name:'Beast Mode',points:3.5},
    },
    rounds: [
      {name:'Singles',points:{away:2,home:0},matchups:[
        {away:{players:[player('Benjamin Grubbs')],points:1},
         home:{players:[player('Justin B')],points:0},result:{winner:'away',forfeitedBy:null as string|null}},
      ]},
      {name:'Doubles',points:{away:1.5,home:2},matchups:[
        {away:{players:[player('Luke Hahn'),player('Benjamin Grubbs')],points:0},
         home:{players:[player('Justin B'),player('Dillon Blunier')],points:2},result:{winner:'home',forfeitedBy:null as string|null}},
        {away:{players:[player('Misti Lee')],points:1},
         home:{players:[player('Currie Istre')],points:0},result:{winner:'away',forfeitedBy:null as string|null}},
      ]},
    ],
  };
}

test('maps mixed one-on-one match in doubles round to real singles CI format, not phantom doubles',()=>{
  const result=prepareWhiteboardImport(fixture(),match,players);
  assert.deepEqual(result.errors,[]);
  assert.equal(result.contests.filter(c=>c.format==='Singles').length,2);
  assert.equal(result.contests.filter(c=>c.format==='Doubles').length,1);
  assert.deepEqual(result.roundAdjustments,[{round:1,away:1,home:0},{round:2,away:.5,home:0}]);
  assert.equal(result.homeScore,2);
  assert.equal(result.awayScore,3.5);
  assert.ok(result.aliasMatches.some(x=>x.includes('Justin B')));
  assert.ok(result.aliasMatches.some(x=>x.includes('Benjamin Grubbs')));
  assert.ok(result.warnings.some(x=>x.includes('1v1')));
  assert.ok(result.contests.every(c=>c.players.every(p=>p.playerId!=='')));
});

test('rejects incorrect fixture, nonfinal source, mismatched round totals and missing roster player',()=>{
  const source=fixture();
  source.match.status='in_progress';
  source.match.date='2026-10-10';
  source.rounds[0].points.away=1;
  const result=prepareWhiteboardImport(source,match,players.filter(p=>p.id!=='currie-istre'));
  assert.ok(result.errors.some(x=>x.includes('not finalized')));
  assert.ok(result.errors.some(x=>x.includes('date')));
  assert.ok(result.errors.some(x=>x.includes('Unmatched')));
  assert.ok(result.errors.some(x=>x.includes('Rounds do not sum')));
});

test('rejects accidental cross-match import before any save',()=>{
  const result=prepareWhiteboardImport(fixture(),{...match,homeTeamName:'Ninjas'},players);
  assert.ok(result.errors.some(x=>x.includes('Home/away teams')));
});

test('refuses to invent played contests for a forfeit',()=>{
  const source=fixture();
  source.rounds[0].matchups[0].result.forfeitedBy='home';
  const result=prepareWhiteboardImport(source,match,players);
  assert.ok(result.errors.some(x=>x.includes('Forfeit requires manual review')));
  assert.equal(result.contests.filter(c=>c.format==='Singles').length,1);
});

test('updated official penalty ledger: short female + missing female and rostered player',()=>{
  const source: any=fixture();
  source.match.home.id='wb-riptide';
  source.match.away.id='wb-beast';
  source.rounds[0].penalties=[{
    against:'home',teamId:'wb-riptide',points:1,note:'Short Female',
  }];
  // Source Round 2 reports one additional female point plus half a
  // point for a rostered no-show, totaling 1.5 outside played contests.
  source.rounds[1].points.away=2.5;
  source.match.away.points=4.5;
  source.rounds[1].penalties=[{
    against:'home',teamId:'wb-riptide',points:1.5,note:'Missing Female and Rostered player',
  }];
  const result=prepareWhiteboardImport(source,match,players);
  assert.deepEqual(result.errors,[]);
  assert.equal(result.penalties.length,2);
  assert.equal(result.penalties.reduce((sum,p)=>sum+p.points,0),2.5);
  assert.deepEqual(result.awards.map(a=>[a.category,a.points]),[
    ['WomenBonus',1],['WomenBonus',1],['NoShow',.5],
  ]);
  assert.equal(result.awards.filter(a=>a.category==='WomenBonus').reduce((sum,a)=>sum+a.points,0),2);
  assert.ok(result.warnings.some(w=>w.includes('Confirm before saving')));
});

test('penalty ledger cannot disagree with matchups or award the wrong team',()=>{
  const source: any=fixture();
  source.match.home.id='wb-riptide';
  source.match.away.id='wb-beast';
  source.rounds[0].penalties=[{
    against:'away',teamId:'wb-beast',points:1,note:'Short Female',
  }];
  source.rounds[1].penalties=[{
    against:'home',teamId:'wb-riptide',points:.5,note:'Rostered no-show',
  }];
  const result=prepareWhiteboardImport(source,match,players);
  assert.ok(result.errors.some(e=>e.includes('penalty ledger does not match')));
});

test('incomplete new penalty ledger blocks import instead of inventing bonus points',()=>{
  const source: any=fixture();
  source.match.home.id='wb-riptide';
  source.match.away.id='wb-beast';
  source.rounds[0].penalties=[];
  source.rounds[1].penalties=[];
  const result=prepareWhiteboardImport(source,match,players);
  assert.equal(result.penalties.length,0);
  assert.ok(result.errors.some(e=>e.includes('penalty ledger does not match')));
});

test('unknown penalty language stays unclassified until commissioner review',()=>{
  const source: any=fixture();
  source.match.home.id='wb-riptide';
  source.match.away.id='wb-beast';
  source.rounds[0].penalties=[{against:'home',teamId:'wb-riptide',points:1,note:'Administrative adjustment'}];
  source.rounds[1].penalties=[{against:'home',teamId:'wb-riptide',points:.5,note:'Rostered no-show'}];
  const result=prepareWhiteboardImport(source,match,players);
  assert.deepEqual(result.errors,[]);
  assert.equal(result.awards.length,2);
  assert.ok(result.awards.every(a=>a.category==='Other'));
});

test('explicit identity choices are restricted to the official side and preserve source round', () => {
  const source = fixture();
  source.rounds[0].matchups[0].home.players[0].name = 'Unknown person';
  const missing = prepareWhiteboardImport(source, match, players);
  const issue = missing.identities.find(x => x.name === 'Unknown person');
  assert.ok(issue);
  const fixed = prepareWhiteboardImport(source, match, players, {[issue.key]: 'justin-brady'});
  assert.deepEqual(fixed.errors, []);
  assert.equal(fixed.contests.find(x => x.format === 'Singles' && x.position === 2)?.sourceDetails?.sourceRound, 'Doubles');
  assert.ok(prepareWhiteboardImport(source, match, players, {[issue.key]: 'ben-grubbs'}).errors.some(x => x.includes('Invalid Home player selection')));
  assert.ok(fixed.contests.every(x => x.homeScore === null && x.awayScore === null));
});

test('source detail survives import without becoming league score input', () => {
  const source: any = fixture();
  source.rounds[0].matchups[0].result.text = '3 & 2';
  source.rounds[0].matchups[0].home.strokes = 59;
  source.rounds[0].matchups[0].away.strokes = 55;
  source.rounds[0].matchups[0].startingHole = '4';
  const contest = prepareWhiteboardImport(source, match, players).contests[0];
  assert.equal(contest.sourceDetails?.resultText, '3 & 2');
  assert.equal(contest.sourceDetails?.homeStrokes, 59);
  assert.equal(contest.sourceDetails?.startingHole, '4');
  assert.equal(contest.homeScore, null);
  assert.equal(contest.homeOutcome, 'L');
});

test('blocks fractional doubles wins that cannot map to the existing W/L/T score model',()=>{
 const source=fixture();
 source.rounds[1].matchups[0].home.points=1.5;
 source.rounds[1].matchups[0].away.points=.5;
 source.rounds[1].points.home=1.5;source.match.home.points=1.5;
 assert.ok(prepareWhiteboardImport(source,match,players).errors.some(e=>e.includes('Winner/points disagreement')));
});
test('an unknown PDGA number requires explicit identity confirmation',()=>{
 const source:any=fixture();
 source.rounds[0].matchups[0].home.players[0].pdgaNumber='123456';
 const review=prepareWhiteboardImport(source,match,players);
 assert.ok(review.errors.some(e=>e.includes('Unmatched Home player PDGA number')));
 const key=review.identities.find(i=>i.name==='Justin B')!.key;
 const fixed=prepareWhiteboardImport(source,match,players,{[key]:'justin-brady'});
 assert.deepEqual(fixed.errors,[]);
 assert.ok(fixed.warnings.some(w=>w.includes('Manually confirmed unmatched PDGA number')));
});
test('a numeric-string PDGA number resolves exactly and cannot be overridden to a different player',()=>{
 const source:any=fixture();source.rounds[0].matchups[0].home.players[0].pdgaNumber='123456';
 const roster=players.map(p=>p.id==='justin-brady'?{...p,pdgaNumber:'123456'}:p);
 const review=prepareWhiteboardImport(source,match,roster);
 assert.deepEqual(review.errors,[]);
 const key=review.identities.find(i=>i.name==='Justin B')!.key;
 assert.equal(prepareWhiteboardImport(source,match,roster,{[key]:'dillon-blunier'}).contests[0].players.find(p=>p.side==='Home')?.playerId,'justin-brady');
});
test('missing winner is not assumed to be a tie',()=>{
 const source:any=fixture();source.rounds[0].matchups[0].home.points=.5;source.rounds[0].matchups[0].away.points=.5;
 delete source.rounds[0].matchups[0].result.winner;
 assert.ok(prepareWhiteboardImport(source,match,players).errors.some(e=>e.includes('Invalid winner')));
});

test('one unresolved source player in singles and doubles needs one selection', () => {
  const source:any = fixture();
  const unknown = {id:'whiteboard-shannon-example',name:'Shannon T',pdgaNumber:null};
  source.rounds[0].matchups[0].home.players[0] = unknown;
  source.rounds[1].matchups[0].home.players[0] = {...unknown};
  const roster = [...players, {id:'shannon-example',name:'Shannon Example',teamId:'riptide'}];
  const pending = prepareWhiteboardImport(source,match,roster);
  assert.equal(pending.errors.filter(x=>x.includes('Unmatched Home player: Shannon T')).length,1);
  assert.equal(pending.identities.filter(x=>x.name==='Shannon T').length,1);
  assert.equal(pending.contests.length,3);
  const key = pending.identities.find(x=>x.name==='Shannon T')!.key;
  const resolved = prepareWhiteboardImport(source,match,roster,{[key]:'shannon-example'});
  assert.deepEqual(resolved.errors,[]);
  assert.equal(resolved.contests.flatMap(c=>c.players).filter(p=>p.playerId==='shannon-example').length,2);
  assert.equal(resolved.homeScore,2);
  assert.equal(resolved.awayScore,3.5);
  assert.ok(resolved.contests.every(c=>c.players.length===(c.format==='Singles'?2:4)));
  assert.equal(resolved.warnings.filter(x=>x.includes('Name alias: Benjamin Grubbs')).length,1);
});

test('conflicting records using the same source identity cannot be finalized', () => {
  const source:any = fixture();
  source.rounds[0].matchups[0].home.players[0] = {id:'same-id',name:'Justin B',pdgaNumber:null};
  source.rounds[1].matchups[0].home.players[0] = {id:'same-id',name:'Currie Istre',pdgaNumber:null};
  const review = prepareWhiteboardImport(source,match,players);
  assert.ok(review.errors.some(e=>e.includes('Conflicting player records for source identity')));
});

test('previous browser name mappings remain usable with new source-ID keys', () => {
  const source:any = fixture();
  source.rounds[0].matchups[0].home.players[0] = {id:'existing-source-id',name:'Unknown name',pdgaNumber:null};
  const pending = prepareWhiteboardImport(source,match,players);
  const key = pending.identities.find(x=>x.name==='Unknown name')!.key;
  assert.equal(key,'riptide|source:existing-source-id');
  const resolved = prepareWhiteboardImport(source,match,players,{'riptide|unknown name':'justin-brady'});
  assert.deepEqual(resolved.errors,[]);
  assert.equal(resolved.identities.find(x=>x.key===key)?.playerId,'justin-brady');
});

test('outside locked roster requires explicit commissioner choice even for an exact name', () => {
  const source:any = fixture();
  const person = {id:'outside-source',name:'New Riptide Player',pdgaNumber:null};
  source.rounds[0].matchups[0].home.players[0] = person;
  source.rounds[1].matchups[0].home.players[0] = {...person};
  const roster = [...players,{id:'new-riptide',name:person.name,teamId:'riptide',outsideLockedRoster:true}];
  const pending = prepareWhiteboardImport(source,match,roster);
  const identity = pending.identities.find(i=>i.name===person.name)!;
  assert.equal(identity.playerId,'');
  assert.ok(pending.errors.some(e=>e.includes('outside locked roster')));
  const resolved = prepareWhiteboardImport(source,match,roster,{[identity.key]:'new-riptide'});
  assert.deepEqual(resolved.errors,[]);
  assert.equal(resolved.contests.flatMap(c=>c.players).filter(p=>p.playerId==='new-riptide').length,2);
  assert.ok(resolved.aliasMatches.some(w=>w.includes('outside locked roster')));
  assert.equal(prepareWhiteboardImport(source,match,roster,{[identity.key]:'ben-grubbs'}).identities.find(i=>i.key===identity.key)?.playerId,'');
});

test('exact PDGA outside locked roster also requires explicit choice', () => {
  const source:any = fixture();
  source.rounds[0].matchups[0].home.players[0] = {id:'outside-pdga',name:'New Riptide Player',pdgaNumber:98765};
  const roster = [...players,{id:'new-riptide',name:'New Riptide Player',teamId:'riptide',pdgaNumber:'98765',outsideLockedRoster:true}];
  const pending = prepareWhiteboardImport(source,match,roster);
  const identity = pending.identities.find(i=>i.name==='New Riptide Player')!;
  assert.equal(identity.playerId,'');
  assert.ok(pending.errors.some(e=>e.includes('outside locked roster')));
  assert.deepEqual(prepareWhiteboardImport(source,match,roster,{[identity.key]:'new-riptide'}).errors,[]);
  assert.ok(prepareWhiteboardImport(source,match,roster,{[identity.key]:'justin-brady'}).errors.length);
});


test('commissioner can split, reclassify and change imported penalties, recalculating scores', () => {
  const r=preparePenaltyEdits([
    {awardedTeamId:'kb',category:'Other',points:'2',note:'Short roster'},
    {awardedTeamId:'kb',category:'NoShow',points:'0.5',note:'Rostered absence'},
    {awardedTeamId:'riptide',category:'Penalty',points:'1',note:'Confirmed infraction'},
    {awardedTeamId:'kb',category:'Other',points:'1',note:'Additional short roster'},
  ],'kb','riptide',20,12);
  assert.ok(r.ok);
  assert.equal(r.homeScore,23.5);
  assert.equal(r.awayScore,13);
  assert.equal(r.ledger.length,3);
  assert.equal(r.ledger.find(p=>p.category==='Other')?.points,3);
  assert.match(r.ledger.find(p=>p.category==='Other')!.note,/Additional short roster/);
});

test('commissioner can remove all penalties without changing contest points', () => {
  const r=preparePenaltyEdits([],'kb','riptide',20,12);
  assert.deepEqual(r,{ok:true,ledger:[],homeScore:20,awayScore:12});
});

test('penalty edits reject missing reasons, wrong teams and invalid point amounts', () => {
  const base={awardedTeamId:'kb',category:'Penalty' as const,points:'0.5',note:'Confirmed'};
  for(const row of [{...base,points:'0.25'},{...base,points:'0'},{...base,points:''},{...base,points:'-1'},{...base,note:' '},{...base,awardedTeamId:'unrelated'}]){
    assert.equal(preparePenaltyEdits([row],'kb','riptide',20,12).ok,false);
  }
});


test('a vacant player slot must be explicitly confirmed before publication', () => {
  const contest = prepareWhiteboardImport(fixture(),match,players).contests[0];
  const missing = {...contest, players:contest.players.map(p=>p.side==='Home'?{...p,playerId:''}:p)};
  assert.equal(resultSlotsReviewed([missing],new Set()),false);
  const reviewed = new Set([resultVacancyKey(contest.id,'Home',1)]);
  assert.equal(resultSlotsReviewed([missing],reviewed),true);
  assert.equal(missing.players.filter(p=>p.playerId).length,1);
  const allMissing = {...contest,players:contest.players.map(p=>({...p,playerId:''}))};
  assert.equal(resultSlotsReviewed([allMissing],new Set([...reviewed,resultVacancyKey(contest.id,'Away',1)])),false);
  assert.equal(resultSlotsReviewed([contest],new Set()),true);
});


import {emptyPhotoRow,parsePhotoBoard,reconcilePhotoBoard,type PhotoBoard,type PhotoRow} from './PhotoScoreboard';

test('photograph review preserves unopposed women as team points, not played victories',()=>{
  const rows:PhotoRow[]=[
    {...emptyPhotoRow('Singles'),left:['Ben Grubbs'],right:['Justin Brady'],kind:'played',winner:'left',uncertain:false},
    {...emptyPhotoRow('Singles'),left:['Misti Lee'],kind:'award',winner:'left',points:1,category:'WomenBonus',note:'Unopposed',uncertain:false},
    {...emptyPhotoRow('Doubles'),left:['Ben Grubbs','Luke Hahn'],right:['Justin Brady','Dillon Blunier'],kind:'played',winner:'right',leftStrokes:51,rightStrokes:47,uncertain:false},
    {...emptyPhotoRow('Doubles'),left:['Misti Lee'],kind:'award',winner:'left',points:1,category:'WomenBonus',note:'Unopposed',uncertain:false}
  ];
  const board:PhotoBoard={leftLabel:'Beast Mode',rightLabel:'Riptide',writtenTotals:'3–2',warnings:[],rows};
  const result=reconcilePhotoBoard(board,match,{Singles:'away',Doubles:'away'},2,3);
  assert.deepEqual(result.errors,[]);
  const review=prepareWhiteboardImport(result.payload,match,players);
  assert.deepEqual(review.errors,[]);
  assert.equal(review.contests.length,2);
  assert.equal(review.contests.flatMap(c=>c.players).length,6);
  assert.ok(review.contests.every(c=>c.players.every(p=>p.playerId!=='misti-lee')));
  assert.equal(review.awards.filter(a=>a.category==='WomenBonus').reduce((s,a)=>s+a.points,0),2);
  assert.equal(review.homeScore,2);
  assert.equal(review.awayScore,3);
  assert.equal(review.contests.find(c=>c.format==='Doubles')?.sourceDetails?.homeStrokes,47);
  assert.equal(reconcilePhotoBoard(board,match,{Singles:'away',Doubles:'away'},2,4).payload,null);
  assert.equal(reconcilePhotoBoard(board,match,{Singles:'',Doubles:'away'},2,3).payload,null);
  assert.equal(reconcilePhotoBoard({...board,rows:rows.map((r,i)=>i===0?{...r,uncertain:true}:r)},match,{Singles:'away',Doubles:'away'},2,3).payload,null);
});

test('photo extraction never defaults an absent winner or category to a tie or award',()=>{
 const row=parsePhotoBoard({rows:[{round:'Singles',left:['Ben Grubbs'],right:['Justin Brady'],kind:'played'}]}).rows[0];
 assert.equal(row.uncertain,true);
 assert.equal(row.winner,'unknown');
 assert.equal(row.category,'unknown');
});


test('photo scoreboard distinguishes tied strokes with a declared playoff winner from an incorrect winner',()=>{
 const board:PhotoBoard={leftLabel:'Away',rightLabel:'Home',writtenTotals:'1–2',warnings:[],rows:[
   {...emptyPhotoRow('Singles'),left:['Ben Grubbs'],right:['Justin Brady'],kind:'played',winner:'left',uncertain:false},
   {...emptyPhotoRow('Doubles'),left:['Ben Grubbs','Luke Hahn'],right:['Justin Brady','Dillon Blunier'],kind:'played',winner:'right',leftStrokes:51,rightStrokes:51,resultText:'Playoff',uncertain:false}
 ]};
 const orientation={Singles:'away',Doubles:'away'} as const;
 assert.ok(reconcilePhotoBoard(board,match,orientation,2,1).payload);
 const incorrect={...board,rows:board.rows.map((r,i)=>i===1?{...r,leftStrokes:50}:r)};
 assert.ok(reconcilePhotoBoard(incorrect,match,orientation,2,1).errors.some(e=>e.includes('lower stroke score')));
});

test('reference match arithmetic: 16 singles, eight doubles, four unopposed participation points',()=>{
 const row=(round:PhotoRow['round'],i:number,winner:'left'|'right'):PhotoRow=>({...emptyPhotoRow(round),kind:'played',winner,uncertain:false,left:round==='Singles'?['RIP '+i]:['RIP '+(2*i),'RIP '+(2*i+1)],right:round==='Singles'?['KB '+i]:['KB '+(2*i),'KB '+(2*i+1)]});
 const board:PhotoBoard={leftLabel:'Riptide',rightLabel:'KB',writtenTotals:'12–24',warnings:[],rows:[
   ...Array.from({length:16},(_,i)=>row('Singles',i,i<8?'left':'right')),
   ...Array.from({length:8},(_,i)=>row('Doubles',i,i<2?'left':'right')),
   {...emptyPhotoRow('Singles'),kind:'award',winner:'right',points:1,category:'WomenBonus',right:['KB woman A'],note:'Unopposed',uncertain:false},
   {...emptyPhotoRow('Singles'),kind:'award',winner:'right',points:1,category:'WomenBonus',right:['KB woman B'],note:'Unopposed',uncertain:false},
   {...emptyPhotoRow('Doubles'),kind:'award',winner:'right',points:2,category:'WomenBonus',right:['KB woman A','KB woman B'],note:'Unopposed',uncertain:false}
 ]};
 const result=reconcilePhotoBoard(board,{...match,homeTeamId:'kb',awayTeamId:'riptide',homeTeamName:'KB',awayTeamName:'Riptide'},{Singles:'away',Doubles:'away'},24,12);
 assert.deepEqual(result.errors,[]);
 assert.deepEqual(result.rounds.map(r=>r.points),[{home:10,away:8},{home:14,away:4}]);
 assert.equal(result.rounds.reduce((s,r)=>s+r.matchups.length,0),24);
 assert.equal(result.rounds.reduce((s,r)=>s+r.penalties.length,0),3);
});
