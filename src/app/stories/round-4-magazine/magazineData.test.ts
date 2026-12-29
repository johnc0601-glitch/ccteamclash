import test from 'node:test';
import assert from 'node:assert/strict';
import {parseMagazine,archivedSeries,roundFourCoverDate,synchronizePreviewSpotlights} from './magazineData';
const sample=(slug:string)=>[`:::preview|Away|1–1|Home|2–1|January 2 · 9 AM|Course|${slug}`,'## MATCH HEADLINE','**Opening story.**','Context.','### Players to watch — AWAY','**Player One — CI 901**\nActual line break.','### Players to watch — HOME','**Player Two — CI 899**\\nEscaped line break.','**What to watch:** A good question?'];
const body=['**Lead.**','Introduction.',...Object.keys(archivedSeries).flatMap(sample),'Fellowship closing.','## Think you know the Clash?','Play for fun.','[Play](https://ccteamclash.com/clash-challenge)'];
test('preserves four chapters, both spotlight formats, the approved wrap-up and challenge',()=>{const edition=parseMagazine(body);assert.ok(edition);assert.equal(edition.chapters.length,4);assert.equal(edition.chapters[0].groups[0].players[0].text,'Actual line break.');assert.equal(edition.chapters[0].groups[1].players[0].text,'Escaped line break.');assert.deepEqual(edition.closing,['Fellowship closing.']);assert.equal(edition.challenge.length,3);assert.equal(edition.chapters[3].watch,'A good question?');});
test('incomplete or duplicate matchup content fails safely',()=>{assert.equal(parseMagazine(body.filter(line=>line!=='**What to watch:** A good question?')),null);assert.equal(parseMagazine(['Lead.',...Array(4).fill(sample('same-match')).flat(),'Closing.']),null);});

test('cover derives every distinct match date including a reschedule',()=>{
 assert.equal(roundFourCoverDate([{date:'January 2 · 9 AM'},{date:'January 9 · 9 AM'},{date:'January 3 · 9 AM'},{date:'January 2 · 9 AM'}]),'January 2, 3 & 9, 2027');
 assert.equal(roundFourCoverDate([{date:'TBD'}]),undefined);
});
test('shared spotlight text preserves distinct storyline and watch question',()=>{
 const edition=parseMagazine(body);assert.ok(edition);
 const old='Original headline\n\nStory.\n\nPLAYERS TO WATCH — AWAY\n\nOld Player — CI 800\nOld copy\n\nWhat to watch: A unique question?\n\nCI checked December 23.';
 const next=synchronizePreviewSpotlights(old,edition.chapters[0]);
 assert.match(next,/Original headline\n\nStory\./);
 assert.match(next,/Player One — CI 901/);assert.match(next,/Player Two — CI 899/);
 assert.doesNotMatch(next,/Old Player/);assert.match(next,/What to watch: A unique question\?/);assert.match(next,/CI checked December 23\./);
 assert.equal(synchronizePreviewSpotlights('No spotlight block.',edition.chapters[0]),'No spotlight block.');
});
