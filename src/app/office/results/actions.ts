'use server';

import {revalidatePath, updateTag} from 'next/cache';
import {invalidatePublishedResult,runResultSupplement} from '@/core/resultPublicationRefresh';
import {createServerPlayoffService} from '@/core/createServerPlayoffService';
import {createServerResultsService} from '@/core/createServerResultsService';
import {createServerScheduleService} from '@/core/createServerScheduleService';
import type {Course} from '@/domain/course/Course';
import {SupabaseCourseRepository} from '@/domain/course/SupabaseCourseRepository';
import type {LaunchPlayer} from '@/domain/launch/LaunchData';
import {SupabaseLaunchRepository} from '@/domain/launch/SupabaseLaunchRepository';
import type {
  MatchResult,
  MatchResultInput,
  ResultContest,
  ResultsServiceResult,
} from '@/domain/results/MatchResult';
import type {Match} from '@/domain/schedule/Match';
import type {Round} from '@/domain/schedule/Round';
import type {Schedule} from '@/domain/schedule/Schedule';
import {createAdminClient} from '@/lib/supabase/admin';
import {createClient} from '@/lib/supabase/server';
import type {Team} from '@/models/Team';
import {easternDate} from '@/services/weather/MatchWeather';
import {getDailyMatchWeather} from '@/services/weather/MatchWeatherServer';
import {saveFinalMatchdayWeather, type FinalMatchWeather} from '@/services/matches/FinalMatchdaySnapshot';
import {regeneratePulseRound} from '@/services/pulse/PulseLibraryService';

type ResultsWorkspace = {
  schedules: Schedule[];
  rounds: Round[];
  matches: Match[];
  results: MatchResult[];
  teams: Team[];
  courses: Course[];
  roundId: string;
  players: LaunchPlayer[];
};

type ResultsReadResult<T> =
  | {ok: true; data: T}
  | {ok: false; message: string};

export type ResultRosterPlayer = {
  id: string;
  name: string;
  teamId: string;
};

export type ResultStructuralCategory = 'NoShow' | 'WomenBonus' | 'Penalty' | 'Other';

export type ResultStructuralPointInput = {
  awardedTeamId: string;
  category: ResultStructuralCategory;
  points: number;
  note?: string;
};

export type ResultProcessingStatus = {
  ciProcessed: boolean;
  factCount: number;
  playerUpdateCount: number;
  processedAt: string | null;
};

export async function loadResultsWorkspace(
  preferredRoundId = '',
): Promise<ResultsReadResult<ResultsWorkspace>> {
  const access = await getCommissionerAccess();
  if (!access.ok) return access;

  try {
    const scheduleService = await createServerScheduleService();
    const resultsService = await createServerResultsService();
    const launchRepository = new SupabaseLaunchRepository(access.supabase);
    const [schedules, teams, courses, results, players] = await Promise.all([
      scheduleService.getSchedules(),
      scheduleService.getTeams(),
      scheduleService.getCourses(),
      resultsService.getResults(),
      launchRepository.getPlayers(),
    ]);
    const rounds = (await Promise.all(
      schedules.map((schedule) => scheduleService.getRounds(schedule.id)),
    )).flat().sort((left, right) =>
      (left.date ?? '').localeCompare(right.date ?? '') || left.number - right.number,
    );
    const roundId = preferredRoundId && rounds.some((round) => round.id === preferredRoundId)
      ? preferredRoundId
      : rounds[0]?.id ?? '';
    const matches = roundId ? await scheduleService.getMatches(roundId) : [];
    return {
      ok: true,
      data: {schedules, rounds, matches, results, teams, courses, roundId, players},
    };
  } catch {
    return {ok: false, message: 'Results data could not be loaded.'};
  }
}

export async function loadResultsRound(
  roundId: string,
): Promise<ResultsReadResult<Match[]>> {
  const normalizedRoundId = roundId.trim();
  if (!normalizedRoundId || normalizedRoundId.length > 200) {
    return {ok: false, message: 'A valid round is required.'};
  }

  const access = await getCommissionerAccess();
  if (!access.ok) return access;

  try {
    const scheduleService = await createServerScheduleService();
    return {ok: true, data: await scheduleService.getMatches(normalizedRoundId)};
  } catch {
    return {ok: false, message: 'Matches could not be loaded.'};
  }
}

export async function loadResultContests(
  matchId: string,
): Promise<ResultsReadResult<ResultContest[]>> {
  const normalizedMatchId = matchId.trim();
  if (!normalizedMatchId || normalizedMatchId.length > 200) {
    return {ok: false, message: 'A valid match is required.'};
  }

  const access = await getCommissionerAccess();
  if (!access.ok) return access;

  try {
    const resultsService = await createServerResultsService();
    return {ok: true, data: await resultsService.getContests(normalizedMatchId)};
  } catch {
    return {ok: false, message: 'Player contests could not be loaded.'};
  }
}

