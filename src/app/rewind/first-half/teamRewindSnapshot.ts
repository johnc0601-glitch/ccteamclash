// Frozen 2026–27 first-half edition (December 14, 2026). No live queries at render time.
// Match totals: launch_match_results, published by the cutoff; participation:
// distinct recorded contest players per matchday; CI: canonical contest rating facts,
// deduplicating doubles by averaging the identical team-side points per contest.
// Rated facts last calculated December 7, 2026. No roster or availability data used.
export type TeamRewindSnapshot = {
  slug: string;
  name: string;
  logo: string;
  primaryColor: string;
  secondaryColor: string;
  headline: string;
  story: string;
  uniquePlayers: number;
  matches: ReadonlyArray<{ round: number; opponent: string; points: number; opponentPoints: number; participants: number; matchId: string }>;
  formats: ReadonlyArray<{ label: string; contests: number; actual: number; expected: number }>;
  netCi: number;
  spotlight: { name: string; gain: number; detail: string };
  travelMiles: number;
};

export const darkKnightsSnapshot: TeamRewindSnapshot = {
  slug: 'dark-knights',
  name: 'Dark Knights',
  logo: 'https://iwyssbrekhwkjnlagxzc.supabase.co/storage/v1/object/public/team-logos/teams/dark-knights/logo.jpg',
  primaryColor: '#c20000',
  secondaryColor: '#000000',
  headline: 'The team to beat.',
  story: 'Three wins against three different opponents. A strong singles performance and an even stronger doubles showing put the Dark Knights alone at the top.',
  uniquePlayers: 27,
  matches: [
    {round: 1, opponent: 'Kure Beach', points: 23, opponentPoints: 13, participants: 21, matchId: 'ninjas-vs-kb-cccdd6ca-c5ce-4ecb-b7c9-c02d7d657e9f'},
    {round: 2, opponent: 'Beast Mode', points: 21, opponentPoints: 16.5, participants: 20, matchId: 'dark-knights-vs-kb-159e3a72-7e0b-49c3-8cdb-f65500a11261'},
    {round: 3, opponent: 'Wild Turkey', points: 22.5, opponentPoints: 13.5, participants: 19, matchId: 'wild-turkey-vs-beast-mode-fc304831-bb4f-4eb3-bd60-b171254f6b4c'},
  ],
  formats: [
    {label: 'Singles', contests: 53, actual: 31.5, expected: 26.92},
    {label: 'Doubles', contests: 27, actual: 17, expected: 15.28},
  ],
  netCi: 93.92,
  spotlight: {name: 'Ian Roberts', gain: 22.19, detail: 'Leading male CI gainer in the league through Round 3.'},
  travelMiles: 76,
};

export function summarizeTeam(profile: TeamRewindSnapshot) {
  const wins = profile.matches.filter(m => m.points > m.opponentPoints).length;
  const losses = profile.matches.filter(m => m.points < m.opponentPoints).length;
  const ties = profile.matches.length - wins - losses;
  const points = profile.matches.reduce((sum, m) => sum + m.points, 0);
  const opponentPoints = profile.matches.reduce((sum, m) => sum + m.opponentPoints, 0);
  const total = points + opponentPoints;
  const actual = profile.formats.reduce((sum, m) => sum + m.actual, 0);
  const expected = profile.formats.reduce((sum, m) => sum + m.expected, 0);
  const participation = profile.matches.reduce((sum, m) => sum + m.participants, 0);
  return {
    record: [wins, losses, ...(ties ? [ties] : [])].join('–'),
    points, opponentPoints,
    pointShare: total ? points / total * 100 : 0,
    actual, expected, aboveExpected: Math.round((actual - expected) * 100) / 100,
    averageParticipants: profile.matches.length ? participation / profile.matches.length : 0,
    formats: profile.formats.map(f => ({...f, pointShare: f.contests ? f.actual / f.contests * 100 : 0})),
  };
}

export const signed = (value: number, decimals = 1) => (value > 0 ? '+' : '') + value.toFixed(decimals);
