import assert from 'node:assert/strict';
import test from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {PotluckSectionLayout} from './PotluckSectionLayout';

function render(captainView:boolean,hasRequests:boolean){
  const section=(label:string)=>createElement('section',{'data-test':label},label);
  return renderToStaticMarkup(createElement(PotluckSectionLayout,{
    captainView,hasRequests,columnsClassName:'columns',stackClassName:'stack',
    requests:section('requests'),inventory:section('inventory'),contribution:section('contribution'),
    summary:section('summary'),feedback:section('feedback'),
  }));
}
function sectionOrder(markup:string){
  return [...markup.matchAll(/data-test="([^"]+)"/g)].map(match=>match[1]);
}

test('Player view reads requests and inventory before selecting a contribution, with feedback by the form and summary last',()=>{
  const html=render(false,true);
  assert.match(html,/data-view="player"/);
  assert.deepEqual(sectionOrder(html),['requests','inventory','contribution','feedback','summary']);
});
test('Player view hides empty requests and keeps inventory first',()=>{
  assert.deepEqual(sectionOrder(render(false,false)),['inventory','contribution','feedback','summary']);
});
test('Captain view keeps response progress and management before inventory, including the empty request state',()=>{
  const html=render(true,false);
  assert.match(html,/data-view="captain"/);
  assert.deepEqual(sectionOrder(html),['summary','feedback','contribution','requests','inventory']);
});
