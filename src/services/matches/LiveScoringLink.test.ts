import assert from 'node:assert/strict';
import test from 'node:test';
import {getLiveScoringHref, getWhiteboardHref, liveScoringWindowRemainingMs} from './LiveScoringLink';

// 16:00 UTC is inside the Eastern live window in both standard and daylight time.
const onMatchday = (date: string) => new Date(date + 'T16:00:00Z');

const beastAtRiptide = {
  id: 'beast-mode-vs-riptide-3ed22cf9-623e-4c11-96a2-b0e6c42b7e0d',
  scheduledDate: '2026-10-17',
  awayTeamId: 'beast-mode',
  homeTeamId: 'riptide',
};

test('shows the verified TC Whiteboard feed on matchday before final publication', () => {
  assert.equal(getLiveScoringHref(beastAtRiptide, {now: onMatchday('2026-10-17'), hasPublishedResult: false}),
    'https://tcwhiteboard.com/l/cctc/matches/f4m09qxvri1hredzcoafzbst/live');
});

test('hides the LIVE! link outside the match date', () => {
  assert.equal(getLiveScoringHref(beastAtRiptide, {now: onMatchday('2026-10-16'), hasPublishedResult: false}), undefined);
  assert.equal(getLiveScoringHref(beastAtRiptide, {now: onMatchday('2026-10-18'), hasPublishedResult: false}), undefined);
});

test('hides LIVE! as soon as final results are published', () => {
  assert.equal(getLiveScoringHref(beastAtRiptide, {now: onMatchday('2026-10-17'), hasPublishedResult: true}), undefined);
});

test('refuses an incorrect matchup, swapped home and away, or moved date', () => {
  const options = {now: onMatchday('2026-10-17'), hasPublishedResult: false};
  assert.equal(getLiveScoringHref({...beastAtRiptide, id: 'another-match'}, options), undefined);
  assert.equal(getLiveScoringHref({...beastAtRiptide, homeTeamId: 'beast-mode', awayTeamId: 'riptide'}, options), undefined);
  assert.equal(getLiveScoringHref({...beastAtRiptide, scheduledDate: '2026-10-24'}, {...options, now: onMatchday('2026-10-24')}), undefined);
});

const upcomingFeeds = [
  {id: 'beast-mode-vs-cougar-country-04c36978-4b61-48b4-b08f-faf455e6bc9c', scheduledDate: '2026-11-07', awayTeamId: 'ninjas', homeTeamId: 'kb', tcId: 'yaiwkus9dh41arzwgwvy0oha'},
  {id: 'dark-knights-vs-kb-159e3a72-7e0b-49c3-8cdb-f65500a11261', scheduledDate: '2026-11-07', awayTeamId: 'beast-mode', homeTeamId: 'dark-knights', tcId: 'v0hqpkvbxztjdz2u6yotr3qy'},
  {id: 'hayneous-og-s-vs-wild-turkey-e6516e83-cb71-4c97-b449-a4597d8067e8', scheduledDate: '2026-11-07', awayTeamId: 'cougar-country', homeTeamId: 'hayneous-og-s', tcId: 'g3wseyq1jmf2hu886ox8j9za'},
  {id: 'hayneous-og-s-vs-kb-c5640100-8456-4675-abf9-4729e5a03800', scheduledDate: '2026-12-05', awayTeamId: 'hayneous-og-s', homeTeamId: 'beast-mode', tcId: 'c6igh6wv187xeooduhoad8rv'},
  {id: 'wild-turkey-vs-beast-mode-fc304831-bb4f-4eb3-bd60-b171254f6b4c', scheduledDate: '2026-12-05', awayTeamId: 'dark-knights', homeTeamId: 'wild-turkey', tcId: 't1hk4f5ephmzhj9ofud8ki2a'},
  {id: 'cougar-country-vs-ninjas-02310df6-b95f-4265-9c69-3adc05c80a55', scheduledDate: '2026-12-05', awayTeamId: 'ninjas', homeTeamId: 'cougar-country', tcId: 'e4es0fohg98b7jdlltgwoi0c'},
  {id: 'riptide-vs-dark-knights-8aece64a-6f97-493b-9262-dd8f41e4bd94', scheduledDate: '2026-12-05', awayTeamId: 'riptide', homeTeamId: 'kb', tcId: 'z0dhgijnr96ts2evsed4y57a'},
  {id: 'cougar-country-vs-dark-knights-fc1e1e6d-13ca-4ce7-93af-eb74471df40b', scheduledDate: '2027-01-02', awayTeamId: 'beast-mode', homeTeamId: 'ninjas', tcId: 'te4eqkfa6p6n35n4un5kxqvj'},
  {id: 'wild-turkey-vs-ninjas-52973c28-2c89-4ffa-a34d-cd1e048bf258', scheduledDate: '2027-01-02', awayTeamId: 'wild-turkey', homeTeamId: 'hayneous-og-s', tcId: 'ubr6fov6687zs4uxakgll1xc'},
  {id: 'beast-mode-vs-hayneous-og-s-47f1a323-606f-4094-99d4-aab6cee59788', scheduledDate: '2027-01-03', awayTeamId: 'riptide', homeTeamId: 'dark-knights', tcId: 'f98pr1fytikgucubo4xt1siq'},
  {id: 'kb-vs-riptide-fd88ace5-299d-4f45-81f1-22b364feee4f', scheduledDate: '2027-01-09', awayTeamId: 'cougar-country', homeTeamId: 'kb', tcId: 'uhkb7wvsvsd1qdl8kgigw9q1'},
] as const;

