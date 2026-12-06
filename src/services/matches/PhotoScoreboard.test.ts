import assert from 'node:assert/strict';
import test from 'node:test';
import {compilePhotoBoard,emptyBoard,emptyRow,matchPhotoNames,parsePhotoBoard,suggestedPlayer} from './PhotoScoreboard';
import type {WhiteboardImportPlayer,WhiteboardImportMatch} from './TCWhiteboardImport';
const match:WhiteboardImportMatch={id:'photo-fixture',date:'2026-12-05',homeTeamId:'kb',awayTeamId:'rip',homeTeamName:'KB',awayTeamName:'Riptide'};
const players:WhiteboardImportPlayer[]=Array.from({length:18},(_,i)=>({id:'h'+i,name:'Home Player '+i,teamId:'kb'})).concat(Array.from({length:16},(_,i)=>({id:'a'+i,name:'Away Player '+i,teamId:'rip'})));
function boardFixture(){
 const b={...emptyBoard(),homeLabel:'KB',awayLabel:'Riptide',homeFinal:'24',awayFinal:'12'};
 for(let i=0;i<16;i++)b.rows.push({...emptyRow('Singles'),kind:'played',winner:i<8?'Home':'Away',homeIds:['h'+i],awayIds:['a'+i]});
 for(let i=0;i<8;i++)b.rows.push({...emptyRow('Doubles'),kind:'played',winner:i<6?'Home':'Away',homeIds:['h'+(2*i),'h'+(2*i+1)],awayIds:['a'+(2*i),'a'+(2*i+1)]});
 for(const round of ['Singles','Doubles'] as const)b.rows.push({...emptyRow(round),kind:'women',winner:'Home',homeIds:['h16','h17'],homeNames:['',''],awayIds:[],awayNames:[],points:'2',note:'Unopposed positions'});
 return b;
}
test('reference match reconciles 16 singles, 8 doubles and four team-only points',()=>{
 const result=compilePhotoBoard(boardFixture(),match,players);
 assert.deepEqual(result.errors,[]);
 assert.deepEqual(result.totals,{Singles:{Home:10,Away:8},Doubles:{Home:14,Away:4}});
 assert.equal(result.homeScore,24);assert.equal(result.awayScore,12);
 assert.equal(result.contests.length,24);
 assert.equal(result.contests.flatMap(c=>c.players).length,64);
 assert.equal(result.awards.reduce((s,a)=>s+a.points,0),4);
 assert.ok(result.awards.every(a=>a.category==='WomenBonus'));
 assert.ok(result.contests.every(c=>c.players.every(p=>!['h16','h17'].includes(p.playerId))));
});
test('unresolved identity, duplicate participant and score mismatch block application',()=>{
 const b=boardFixture();b.rows[0].homeIds=[''];b.rows[1].homeIds=['h2'];b.homeFinal='25';
 const r=compilePhotoBoard(b,match,players);
 assert.ok(r.errors.some(e=>e.includes('Resolve all players')));
 assert.ok(r.errors.some(e=>e.includes('repeated')));
 assert.ok(r.errors.some(e=>e.includes('Calculated totals')));
});
test('unopposed players are not eligible to be duplicated or awarded extra wins',()=>{
 const b=boardFixture();b.rows[24].homeIds=['h0','h17'];
 assert.ok(compilePhotoBoard(b,match,players).errors.some(e=>e.includes('already recorded')));
});
test('tied strokes need playoff evidence before selecting a winner',()=>{
 const b=boardFixture();b.rows[16].homeStrokes='51';b.rows[16].awayStrokes='51';
 assert.ok(compilePhotoBoard(b,match,players).errors.some(e=>e.includes('playoff')));
 b.rows[16].result='Playoff — confirmed home win';
 assert.deepEqual(compilePhotoBoard(b,match,players).errors,[]);
});
test('photo extraction cannot supply player ids and names are only matched against the correct locked team',()=>{
 const raw={...emptyBoard(),rows:[{...emptyRow('Singles'),homeNames:['Will D.'],homeIds:['malicious'],awayNames:['Sam J.']}]};
 const parsed=parsePhotoBoard(raw);
 assert.deepEqual(parsed.rows[0].homeIds,[]);
 const roster=[{id:'1',name:'Will Deering',teamId:'kb'},{id:'2',name:'Sam Jones',teamId:'rip',outsideLockedRoster:true}];
 const b=matchPhotoNames(parsed,match,roster);
 assert.deepEqual(b.rows[0].homeIds,['1']);assert.deepEqual(b.rows[0].awayIds,['']);
 assert.equal(suggestedPlayer('Will D.','kb',[...roster,{id:'3',name:'Will Davis',teamId:'kb'}]),'');
});
test('missing round or unknown outcome is never guessed',()=>{
 const b=boardFixture();b.rows=b.rows.filter(r=>r.round==='Singles');b.rows[0].winner='Unknown';
 const r=compilePhotoBoard(b,match,players);
 assert.ok(r.errors.some(e=>e.includes('both rounds')));
 assert.ok(r.errors.some(e=>e.includes('Choose scoring type')));
});
