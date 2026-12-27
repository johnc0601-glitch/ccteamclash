import assert from 'node:assert/strict';
import test from 'node:test';
import {parseItems,parseNeeds,responseItems,type PotluckItem} from './PotluckInventory';
import {validatePreparation,normalizePreparation,type PreparationResponse} from './MatchdayPreparation';
const items:PotluckItem[]=[{category:'main',item:' BBQ ',quantity:' 2 trays '},{category:'drink',item:'Water',quantity:''}];
const yes:PreparationResponse={status:'Playing',singlesAvailable:true,doublesAvailable:false,category:'main',item:'BBQ',items};
test('multiple items are normalized and preserve optional quantities',()=>{
 assert.equal(validatePreparation(yes,true),null);
 assert.deepEqual(responseItems(normalizePreparation(yes,true)),[{category:'main',item:'BBQ',quantity:'2 trays'},{category:'drink',item:'Water',quantity:''}]);
 assert.equal(parseItems(JSON.stringify(items))?.length,2);
});
test('invalid, oversized, or conflicting contributions are denied',()=>{
 assert.equal(parseItems('null'),null);assert.equal(parseItems(JSON.stringify(Array(13).fill(items[0]))),null);
 assert.equal(parseItems(JSON.stringify([{...items[0],quantity:1}])),null);
 assert.ok(validatePreparation({...yes,category:'none'},true));
 assert.ok(validatePreparation({...yes,items:[]},true));
});
test('away and No normalization clears all inventory',()=>{
 assert.deepEqual(responseItems(normalizePreparation(yes,false)),[]);
 assert.deepEqual(responseItems(normalizePreparation({...yes,status:'NotPlaying'},true)),[]);
});
test('needs are independently trimmed and bounded',()=>{
 assert.deepEqual(parseNeeds('Ice\n\n Rolls '),['Ice','Rolls']);
 assert.equal(parseNeeds(Array(21).fill('water').join('\n')),null);
 assert.equal(parseNeeds('x'.repeat(121)),null);
});
test('an item with no amount is a complete valid contribution',()=>{
 const noAmount:PotluckItem={category:'main',item:'Hot dogs',quantity:''};
 assert.deepEqual(parseItems(JSON.stringify([noAmount])),[noAmount]);
 assert.deepEqual(parseItems(JSON.stringify([{...noAmount,quantity:'   '}])),[noAmount]);
 assert.equal(validatePreparation({...yes,category:'main',item:'Hot dogs',items:[noAmount]},true),null);
});
