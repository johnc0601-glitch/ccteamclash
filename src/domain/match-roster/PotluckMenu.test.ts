import assert from 'node:assert/strict';
import test from 'node:test';
import {buildPotluckMenu,type PotluckParticipant,type PotluckContribution} from './PotluckMenu';
const participants:PotluckParticipant[]=[
{playerId:'a',playerName:'A',status:'Playing'},
{playerId:'b',playerName:'B',status:'Playing'},
{playerId:'c',playerName:'C',status:'Playing'},
{playerId:'d',playerName:'D',status:'NotPlaying'},
{playerId:'e',playerName:'E',status:'Unconfirmed'},
];
const contributions:PotluckContribution[]=[{playerId:'a',category:'main',item:' BBQ '},{playerId:'b',category:'none',item:''},{playerId:'d',category:'side',item:'Beans'},{playerId:'e',category:'drink',item:'Water'}];
test('counts only Yes and separates None from unanswered',()=>{
 const menu=buildPotluckMenu(participants,contributions);
 assert.equal(menu.attendingCount,3);
 assert.equal(menu.contributingCount,1);
 assert.deepEqual(menu.none.map(p=>p.playerId),['b']);
 assert.deepEqual(menu.unanswered.map(p=>p.playerId),['c']);
 assert.equal(menu.groups.find(g=>g.value==='main')?.items[0].item,'BBQ');
 assert.equal(menu.groups.find(g=>g.value==='side')?.items.length,0);
});
test('invalid empty dish is unanswered rather than a contribution',()=>{
 const menu=buildPotluckMenu(participants,[{playerId:'a',category:'main',item:' '}]);
 assert.equal(menu.contributingCount,0);
 assert.equal(menu.unanswered.length,3);
});
test('counts people once across multiple categories and keeps each quantity',()=>{
 const menu=buildPotluckMenu(participants,[
  {playerId:'a',category:'main',item:'BBQ',quantity:'2 trays'},
  {playerId:'a',category:'side',item:'Beans',quantity:' 12 servings '},
  {playerId:'a',category:'side',item:'Chips',quantity:'3 bags'},
  {playerId:'b',category:'none',item:''},
  {playerId:'d',category:'drink',item:'Water',quantity:'24'}
 ]);
 assert.equal(menu.contributingCount,1);assert.equal(menu.itemCount,3);
 assert.equal(menu.groups.find(g=>g.value==='side')?.items[0].quantity,'12 servings');
 assert.equal(menu.groups.find(g=>g.value==='drink')?.items.length,0);
});
