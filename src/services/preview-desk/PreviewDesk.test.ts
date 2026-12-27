import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initialDraft,originals,matchesOriginal,projectMagazine,projectMatchday,importDraft,validateDraft,researchPacket,type Snapshot} from './PreviewDesk';
const facts=JSON.parse(readFileSync(new URL('./referenceSnapshot.json',import.meta.url),'utf8')) as Snapshot;
test('Round 4 reproduction is exact at parsed field level including every approved player and paragraph',()=>{
 const draft=initialDraft(facts,4);assert.deepEqual(projectMagazine(draft,facts),originals(facts));
 assert.equal(draft.chapters.length,4);assert.equal(draft.chapters.flatMap(c=>c.players.flat()).length,16);
 assert.equal(validateDraft(draft,facts).women,1);
 assert.deepEqual(importDraft(JSON.parse(JSON.stringify(draft)),facts,4),draft);
});
test('both outputs follow one edit; never change official fixture facts on editorial import',()=>{
 const draft=initialDraft(facts,4);draft.chapters[0].headline='New approved headline';draft.chapters[0].paragraphs=['One synopsis.'];draft.chapters[0].watch='Can the team respond?';
 const result=importDraft(JSON.parse(JSON.stringify(draft)),facts,4);
 assert.equal(projectMagazine(result,facts).chapters[0].headline,'New approved headline');
 assert.equal(projectMatchday(result.chapters[0]).copy.story,'One synopsis.');
 assert.equal(projectMatchday(result.chapters[0]).copy.watch,'Can the team respond?');
 draft.chapters[0].slug='fake';assert.throws(()=>importDraft(draft,facts,4));
});
test('round 5 uses actual scheduled fixture count and has no recycled spotlights or prose',()=>{
 const draft=initialDraft(facts,5);assert.equal(draft.chapters.length,facts.fixtures.filter(f=>f.number===5).length);assert.equal(draft.chapters.flatMap(c=>c.players.flat()).filter(p=>p.id).length,0);
 assert.ok(validateDraft(draft,facts).errors.some(e=>e.includes('woman')));
 assert.deepEqual(importDraft(draft,facts,5),draft);
 assert.equal(researchPacket(facts,5).fixtures.length,4);
});
test('draft rejects mismatched teams, duplicate players, and reuses frozen CI, not AI-made values',()=>{
 const draft=initialDraft(facts,4);draft.chapters[0].players[0][0].ci='9999';
 assert.notEqual(importDraft(draft,facts,4).chapters[0].players[0][0].ci,'9999');
 draft.chapters[0].players[0][1]=draft.chapters[0].players[0][0];
 assert.ok(validateDraft(draft,facts).errors.some(e=>e.includes('duplicate')));
 draft.chapters[0].players[0][0].id=draft.chapters[0].players[1][0].id;
 assert.throws(()=>importDraft(draft,facts,4));
});
test('Round 5 past coverage includes Round 4 and candidate lists exclude dropped players',()=>{
 const packet=researchPacket(facts,5);assert.ok(packet.fixtures.flatMap(f=>f.candidates).some(p=>p.previousCoverage.some(c=>c.round===4)));
 assert.ok(packet.fixtures.every(f=>f.candidates.every(p=>p.team===f.away||p.team===f.home)));
});

test('comparison reports exact fidelity independent of property order and detects edited copy',()=>{
 const draft=initialDraft(facts,4);assert.equal(matchesOriginal(draft,facts),true);
 const imported=importDraft(JSON.parse(JSON.stringify(draft)),facts,4);assert.equal(matchesOriginal(imported,facts),true);
 imported.chapters[1].watch='Edited';assert.equal(matchesOriginal(imported,facts),false);
});

test('photo slots belong to their round, with legacy defaults and no recycled Round 5 photos',()=>{
 const d4=initialDraft(facts,4); const d5=initialDraft(facts,5);
 assert.ok(d4.photos.opening?.src.endsWith('round-4-cougar-country.webp'));assert.ok(d4.photos.fellowship?.src.endsWith('meal-05.webp'));
 assert.deepEqual(d5.photos,{opening:null,fellowship:null});
 const {round,opening,chapters,closing,challenge}=d4;
 assert.deepEqual(importDraft({round,opening,chapters,closing,challenge},facts,4).photos,d4.photos);
});
test('text-only AI import retains manual photos and photo removal survives save/export',()=>{
 const d=initialDraft(facts,4);const photo={src:'data:image/jpeg;base64,YQ=='};
 d.photos={opening:photo,fellowship:null};
 const packet=researchPacket(facts,4);assert.ok(!('photos' in packet.draft));
 assert.deepEqual(importDraft(packet.draft,facts,4,{fallbackPhotos:d.photos}).photos,d.photos);
 assert.deepEqual(importDraft(JSON.parse(JSON.stringify(d)),facts,4).photos,d.photos);
 assert.throws(()=>importDraft(d,facts,4,{allowLocalPhotos:false}));
 assert.equal(matchesOriginal(d,facts),true);
});
test('rejects untrusted photo references and allows the staging media upload',()=>{
 const d=initialDraft(facts,5);
 d.photos.opening={src:'javascript:alert(1)'};assert.throws(()=>importDraft(d,facts,5));
 d.photos.opening={src:'https://example.com/photo.jpg'};assert.throws(()=>importDraft(d,facts,5));
 d.photos.opening={src:'https://smnhoxujttckdvjsrhsz.supabase.co/storage/v1/object/public/league-media/stories/unassigned/123.webp',assetId:'12345678-1234-4234-8234-123456789abc'};
 assert.deepEqual(importDraft(d,facts,5,{allowLocalPhotos:false}).photos,d.photos);
});
