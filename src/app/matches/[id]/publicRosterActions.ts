'use server';

import type {AttendanceMatch, TeamAttendanceMember} from '@/domain/match-roster/MatchAttendance';
import {isMatchAttendanceOpen} from '@/domain/match-roster/MatchRosterLock';
import {SeasonAwareMatchRosterRepository} from '@/domain/match-roster/SeasonAwareMatchRosterRepository';
import {createClient} from '@/lib/supabase/server';
import {loadMatchAttendanceSummary} from '@/services/matches/MatchdayPreparationStore';
import {
  orderPublicAvailability,
  PUBLIC_AVAILABILITY_PREVIEW_COUNT,
} from '@/services/matches/PublicAvailability';

export type LazyRosterPlayer = {
  id: string;
  name: string;
  gender: 'Male' | 'Female' | 'Unknown';
  pdgaRating: number | null;
  clashIndex: number | null;
  clashIndexProvisional: boolean;
};

export type LazyRosterResult =
  | {ok: true; players: LazyRosterPlayer[]}
  | {ok: false; message: string};

export type LazyAvailabilityResult =
  | {ok: true; players: TeamAttendanceMember[]}
  | {ok: false; message: string};

const PREVIEW_COUNT = 5;
const MAX_RETURNED_PLAYERS = 60;

export async function loadActiveRosterRemainder(matchId: string, teamId: string): Promise<LazyRosterResult> {
  const cleanMatchId = cleanId(matchId);
  const cleanTeamId = cleanId(teamId);
  if (!cleanMatchId || !cleanTeamId) return {ok: false, message: 'Roster could not be loaded.'};

  try {
    const supabase = await createClient();
    const {data: match, error: matchError} = await supabase
      .from('launch_schedule_matches')
      .select('season_id,home_team_id,away_team_id')
      .eq('id', cleanMatchId)
      .maybeSingle();

    if (matchError) throw matchError;
    if (!match || (match.home_team_id !== cleanTeamId && match.away_team_id !== cleanTeamId)) {
      return {ok: false, message: 'Roster could not be loaded.'};
    }

    const [
      {data: memberships, error: membershipError},
      {data: loans, error: loanError},
    ] = await Promise.all([
      supabase
        .from('launch_season_roster_memberships')
        .select('player_id')
        .eq('season_id', match.season_id)
        .eq('team_id', cleanTeamId)
        .eq('status', 'Active'),
      (supabase as any)
        .from('launch_match_roster_loans')
        .select('player_id')
        .eq('match_id', cleanMatchId)
        .eq('borrowing_team_id', cleanTeamId)
        .is('removed_at', null),
    ]);

    if (membershipError) throw membershipError;
    if (loanError) throw loanError;

    const playerIds = [...new Set([
      ...(memberships ?? []).map((membership) => membership.player_id),
      ...(loans ?? []).map((loan: {player_id: string}) => loan.player_id),
    ].filter(Boolean))];
    if (playerIds.length <= PREVIEW_COUNT) return {ok: true, players: []};

    const {data: players, error: playerError} = await (supabase as any)
      .from('launch_players')
      .select('id,name,gender,pdga_rating,clash_index,clash_index_provisional')
      .in('id', playerIds);

    if (playerError) throw playerError;

    const ordered = (players ?? [])
      .map((player: any): LazyRosterPlayer => ({
        id: String(player.id),
        name: typeof player.name === 'string' ? player.name : '',
        gender: player.gender === 'Female' || player.gender === 'Male' ? player.gender : 'Unknown',
        pdgaRating: typeof player.pdga_rating === 'number' ? player.pdga_rating : null,
        clashIndex: typeof player.clash_index === 'number' ? player.clash_index : null,
        clashIndexProvisional: player.clash_index_provisional === true,
      }))
      .sort((left: LazyRosterPlayer, right: LazyRosterPlayer) => left.name.localeCompare(right.name, undefined, {sensitivity: 'base'}));

    return {
      ok: true,
      players: ordered.slice(PREVIEW_COUNT, PREVIEW_COUNT + MAX_RETURNED_PLAYERS),
    };
  } catch (error) {
    console.error('Public active roster remainder could not be loaded.', {matchId: cleanMatchId, teamId: cleanTeamId, error});
    return {ok: false, message: 'Roster could not be loaded. Try again.'};
  }
}

export async function loadAvailabilityRosterRemainder(
  matchId: string,
  teamId: string,
): Promise<LazyAvailabilityResult> {
  const cleanMatchId = cleanId(matchId);
  const cleanTeamId = cleanId(teamId);
  if (!cleanMatchId || !cleanTeamId) return {ok: false, message: 'Availability could not be loaded.'};

  try {
    const supabase = await createClient();
    const {data: match, error: matchError} = await supabase
      .from('launch_schedule_matches')
      .select('id,home_team_id,away_team_id,date,status')
      .eq('id', cleanMatchId)
      .maybeSingle();

    if (matchError) throw matchError;
    if (!match || (match.home_team_id !== cleanTeamId && match.away_team_id !== cleanTeamId)) {
      return {ok: false, message: 'Availability could not be loaded.'};
    }

    const summary=await loadMatchAttendanceSummary(supabase,cleanMatchId);
    if(summary?.privateAttendance)return {ok:false,message:'Individual attendance is private.'};
    const attendanceMatch: AttendanceMatch = {
      id: match.id,
      homeTeamId: match.home_team_id,
      awayTeamId: match.away_team_id,
      date: match.date,
      status: match.status as AttendanceMatch['status'],
    };
    if (!isMatchAttendanceOpen(attendanceMatch)) {
      return {ok: false, message: 'Availability is no longer open.'};
    }

    const repository = new SeasonAwareMatchRosterRepository(supabase);
    const ordered = orderPublicAvailability(
      await repository.getTeamAttendance(cleanMatchId, cleanTeamId),
    );

    return {
      ok: true,
      players: ordered.slice(
        PUBLIC_AVAILABILITY_PREVIEW_COUNT,
        PUBLIC_AVAILABILITY_PREVIEW_COUNT + MAX_RETURNED_PLAYERS,
      ),
    };
  } catch (error) {
    console.error('Public availability remainder could not be loaded.', {
      matchId: cleanMatchId,
      teamId: cleanTeamId,
      error,
    });
    return {ok: false, message: 'Availability could not be loaded. Try again.'};
  }
}

function cleanId(value: string): string {
  return typeof value === 'string' ? value.trim().slice(0, 160) : '';
}
