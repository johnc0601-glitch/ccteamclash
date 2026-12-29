import test from 'node:test';
import assert from 'node:assert/strict';
import {readerPreviewHref} from './storyPresentation';
test('reader links converge on the magazine without redirecting other content',()=>{
 assert.equal(readerPreviewHref('/stories/2026-27-round-4-preview#match'),'/stories/round-4-magazine#match');
 assert.equal(readerPreviewHref('https://app.ccteamclash.com/stories/2026-27-round-4-preview'),'/stories/round-4-magazine');
 assert.equal(readerPreviewHref('https://example.com/stories/2026-27-round-4-preview'),'https://example.com/stories/2026-27-round-4-preview');
 assert.equal(readerPreviewHref('/stories/round-3'),'/stories/round-3');
});