test('upcoming CCTC matches use their matching TC Whiteboard live-scoring links on their exact dates', () => {
  for (const {tcId, ...match} of upcomingFeeds) {
    const href = getLiveScoringHref(match, {now: onMatchday(match.scheduledDate), hasPublishedResult: false});
    assert.equal(href, `https://tcwhiteboard.com/l/cctc/matches/${tcId}/live`, match.id);
    assert.equal(getLiveScoringHref(match, {now: onMatchday('2026-11-06'), hasPublishedResult: false}), undefined);
    assert.equal(getLiveScoringHref(match, {now: onMatchday(match.scheduledDate), hasPublishedResult: true}), undefined);
    assert.equal(getLiveScoringHref({...match, awayTeamId: match.homeTeamId, homeTeamId: match.awayTeamId}, {now: onMatchday(match.scheduledDate), hasPublishedResult: false}), undefined);
  }
});

test('does not expose a Wild Turkey at Riptide live link while dates conflict', () => {
  const match = {
    id: 'ninjas-vs-riptide-c598d247-4dee-4c01-b57d-d5ab4f1f10b3',
    scheduledDate: '2026-11-22',
    awayTeamId: 'wild-turkey',
    homeTeamId: 'riptide',
  };
  assert.equal(getLiveScoringHref(match, {now: onMatchday('2026-11-22'), hasPublishedResult: false}), undefined);
  assert.equal(getLiveScoringHref({...match, scheduledDate: '2026-11-07'}, {now: onMatchday('2026-11-07'), hasPublishedResult: false}), undefined);
});

test('verified source remains available after publication, but moved dates still invalidate it', () => {
  assert.equal(getWhiteboardHref(beastAtRiptide), 'https://tcwhiteboard.com/l/cctc/matches/f4m09qxvri1hredzcoafzbst/live');
  assert.equal(getWhiteboardHref({...beastAtRiptide, scheduledDate: '2026-11-22'}), undefined);
});

test('OGs at Beast Mode keeps its exact feed available on December 6 only as an exception', () => {
  const {tcId, ...match} = upcomingFeeds[3];
  const options = {now: onMatchday('2026-12-06'), hasPublishedResult: false};
  assert.equal(getLiveScoringHref(match, options), `https://tcwhiteboard.com/l/cctc/matches/${tcId}/live`);
  assert.equal(getLiveScoringHref(match, {...options, hasPublishedResult: true}), undefined);
  assert.equal(getLiveScoringHref(match, {...options, now: onMatchday('2026-12-07')}), undefined);
  assert.equal(getLiveScoringHref({...match, scheduledDate: '2026-12-06'}, options), undefined);
  assert.equal(getLiveScoringHref(upcomingFeeds[4], options), undefined);
});


