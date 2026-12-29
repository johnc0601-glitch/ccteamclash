import type {SupabaseClient} from '@supabase/supabase-js';
import type {Database} from '@/lib/supabase/database';
import {readAllPages,readIdBatches} from './readAllPages';
import type {StatisticsRepository} from '@/services/statistics/StatisticsRepository';
import type {
  ChallengeResult,
  PlayerResult,
  PlayerResultOutcome,
} from '@/services/statistics/StatisticsTypes';

type Client = SupabaseClient<Database>;
type ClashRatingFact = {
  contest_id: string;
  match_id: string;
  player_id: string;
  ci_delta: number;
};

export class SupabaseStatisticsRepository implements StatisticsRepository {
  constructor(private readonly supabase: Client) {}

  async getPublishedChallengeResults(options: {
    matchIds?: readonly string[];
    includeRatingFacts?: boolean;
  } = {}): Promise<ChallengeResult[]> {
    const readPublishedResults = (ids?: string[]) => readAllPages((from,to) => {
      let query = this.supabase.from('launch_match_results')
        .select('match_id,home_score,away_score,published_at').eq('status','Published');
      if (ids) query = query.in('match_id', ids);
      return query.order('match_id').range(from,to);
    });
    const results = options.matchIds
      ? await readIdBatches(options.matchIds, ids => readPublishedResults(ids))
      : await readPublishedResults();
    if (!results.length) return [];

    const matchIds = results.map(result=>result.match_id);
    const ratingClient = this.supabase as unknown as SupabaseClient;
    const [matches,contests,ratingFactsData]=await Promise.all([
      readIdBatches(matchIds,ids=>readAllPages((from,to)=>this.supabase
        .from('launch_schedule_matches')
        .select('id,season_id,date,home_team_id,away_team_id')
        .in('id',ids).order('id').range(from,to))),
      readIdBatches(matchIds,ids=>readAllPages((from,to)=>this.supabase
        .from('launch_result_contests')
        .select('id,match_id,format,home_outcome,away_outcome,home_score,away_score')
        .in('match_id',ids).order('id').range(from,to))),
      options.includeRatingFacts === false ? Promise.resolve([]) :
        readIdBatches(matchIds,ids=>readAllPages((from,to)=>ratingClient
          .from('clash_contest_rating_facts')
          .select('contest_id,match_id,player_id,ci_delta')
          .in('match_id',ids).order('contest_id').order('player_id').range(from,to))),
    ]);
    const ratingFacts=ratingFactsData as ClashRatingFact[];
    const ciDeltaByContestPlayer=new Map(ratingFacts.map(fact=>[`${fact.contest_id}:${fact.player_id}`,fact.ci_delta]));
    const players=await readIdBatches(contests.map(c=>c.id),ids=>readAllPages((from,to)=>this.supabase
      .from('launch_result_contest_players')
      .select('contest_id,player_id,player_name,team_id,side,slot')
      .in('contest_id',ids).order('contest_id').order('side').order('slot').range(from,to)));

    const matchesById = new Map(matches.map((match) => [match.id, match]));
    const contestsByMatchId = new Map<string, typeof contests>();
    for (const contest of contests) {
      const matchContests = contestsByMatchId.get(contest.match_id) ?? [];
      matchContests.push(contest);
      contestsByMatchId.set(contest.match_id, matchContests);
    }
    const playersByContestId = new Map<string, typeof players>();
    for (const player of players) {
      const contestPlayers = playersByContestId.get(player.contest_id) ?? [];
      contestPlayers.push(player);
      playersByContestId.set(player.contest_id, contestPlayers);
    }

    return results.flatMap((result): ChallengeResult[] => {
      const match = matchesById.get(result.match_id);
      if (!match?.home_team_id || !match.away_team_id
        || result.home_score === null || result.away_score === null || !result.published_at) return [];
      const matchContests = contestsByMatchId.get(result.match_id) ?? [];
      return [{
        id: `${result.match_id}-result`,
        seasonId: match.season_id,
        challengeId: result.match_id,
        date: match.date ?? '',
        homeTeamId: match.home_team_id,
        awayTeamId: match.away_team_id,
        homeScore: result.home_score,
        awayScore: result.away_score,
        status: 'Published',
        publishedAt: result.published_at,
        playerResults: matchContests.flatMap((contest) => (playersByContestId.get(contest.id) ?? [])
          .map((player): PlayerResult => {
            const home = player.side === 'Home';
            const outcome = toOutcome(home ? contest.home_outcome : contest.away_outcome);
            const ciDelta = ciDeltaByContestPlayer.get(`${contest.id}:${player.player_id}`);
            return {
              id: `${contest.id}:${player.side}:${player.slot}`,
              contestId: contest.id,
              playerId: player.player_id,
              playerName: player.player_name,
              teamId: player.team_id,
              format: contest.format as PlayerResult['format'],
              outcome,
              pointsEarned: pointsEarned(contest.format, outcome),
              ...(ciDelta === undefined ? {} : {ciDelta}),
              ...(contest.format === 'Singles'
                ? {score: home ? contest.home_score ?? undefined : contest.away_score ?? undefined}
                : {}),
            };
          })),
      }];
    });
  }
}

function toOutcome(value: string): PlayerResultOutcome {
  return value === 'W' ? 'Win' : value === 'L' ? 'Loss' : 'Tie';
}

function pointsEarned(format: string, outcome: PlayerResultOutcome): number {
  if (outcome === 'Loss') return 0;
  const winPoints = format === 'Doubles' ? 2 : 1;
  return outcome === 'Win' ? winPoints : winPoints / 2;
}
