import type {ChallengeResult, RecordSummary, TeamFormatStatistics, TeamStatistics as SeasonStats} from '@/services/statistics/StatisticsTypes';
import {TeamStatistics} from '@/services/statistics/TeamStatistics';
import {calculateTeamFormatStatistics} from '@/services/statistics/StatisticsEngine';

export const PILOT_MATCH_ID = 'wild-turkey-vs-ninjas-52973c28-2c89-4ffa-a34d-cd1e048bf258';
export const PILOT_PUBLIC_SLUG = 'wild-turkey-at-hayneous-og-s-2026-r4';
export const PILOT_TEAMS = {away: 'wild-turkey', home: 'hayneous-og-s'} as const;
export const BRIEFING_COPY = {
  headline: 'A score to settle',
  story: 'The Turkeys are heading into the woods with a chance to change the story of this series. The OG’s won both previous meetings, but the margin narrowed from 15 points to four. With Castle Hayne providing the backdrop, the next chapter belongs to both teams.',
  watch: 'Can the Turkeys keep the series moving in the right direction, or will the OG’s defend their home turf?',
};

export type ArchivedMatch = {id: number; season_name: string; event_order: number; event_month: string; event_label: string; played_on: string | null; away_team_name: string; home_team_name: string; away_score: number | string; home_score: number | string};
export type BriefingMeeting = {id: string; label: string; awayScore: number; homeScore: number; venue: 'away' | 'home'};
export type BriefingSide = {
  matches: number; record: RecordSummary; pointsFor: number; pointsAgainst: number; pointsPercentage: number; pointDifferential: number;
  singles: RecordSummary; doubles: RecordSummary; roadOrHome: RecordSummary; venue: RecordSummary;
};
export type MatchBriefing = {away: BriefingSide; home: BriefingSide; meetings: BriefingMeeting[]; archiveRecord: RecordSummary; seasonLabel: string; snapshot?: string};

const normalize = (name: string) => name.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export const recordCount = (r: RecordSummary) => r.wins + r.losses + r.ties;
export const recordText = (r: RecordSummary) => recordCount(r) ? [r.wins,r.losses,...(r.ties?[r.ties]:[])].join('–') : '—';
export function scorePercentage(r: RecordSummary) { return recordCount(r) ? 100 * (r.wins + .5*r.ties)/recordCount(r) : null; }
export function seasonLabel(id: string) { const m = id.match(/(20\d{2})-(20\d{2})/); return m ? m[1]+'–'+m[2].slice(-2) : 'Current season'; }
export function archivedMeetings(rows: ArchivedMatch[], awayName: string, homeName: string): BriefingMeeting[] {
  const a = normalize(awayName), h = normalize(homeName);
  const seen = new Set<number>();
  return [...rows].sort((x,y)=>y.season_name.localeCompare(x.season_name)||y.event_order-x.event_order||y.id-x.id).flatMap(row=>{
    const first = normalize(row.away_team_name), second = normalize(row.home_team_name);
    if (!((first===a&&second===h)||(first===h&&second===a)) || seen.has(row.id)) return [];
    if (row.away_score == null || row.home_score == null || row.away_score === '' || row.home_score === '') return [];
    const as=Number(row.away_score), hs=Number(row.home_score);
    if (!Number.isFinite(as)||!Number.isFinite(hs)||as<0||hs<0) return [];
    seen.add(row.id);
    const season=seasonLabel(row.season_name);
    return [{id:String(row.id),label: [row.event_month || row.event_label,season].filter(Boolean).join(' · '),awayScore:first===a?as:hs,homeScore:first===a?hs:as,venue:first===a?'home' as const:'away' as const}];
  });
}
export function archiveRecord(meetings: BriefingMeeting[]): RecordSummary {
  return meetings.reduce<RecordSummary>((r,m)=>{ if(m.awayScore>m.homeScore)r.wins++;else if(m.awayScore<m.homeScore)r.losses++;else r.ties++;return r; }, {wins:0,losses:0,ties:0});
}
function sideSummary(stats: SeasonStats, formats: TeamFormatStatistics, location: 'away'|'home', venue: RecordSummary): BriefingSide {
  return {matches:stats.matchesPlayed,record:stats.record,pointsFor:stats.pointsFor,pointsAgainst:stats.pointsAgainst,pointsPercentage:stats.pointsPercentage,pointDifferential:stats.pointDifferential,singles:formats.singlesRecord,doubles:formats.doublesRecord,roadOrHome:location==='away'?stats.awayRecord:stats.homeRecord,venue};
}
export function buildBriefing(input: {awayId:string;homeId:string;awayName:string;homeName:string;seasonId:string;date:string;matchId:string;courseId:string;courseByMatch:Map<string,string>;results:ChallengeResult[];archive:ArchivedMatch[]}): MatchBriefing {
  const prior = input.results.filter(r=>r.status==='Published' && r.seasonId===input.seasonId && r.challengeId!==input.matchId && !!r.date && r.date<input.date);
  const statistics = new TeamStatistics();
  const atVenue = prior.filter(r=>input.courseByMatch.get(r.challengeId)===input.courseId);
  const away = sideSummary(statistics.calculate(input.awayId,input.seasonId,prior),calculateTeamFormatStatistics(input.awayId,input.seasonId,prior),'away',statistics.calculate(input.awayId,input.seasonId,atVenue).record);
  const home = sideSummary(statistics.calculate(input.homeId,input.seasonId,prior),calculateTeamFormatStatistics(input.homeId,input.seasonId,prior),'home',statistics.calculate(input.homeId,input.seasonId,atVenue).record);
  const meetings=archivedMeetings(input.archive,input.awayName,input.homeName);
  return {away,home,meetings,archiveRecord:archiveRecord(meetings),seasonLabel:seasonLabel(input.seasonId)};
}

// Only for the read-only design review, gated to non-production. Production
// aggregate results independently checked 2026-12-26, no player/roster data.
const r=(wins:number,losses:number,ties=0):RecordSummary=>({wins,losses,ties});
const meetings:BriefingMeeting[]=[
  {id:'2025-dec',label:'December · 2025–26',awayScore:16.5,homeScore:20.5,venue:'away'},
  {id:'2025-jan',label:'January · 2024–25',awayScore:10.5,homeScore:25.5,venue:'home'},
];
export const VERIFIED_PILOT:MatchBriefing = {
  seasonLabel:'2026–27',snapshot:'December 26, 2026',meetings,archiveRecord:archiveRecord(meetings),
  away:{matches:3,record:r(0,3),pointsFor:35.5,pointsAgainst:72,pointsPercentage:33,pointDifferential:-36.5,singles:r(15,33,4),doubles:r(7,18,1),roadOrHome:r(0,2),venue:r(0,0)},
  home:{matches:3,record:r(1,2),pointsFor:43,pointsAgainst:71.5,pointsPercentage:37.6,pointDifferential:-28.5,singles:r(18,29,6),doubles:r(9,17,1),roadOrHome:r(1,0),venue:r(1,0)},
};
