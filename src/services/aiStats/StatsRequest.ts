// Shared API request contract; never accept raw SQL or arbitrary field names.
export const filtersByResource = {
  "seasons": [
    "id"
  ],
  "teams": [
    "id",
    "q"
  ],
  "players": [
    "id",
    "current_team_id",
    "q"
  ],
  "courses": [
    "id",
    "home_team_id",
    "q"
  ],
  "schedule": [
    "id",
    "season_id",
    "round_id",
    "home_team_id",
    "away_team_id",
    "course_id",
    "status"
  ],
  "results": [
    "match_id"
  ],
  "contests": [
    "id",
    "match_id",
    "format"
  ],
  "contest_players": [
    "contest_id",
    "player_id",
    "team_id",
    "side"
  ],
  "structural_points": [
    "match_id",
    "awarded_team_id",
    "category"
  ],
  "historical_matches": [
    "id",
    "season_id",
    "away_team_name",
    "home_team_name"
  ],
  "history": [
    "season_id",
    "historical_team_match_id",
    "player_id",
    "player_team_id",
    "opponent_team_id",
    "match_format",
    "partner_player_id"
  ],
  "ci_facts": [
    "match_id",
    "contest_id",
    "player_id",
    "team_id",
    "format"
  ],
  "historical_ci_facts": [
    "season_id",
    "historical_team_match_id",
    "contest_id",
    "player_id",
    "team_id",
    "format"
  ],
  "season_ci": [
    "season_id",
    "player_id"
  ],
  "season_rollovers": [
    "season_id",
    "player_id"
  ]
} as const;
export type Resource = keyof typeof filtersByResource | 'directory';
export type StatsRequest = {
  resource: Resource; filters: Record<string,string>; limit: number;
  offset: number; revision: string | null; download: boolean;
};
export function parseStatsRequest(parts: string[], params: URLSearchParams): StatsRequest {
  if (parts.length > 1) throw new Error('Unknown resource');
  const resource = (parts[0] ?? 'directory') as Resource;
  if (resource !== 'directory' && !Object.hasOwn(filtersByResource, resource)) throw new Error('Unknown resource');
  const allowed: readonly string[] = resource === 'directory' ? [] : filtersByResource[resource];
  const filters: Record<string,string> = {};
  let limit=100, offset=0, revision:string|null=null, download=false;
  const seen=new Set<string>();
  for (const [key,value] of params.entries()) {
    if (seen.has(key)) throw new Error('Duplicate parameter');
    seen.add(key);
    if (key==='limit' || key==='offset') {
      if (!/^\d{1,6}$/.test(value)) throw new Error('Invalid pagination');
      const n=Number(value);
      if (key==='limit') { if(n<1 || n>500) throw new Error('Invalid limit'); limit=n; }
      else { if(n>100000) throw new Error('Invalid offset'); offset=n; }
    } else if(key==='revision') {
      if(!/^[a-f0-9]{64}$/.test(value)) throw new Error('Invalid revision');
      revision=value;
    } else if(key==='download') {
      if(value!=='1') throw new Error('Invalid download');
      download=true;
    } else {
      if(!allowed.includes(key) || !value.trim() || [...value].length>120 || /[\u0000-\u001f\u007f]/.test(value)) throw new Error('Invalid filter');
      filters[key]=value;
    }
  }
  if(resource==='directory' && (seen.has('offset') || seen.has('limit') || download)) throw new Error('Invalid directory parameters');
  if(offset>0 && !revision) throw new Error('A revision is required for subsequent pages');
  return {resource,filters,limit,offset,revision,download};
}
