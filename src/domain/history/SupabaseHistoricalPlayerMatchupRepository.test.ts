import test from 'node:test';
import assert from 'node:assert/strict';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Database} from '@/lib/supabase/database';
import {SupabaseHistoricalPlayerMatchupRepository} from './SupabaseHistoricalPlayerMatchupRepository';

function row(i:number){
 return {deduplication_key:'row-'+i,season_id:'s',season_name:'Season',event_label:'Event '+i,event_month:'October',event_order:i,match_format:'Singles',
 player_id:'travis-bochum',player_name:'Travis',player_team_id:'home',player_team_name:'Home',partner_player_id:null,partner_player_name:null,
 opponent_one_player_id:'opponent',opponent_one_player_name:'Opponent',opponent_two_player_id:null,opponent_two_player_name:null,
 opponent_team_id:'away',opponent_team_name:'Away',outcome:'W',raw_result:'W',raw_score:null,source_workbook:'test',source_sheet:'sheet',source_row:i};
}
function client(failure?:{code:string;message:string}){
 const rows=Array.from({length:5},(_,i)=>row(i+1));
 return {from(table:string){
  let selected:Record<string,unknown>[]=table==='historical_player_matchups'?rows:rows.map(r=>({matchup_deduplication_key:r.deduplication_key,player_id:r.player_id,ci_delta:2}));
  const query={
   select(){return query;},
   eq(key:string,value:unknown){selected=selected.filter(r=>r[key]===value);return query;},
   in(key:string,values:unknown[]){selected=selected.filter(r=>values.includes(r[key]));return query;},
   order(){return query;},
   range(from:number,to:number){
    if(table==='historical_clash_contest_rating_facts'&&failure)return Promise.resolve({data:null,error:failure});
    return Promise.resolve({data:selected.slice(from,Math.min(to+1,from+2)),error:null});
   }
  };
  return query;
 }} as unknown as SupabaseClient<Database>;
}
test('historical history and CI facts survive short API pages, preserving aliases',async()=>{
 const repo=new SupabaseHistoricalPlayerMatchupRepository(client());
 const season=await repo.getBySeasonId('s');
 assert.equal(season.length,5);
 const history=await repo.getByPlayerId('travis-baucom');
 assert.equal(history.length,5);
 assert.ok(history.every(r=>r.playerId==='travis-baucom'));
 assert.deepEqual(history.map(r=>r.eventOrder),[5,4,3,2,1]);
 assert.equal((await repo.getCiDeltasByPlayerId('travis-baucom')).size,5);
});
test('missing ledger is optional, but permission/read errors are not silently suppressed',async()=>{
 const missing=new SupabaseHistoricalPlayerMatchupRepository(client({code:'42P01',message:'relation does not exist'}));
 assert.equal((await missing.getCiDeltasByPlayerId('travis-baucom')).size,0);
 const denied={code:'42501',message:'permission denied for table historical_clash_contest_rating_facts'};
 const repo=new SupabaseHistoricalPlayerMatchupRepository(client(denied));
 await assert.rejects(repo.getCiDeltasByPlayerId('travis-baucom'),err=>err===denied);
});
