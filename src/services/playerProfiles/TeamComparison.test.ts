import test from 'node:test';
import assert from 'node:assert/strict';
import {buildTeamComparison,searchComparisonPlayers} from './TeamComparison';
import type {LaunchPlayer} from '@/domain/launch/LaunchData';
import type {PlayerStatistics,PlayerCiMovement} from '@/services/statistics';
const player=(id:string,name:string,active=true):LaunchPlayer=>({id,name,active,gender:'Unknown',pdgaNumber:'',pdgaRating:null,clashIndex:930,currentTeamId:'stale-team',homeArea:'',createdAt:'',updatedAt:''});
const stats=(id:string,wins=0,losses=0,ties=0,seasonId='s'):PlayerStatistics=>({playerId:id,playerName:id,seasonId,teamIds:[],matchesPlayed:wins+losses+ties?1:0,finalsQualified:false,singlesRecord:{wins,losses,ties},doublesRecord:{wins:0,losses:0,ties:0},overallRecord:{wins,losses,ties},winPercentage:0,pointsEarned:0,currentStreak:'--'});
const movement=(id:string,ciGain:number,ratedContests:number,seasonId='s'):PlayerCiMovement=>({playerId:id,seasonId,ciGain,ratedContests,singlesCiGain:ciGain,doublesCiGain:0});
const input={ownPlayerId:'own',rosterIds:['own','a','b','inactive','missing','a'],players:[player('own','You'),player('a','Zoe'),player('b','Alex'),player('opp','Opponent'),player('inactive','Inactive',false),player('missing','Missing')],seasonId:'s',seasonName:'Current season',teamName:'Team',statistics:[stats('own',1,0,1),stats('a',1,1),stats('b'),stats('opp',5),stats('inactive',5),stats('missing',5,0,0,'old')],ciMovements:new Map([['own',movement('own',0,2)],['a',movement('a',7,1)],['b',movement('b',20,1,'old')]])};
test('uses exact active season roster identities, not stale player team or names',()=>{
 const data=buildTeamComparison(input)!;
 assert.deepEqual(data.teammates.map(p=>p.id),['b','a']);
 assert.equal(data.own.winRate,75);
 assert.equal(data.own.ciGain,0);
 assert.equal(data.teammates[0].winRate,null);
 assert.equal(data.teammates[0].ciGain,null);
 assert.equal(data.teammates[1].ratedContests,1);
 assert.equal(data.teammates[1].contests,2);
});
test('missing own membership or season stats yields no comparison',()=>{
 assert.equal(buildTeamComparison({...input,rosterIds:['a']}),null);
 assert.equal(buildTeamComparison({...input,statistics:[]}),null);
});

test('league comparison includes another team and name search matches partial words',()=>{
 const data=buildTeamComparison({...input,rosterIds:[...input.rosterIds,'opp'],teamNamesByPlayer:new Map([['own','Team'],['a','Team'],['b','Team'],['opp','Other Team']])})!;
 assert.equal(data.teammates.find(p=>p.id==='opp')?.teamName,'Other Team');
 assert.deepEqual(searchComparisonPlayers(data.teammates,'OPP').map(p=>p.id),['opp']);
 assert.deepEqual(searchComparisonPlayers(data.teammates,'team other').map(p=>p.id),['opp']);
 assert.deepEqual(searchComparisonPlayers(data.teammates,' '),[]);
 assert.deepEqual(searchComparisonPlayers(data.teammates,'no such player'),[]);
 assert.equal(searchComparisonPlayers(data.teammates,'team',1).length,1);
});