export async function loadResultRosterPlayers(
  matchId: string,
): Promise<ResultsReadResult<ResultRosterPlayer[]>> {
  const normalizedMatchId = matchId.trim();
  if (!normalizedMatchId || normalizedMatchId.length > 200) {
    return {ok: false, message: 'A valid match is required.'};
  }

  const access = await getCommissionerAccess();
  if (!access.ok) return access;

  try {
    const {data, error} = await (access.supabase as any)
      .from('launch_match_roster_snapshot_players')
      .select('team_id,player_id,player_name_snapshot')
      .eq('match_id', normalizedMatchId)
      .order('player_name_snapshot');
    if (error) throw error;

    return {
      ok: true,
      data: (data ?? []).map((row: {
        team_id: string;
        player_id: string;
        player_name_snapshot: string;
      }) => ({
        id: row.player_id,
        name: row.player_name_snapshot,
        teamId: row.team_id,
      })),
    };
  } catch {
    return {ok: false, message: 'Official match roster could not be loaded.'};
  }
}


// Explicit commissioner correction, never invoked automatically by the importer.
export async function confirmImportedRosterPlayer(
  matchId: string, teamId: string, playerId: string,
): Promise<ResultsReadResult<ResultRosterPlayer[]>> {
  if ([matchId, teamId, playerId].some(value => !value.trim() || value.length > 200)) {
    return {ok:false,message:'A valid match, team and player are required.'};
  }
  const access = await getCommissionerAccess();
  if (!access.ok) return access;
  if (process.env.VERCEL_ENV === 'preview') return {ok:false,message:'Read-only preview: roster correction is disabled.'};
  try {
    const resultsService = await createServerResultsService();
    const result = await resultsService.getResult(matchId);
    if (result?.status === 'Published') return {ok:false,message:'Reopen the published result before making roster corrections.'};
    const {data: player, error: playerError} = await (access.supabase as any)
      .from('launch_players').select('id,current_team_id,active').eq('id',playerId).maybeSingle();
    if (playerError || !player?.active || player.current_team_id !== teamId) {
      return {ok:false,message:'Select an active player on the scheduled team.'};
    }
    const roster = await loadResultRosterPlayers(matchId);
    if (!roster.ok) return roster;
    if (roster.data.some(p=>p.id===playerId && p.teamId!==teamId)) return {ok:false,message:'Player is already on the opposing official roster.'};
    if (!roster.data.some(p=>p.id===playerId && p.teamId===teamId)) {
      const {error} = await (access.supabase as any).rpc('commissioner_add_launch_match_roster_snapshot_player',{
        target_match_id:matchId,target_team_id:teamId,target_player_id:playerId,
      });
      if (error) return {ok:false,message:'Official roster correction failed: '+error.message};
    }
    const updated = await loadResultRosterPlayers(matchId);
    if (updated.ok) {
      revalidatePath('/office/results');
      revalidatePath('/matches/'+matchId);
    }
    return updated;
  } catch {
    return {ok:false,message:'Could not confirm the roster correction. Reload the match before retrying.'};
  }
}

export async function loadResultStructuralPoints(
  matchId: string,
): Promise<ResultsReadResult<ResultStructuralPointInput[]>> {
  const normalizedMatchId = matchId.trim();
  if (!normalizedMatchId || normalizedMatchId.length > 200) {
    return {ok: false, message: 'A valid match is required.'};
  }

  const access = await getCommissionerAccess();
  if (!access.ok) return access;

  try {
    const {data, error} = await (access.supabase as any)
      .from('launch_match_structural_points')
      .select('awarded_team_id,category,points,note')
      .eq('match_id', normalizedMatchId)
      .order('awarded_team_id')
      .order('category');
    if (error) throw error;

    return {
      ok: true,
      data: (data ?? []).map((row: {
        awarded_team_id: string;
        category: ResultStructuralCategory;
        points: number | string;
        note: string | null;
      }) => ({
        awardedTeamId: row.awarded_team_id,
        category: row.category,
        points: Number(row.points),
        note: row.note ?? undefined,
      })),
    };
  } catch {
    return {ok: false, message: 'Additional scoring adjustments could not be loaded.'};
  }
}

