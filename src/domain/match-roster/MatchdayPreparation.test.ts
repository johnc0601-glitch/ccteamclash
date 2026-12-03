import assert from 'node:assert/strict';
import test from 'node:test';
import {validatePreparation, normalizePreparation, changePreparationAttendance, type PreparationResponse} from './MatchdayPreparation';
const yes:PreparationResponse={status:'Playing',singlesAvailable:true,doublesAvailable:true,category:'',item:''};
test('home Yes requires explicit potluck selection',()=>{
  assert.ok(validatePreparation(yes,true));
  assert.equal(validatePreparation({...yes,category:'none'},true),null);
  assert.ok(validatePreparation({...yes,category:'main',item:'   '},true));
  assert.equal(validatePreparation({...yes,category:'side',item:'Beans'},true),null);
});
test('away attendance does not require a potluck selection',()=>assert.equal(validatePreparation(yes,false),null));
test('Yes requires at least one round',()=>{
  assert.ok(validatePreparation({...yes,singlesAvailable:false,doublesAvailable:false},false));
  assert.equal(validatePreparation({...yes,doublesAvailable:false},false),null);
});
test('No clears previous round and potluck responses',()=>{
  const no=changePreparationAttendance({...yes,category:'main',item:'BBQ'},'NotPlaying');
  assert.deepEqual(no,{status:'NotPlaying',singlesAvailable:false,doublesAvailable:false,category:'',item:''});
  assert.equal(validatePreparation(no,true),null);
  assert.ok(validatePreparation(changePreparationAttendance(no,'Playing'),true));
});
test('normalization removes hidden or stale potluck inputs',()=>{
  assert.equal(normalizePreparation({...yes,category:'none',item:'BBQ'},true).item,'');
  assert.equal(normalizePreparation({...yes,category:'side',item:'Beans'},false).category,'');
  assert.equal(normalizePreparation({...yes,status:'NotPlaying',category:'main',item:'BBQ'},true).category,'');
});

test('switching No to Yes selects both rounds and requires a fresh home contribution',()=>{
 const no=changePreparationAttendance({...yes,category:'main',item:'BBQ'},'NotPlaying');
 const playing=changePreparationAttendance(no,'Playing');
 assert.deepEqual(playing,yes);
 assert.ok(validatePreparation(playing,true));
 assert.equal(validatePreparation(playing,false),null);
});
test('home item length limit is checked after trimming',()=>{
 assert.equal(validatePreparation({...yes,category:'main',item:' '+ 'a'.repeat(120)+' '},true),null);
 assert.ok(validatePreparation({...yes,category:'main',item:'a'.repeat(121)},true));
});
