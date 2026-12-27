import test from 'node:test';
import assert from 'node:assert/strict';
import {buildLiveFacts,explicitSpotlightNames,type FactsInput} from './LivePreviewFacts';
import {availableRounds,coverageLabel,initialDraft,importDraft,researchPacket,currentFor} from './PreviewDesk';
import type {ChallengeResult} from '@/services/statistics/StatisticsTypes';

function source():FactsInput{
 const seasonId='coastal-clash-2027-2028-example',player={id:'p1',name:'Jane Example',gender:'Female',active:true,clash_index:901.55,clash_index_provisional:false,pdga_rating:900,pdga_rating_effective_date:'2027-07-01'};
 const result:ChallengeResult={id:'old',challengeId:'m1',seasonId,date:'2027-10-02',status:'Published',homeTeamId:'b',awayTeamId:'a',homeScore:10,awayScore:20,publishedAt:'2027-10-02T21:00:00Z',playerResults:[{id:'c',playerId:'p1',playerName:'Jane Example',teamId:'a',format:'Singles',outcome:'Win',pointsEarned:1}]};
 return {captured:'2027-10-12',seasonId,season:'2027–28',year:2027,rounds:[{id:'r1',number:1},{id:'r2',number:2}],
 matches:[{id:'m1',round_id:'r1',public_slug:'a-at-b-r1',date:'2027-10-02',time:'09:00',status:'Scheduled',away_team_id:'a',home_team_id:'b',course_id:'c'},{id:'m2',round_id:'r2',public_slug:'b-at-a-r2',date:'2027-11-06',time:'09:00',status:'Scheduled',away_team_id:'b',home_team_id:'a',course_id:'c'}],
 teams:[{id:'a',name:'A'},{id:'b',name:'B'}],courses:[{id:'c',name:'Course'}],players:[player,{...player,id:'old-account',active:false}],memberships:[{player_id:'p1',team_id:'a'}],results:[result],archive:[],history:[],stories:[{slug:'2027-28-round-1-preview',category:'Match Preview',round_id:'r1',body:['### Players to watch — A','**Jane Example — CI 902**\nA real spotlight.','**What to watch:** A question.'],image:null}],previews:[]};
}
test('new seasons generate their own scheduled rounds and never reuse approved Round 4 content or photos',()=>{
 const facts=buildLiveFacts(source());
 assert.deepEqual(availableRounds(facts),[1,2]);
 assert.deepEqual(initialDraft(facts,1).photos,{opening:null,fellowship:null});
 assert.equal(initialDraft(facts,1).seasonId,facts.seasonId);
 assert.equal(initialDraft(facts,2).chapters[0].slug,'b-at-a-r2');
 assert.equal(facts.players[0].ci,902);
 assert.equal(coverageLabel(facts,'p1',2),' · previously featured');
});
test('current-round evidence is cut off at the fixture date and future-round preview sees previous result',()=>{
 const facts=buildLiveFacts(source());
 assert.deepEqual(currentFor(facts.players[0],1),[]);
 assert.deepEqual(currentFor(facts.players[0],2),[['Singles','W',1]]);
 assert.equal(researchPacket(facts,2).fixtures[0].candidates[0].current.length,1);
 assert.equal(facts.fixtures[1].homeRecord,'1–0');
});
test('formal spotlight headings are distinguished from opponent mentions and the active canonical member resolves an inactive duplicate',()=>{
 assert.deepEqual(explicitSpotlightNames(['PLAYERS TO WATCH — A\n\nJane Example — CI 902\nProse mentioning other players.\n\nWhat to watch: Jane Example.\n\nJohn Other — CI 801']),['Jane Example']);
 const facts=buildLiveFacts(source());
 assert.equal(facts.coverage.filter(c=>c.kind==='spotlight').length,1);
 assert.equal(facts.coverage.find(c=>c.kind==='spotlight')?.id,'p1');
 assert.equal(facts.unresolved.length,0);
});
test('a new season does not accept another season draft; restored versions retain saved CI',()=>{
 const facts=buildLiveFacts(source()),draft=initialDraft(facts,2);
 draft.chapters[0].players[1][0]={id:'p1',name:'Jane Example',ci:'899',text:'Original approved prose'};
 assert.equal(importDraft(draft,facts,2).chapters[0].players[1][0].ci,'902');
 assert.equal(importDraft(draft,facts,2,{restoreSaved:true}).chapters[0].players[1][0].ci,'899');
 assert.throws(()=>importDraft({...draft,seasonId:'wrong'},facts,2));
});