export async function loadResultProcessingStatus(
  matchId: string,
): Promise<ResultsReadResult<ResultProcessingStatus>> {
  const normalizedMatchId = matchId.trim();
  if (!normalizedMatchId || normalizedMatchId.length > 200) {
    return {ok: false, message: 'A valid match is required.'};
  }

  const access = await getCommissionerAccess();
  if (!access.ok) return access;

  try {
    const {data, error} = await (createAdminClient() as any)
      .from('clash_match_publications')
      .select('fact_count,player_update_count,published_at')
      .eq('match_id', normalizedMatchId)
      .maybeSingle();
    if (error) throw error;

    return {
      ok: true,
      data: {
        ciProcessed: Boolean(data),
        factCount: Number(data?.fact_count ?? 0),
        playerUpdateCount: Number(data?.player_update_count ?? 0),
        processedAt: data?.published_at ?? null,
      },
    };
  } catch {
    return {ok: false, message: 'Post-match processing status could not be loaded.'};
  }
}

export async function saveOfficeResult(
  action: 'draft' | 'publish' | 'reopen',
  matchId: string,
  seasonId: string,
  input: MatchResultInput,
  structuralPoints: ResultStructuralPointInput[] = [],
): Promise<ResultsServiceResult<MatchResult>> {
  const normalizedMatchId = matchId.trim();
  if (!normalizedMatchId || normalizedMatchId.length > 200) {
    return {ok: false, message: 'A valid match is required.'};
  }

  const access = await getCommissionerAccess();
  if (!access.ok) return access;

  if (process.env.VERCEL_ENV === 'preview') {
    return {ok: false, message: 'Read-only preview: save and finalization are disabled.'};
  }

  const resultsService = await createServerResultsService();

  try {
    let result: ResultsServiceResult<MatchResult>;

    if (action === 'reopen') {
      result = await resultsService.reopen(normalizedMatchId);
    } else {
      // Persist the editable payload first. Finalization operates only on the
      // persisted Draft so a CI failure can never leave a public partial result.
      result = await resultsService.saveDraft(normalizedMatchId, input);
      if (!result.ok) return result;

      const structuralSave = await replaceResultStructuralPoints(
        access.supabase,
        normalizedMatchId,
        structuralPoints,
      );
      if (!structuralSave.ok) return structuralSave;

      if (action === 'publish') {
        const {error} = await (access.supabase as any).rpc(
          'finalize_clash_match_result',
          {p_match_id: normalizedMatchId},
        );
        if (error) {
          return {
            ok: false,
            message: cleanFinalizationError(error.message),
          };
        }

        // The canonical transaction is committed now, even if a later read fails.
        revalidateResultSurfaces(normalizedMatchId);
        let published:MatchResult|undefined;
        try{published=await resultsService.getResult(normalizedMatchId);}catch{
          return {ok:false,message:'Result finalization succeeded, but confirmation could not be loaded. Refresh the Matchday before retrying.'};
        }
        if (!published || published.status !== 'Published') {
          return {ok: false, message: 'Finalization completed without a published result. Review the Matchday before retrying.'};
        }
        result = {ok: true, data: published};
      }
    }

    if (!result.ok) return result;

    if(action==='reopen')revalidateResultSurfaces(normalizedMatchId);
    if (action === 'publish') {
      await runResultSupplement('weather',()=>captureFinalMatchdayWeather(access.supabase, normalizedMatchId),logResultSupplement);
    }

    if (action === 'publish' || action === 'reopen') {
      // Supplemental facts never participate in the canonical result/CI transaction.
      // The library's Generate button safely retries a failed supplemental build.
      try {
        const {data: match} = await (access.supabase as any).from('launch_schedule_matches')
          .select('season_id,round_id').eq('id', normalizedMatchId).single();
        if (match) await regeneratePulseRound(access.supabase, match.season_id, match.round_id);
      } catch (pulseError) {
        console.error('Clash Pulse generation needs retry from the fact library.', pulseError);
      }
    }

    if (action !== 'draft' && seasonId.trim()) {
      await runResultSupplement('playoffs',async()=> (await createServerPlayoffService()).getBracket(seasonId.trim()),logResultSupplement);
    }
    // Drafts must not evict public caches. Refresh Office only.
    if(action==='draft'){
      try{revalidatePath('/office/results');}catch(error){logResultSupplement('office',error);}
    }else{
      // Supplemental published views may now contain new facts/weather.
      revalidateResultSurfaces(normalizedMatchId);
    }
    return result;
  } catch (error) {
    return {
      ok: false,
      message: cleanFinalizationError(error instanceof Error ? error.message : 'Result processing failed.'),
    };
  }
}