test('Round 4 weekend live links are available only for their exact day', () => {
  const roundFour = upcomingFeeds.filter(match => match.scheduledDate === '2027-01-02' || match.scheduledDate === '2027-01-03');
  assert.equal(roundFour.length, 3);
  for (const {tcId, ...match} of roundFour) {
    const otherDay = match.scheduledDate === '2027-01-02' ? '2027-01-03' : '2027-01-02';
    assert.equal(getLiveScoringHref(match, {now: onMatchday(otherDay), hasPublishedResult: false}), undefined);
    assert.equal(getLiveScoringHref(match, {now: onMatchday('2027-01-01'), hasPublishedResult: false}), undefined);
    assert.equal(getLiveScoringHref(match, {now: onMatchday(match.scheduledDate), hasPublishedResult: false}), `https://tcwhiteboard.com/l/cctc/matches/${tcId}/live`);
  }
});

test('rescheduled Cougar Country at KB activates January 9 only using the commissioner-provided feed', () => {
  const match = upcomingFeeds.find(feed => feed.tcId === 'uhkb7wvsvsd1qdl8kgigw9q1')!;
  assert.equal(getLiveScoringHref(match, {now: onMatchday('2027-01-02'), hasPublishedResult: false}), undefined);
  assert.equal(getLiveScoringHref(match, {now: onMatchday('2027-01-08'), hasPublishedResult: false}), undefined);
  assert.equal(getLiveScoringHref(match, {now: onMatchday('2027-01-09'), hasPublishedResult: false}), 'https://tcwhiteboard.com/l/cctc/matches/uhkb7wvsvsd1qdl8kgigw9q1/live');
  assert.equal(getLiveScoringHref(match, {now: onMatchday('2027-01-09'), hasPublishedResult: true}), undefined);
  assert.equal(getLiveScoringHref(match, {now: onMatchday('2027-01-10'), hasPublishedResult: false}), undefined);
  assert.equal(getLiveScoringHref({...match, scheduledDate: '2027-01-02'}, {now: onMatchday('2027-01-02'), hasPublishedResult: false}), undefined);
});


test('January live window opens at 9 AM ET and closes at 5 PM ET, with exact boundaries', () => {
  const match = upcomingFeeds.find(feed => feed.tcId === 'te4eqkfa6p6n35n4un5kxqvj')!;
  const check = (iso: string, expected: boolean) => {
    assert.equal(Boolean(getLiveScoringHref(match, {now: new Date(iso), hasPublishedResult: false})), expected, iso);
  };
  check('2027-01-02T05:00:00.000Z', false); // midnight ET
  check('2027-01-02T13:59:59.999Z', false); // 8:59:59.999 AM
  check('2027-01-02T14:00:00.000Z', true);  // 9 AM
  check('2027-01-02T21:59:59.999Z', true);  // 4:59:59.999 PM
  check('2027-01-02T22:00:00.000Z', false); // 5 PM
  check('2027-01-02T23:00:00.000Z', false);
  assert.equal(getLiveScoringHref(match, {now: new Date('2027-01-02T16:00:00Z'), hasPublishedResult: true}), undefined);
});

test('daylight saving time uses local Eastern hours, not a fixed UTC offset', () => {
  const check = (iso: string) => Boolean(getLiveScoringHref(beastAtRiptide, {now: new Date(iso), hasPublishedResult: false}));
  assert.equal(check('2026-10-17T12:59:59.999Z'), false);
  assert.equal(check('2026-10-17T13:00:00.000Z'), true);
  assert.equal(check('2026-10-17T20:59:59.999Z'), true);
  assert.equal(check('2026-10-17T21:00:00.000Z'), false);
});

test('already-rendered buttons can expire precisely at 5 PM ET', () => {
  assert.equal(liveScoringWindowRemainingMs(new Date('2027-01-02T13:59:59.999Z')), 0);
  assert.equal(liveScoringWindowRemainingMs(new Date('2027-01-02T14:00:00.000Z')), 8 * 60 * 60_000);
  assert.equal(liveScoringWindowRemainingMs(new Date('2027-01-02T21:59:59.999Z')), 1);
  assert.equal(liveScoringWindowRemainingMs(new Date('2027-01-02T22:00:00.000Z')), 0);
  assert.equal(liveScoringWindowRemainingMs(new Date('2026-10-17T20:59:59.999Z')), 1);
});
