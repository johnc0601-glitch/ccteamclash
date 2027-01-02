import {notFound} from 'next/navigation';
import type {CSSProperties} from 'react';
import {Footer, SiteHeader} from '@/components/SiteHeader';
import {StableFinalResults} from '@/components/matches/FinalMatchdayV2';
import type {FinalMatchdayV2Snapshot} from '@/services/matches/FinalMatchdayCanary';
import type {PublishedUpsetMatch} from '@/services/matches/FinalMatchdayUpsets';
import styles from '@/app/matches/[id]/Matchday.module.css';

// Preview-only copy of the already published Round 4 public result.
// No production writes or rating operations; never render publicly on main.
const snapshot: FinalMatchdayV2Snapshot = {
  "date": "2027-01-02",
  "time": "09:00:00",
  "course": {
    "id": "northeast-creek-park",
    "name": "Northeast Creek Park",
    "mapUrl": "https://www.google.com/maps/search/?api=1&query=910+Corbin+St+Jacksonville+NC+28546"
  },
  "matchId": "scorecard-preview-r4",
  "awayTeam": {
    "id": "beast-mode",
    "logo": "https://iwyssbrekhwkjnlagxzc.supabase.co/storage/v1/object/public/team-logos/teams/beast-mode/logo.svg",
    "name": "Beast Mode",
    "shortName": "BM",
    "primaryColor": "#25820c",
    "secondaryColor": "#ffde05"
  },
  "homeTeam": {
    "id": "ninjas",
    "logo": "/team-logos/ninjas.jpg",
    "name": "Ninjas",
    "shortName": "NIN",
    "primaryColor": "#bf9222",
    "secondaryColor": "#000000"
  },
  "awayScore": 21.5,
  "homeScore": 14.5,
  "roundNumber": 4,
  "weather": {
    "wind": 6,
    "condition": "sun",
    "temperature": 54,
    "windDirection": "NW"
  },
  "publishedAt": "2027-01-02 20:29:51.109386+00",
  "adjustments": [],
  "contests": [
    {
      "id": "preview-singles-1",
      "format": "Singles",
      "position": 1,
      "awayOutcome": "W",
      "homeOutcome": "L",
      "awayPlayers": [
        {
          "id": "preview-luke-hahn",
          "name": "Luke Hahn",
          "gender": "Male"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-clif-smith",
          "name": "Clif Smith",
          "gender": "Male"
        }
      ],
      "card": 1,
      "resultText": "2&1",
      "startingHole": "1"
    },
    {
      "id": "preview-singles-2",
      "format": "Singles",
      "position": 2,
      "awayOutcome": "T",
      "homeOutcome": "T",
      "awayPlayers": [
        {
          "id": "preview-alex-stanley",
          "name": "Alex Stanley",
          "gender": "Male"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-michael-cowan",
          "name": "Michael Cowan",
          "gender": "Male"
        }
      ],
      "card": 1,
      "resultText": "PUSH",
      "startingHole": "1"
    },
    {
      "id": "preview-singles-3",
      "format": "Singles",
      "position": 3,
      "awayOutcome": "W",
      "homeOutcome": "L",
      "awayPlayers": [
        {
          "id": "preview-jacob-bedingfield",
          "name": "Jacob bedingfield",
          "gender": "Male"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-randal-vaughan",
          "name": "Randal Vaughan",
          "gender": "Male"
        }
      ],
      "card": 2,
      "resultText": "3UP",
      "startingHole": "2"
    },
    {
      "id": "preview-singles-4",
      "format": "Singles",
      "position": 4,
      "awayOutcome": "L",
      "homeOutcome": "W",
      "awayPlayers": [
        {
          "id": "preview-david-harding",
          "name": "David Harding",
          "gender": "Male"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-mac-givens",
          "name": "Mac Givens",
          "gender": "Male"
        }
      ],
      "card": 2,
      "resultText": "4&3",
      "startingHole": "2"
    },
    {
      "id": "preview-singles-5",
      "format": "Singles",
      "position": 5,
      "awayOutcome": "L",
      "homeOutcome": "W",
      "awayPlayers": [
        {
          "id": "preview-lani-evans",
          "name": "Lani Evans",
          "gender": "Female"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-nadya-givens",
          "name": "Nadya Givens",
          "gender": "Female"
        }
      ],
      "card": 3,
      "resultText": "2&1",
      "startingHole": "18"
    },
    {
      "id": "preview-singles-6",
      "format": "Singles",
      "position": 6,
      "awayOutcome": "W",
      "homeOutcome": "L",
      "awayPlayers": [
        {
          "id": "preview-misti-lee",
          "name": "Misti Lee",
          "gender": "Female"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-nicole-pierre",
          "name": "Nicole Pierre",
          "gender": "Female"
        }
      ],
      "card": 4,
      "resultText": "5&3",
      "startingHole": "18"
    },
    {
      "id": "preview-singles-7",
      "format": "Singles",
      "position": 7,
      "awayOutcome": "W",
      "homeOutcome": "L",
      "awayPlayers": [
        {
          "id": "preview-christopher-king-jr",
          "name": "Christopher King Jr",
          "gender": "Male"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-andrew-wilson",
          "name": "Andrew Wilson",
          "gender": "Male"
        }
      ],
      "card": 5,
      "resultText": "2&1",
      "startingHole": "5"
    },
    {
      "id": "preview-singles-8",
      "format": "Singles",
      "position": 8,
      "awayOutcome": "L",
      "homeOutcome": "W",
      "awayPlayers": [
        {
          "id": "preview-ryan-frusti",
          "name": "Ryan Frusti",
          "gender": "Male"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-bruce-baginski",
          "name": "Bruce Baginski",
          "gender": "Male"
        }
      ],
      "card": 5,
      "resultText": "2&1",
      "startingHole": "5"
    },
    {
      "id": "preview-singles-9",
      "format": "Singles",
      "position": 9,
      "awayOutcome": "W",
      "homeOutcome": "L",
      "awayPlayers": [
        {
          "id": "preview-carson-ham",
          "name": "Carson Ham",
          "gender": "Male"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-marcus-kinsman",
          "name": "Marcus Kinsman",
          "gender": "Male"
        }
      ],
      "card": 6,
      "resultText": "4&3",
      "startingHole": "7"
    },
    {
      "id": "preview-singles-10",
      "format": "Singles",
      "position": 10,
      "awayOutcome": "L",
      "homeOutcome": "W",
      "awayPlayers": [
        {
          "id": "preview-michael-matthews",
          "name": "Michael Matthews",
          "gender": "Male"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-steven-mccarty",
          "name": "Steven McCarty",
          "gender": "Male"
        }
      ],
      "card": 6,
      "resultText": "4&3",
      "startingHole": "7"
    },
    {
      "id": "preview-singles-11",
      "format": "Singles",
      "position": 11,
      "awayOutcome": "W",
      "homeOutcome": "L",
      "awayPlayers": [
        {
          "id": "preview-jason-collet",
          "name": "Jason Collet",
          "gender": "Male"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-jason-russo",
          "name": "Jason Russo",
          "gender": "Male"
        }
      ],
      "card": 7,
      "resultText": "1UP",
      "startingHole": "6"
    },
    {
      "id": "preview-singles-12",
      "format": "Singles",
      "position": 12,
      "awayOutcome": "W",
      "homeOutcome": "L",
      "awayPlayers": [
        {
          "id": "preview-jason-helms",
          "name": "Jason Helms",
          "gender": "Male"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-kevin-gaskins",
          "name": "Kevin Gaskins",
          "gender": "Male"
        }
      ],
      "card": 7,
      "resultText": "5UP",
      "startingHole": "6"
    },
    {
      "id": "preview-singles-13",
      "format": "Singles",
      "position": 13,
      "awayOutcome": "L",
      "homeOutcome": "W",
      "awayPlayers": [
        {
          "id": "preview-erik-anderson",
          "name": "Erik Anderson",
          "gender": "Male"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-william-hill",
          "name": "William Hill",
          "gender": "Male"
        }
      ],
      "card": 8,
      "resultText": "5&4",
      "startingHole": "11"
    },
    {
      "id": "preview-singles-14",
      "format": "Singles",
      "position": 14,
      "awayOutcome": "W",
      "homeOutcome": "L",
      "awayPlayers": [
        {
          "id": "preview-brooks-mcgill",
          "name": "Brooks McGill",
          "gender": "Male"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-david-marunowski",
          "name": "David Marunowski",
          "gender": "Male"
        }
      ],
      "card": 9,
      "resultText": "4&3",
      "startingHole": "15"
    },
    {
      "id": "preview-singles-15",
      "format": "Singles",
      "position": 15,
      "awayOutcome": "W",
      "homeOutcome": "L",
      "awayPlayers": [
        {
          "id": "preview-sarah-manno",
          "name": "Sarah Manno",
          "gender": "Female"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-brianna-kinsman",
          "name": "Brianna Kinsman",
          "gender": "Female"
        }
      ],
      "card": 9,
      "resultText": "1UP",
      "startingHole": "15"
    },
    {
      "id": "preview-singles-16",
      "format": "Singles",
      "position": 16,
      "awayOutcome": "L",
      "homeOutcome": "W",
      "awayPlayers": [
        {
          "id": "preview-ben-grubbs",
          "name": "Ben Grubbs",
          "gender": "Male"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-j-baus",
          "name": "J Baus",
          "gender": "Male"
        }
      ],
      "card": 10,
      "resultText": "3&2",
      "startingHole": "3"
    },
    {
      "id": "preview-singles-17",
      "format": "Singles",
      "position": 17,
      "awayOutcome": "L",
      "homeOutcome": "W",
      "awayPlayers": [
        {
          "id": "preview-hastin-mcgill",
          "name": "Hastin McGill",
          "gender": "Male"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-jeremy-lewis",
          "name": "Jeremy Lewis",
          "gender": "Male"
        }
      ],
      "card": 11,
      "resultText": "1UP",
      "startingHole": "9"
    },
    {
      "id": "preview-singles-18",
      "format": "Singles",
      "position": 18,
      "awayOutcome": "L",
      "homeOutcome": "W",
      "awayPlayers": [
        {
          "id": "preview-jon-karwacki",
          "name": "Jon Karwacki",
          "gender": "Male"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-mitchell-morgan",
          "name": "Mitchell Morgan",
          "gender": "Male"
        }
      ],
      "card": 12,
      "resultText": "4&3",
      "startingHole": "13"
    },
    {
      "id": "preview-doubles-1",
      "format": "Doubles",
      "position": 1,
      "awayOutcome": "L",
      "homeOutcome": "W",
      "awayPlayers": [
        {
          "id": "preview-erik-anderson",
          "name": "Erik Anderson",
          "gender": "Male"
        },
        {
          "id": "preview-jacob-bedingfield",
          "name": "Jacob bedingfield",
          "gender": "Male"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-michael-cowan",
          "name": "Michael Cowan",
          "gender": "Male"
        },
        {
          "id": "preview-randal-vaughan",
          "name": "Randal Vaughan",
          "gender": "Male"
        }
      ],
      "card": 1,
      "resultText": "2HPO",
      "awayStrokes": 52,
      "homeStrokes": 52,
      "startingHole": "7"
    },
    {
      "id": "preview-doubles-2",
      "format": "Doubles",
      "position": 2,
      "awayOutcome": "W",
      "homeOutcome": "L",
      "awayPlayers": [
        {
          "id": "preview-derek-lewis",
          "name": "DEREK LEWIS",
          "gender": "Male"
        },
        {
          "id": "preview-michael-matthews",
          "name": "Michael Matthews",
          "gender": "Male"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-eric-pierre",
          "name": "Eric Pierre",
          "gender": "Male"
        },
        {
          "id": "preview-ernie-raymond",
          "name": "Ernie Raymond",
          "gender": "Male"
        }
      ],
      "card": 2,
      "resultText": "by 4",
      "awayStrokes": 58,
      "homeStrokes": 62,
      "startingHole": "15"
    },
    {
      "id": "preview-doubles-3",
      "format": "Doubles",
      "position": 3,
      "awayOutcome": "W",
      "homeOutcome": "L",
      "awayPlayers": [
        {
          "id": "preview-jason-collet",
          "name": "Jason Collet",
          "gender": "Male"
        },
        {
          "id": "preview-luke-hahn",
          "name": "Luke Hahn",
          "gender": "Male"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-mitchell-morgan",
          "name": "Mitchell Morgan",
          "gender": "Male"
        },
        {
          "id": "preview-russell-chastain",
          "name": "Russell Chastain",
          "gender": "Male"
        }
      ],
      "card": 3,
      "resultText": "by 8",
      "awayStrokes": 49,
      "homeStrokes": 57,
      "startingHole": "9"
    },
    {
      "id": "preview-doubles-4",
      "format": "Doubles",
      "position": 4,
      "awayOutcome": "L",
      "homeOutcome": "W",
      "awayPlayers": [
        {
          "id": "preview-christopher-king-jr",
          "name": "Christopher King Jr",
          "gender": "Male"
        },
        {
          "id": "preview-nick-king",
          "name": "Nick King",
          "gender": "Male"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-andrew-wilson",
          "name": "Andrew Wilson",
          "gender": "Male"
        },
        {
          "id": "preview-william-hill",
          "name": "William Hill",
          "gender": "Male"
        }
      ],
      "card": 4,
      "resultText": "by 7",
      "awayStrokes": 57,
      "homeStrokes": 50,
      "startingHole": "5"
    },
    {
      "id": "preview-doubles-5",
      "format": "Doubles",
      "position": 5,
      "awayOutcome": "W",
      "homeOutcome": "L",
      "awayPlayers": [
        {
          "id": "preview-alex-stanley",
          "name": "Alex Stanley",
          "gender": "Male"
        },
        {
          "id": "preview-ben-grubbs",
          "name": "Ben Grubbs",
          "gender": "Male"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-albert-ducharme",
          "name": "Albert Ducharme",
          "gender": "Male"
        },
        {
          "id": "preview-steven-mccarty",
          "name": "Steven McCarty",
          "gender": "Male"
        }
      ],
      "card": 5,
      "resultText": "by 4",
      "awayStrokes": 48,
      "homeStrokes": 52,
      "startingHole": "1"
    },
    {
      "id": "preview-doubles-6",
      "format": "Doubles",
      "position": 6,
      "awayOutcome": "W",
      "homeOutcome": "L",
      "awayPlayers": [
        {
          "id": "preview-carson-ham",
          "name": "Carson Ham",
          "gender": "Male"
        },
        {
          "id": "preview-jason-helms",
          "name": "Jason Helms",
          "gender": "Male"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-kevin-gaskins",
          "name": "Kevin Gaskins",
          "gender": "Male"
        },
        {
          "id": "preview-patrick-kimbrell",
          "name": "Patrick kimbrell",
          "gender": "Male"
        }
      ],
      "card": 6,
      "resultText": "by 4",
      "awayStrokes": 49,
      "homeStrokes": 53,
      "startingHole": "13"
    },
    {
      "id": "preview-doubles-7",
      "format": "Doubles",
      "position": 7,
      "awayOutcome": "L",
      "homeOutcome": "W",
      "awayPlayers": [
        {
          "id": "preview-david-harding",
          "name": "David Harding",
          "gender": "Male"
        },
        {
          "id": "preview-hastin-mcgill",
          "name": "Hastin McGill",
          "gender": "Male"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-j-baus",
          "name": "J Baus",
          "gender": "Male"
        },
        {
          "id": "preview-marcus-kinsman",
          "name": "Marcus Kinsman",
          "gender": "Male"
        }
      ],
      "card": 7,
      "resultText": "by 6",
      "awayStrokes": 54,
      "homeStrokes": 48,
      "startingHole": "11"
    },
    {
      "id": "preview-doubles-8",
      "format": "Doubles",
      "position": 8,
      "awayOutcome": "W",
      "homeOutcome": "L",
      "awayPlayers": [
        {
          "id": "preview-lani-evans",
          "name": "Lani Evans",
          "gender": "Female"
        },
        {
          "id": "preview-misti-lee",
          "name": "Misti Lee",
          "gender": "Female"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-brianna-kinsman",
          "name": "Brianna Kinsman",
          "gender": "Female"
        },
        {
          "id": "preview-jackie-alcott",
          "name": "Jackie Alcott",
          "gender": "Female"
        }
      ],
      "card": 8,
      "resultText": "by 4",
      "awayStrokes": 53,
      "homeStrokes": 57,
      "startingHole": "18"
    },
    {
      "id": "preview-doubles-9",
      "format": "Doubles",
      "position": 9,
      "awayOutcome": "W",
      "homeOutcome": "L",
      "awayPlayers": [
        {
          "id": "preview-brooks-mcgill",
          "name": "Brooks McGill",
          "gender": "Male"
        },
        {
          "id": "preview-sarah-manno",
          "name": "Sarah Manno",
          "gender": "Female"
        }
      ],
      "homePlayers": [
        {
          "id": "preview-mac-givens",
          "name": "Mac Givens",
          "gender": "Male"
        },
        {
          "id": "preview-nadya-givens",
          "name": "Nadya Givens",
          "gender": "Female"
        }
      ],
      "card": 9,
      "resultText": "by 2",
      "awayStrokes": 49,
      "homeStrokes": 51,
      "startingHole": "3"
    }
  ]
};
const publishedUpsets: PublishedUpsetMatch[] = [
  {
    "matchId": "scorecard-preview-r4",
    "date": "2027-01-02",
    "homeTeamName": "Ninjas",
    "awayTeamName": "Beast Mode",
    "contests": [
      {
        "format": "Singles",
        "winner": "Away",
        "position": 7,
        "awayPlayers": [
          "Christopher King Jr"
        ],
        "homePlayers": [
          "Andrew Wilson"
        ],
        "winningProbability": 0.05619373131695818
      },
      {
        "format": "Singles",
        "winner": "Home",
        "position": 10,
        "awayPlayers": [
          "Michael Matthews"
        ],
        "homePlayers": [
          "Steven McCarty"
        ],
        "winningProbability": 0.378856598434685
      },
      {
        "format": "Singles",
        "winner": "Away",
        "position": 15,
        "awayPlayers": [
          "Sarah Manno"
        ],
        "homePlayers": [
          "Brianna Kinsman"
        ],
        "winningProbability": 0.0753862299686996
      },
      {
        "format": "Singles",
        "winner": "Home",
        "position": 16,
        "awayPlayers": [
          "Ben Grubbs"
        ],
        "homePlayers": [
          "J Baus"
        ],
        "winningProbability": 0.3925597803167808
      },
      {
        "format": "Singles",
        "winner": "Home",
        "position": 17,
        "awayPlayers": [
          "Hastin McGill"
        ],
        "homePlayers": [
          "Jeremy Lewis"
        ],
        "winningProbability": 0.4252066459096851
      },
      {
        "format": "Singles",
        "winner": "Home",
        "position": 18,
        "awayPlayers": [
          "Jon Karwacki"
        ],
        "homePlayers": [
          "Mitchell Morgan"
        ],
        "winningProbability": 0.4895219787806946
      },
      {
        "format": "Doubles",
        "winner": "Home",
        "position": 1,
        "awayPlayers": [
          "Erik Anderson",
          "Jacob bedingfield"
        ],
        "homePlayers": [
          "Michael Cowan",
          "Randal Vaughan"
        ],
        "winningProbability": 0.22881106418818176
      },
      {
        "format": "Doubles",
        "winner": "Away",
        "position": 9,
        "awayPlayers": [
          "Brooks McGill",
          "Sarah Manno"
        ],
        "homePlayers": [
          "Mac Givens",
          "Nadya Givens"
        ],
        "winningProbability": 0.38932714633208715
      }
    ]
  }
];
export const dynamic = 'force-dynamic';
export default function ScorecardPreview() {
  if (process.env.NODE_ENV === 'production' && process.env.VERCEL_ENV !== 'preview') notFound();
  const colors = {'--match-away': snapshot.awayTeam.primaryColor, '--match-home': snapshot.homeTeam.primaryColor} as CSSProperties;
  return <><SiteHeader/><main className={styles.page} style={colors} data-matchday-root data-stable-matchday>
    <div className={`shell ${styles.content}`}>
      <div style={{display:'grid',gap:5,padding:'12px 4px'}}>
        <small style={{color:'var(--cc-muted)'}}>Read-only design preview · Round 4</small>
        <h1 style={{margin:0,fontSize:'clamp(19px,5vw,28px)'}}>Beast Mode at Ninjas</h1>
        <strong style={{fontSize:22,fontVariantNumeric:'tabular-nums'}}>21.5 – 14.5 <small style={{fontSize:12,color:'var(--cc-muted)'}}>FINAL</small></strong>
      </div>
      <StableFinalResults snapshot={snapshot} publishedUpsets={publishedUpsets} sourceHref="https://tcwhiteboard.com/l/cctc/matches/te4eqkfa6p6n35n4un5kxqvj/live"/>
    </div>
  </main><Footer/></>;
}
