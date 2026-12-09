import {filtersByResource} from './StatsRequest';

export const guideVersion=1;
export const resourceDescriptions:Record<keyof typeof filtersByResource,string>={
  seasons:'Published season identities, dates and archive status.',
  teams:'Team identities and active status; not a season membership list.',
  players:'Public-facing player identities, current team and rating snapshot. Current team and rating do not describe prior seasons.',
  courses:'Course identities, city, state and current home team.',
  schedule:'Published rounds and scheduled team matches; includes postponed and unplayed fixtures.',
  results:'Official published team scores. The presence of this record indicates a published result.',
  contests:'One row per recorded current-season singles or doubles contest.',
  contest_players:'One row per recorded contest participant or slot; links players to contests and sides.',
  structural_points:'Published additional team scoring adjustments, separate from played contest outcomes.',
  historical_matches:'Historical team results; use these rows for historic team wins and totals.',
  history:'Historical player-perspective matchup records, including partners, opponents and outcome.',
  ci_facts:'Current published per-player contest rating changes and expectations.',
  historical_ci_facts:'Historical per-player rating calculations and algorithm versions.',
  season_ci:'Archived season-end rating records.',
  season_rollovers:'Season starting rating inputs and rule versions.',
};
export const analysisNotes=[
  {title:'Player disclosure and coverage',text:'Only individually reviewed players with recorded competitive participation are eligible for disclosure. A contest or historical matchup involving a withheld or unidentified player may be absent. Individual records and rating movement may therefore be incomplete; do not assume missing records indicate no participation or reconstruct withheld identities. Published team match totals remain authoritative.'},
  {title:'Published results only',text:'Join schedule.id to results.match_id. A scheduled or postponed match without a result is not a win, loss, or tie. Use the official published totals for team results.'},
  {title:'Singles and doubles',text:'For current team-level statistics, count each contests.id once. Join contest_players.contest_id to contests.id for individual performance and partnerships. Historical history is per player, not per contest; a doubles result can appear for multiple players. Use historical_matches for team totals.'},
  {title:'Participation and penalty points',text:'Structural points are separate from played outcomes and already reflected in official published totals. Do not add them a second time or classify them as played wins. WomenBonus and NoShow are stored category names; Other does not establish a specific reason.'},
  {title:'Clash Index (CI)',text:'CI is a match-play rating, distinct from the PDGA rating. Use ci_delta and algorithm_version for rating movement. Starting CI can change between seasons; use season_rollovers.starting_ci and archived season_ci.rating. Expected points are predictions, not scored points.'},
  {title:'Home, away and neutral',text:'Use the published schedule for current sides. Historical side comparisons require history.home_away_validated=true. Preserve neutral or unknown venues rather than inventing a home advantage.'},
  {title:'Joins and revisions',text:'Use stable IDs rather than names when available. Historical team match IDs are not current match IDs. Retain the same revision across all pages and resources; if it changes, restart. generated_at is the snapshot generation time, not each record’s update time.'},
  {title:'Rules and coverage',text:'Check the official charter and CI explanation. The present charter is not necessarily the rule set used in earlier seasons. Missing historical records, special adjustments and unrecorded outcomes must not be inferred. Report the date range, sample size and any missing data.'},
];
export const exampleQuestions=[
  'Which players have gained the most CI this season? Separate singles and doubles.',
  'Which doubles partnerships have the best record, with at least three recorded matches?',
  'Compare home and away team performance, excluding neutral and unvalidated historical venues.',
  'Who has produced the biggest upsets based on pre-match expectations?',
  'Create your own team power rankings using published match results and explain your formula.',
  'Compare the current season with previous seasons and identify meaningful trends.',
];
export const researchPrompt='Use the official CCTeamClash Stats Gateway. Discover available resources first, then retrieve the relevant published records. Keep the same dataset revision throughout. Explain your calculation, include sample size and season, distinguish played results from structural points, and cite https://ccteamclash.com/stats/ai and the source resources. If data is missing, say so instead of estimating.';
export const statsGuide={
  guide_version:guideVersion,
  api_base:'https://ccteamclash.com/api/stats/v1',
  mcp_url:'https://ccteamclash.com/mcp',
  rules_url:'https://ccteamclash.com/rules',
  ci_url:'https://ccteamclash.com/clash-index',
  resources:Object.fromEntries(Object.entries(filtersByResource).map(([key,filters])=>[key,{description:resourceDescriptions[key as keyof typeof filtersByResource],filters}])),
  analysis_notes:analysisNotes,
  examples:exampleQuestions,
  research_prompt:researchPrompt,
};
