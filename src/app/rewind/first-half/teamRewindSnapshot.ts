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
  postponed?: { round: number; opponent: string };
  formats: ReadonlyArray<{ label: string; contests: number; actual: number; expected: number }>;
  netCi: number;
  spotlight: { name: string; gain: number; detail: string };
  travelMiles: number;
};

// All eight teams, in the first-half standings order. Source match IDs are retained.
// Rating model: 2026-27-v2-elo16-6-d95-80-home15-10-doubles75-25-playoff75-25.
export const teamRewindSnapshots: ReadonlyArray<TeamRewindSnapshot> = [
  {
    "slug": "dark-knights",
    "name": "Dark Knights",
    "logo": "https://iwyssbrekhwkjnlagxzc.supabase.co/storage/v1/object/public/team-logos/teams/dark-knights/logo.jpg",
    "primaryColor": "#c20000",
    "secondaryColor": "#000000",
    "headline": "The team to beat.",
    "story": "Three wins against three different opponents. A strong singles performance and an even stronger doubles showing put the Dark Knights alone at the top.",
    "uniquePlayers": 27,
    "matches": [
      {
        "round": 1,
        "points": 23,
        "matchId": "ninjas-vs-kb-cccdd6ca-c5ce-4ecb-b7c9-c02d7d657e9f",
        "opponent": "Kure Beach",
        "participants": 21,
        "opponentPoints": 13
      },
      {
        "round": 2,
        "points": 21,
        "matchId": "dark-knights-vs-kb-159e3a72-7e0b-49c3-8cdb-f65500a11261",
        "opponent": "Beast Mode",
        "participants": 20,
        "opponentPoints": 16.5
      },
      {
        "round": 3,
        "points": 22.5,
        "matchId": "wild-turkey-vs-beast-mode-fc304831-bb4f-4eb3-bd60-b171254f6b4c",
        "opponent": "Wild Turkey",
        "participants": 19,
        "opponentPoints": 13.5
      }
    ],
    "formats": [
      {
        "label": "Singles",
        "contests": 53,
        "actual": 31.5,
        "expected": 26.92
      },
      {
        "label": "Doubles",
        "contests": 27,
        "actual": 17,
        "expected": 15.28
      }
    ],
    "netCi": 93.92,
    "spotlight": {
      "name": "Ian Roberts",
      "gain": 22.19,
      "detail": "Leading male CI gainer in the league through Round 3."
    },
    "travelMiles": 76
  },
  {
    "slug": "kb",
    "name": "Kure Beach",
    "logo": "/team-logos/kb.png",
    "primaryColor": "#00ffff",
    "secondaryColor": "#000000",
    "headline": "Building momentum.",
    "story": "After an opening-round loss, Kure Beach bounced back with wins over the Ninjas and Riptide. Two straight victories and positive CI movement make for a strong finish to the first half.",
    "uniquePlayers": 25,
    "matches": [
      {
        "round": 1,
        "points": 13,
        "matchId": "ninjas-vs-kb-cccdd6ca-c5ce-4ecb-b7c9-c02d7d657e9f",
        "opponent": "Dark Knights",
        "participants": 19,
        "opponentPoints": 23
      },
      {
        "round": 2,
        "points": 22,
        "matchId": "beast-mode-vs-cougar-country-04c36978-4b61-48b4-b08f-faf455e6bc9c",
        "opponent": "Ninjas",
        "participants": 19,
        "opponentPoints": 14
      },
      {
        "round": 3,
        "points": 24,
        "matchId": "riptide-vs-dark-knights-8aece64a-6f97-493b-9262-dd8f41e4bd94",
        "opponent": "Riptide",
        "participants": 16,
        "opponentPoints": 12
      }
    ],
    "formats": [
      {
        "label": "Singles",
        "contests": 50,
        "actual": 26,
        "expected": 25.59
      },
      {
        "label": "Doubles",
        "contests": 25,
        "actual": 13.75,
        "expected": 11.9
      }
    ],
    "netCi": 28.75,
    "spotlight": {
      "name": "Tyler Carlin",
      "gain": 18.55,
      "detail": "Team’s leading CI gainer across 5 rated contests."
    },
    "travelMiles": 38
  },
  {
    "slug": "riptide",
    "name": "Riptide",
    "logo": "https://iwyssbrekhwkjnlagxzc.supabase.co/storage/v1/object/public/team-logos/teams/riptide/logo.jpg",
    "primaryColor": "#ffe38d",
    "secondaryColor": "#01c7fc",
    "headline": "Better together.",
    "story": "Riptide won its first two matches and led the league with a 65.6% doubles point share in CI-rated contests. Its Round 3 loss leaves plenty to play for in the second half.",
    "uniquePlayers": 24,
    "matches": [
      {
        "round": 1,
        "points": 19.5,
        "matchId": "beast-mode-vs-riptide-3ed22cf9-623e-4c11-96a2-b0e6c42b7e0d",
        "opponent": "Beast Mode",
        "participants": 18,
        "opponentPoints": 17
      },
      {
        "round": 2,
        "points": 27,
        "matchId": "ninjas-vs-riptide-c598d247-4dee-4c01-b57d-d5ab4f1f10b3",
        "opponent": "Wild Turkey",
        "participants": 18,
        "opponentPoints": 8.5
      },
      {
        "round": 3,
        "points": 12,
        "matchId": "riptide-vs-dark-knights-8aece64a-6f97-493b-9262-dd8f41e4bd94",
        "opponent": "Kure Beach",
        "participants": 18,
        "opponentPoints": 24
      }
    ],
    "formats": [
      {
        "label": "Singles",
        "contests": 49,
        "actual": 27.5,
        "expected": 33.88
      },
      {
        "label": "Doubles",
        "contests": 24,
        "actual": 15.75,
        "expected": 17.84
      }
    ],
    "netCi": -127.12,
    "spotlight": {
      "name": "Will Deering",
      "gain": 6.58,
      "detail": "Six rated contests, six wins; Riptide’s leading CI gainer."
    },
    "travelMiles": 186
  },
  {
    "slug": "ninjas",
    "name": "Ninjas",
    "logo": "/team-logos/ninjas.jpg",
    "primaryColor": "#bf9222",
    "secondaryColor": "#000000",
    "headline": "A statement start.",
    "story": "The Ninjas opened with a 30–7.5 victory over the Hayneous OG’s, building a 59.9% official point share across two completed matches. Brianna Kinsman also led the league’s female CI gainers.",
    "uniquePlayers": 25,
    "matches": [
      {
        "round": 1,
        "points": 30,
        "matchId": "hayneous-og-s-vs-dark-knights-c1b325a9-473a-4bed-a85c-0dec6766a766",
        "opponent": "Hayneous OG's",
        "participants": 20,
        "opponentPoints": 7.5
      },
      {
        "round": 2,
        "points": 14,
        "matchId": "beast-mode-vs-cougar-country-04c36978-4b61-48b4-b08f-faf455e6bc9c",
        "opponent": "Kure Beach",
        "participants": 19,
        "opponentPoints": 22
      }
    ],
    "postponed": {
      "round": 3,
      "opponent": "Cougar Country"
    },
    "formats": [
      {
        "label": "Singles",
        "contests": 35,
        "actual": 19.5,
        "expected": 17.86
      },
      {
        "label": "Doubles",
        "contests": 17,
        "actual": 10,
        "expected": 9.47
      }
    ],
    "netCi": 32.55,
    "spotlight": {
      "name": "Steven McCarty",
      "gain": 19.84,
      "detail": "Team’s leading CI gainer across 4 rated contests."
    },
    "travelMiles": 134
  },
  {
    "slug": "cougar-country",
    "name": "Cougar Country",
    "logo": "/team-logos/cougar-country.jpg",
    "primaryColor": "#0000ff",
    "secondaryColor": "#000000",
    "headline": "Strong in both formats.",
    "story": "Cougar Country opened its season with a win over Wild Turkey and earned more than half the CI-rated points in both singles and doubles. With 24 players contributing across two completed matchdays, the Cougars have a strong foundation for the second half.",
    "uniquePlayers": 24,
    "matches": [
      {
        "round": 1,
        "points": 22.5,
        "matchId": "wild-turkey-vs-team-focus-7fafa1dc-4ee3-4e7f-85dc-4b5f866275f2",
        "opponent": "Wild Turkey",
        "participants": 20,
        "opponentPoints": 13.5
      },
      {
        "round": 2,
        "points": 18.5,
        "matchId": "hayneous-og-s-vs-wild-turkey-e6516e83-cb71-4c97-b449-a4597d8067e8",
        "opponent": "Hayneous OG's",
        "participants": 19,
        "opponentPoints": 19.5
      }
    ],
    "postponed": {
      "round": 3,
      "opponent": "Ninjas"
    },
    "formats": [
      {
        "label": "Singles",
        "contests": 36,
        "actual": 20,
        "expected": 20.24
      },
      {
        "label": "Doubles",
        "contests": 18,
        "actual": 10.5,
        "expected": 10.59
      }
    ],
    "netCi": -4.83,
    "spotlight": {
      "name": "Josh Beardsley",
      "gain": 15.56,
      "detail": "Team’s leading CI gainer across 4 rated contests."
    },
    "travelMiles": 64
  },
  {
    "slug": "beast-mode",
    "name": "Beast Mode",
    "logo": "https://iwyssbrekhwkjnlagxzc.supabase.co/storage/v1/object/public/team-logos/teams/beast-mode/logo.svg",
    "primaryColor": "#25820c",
    "secondaryColor": "#ffde05",
    "headline": "Fighting back.",
    "story": "After two narrow losses, Beast Mode finished the first half with a 23–16 win over the Hayneous OG’s. The team earned more singles points than expected and posted positive net CI movement.",
    "uniquePlayers": 26,
    "matches": [
      {
        "round": 1,
        "points": 17,
        "matchId": "beast-mode-vs-riptide-3ed22cf9-623e-4c11-96a2-b0e6c42b7e0d",
        "opponent": "Riptide",
        "participants": 21,
        "opponentPoints": 19.5
      },
      {
        "round": 2,
        "points": 16.5,
        "matchId": "dark-knights-vs-kb-159e3a72-7e0b-49c3-8cdb-f65500a11261",
        "opponent": "Dark Knights",
        "participants": 20,
        "opponentPoints": 21
      },
      {
        "round": 3,
        "points": 23,
        "matchId": "hayneous-og-s-vs-kb-c5640100-8456-4675-abf9-4729e5a03800",
        "opponent": "Hayneous OG's",
        "participants": 23,
        "opponentPoints": 16
      }
    ],
    "formats": [
      {
        "label": "Singles",
        "contests": 54,
        "actual": 28.5,
        "expected": 25.88
      },
      {
        "label": "Doubles",
        "contests": 26,
        "actual": 11,
        "expected": 12.3
      }
    ],
    "netCi": 26.37,
    "spotlight": {
      "name": "Hastin McGill",
      "gain": 20.58,
      "detail": "Team’s leading CI gainer across 6 rated contests."
    },
    "travelMiles": 184
  },
  {
    "slug": "hayneous-og-s",
    "name": "Hayneous OG's",
    "logo": "https://iwyssbrekhwkjnlagxzc.supabase.co/storage/v1/object/public/team-logos/teams/hayneous-og-s/logo.webp",
    "primaryColor": "#0161fd",
    "secondaryColor": "#6fd8ca",
    "headline": "Strength in numbers.",
    "story": "With 29 different recorded players, the Hayneous OG’s had the largest player pool in the first half. Their doubles performance exceeded CI expectations, and the team recorded positive net CI movement.",
    "uniquePlayers": 29,
    "matches": [
      {
        "round": 1,
        "points": 7.5,
        "matchId": "hayneous-og-s-vs-dark-knights-c1b325a9-473a-4bed-a85c-0dec6766a766",
        "opponent": "Ninjas",
        "participants": 21,
        "opponentPoints": 30
      },
      {
        "round": 2,
        "points": 19.5,
        "matchId": "hayneous-og-s-vs-wild-turkey-e6516e83-cb71-4c97-b449-a4597d8067e8",
        "opponent": "Cougar Country",
        "participants": 24,
        "opponentPoints": 18.5
      },
      {
        "round": 3,
        "points": 16,
        "matchId": "hayneous-og-s-vs-kb-c5640100-8456-4675-abf9-4729e5a03800",
        "opponent": "Beast Mode",
        "participants": 23,
        "opponentPoints": 23
      }
    ],
    "formats": [
      {
        "label": "Singles",
        "contests": 53,
        "actual": 21,
        "expected": 21.62
      },
      {
        "label": "Doubles",
        "contests": 27,
        "actual": 9.5,
        "expected": 8.34
      }
    ],
    "netCi": 3.87,
    "spotlight": {
      "name": "Hunter Feil",
      "gain": 11.13,
      "detail": "Team’s leading CI gainer across 2 rated contests."
    },
    "travelMiles": 156
  },
  {
    "slug": "wild-turkey",
    "name": "Wild Turkey",
    "logo": "https://iwyssbrekhwkjnlagxzc.supabase.co/storage/v1/object/public/team-logos/teams/wild-turkey/logo.png",
    "primaryColor": "#006f71",
    "secondaryColor": "#f4f6f2",
    "headline": "Going the distance.",
    "story": "Wild Turkey logged the most estimated team travel in the first half. Tony Robbins delivered the league’s lowest-probability recorded upset, winning with a 9.2% pre-match CI win probability.",
    "uniquePlayers": 24,
    "matches": [
      {
        "round": 1,
        "points": 13.5,
        "matchId": "wild-turkey-vs-team-focus-7fafa1dc-4ee3-4e7f-85dc-4b5f866275f2",
        "opponent": "Cougar Country",
        "participants": 20,
        "opponentPoints": 22.5
      },
      {
        "round": 2,
        "points": 8.5,
        "matchId": "ninjas-vs-riptide-c598d247-4dee-4c01-b57d-d5ab4f1f10b3",
        "opponent": "Riptide",
        "participants": 17,
        "opponentPoints": 27
      },
      {
        "round": 3,
        "points": 13.5,
        "matchId": "wild-turkey-vs-beast-mode-fc304831-bb4f-4eb3-bd60-b171254f6b4c",
        "opponent": "Dark Knights",
        "participants": 20,
        "opponentPoints": 22.5
      }
    ],
    "formats": [
      {
        "label": "Singles",
        "contests": 52,
        "actual": 17,
        "expected": 19.01
      },
      {
        "label": "Doubles",
        "contests": 26,
        "actual": 7.5,
        "expected": 9.28
      }
    ],
    "netCi": -53.51,
    "spotlight": {
      "name": "Jamie Hensley",
      "gain": 8.16,
      "detail": "Team’s leading CI gainer across 5 rated contests."
    },
    "travelMiles": 296
  }
];

export const darkKnightsSnapshot = teamRewindSnapshots[0];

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

// Choose the more legible of dark and white text using WCAG relative luminance.
export function teamAccentForeground(hex: string) {
  const channels = hex.replace('#','').match(/.{2}/g)?.map(c => parseInt(c,16)/255) ?? [0,0,0];
  const linear = channels.map(c => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const luminance = .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
  return (1.05 / (luminance + .05)) >= ((luminance + .05) / .05) ? '#ffffff' : '#000000';
}