async function replaceResultStructuralPoints(
  supabase: Awaited<ReturnType<typeof createClient>>,
  matchId: string,
  points: ResultStructuralPointInput[],
): Promise<{ok: true} | {ok: false; message: string}> {
  const normalized = points.filter((point) =>
    point.awardedTeamId.trim()
    && Number.isFinite(point.points)
    && point.points > 0
    && Number.isInteger(point.points * 2)
    && ['NoShow', 'WomenBonus', 'Penalty', 'Other'].includes(point.category),
  );

  if (normalized.length !== points.length) {
    return {ok: false, message: 'Review the additional scoring adjustments before finalizing.'};
  }

  const {data: currentAdjustments, error: currentError} = await (supabase as any)
    .from('launch_match_structural_points')
    .select('awarded_team_id,category,points,note')
    .eq('match_id', matchId);
  if (currentError) {
    return {ok: false, message: 'Could not read existing scoring adjustments.'};
  }

  const current = (currentAdjustments ?? []) as Array<{
    awarded_team_id: string;
    category: string;
    points: number | string;
    note: string | null;
  }>;
  const unchanged = current.length === normalized.length
    && normalized.every((point) => current.some((row) =>
      row.awarded_team_id === point.awardedTeamId
      && row.category === point.category
      && Number(row.points) === point.points
      && (row.note ?? '') === (point.note?.trim() ?? '')
    ));

  // Avoid a DELETE when nothing changed. In particular, an empty draft has
  // no adjustment rows to remove.
  if (unchanged) return {ok: true};

  // An empty adjustment list on a new match is a no-op, not a deletion.
  // Retain deletion only when earlier draft adjustments actually exist.
  const {data: existing, error: readError} = await (supabase as any)
    .from('launch_match_structural_points')
    .select('id')
    .eq('match_id', matchId)
    .limit(1);
  if (readError) return {ok: false, message: 'Scoring adjustments could not be checked. Please contact a commissioner.'};
  if (!existing?.length && !normalized.length) return {ok: true};

  const {error: deleteError} = await (supabase as any)
    .from('launch_match_structural_points')
    .delete()
    .eq('match_id', matchId);
  if (deleteError) {
    return {ok: false, message: 'Existing scoring adjustments could not be replaced.'};
  }

  if (!normalized.length) return {ok: true};

  const {error: insertError} = await (supabase as any)
    .from('launch_match_structural_points')
    .insert(normalized.map((point) => ({
      match_id: matchId,
      awarded_team_id: point.awardedTeamId,
      category: point.category,
      points: point.points,
      note: point.note?.trim() || null,
      updated_at: new Date().toISOString(),
    })));
  if (insertError) {
    return {ok: false, message: 'Additional scoring adjustments could not be saved.'};
  }

  return {ok: true};
}

function cleanFinalizationError(message: string): string {
  const normalized = message.replace(/^.*?error:\s*/i, '').trim();
  if (normalized.includes('This Matchday has already updated Clash Index')) {
    return 'This Matchday has already updated Clash Index. Use the CI correction workflow instead of reopening it.';
  }
  return normalized || 'Match finalization failed.';
}

async function getCommissionerAccess() {
  const supabase = await createClient();
  const {data: {user}, error} = await supabase.auth.getUser();
  if (error || !user) {
    return {ok: false as const, message: 'Commissioner sign-in required.'};
  }

  const profile = await new SupabaseLaunchRepository(supabase).getProfileByUserId(user.id);
  if (profile?.role !== 'Commissioner' || profile.status !== 'Approved') {
    return {ok: false as const, message: 'Approved commissioner access is required.'};
  }

  return {ok: true as const, supabase};
}

function logResultSupplement(area:string,error:unknown){
  console.error('Published result follow-up needs review.',{area,errorClass:error instanceof Error?error.name:'UnknownError'});
}
function revalidateResultSurfaces(matchId:string){
  invalidatePublishedResult(matchId,{tag:updateTag,path:revalidatePath,onError:logResultSupplement});
}


async function captureFinalMatchdayWeather(
  supabase: Awaited<ReturnType<typeof createClient>>,
  matchId: string,
) {
  try {
    const scheduleService = await createServerScheduleService();
    const match = await scheduleService.getMatch(matchId);
    if (!match?.courseId || !match.date) return;

    const course = await new SupabaseCourseRepository(supabase).getById(match.courseId);
    if (!course?.city || !course.state) return;

    const forecast = await getDailyMatchWeather(course.city, course.state, match.date, easternDate());
    if (!forecast) return;

    const condition: FinalMatchWeather['condition'] = forecast.condition?.icon === 'storm'
      ? 'storm'
      : forecast.condition?.icon === 'rain'
        ? 'rain'
        : forecast.condition?.icon === 'sun'
          ? 'sun'
          : 'cloudy';

    await saveFinalMatchdayWeather(supabase, matchId, {
      temperature: forecast.high,
      condition,
      wind: forecast.wind,
      windDirection: forecast.windDirection,
    });
  } catch (error) {
    // Results are canonical even if supplemental weather capture is unavailable.
    console.error('Final Matchday weather snapshot failed.', {
      matchId,
      errorClass: error instanceof Error ? error.name : 'UnknownError',
    });
  }
}
