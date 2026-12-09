import test from 'node:test';
import assert from 'node:assert/strict';
import {statsGuide,analysisNotes,resourceDescriptions} from './StatsGuide';
import {filtersByResource} from './StatsRequest';

test('guide covers every public resource and uses the request contract',()=>{
  assert.deepEqual(Object.keys(resourceDescriptions).sort(),Object.keys(filtersByResource).sort());
  for(const [name,filters] of Object.entries(filtersByResource)){
    assert.deepEqual(statsGuide.resources[name].filters,filters);
    assert.ok(statsGuide.resources[name].description.length>0);
  }
});
test('guide explains doubles counting, structural points and snapshot revisions',()=>{
  const notes=analysisNotes.map(note=>note.text).join(' ');
  assert.match(notes,/count each contests.id once/);
  assert.match(notes,/Do not add them a second time/);
  assert.match(notes,/same revision/);
});
