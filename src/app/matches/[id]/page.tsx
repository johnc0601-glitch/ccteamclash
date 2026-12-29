import {usesStableMatchday,rosterPhase,stableStatus} from '@/services/matches/StableMatchday';
import {StableMatchdayRosters} from '@/components/matches/StableMatchdayRosters';
import {loadStableFinalMatchday} from '@/components/matches/StableFinalMatchday';
import {LiveScoringLink} from '@/components/matches/LiveScoringLink';
import rosterStyles from '@/components/matches/MatchdayRosterReview.module.css';
import {FinalMatchdayExtras} from '@/components/matches/FinalMatchdayExtras';
import {MatchdaySection} from '@/components/matches/MatchdaySection';
import {MatchdayRefresh} from '@/components/matches/MatchdayRefresh';
import {resultsFirst} from '@/services/matches/MatchdayPresentation';
import {loadSavedMatchPrediction} from '@/services/teamStrength/SavedMatchPrediction';
import {Suspense, type CSSProperties} from 'react';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {Footer, SiteHeader} from '@/components/SiteHeader';
import {potluckSharePath} from '@/domain/match-roster/PotluckLink';
import {readStandalonePotluckLink} from '@/services/matches/StandalonePotluckStore';
import {PwaMatchdayHub} from '@/components/matches/PwaMatchdayHub';
import {MatchHero} from '@/components/matches/MatchHero';
import {MatchBriefingHero,MatchBriefingDetails,MatchBriefingEditorial,BriefingReviewNotice} from '@/components/matches/MatchBriefing';
import {PILOT_MATCH_ID,PILOT_PUBLIC_SLUG,PILOT_TEAMS,VERIFIED_PILOT} from '@/services/matches/MatchBriefingData';
import {MatchdayReviewControls,MatchdayReviewRosters,MatchdayReviewScore} from '@/components/matches/MatchdayRosterReview';
import {reviewStage,reviewRole,reviewState,sampleRoster,sampleCounts} from '@/services/matches/MatchdayRosterReview';
import {loadMatchBriefing} from '@/services/matches/loadMatchBriefing';
import {FinalMatchdayV2} from '@/components/matches/FinalMatchdayV2';
import {MatchPredictionCard} from '@/components/matches/MatchPredictionCard';
import {PublicMatchSpread} from '@/components/matches/PublicMatchSpread';
import {freezeClashChallengeProjection} from '@/services/teamStrength/SpreadVoteStore';
import {roundHomeSpreadLine} from '@/services/teamStrength/SpreadVote';
import {loadClashChallengeWindow} from '@/services/teamStrength/ClashChallengeWindowStore';
import {isClashChallengeVisible} from '@/services/teamStrength/ClashChallengeWindows';
import {MatchRosterBoard} from '@/components/matches/MatchRosterBoard';
import {MatchScoreboard} from '@/components/matches/MatchScoreboard';
import {MatchFeed} from '@/components/matches/MatchFeed';
import {MatchPreview} from '@/components/matches/MatchPreview';
import {MatchdayInfoStrip, type MatchdayAttendanceTotals} from '@/components/matches/MatchdayInfoStrip';
import {MatchCourseInfo} from '@/components/matches/MatchCourseInfo';
import {MatchTeamStats} from '@/components/matches/MatchTeamStats';
import {PersonalAttendanceCard,MatchdayPotluckShortcut} from '@/components/matches/PersonalAttendanceCard';
import {requiresPrivatePreparation} from '@/domain/match-roster/PreparationFallbackPolicy';
import {getPreparationContext,loadMatchAttendanceSummary,preparationEnabled} from '@/services/matches/MatchdayPreparationStore';
import {CaptainRosterPanel} from '@/components/matches/CaptainRosterPanel';
import {CommissionerRosterUnlockPanel} from '@/components/matches/CommissionerRosterUnlockPanel';
import {OfficialRosterExportPanel} from '@/components/matches/OfficialRosterExportPanel';
import {createServerResultsService} from '@/core/createServerResultsService';
import {createServerScheduleService} from '@/core/createServerScheduleService';
import {SupabaseCourseRepository} from '@/domain/course/SupabaseCourseRepository';
import type {LaunchPlayer} from '@/domain/launch/LaunchData';
import {SupabaseLaunchRepository} from '@/domain/launch/SupabaseLaunchRepository';
import type {AttendanceActor, TeamAttendanceMember} from '@/domain/match-roster/MatchAttendance';
import type {OfficialRosterExport} from '@/domain/match-roster/MatchRosterExport';
import {MatchRosterService} from '@/domain/match-roster/MatchRosterService';
import {getPlayerAttendanceLockAt, isMatchAttendanceOpen, isMatchRosterLocked} from '@/domain/match-roster/MatchRosterLock';
import type {OfficialMatchRoster, OfficialSnapshotState} from '@/domain/match-roster/MatchRosterSnapshot';
import {parseMatchRosterSnapshotStartAt, snapshotErrorClass} from '@/domain/match-roster/MatchRosterSnapshotAutomation';
import {SeasonAwareMatchRosterRepository} from '@/domain/match-roster/SeasonAwareMatchRosterRepository';
import {SupabaseMatchRosterRepository} from '@/domain/match-roster/SupabaseMatchRosterRepository';
import type {Match} from '@/domain/schedule/Match';
import {createAdminClient} from '@/lib/supabase/admin';
import {createClient} from '@/lib/supabase/server';
import {resolveMatchday, type PublicMatchday} from '@/services/matches/MatchdayService';
import {getLiveScoringHref, getWhiteboardHref} from '@/services/matches/LiveScoringLink';
import {easternDate} from '@/services/weather/MatchWeather';
import {getFinalMatchdaySnapshot} from '@/services/matches/FinalMatchdaySnapshot';
import {adaptCanarySnapshot, loadPublishedMatchAdjustments} from '@/services/matches/FinalMatchdayCanary';
import {loadPublishedUpsetEvidence} from '@/services/matches/PublicUpsetEvidence';
import {canViewMatchPrediction} from '@/services/settings/MatchPredictionVisibility';
import {buildPublicMatchPrediction} from '@/services/teamStrength/PublicMatchPrediction';
import {toPublicMatchSpread} from '@/services/teamStrength/PublicMatchSpread';
import styles from './Matchday.module.css';

export const dynamic = 'force-dynamic';

const ROSTER_CORRECTION_STATUSES = new Set(['Scheduled', 'Postponed', 'Rain Delay']);

type MatchdayPageProps = {
  params: Promise<{id: string}>;
  searchParams: Promise<{
    manage?: string | string[];
    design?: string | string[];
    stage?: string | string[];
    role?: string | string[];
    attendanceNotice?: string | string[];
    attendanceError?: string | string[];
    captainNotice?: string | string[];
    captainError?: string | string[];
    commissionerNotice?: string | string[];
    commissionerError?: string | string[];
    spreadVoteNotice?: string | string[];
    spreadVoteError?: string | string[];
    feedNotice?: string | string[];
    feedError?: string | string[];
  }>;
};

type LockedControls = {
  canUnlockRoster: boolean;
  rosterExport?: {ok: true; data: OfficialRosterExport};
};

export default async function MatchdayPage({params, searchParams}: MatchdayPageProps) {
  const {id: matchId} = await params;
  const query = await searchParams;
  const supabase = await createClient();
  if ((process.env.VERCEL_ENV === 'preview' || process.env.NODE_ENV === 'development') && readParam(query.design)==='verified' && [PILOT_MATCH_ID,PILOT_PUBLIC_SLUG].includes(matchId)) {
    const launch = new SupabaseLaunchRepository(supabase);
    const courseRepo = new SupabaseCourseRepository(supabase);
    const schedule = await createServerScheduleService();
    const [event,match,away,home,course]=await Promise.all([schedule.getPublishedEventById(PILOT_MATCH_ID),schedule.getMatch(PILOT_MATCH_ID),launch.getTeam(PILOT_TEAMS.away),launch.getTeam(PILOT_TEAMS.home),courseRepo.getById('castle-hayne-park')]);
    if (!event||!match||!away||!home||!course) notFound();
    const reviewMatchday=resolveMatchday({...event,date:'Saturday, January 2',time:'9:00 AM',scheduledDate:'2027-01-02',dateTime:new Date('2027-01-02T09:00:00-05:00')},{...match,date:'2027-01-02',status:'Scheduled'},[away,home],[],[course],false,new Map());
    if (!reviewMatchday) notFound();
    const reviewColors={'--match-away':away.primaryColor||'#006f71','--match-home':home.primaryColor||'#0161fd'} as CSSProperties;
    const stage=reviewStage(readParam(query.stage)),role=reviewRole(readParam(query.role)),state=reviewState(stage);
    const attendance=state.totalsVisible?{
      yes:sampleCounts(sampleRoster('away')).yes+sampleCounts(sampleRoster('home')).yes,no:0,unconfirmed:0,
      teams:[{name:'WT',count:sampleCounts(sampleRoster('away')).yes},{name:'OG’s',count:sampleCounts(sampleRoster('home')).yes}],
    }:undefined;
    const statusLabel=stage==='final'?'Final · sample':stage==='live'?'Live · sample':stage==='awaiting'?'Awaiting results':stage==='postponed'?'Postponed':'Matchday';
    return <><SiteHeader/><main className={styles.page} style={reviewColors}>
      <MatchdayReviewControls stage={stage} role={role}/>
      <MatchBriefingHero matchday={reviewMatchday} data={VERIFIED_PILOT} roundLabel="Round 4" score={state.score} statusLabel={statusLabel}/>
      <div className={`shell ${styles.content}`}>
        <MatchdayReviewScore stage={stage}/>
        <MatchdayInfoStrip matchday={reviewMatchday} attendance={attendance}/>
        <MatchdayReviewRosters matchday={reviewMatchday} stage={stage} role={role}/>
        <BriefingReviewNotice>Verified pre-match team statistics as of December 26, 2026. All roster scenarios and scores above are synthetic and do not change league records.</BriefingReviewNotice>
        <div id="app-preview"><MatchBriefingDetails matchday={reviewMatchday} data={VERIFIED_PILOT}/></div>
        <MatchBriefingEditorial/>
        <section id="app-course"><MatchCourseInfo course={reviewMatchday.courseDetails}/></section>
      </div>
    </main><Footer/></>;
  }
  const finalSnapshot = await getFinalMatchdaySnapshot(supabase, matchId);

  if (finalSnapshot) {
    const [publishedUpsets, adjustments, finalPlayers] = await Promise.all([
      loadPublishedUpsetEvidence(),
      loadPublishedMatchAdjustments(process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : supabase, finalSnapshot),
      getPlayersByIds(supabase, [...new Set(finalSnapshot.contests.flatMap(c => [...c.awayPlayers, ...c.homePlayers].map(p => p.id)))]).catch(() => [] as LaunchPlayer[]),
    ]);
    const genders = new Map(finalPlayers.map(p => [p.id,p.gender]));
    const displaySnapshot = {...finalSnapshot, contests: finalSnapshot.contests.map(c => ({...c, awayPlayers:c.awayPlayers.map(p => ({...p,gender:genders.get(p.id)})), homePlayers:c.homePlayers.map(p => ({...p,gender:genders.get(p.id)}))}))};
    const adapted=adaptCanarySnapshot(displaySnapshot, adjustments);
    const finalPotluck=await readStandalonePotluckLink(finalSnapshot.matchId).catch(()=>null);
    const finalPotluckHref=finalPotluck?.readOnly?potluckSharePath(finalSnapshot.matchId,finalPotluck.publicSlug):undefined;
    const stableFinal=await loadStableFinalMatchday(finalSnapshot,adapted,publishedUpsets,finalPotluckHref);
    if(stableFinal)return <><SiteHeader/>{stableFinal}<Footer/></>;
    return <>
      <SiteHeader />
      <FinalMatchdayV2 snapshot={adapted} publishedUpsets={publishedUpsets}>
        {finalPotluckHref?<MatchdayPotluckShortcut href={finalPotluckHref} readOnly/>:null}
        <FinalMatchdayExtras snapshot={finalSnapshot} />
      </FinalMatchdayV2>
      <Footer />
    </>;
  }

  const [scheduleService, resultsService] = await Promise.all([
    createServerScheduleService(),
    createServerResultsService(),
  ]);
  const launchRepository = new SupabaseLaunchRepository(supabase);
  const courseRepository = new SupabaseCourseRepository(supabase);
  const matchRosterRepository = new SeasonAwareMatchRosterRepository(supabase);
  const matchRosterService = new MatchRosterService(matchRosterRepository);
  const [event, match, publishedResult, contests, claimsResult] = await Promise.all([
    scheduleService.getPublishedEventById(matchId),
    scheduleService.getMatch(matchId),
    resultsService.getPublishedResult(matchId),
    resultsService.getContests(matchId),
    supabase.auth.getClaims(),
  ]);
  const userId = typeof claimsResult.data?.claims?.sub === 'string' ? claimsResult.data.claims.sub : undefined;

  if (!event || !match || !match.homeTeamId || !match.awayTeamId || !match.courseId) notFound();

  const teamIds = [match.homeTeamId, match.awayTeamId];
  // These reads depend on the fixture, not on each other.
  const [round, attendanceSummary, rosterPlayerIdsByTeam, teamResults, course] = await Promise.all([
    scheduleService.getRound(match.roundId),
    loadMatchAttendanceSummary(supabase,matchId).catch(()=>({privateAttendance:true,teams:[]})),
    getSeasonRosterPlayerIdsByTeam(supabase, match.seasonId, teamIds, matchId),
    Promise.all(teamIds.map((teamId) => launchRepository.getTeam(teamId))),
    courseRepository.getById(match.courseId),
  ]);
  const stable = usesStableMatchday(round);
  const now = new Date();
  const phase=rosterPhase(match,Boolean(publishedResult),now);
  const showResultsFirst = resultsFirst({date: match.date, status: match.status, published: Boolean(publishedResult)}, now);
  const sourceHref = getWhiteboardHref(event);
  const locked = stable ? phase==='locked' : isMatchRosterLocked(match, now);
  const availabilityOpen = !locked && (!stable||phase==='season'||phase==='review') && isMatchAttendanceOpen(match, now);
  const attendanceLockAt = match.date ? getPlayerAttendanceLockAt(match.date) : undefined;
  const privateAttendance=requiresPrivatePreparation(attendanceSummary,preparationEnabled());
  const showAvailabilityRoster = Boolean(!privateAttendance&&availabilityOpen && attendanceLockAt && now.getTime() >= attendanceLockAt.getTime());
  let rosterUnavailable = !locked && rosterPlayerIdsByTeam === null;
  const effectiveRosterIds = rosterPlayerIdsByTeam ?? new Map([[match.homeTeamId, new Set<string>()], [match.awayTeamId, new Set<string>()]]);
  const matchPlayerIds = locked ? [] : [...new Set([...effectiveRosterIds.values()].flatMap((ids) => [...ids]))];
  const players = locked ? [] : await getPlayersByIds(supabase, matchPlayerIds).catch(error=>{if(!stable)throw error;rosterUnavailable=true;return [] as LaunchPlayer[];});
  const teams = teamResults.filter((team): team is NonNullable<typeof team> => Boolean(team));
  const courses = course ? [course] : [];

  const matchday = resolveMatchday(event, match, teams, players, courses, Boolean(publishedResult), effectiveRosterIds);
  if (!matchday) notFound();

  const briefingPromise = stable && match.date
    ? loadMatchBriefing(matchday,match.seasonId,match.date,match.courseId) : Promise.resolve(null);

  const awayColor = matchday.awayTeam.team?.primaryColor || '#0b4fb3';
  const homeColor = matchday.homeTeam.team?.primaryColor || '#a20b78';
  const pageBackground: CSSProperties & {'--match-away': string; '--match-home': string} = {
    '--match-away': awayColor,
    '--match-home': homeColor,
  };

  const availability = availabilityOpen && !rosterUnavailable && !privateAttendance ? await getPublicAvailability(supabase, matchId, matchday) : undefined;
  const availabilityUnavailable = availabilityOpen && availability === null;

  let officialSnapshot: OfficialSnapshotState | undefined;
  if (locked && publishedResult) {
    const rosters = await matchRosterService.getOfficialMatchRosters(matchId);
    officialSnapshot = rosters.length === 2 ? {status: 'complete', rosters} : {status: 'unavailable', rosters: []};
  } else if (locked) {
    officialSnapshot = await matchRosterService.ensureLockedSnapshot(matchId);
    if (officialSnapshot.status !== 'complete' && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      try {
        const adminRepository = new SupabaseMatchRosterRepository(createAdminClient());
        officialSnapshot = await new MatchRosterService(matchRosterRepository, undefined, adminRepository).ensureLockedSnapshot(
          matchId,
          parseMatchRosterSnapshotStartAt(process.env.MATCH_ROSTER_SNAPSHOT_START_AT),
        );
      } catch (error) {
        console.error('Official match roster snapshot is unavailable.', {operation: 'lazy-create', matchId, errorClass: snapshotErrorClass(error)});
        officialSnapshot = {status: 'unavailable', rosters: []};
      }
    }
  }

  const lockedAvailability = !stable && !privateAttendance && locked && officialSnapshot?.status === 'complete'
    ? await getLockedAvailability(supabase, matchId, teamIds, officialSnapshot.rosters, effectiveRosterIds)
    : undefined;

  const attendanceRepository = new SupabaseMatchRosterRepository(supabase);
  const [actor, openUnlockTeamIds] = await Promise.all([
    userId ? attendanceRepository.getAttendanceActor(userId) : undefined,
    locked ? getOpenRosterUnlockTeamIds(supabase, matchId) : new Set<string>(),
  ]);

  const canViewPrediction = canViewMatchPrediction('Commissioner', actor);
  let matchPrediction: ReturnType<typeof buildPublicMatchPrediction> = undefined;

  if (match.status !== 'Cancelled' && match.date && easternDate(now) >= match.date) {
    matchPrediction = await loadSavedMatchPrediction(process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : supabase, match.id, match.date, match.homeTeamId, match.awayTeamId);
  } else if (match.status !== 'Cancelled') {
    let homePredictionPlayers = matchday.homeTeam.roster;
    let awayPredictionPlayers = matchday.awayTeam.roster;
    const officialRosters = officialSnapshot?.status === 'complete'
      ? officialSnapshot.rosters
      : undefined;

    if (locked && officialRosters) {
      const homeRoster = officialRosters.find((roster) => roster.teamId === match.homeTeamId);
      const awayRoster = officialRosters.find((roster) => roster.teamId === match.awayTeamId);

      if (homeRoster && awayRoster) {
        const homeIds = homeRoster.players.map((player) => player.playerId);
        const awayIds = awayRoster.players.map((player) => player.playerId);
        const lineupPlayers = await getPlayersByIds(supabase, [...new Set([...homeIds, ...awayIds])]);
        const playersById = new Map(lineupPlayers.map((player) => [player.id, player]));
        homePredictionPlayers = homeIds
          .map((playerId) => playersById.get(playerId))
          .filter((player): player is LaunchPlayer => Boolean(player));
        awayPredictionPlayers = awayIds
          .map((playerId) => playersById.get(playerId))
          .filter((player): player is LaunchPlayer => Boolean(player));
      }
    }

    matchPrediction = buildPublicMatchPrediction({
      matchDate: match.date,
      matchStatus: match.status,
      hasPublishedResult: Boolean(publishedResult),
      homeTeamId: match.homeTeamId,
      awayTeamId: match.awayTeamId,
      matchVenue: course?.homeTeamId === match.homeTeamId ? 'Home' : 'Neutral',
      homePlayers: homePredictionPlayers,
      awayPlayers: awayPredictionPlayers,
      homeAttendance: availability?.get(match.homeTeamId),
      awayAttendance: availability?.get(match.awayTeamId),
      officialRosters,
      now,
    });
  }

  // Only the currently featured round receives the public Clash Challenge.
  // The window table enforces a single active round at a time, including automatic Monday rollovers.
  const challengeWindow = match.status === 'Scheduled' && !publishedResult
    ? await loadClashChallengeWindow(match.roundId) : null;
  const showClashChallenge = isClashChallengeVisible(match, challengeWindow, Boolean(publishedResult), now);
  // Never pass full win probability estimates to public visitors.
  const modelSpread = showClashChallenge
    ? toPublicMatchSpread(matchPrediction, matchday.homeTeam.name, matchday.awayTeam.name)
    : undefined;
  // First display freezes the game target; roster updates and votes cannot move it.
  const proposedLine = matchPrediction?.state === 'calculated'
    ? roundHomeSpreadLine(matchPrediction.homeProjectedMargin) : null;
  const fixedHomeLine = showClashChallenge
    ? await freezeClashChallengeProjection(matchId, proposedLine) : null;
  const publicSpread = fixedHomeLine != null ? {
    favoriteTeam: fixedHomeLine > 0 ? matchday.homeTeam.name : matchday.awayTeam.name,
    points: Math.abs(fixedHomeLine),
    closeness: 'Fixed Clash Challenge projection',
    isEarlyEstimate: false,
  } : modelSpread?.points === 0 ? modelSpread : undefined;

  const [personalAttendance, requestedManagedRosters] = await Promise.all([
    !publishedResult && match.status!=='Completed' && !locked && userId
      ? matchRosterService.getPersonalAttendance(userId, matchId) : undefined,
    userId && readParam(query.manage) === 'roster'
      ? matchRosterService.getManagedTeamRosters(userId, matchId) : [],
  ]);
  let managedRosters = requestedManagedRosters;
  if (locked) {
    const allowedTeamId = actor?.profileRole === 'Captain' && actor.captainTeamId && openUnlockTeamIds.has(actor.captainTeamId)
      ? actor.captainTeamId
      : undefined;
    managedRosters = allowedTeamId
      ? managedRosters.filter((roster) => roster.teamId === allowedTeamId).map((roster) => ({...roster, attendanceOpen: true}))
      : [];
  }

  const lockedControls = locked && officialSnapshot?.status === 'complete'
    ? resolveLockedControls(actor, match, officialSnapshot.rosters)
    : {canUnlockRoster: false};
  if (publishedResult || match.status==='Completed') {
    lockedControls.canUnlockRoster=false;
    managedRosters=[];
  }

  const appSurface = process.env.NEXT_PUBLIC_APP_SURFACE === 'true';
  const [briefing, preparationContext, standalonePotluck] = await Promise.all([
    briefingPromise,
    userId && !publishedResult && match.status !== 'Completed' ? getPreparationContext(matchId).catch(()=>null) : null,
    userId ? readStandalonePotluckLink(matchId,supabase).catch(()=>null) : null,
  ]);


  const approvedCaptainTeam = actor?.profileStatus === 'Approved' && (actor.profileRole === 'Captain' || actor.profileRole === 'Commissioner') && actor.captainTeamId && teamIds.includes(actor.captainTeamId) ? actor.captainTeamId : undefined;
  const canManageAppRoster = Boolean(approvedCaptainTeam && !publishedResult && ((!locked && availabilityOpen) || (actor?.profileRole === 'Captain' && openUnlockTeamIds.has(approvedCaptainTeam))));
  const lockedRostersReady = officialSnapshot?.status === 'complete';
  const printHref = approvedCaptainTeam && lockedControls.rosterExport?.ok && lockedRostersReady
    ? '/captain/scouting?' + new URLSearchParams({team: approvedCaptainTeam === match.homeTeamId ? match.awayTeamId : match.homeTeamId, print:'1', locked:'1', match:matchId}).toString()
    : undefined;
  const liveScoringHref = match.status === 'Scheduled' ? getLiveScoringHref(matchday, {today: easternDate(now), hasPublishedResult: Boolean(publishedResult)}) : undefined;

  const preparationHref = preparationContext ? '/matches/'+encodeURIComponent(matchId)+'/preparation' : null;

  const standalonePotluckHref=standalonePotluck&&(!publishedResult||standalonePotluck.readOnly)?potluckSharePath(matchId,standalonePotluck.publicSlug):undefined;
  const attendanceTotals = stable ? undefined : privateAttendance && attendanceSummary?.teams.length
    ? attendanceSummary.teams.reduce<MatchdayAttendanceTotals>((totals,row)=>({yes:totals.yes+row.yes,no:totals.no+row.no,unconfirmed:totals.unconfirmed+row.unknown}),{yes:0,no:0,unconfirmed:0})
    : privateAttendance ? undefined : availability
    ? summarizeAttendance(availability)
    : officialSnapshot?.status === 'complete'
      ? await getLockedAttendanceTotals(
        supabase,
        matchId,
        officialSnapshot.rosters,
        [matchday.awayTeam.id, matchday.homeTeam.id],
      )
      : undefined;


  const stableRostersReady=officialSnapshot?.status==='complete' && teamIds.every(id=>officialSnapshot.rosters.some(r=>r.teamId===id));
  const stableRosterPlayers=phase==='locked'&&stableRostersReady&&officialSnapshot?.status==='complete'&&stable
    ? await getPlayersByIds(supabase,officialSnapshot.rosters.flatMap(r=>r.players.map(p=>p.playerId))).catch(()=>[] as LaunchPlayer[]) : [];
  const stableAttendance = !stable ? undefined : phase==='locked'&&stableRostersReady&&officialSnapshot?.status==='complete'
    ? {yes:officialSnapshot.rosters.reduce((sum,r)=>sum+r.players.length,0),no:0,unconfirmed:0,teams:[matchday.awayTeam,matchday.homeTeam].map(t=>({name:t.team?.shortName||t.name,count:officialSnapshot.rosters.find(r=>r.teamId===t.id)!.players.length}))}
    : phase==='review'&&attendanceSummary?.teams.length===2&&teamIds.every(id=>attendanceSummary.teams.some(t=>t.teamId===id))
      ? {yes:attendanceSummary.teams.reduce((sum,r)=>sum+r.yes,0),no:attendanceSummary.teams.reduce((sum,r)=>sum+r.no,0),unconfirmed:attendanceSummary.teams.reduce((sum,r)=>sum+r.unknown,0),teams:[matchday.awayTeam,matchday.homeTeam].map(t=>({name:t.team?.shortName||t.name,count:attendanceSummary.teams.find(r=>r.teamId===t.id)!.yes}))}
      : undefined;
  const stableHero = <MatchBriefingHero matchday={matchday} data={briefing} roundLabel={round ? `Round ${round.number}` : 'Matchday'} statusLabel={stableStatus(match,Boolean(publishedResult),easternDate(now)===match.date,now)} score={publishedResult?.awayScore!=null&&publishedResult.homeScore!=null?{away:publishedResult.awayScore,home:publishedResult.homeScore,label:'Final score'}:undefined}/>;
  const appHub = <PwaMatchdayHub
          actionsOnly={stable}
          matchday={matchday}
          match={match}
          result={publishedResult}
          prediction={canViewPrediction ? matchPrediction : undefined}
          attendance={personalAttendance}
          preparationUnavailable={privateAttendance&&!preparationHref&&Boolean(personalAttendance)}
          preparationHref={preparationHref??undefined}
          potluckHref={standalonePotluckHref}
          hasPotluckMenu={Boolean(preparationContext?.menuAllowed)}
          hasManagedRoster={managedRosters.length > 0}
          locked={locked}
          lockedRostersReady={lockedRostersReady}
          canManageRoster={canManageAppRoster}
          printHref={printHref}
          liveScoringHref={liveScoringHref}
          roundLabel={round ? `Round ${round.number}` : undefined}
        />;
  const previewContent = <>
    <MatchdaySection id="app-preview" title="Match preview" collapsed={showResultsFirst}>
            {briefing ? <MatchBriefingDetails matchday={matchday} data={briefing} includeSeries={appSurface&&!stable}/> : null}
            <Suspense fallback={null}><MatchPreview matchId={matchId} matchday={matchday} readOnly={Boolean(publishedResult)||match.status==='Completed'} compact={stable||Boolean(briefing)}/></Suspense>
          </MatchdaySection>
  </>;
  const challengeContent = <>
    {showClashChallenge && publicSpread ? (
            <MatchdaySection title="Clash Challenge — Make Your Picks!" collapsed={showResultsFirst}>
              <PublicMatchSpread spread={publicSpread}>
                <Link href="/clash-challenge" className={styles.challengeLink}>Open the Clash Challenge board</Link>
              </PublicMatchSpread>
            </MatchdaySection>
          ) : showClashChallenge ? (
            <MatchdaySection title="Clash Challenge — Make Your Picks!" collapsed={showResultsFirst}>
              <p>Match projections are being updated.</p>
              <Link href="/clash-challenge" className={styles.challengeLink}>Go to Clash Challenge</Link>
            </MatchdaySection>
          ) : null}

          {canViewPrediction && matchPrediction ? (
            <MatchdaySection title="Commissioners' private matchup probabilities" collapsed={showResultsFirst}><MatchPredictionCard
              actor={actor}
              prediction={matchPrediction}
              awayTeamName={matchday.awayTeam.name}
              homeTeamName={matchday.homeTeam.name}
              awayLogo={matchday.awayTeam.logo} homeLogo={matchday.homeTeam.logo}
            /></MatchdaySection>
          ) : null}
  </>;
  const preparationContent = <>
    {preparationHref ? (
            <section id="app-availability" className={styles.attendanceCard}>
              <h2>Matchday preparation</h2>
              <p>{(preparationContext?.access?.isHome||preparationContext?.menuAllowed) ? 'Confirm your rounds and coordinate the team potluck.' : 'Confirm your attendance and round availability.'}</p>
              <Link href={preparationHref} className={styles.challengeLink}>Open Matchday response</Link>
            </section>
          ) : personalAttendance && privateAttendance ? (
            <section id="app-availability" className={styles.attendanceCard}><h2>Matchday preparation</h2><p role="status">Your response could not be loaded. Reopen preparation to check again.</p><Link href={'/matches/'+encodeURIComponent(matchId)+'/preparation'}>Open your response</Link></section>
          ) : personalAttendance ? (
            <div id="app-availability"><PersonalAttendanceCard attendance={personalAttendance} notice={readParam(query.attendanceNotice)} error={readParam(query.attendanceError)} potluckHref={!appSurface?standalonePotluckHref:undefined} potluckReadOnly={standalonePotluck?.readOnly} /></div>
          ) : null}

          {!appSurface&&standalonePotluckHref&&(preparationHref||!personalAttendance||privateAttendance)?<MatchdayPotluckShortcut href={standalonePotluckHref} readOnly={standalonePotluck?.readOnly}/>:null}
          {managedRosters.length ? (
            <div id="app-captain-roster"><CaptainRosterPanel
              rosters={managedRosters}
              teamNames={{[matchday.awayTeam.id]: matchday.awayTeam.name, [matchday.homeTeam.id]: matchday.homeTeam.name}}
              notice={readParam(query.captainNotice)}
              error={readParam(query.captainError)}
            /></div>
          ) : null}
  </>;
  const legacyRosters = <>
    <MatchdaySection id="app-match-rosters" title="Official roster" collapsed={showResultsFirst}><MatchRosterBoard
            matchday={matchday}
            official={officialSnapshot}
            rosterUnavailable={rosterUnavailable}
            availability={showAvailabilityRoster ? availability ?? undefined : undefined}
            availabilityUnavailable={showAvailabilityRoster && availabilityUnavailable}
            lockedAvailability={lockedAvailability}
          /></MatchdaySection>
  </>;
  const legacyTeamStats = <>
    <MatchdaySection title="Team information" collapsed={showResultsFirst}><Suspense fallback={null}>
            <MatchTeamStats
              awayTeam={{id: matchday.awayTeam.id, name: matchday.awayTeam.name}}
              homeTeam={{id: matchday.homeTeam.id, name: matchday.homeTeam.name}}
              seasonId={match.seasonId}
            />
          </Suspense></MatchdaySection>
  </>;
  const lockedContent = <>
    {lockedControls.canUnlockRoster && officialSnapshot?.status === 'complete' ? (
            <CommissionerRosterUnlockPanel
              matchId={matchId}
              teams={[{id: matchday.awayTeam.id, name: matchday.awayTeam.name}, {id: matchday.homeTeam.id, name: matchday.homeTeam.name}]}
              openTeamIds={openUnlockTeamIds}
            />
          ) : null}

          {lockedControls.rosterExport?.ok ? <OfficialRosterExportPanel exportData={lockedControls.rosterExport.data} /> : null}
  </>;
  const courseAndFeed = <>
    <MatchdaySection id="app-course" title="Course" collapsed={stable||showResultsFirst}><MatchCourseInfo course={matchday.courseDetails} /></MatchdaySection>

          <MatchdaySection id="app-match-feed" title="Match feed & photos" collapsed={stable||showResultsFirst}><Suspense fallback={null}>
            <MatchFeed
              matchId={matchId}
              matchDate={match.date}
              notice={readParam(query.feedNotice)}
              error={readParam(query.feedError)}
            />
          </Suspense></MatchdaySection>
  </>;
  return (
    <>
      <SiteHeader />
      <main className={styles.page} style={pageBackground} data-stable-matchday={stable||undefined}>
        {match.status === 'Scheduled' && !publishedResult ? <MatchdayRefresh date={match.date} rosterDeadlineAt={stable&&!userId?attendanceLockAt?.getTime():undefined} followClashLine={Boolean(challengeWindow && Date.parse(challengeWindow.closesAt) > now.getTime())} /> : null}
        {stable?stableHero:null}
        {appSurface && !stable ? appHub : stable ? null : <MatchHero
          matchday={matchday}
          roundLabel={round ? `Round ${round.number}` : undefined}
          liveScoringHref={liveScoringHref}
        />}
        <div className={`shell ${styles.content}`}>
          {stable?<><section id="app-results" className={rosterStyles.panel} aria-label="Match scoring" data-stable-matchday-results>
            <div className={rosterStyles.sectionHead}><h2>{publishedResult?'Official results':'Results'}</h2><span className={rosterStyles.stateLabel}>{publishedResult?'Final':stableStatus(match,false,easternDate(now)===match.date,now)}</span></div>
            {publishedResult?<MatchScoreboard matchday={matchday} result={publishedResult} contests={contests}/>:<p className={rosterStyles.statusCopy}>{showResultsFirst?'Play has ended. Official scores will appear here when published.':phase==='cancelled'?'Match cancelled.':phase==='postponed'?'Scores will follow the rescheduled fixture.':'Official scores will appear here when published.'}</p>}
            {liveScoringHref?<LiveScoringLink href={liveScoringHref} matchup={matchday.awayTeam.name+' at '+matchday.homeTeam.name}/>:sourceHref&&publishedResult?<a href={sourceHref} target="_blank" rel="noreferrer">View scoring on TCWhiteboard</a>:null}
          </section>
          {appSurface?appHub:null}
          <MatchdayInfoStrip matchday={matchday} attendance={stableAttendance} attendanceLabel={phase==='locked'?'Official roster':'Attendance'}/>
          <StableMatchdayRosters matchday={matchday} phase={phase} date={match.date} official={phase==='locked'&&!stableRostersReady?{status:'unavailable',rosters:[]}:officialSnapshot} rosterUnavailable={rosterUnavailable} counts={phase==='review'&&stableAttendance?attendanceSummary:undefined} players={stableRosterPlayers} manageHref={canManageAppRoster?(managedRosters.length?'#app-captain-roster':'?manage=roster#app-captain-roster'):undefined}/>
          {preparationContent}{lockedContent}
          {challengeContent}{previewContent}{courseAndFeed}
          </>:<>
          <MatchdayInfoStrip matchday={matchday} attendance={attendanceTotals} />
          {showResultsFirst ? <section id="app-results" aria-label="Match results">
            {publishedResult ? <MatchScoreboard matchday={matchday} result={publishedResult} contests={contests} /> : <h2>Awaiting official results</h2>}
            {sourceHref ? <a href={sourceHref} target="_blank" rel="noreferrer">View scoring on TCWhiteboard</a> : null}
          </section> : null}
          {previewContent}
          {challengeContent}
          {preparationContent}
          {legacyRosters}
          {legacyTeamStats}
          {!publishedResult && !showResultsFirst ? <MatchScoreboard matchday={matchday} result={publishedResult} contests={[]} /> : null}
          {lockedContent}
          {courseAndFeed}
          </>}
        </div>
      </main>
      <Footer />
    </>
  );
}

function resolveLockedControls(actor: AttendanceActor | undefined, match: Match, rosters: OfficialMatchRoster[]): LockedControls {
  const approved = actor?.profileStatus === 'Approved';
  const teamIds = [match.homeTeamId, match.awayTeamId].filter((teamId): teamId is string => Boolean(teamId));
  const canUnlockRoster = Boolean(
    approved
    && actor?.profileRole === 'Commissioner'
    && ROSTER_CORRECTION_STATUSES.has(match.status)
    && teamIds.length === 2
  );
  const canExport = Boolean(approved && match.date && teamIds.length === 2 && (actor?.profileRole === 'Commissioner' || (actor?.profileRole === 'Captain' && actor.captainTeamId && teamIds.includes(actor.captainTeamId))));
  if (!canExport || !match.date || !match.homeTeamId || !match.awayTeamId) return {canUnlockRoster};
  const home = rosters.find((roster) => roster.teamId === match.homeTeamId);
  const away = rosters.find((roster) => roster.teamId === match.awayTeamId);
  if (!home || !away) return {canUnlockRoster};
  return {canUnlockRoster, rosterExport: {ok: true, data: {matchId: match.id, matchDate: match.date, homeTeam: toExportTeam(home), awayTeam: toExportTeam(away), generatedAt: new Date().toISOString()}}};
}

function toExportTeam(roster: OfficialMatchRoster) {
  return {name: roster.teamNameSnapshot, playerNames: roster.players.map((player) => player.playerNameSnapshot).sort((left, right) => left.localeCompare(right, 'en', {sensitivity: 'base'}))};
}

async function getOpenRosterUnlockTeamIds(supabase: Awaited<ReturnType<typeof createClient>>, matchId: string): Promise<Set<string>> {
  const {data, error} = await (supabase as any).from('launch_match_roster_unlocks').select('team_id').eq('match_id', matchId).is('relocked_at', null);
  if (error) return new Set();
  return new Set((data ?? []).map((row: {team_id: string}) => row.team_id));
}

async function getPublicAvailability(supabase: Awaited<ReturnType<typeof createClient>>, matchId: string, matchday: PublicMatchday): Promise<Map<string, TeamAttendanceMember[]> | null> {
  const teamIds = [matchday.awayTeam.id, matchday.homeTeam.id];
  const attendanceClient = supabase as any;
  const {data, error} = await attendanceClient.from('launch_match_attendance').select('team_id,player_id,status').eq('match_id', matchId).in('team_id', teamIds);
  if (error) {
    console.error('Public match availability is unavailable.', {matchId, error: error.message});
    return null;
  }
  const statuses = new Map<string, TeamAttendanceMember['status']>((data ?? []).map((row: {player_id: string; status: string}) => [row.player_id, row.status as TeamAttendanceMember['status']]));
  const availability = new Map<string, TeamAttendanceMember[]>();
  for (const team of [matchday.awayTeam, matchday.homeTeam]) {
    availability.set(team.id, team.roster.map((player) => ({playerId: player.id, playerName: player.name, gender: player.gender, teamId: team.id, status: statuses.get(player.id) ?? 'Unconfirmed'})));
  }
  return availability;
}

async function getPlayersByIds(supabase: Awaited<ReturnType<typeof createClient>>, playerIds: string[]): Promise<LaunchPlayer[]> {
  if (!playerIds.length) return [];
  const {data, error} = await supabase.from('launch_players').select('*').in('id', playerIds).order('name');
  if (error) throw error;
  return (data ?? []).map((row) => {
    const rating = row as typeof row & {
      clash_index?: number | null;
      clash_index_provisional?: boolean | null;
    };
    return {
      id: row.id,
      name: row.name,
      gender: row.gender as LaunchPlayer['gender'],
      pdgaNumber: row.pdga_number,
      pdgaRating: row.pdga_rating,
      clashIndex: rating.clash_index ?? null,
      clashIndexProvisional: rating.clash_index_provisional ?? false,
      currentTeamId: row.current_team_id,
      homeArea: row.home_area,
      active: row.active,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
}

async function getSeasonRosterPlayerIdsByTeam(
  supabase: Awaited<ReturnType<typeof createClient>>,
  seasonId: string,
  teamIds: string[],
  matchId: string,
): Promise<Map<string, Set<string>> | null> {
  const rosterPlayerIdsByTeam = new Map(teamIds.map((teamId) => [teamId, new Set<string>()]));
  const [{data: memberships, error: membershipError}, {data: loans, error: loanError}] = await Promise.all([
    supabase
      .from('launch_season_roster_memberships')
      .select('team_id, player_id')
      .eq('season_id', seasonId)
      .eq('status', 'Active')
      .in('team_id', teamIds),
    (supabase as any)
      .from('launch_match_roster_loans')
      .select('borrowing_team_id,player_id')
      .eq('match_id', matchId)
      .is('removed_at', null)
      .in('borrowing_team_id', teamIds),
  ]);
  if (membershipError || loanError) {
    console.error('Active match roster memberships are unavailable for matchday.', {
      seasonId,
      matchId,
      teamIds,
      membershipError: membershipError?.message,
      loanError: loanError?.message,
    });
    return null;
  }

  for (const membership of memberships ?? []) {
    rosterPlayerIdsByTeam.get(membership.team_id)?.add(membership.player_id);
  }
  for (const loan of loans ?? []) {
    rosterPlayerIdsByTeam.get(loan.borrowing_team_id)?.add(loan.player_id);
  }
  return rosterPlayerIdsByTeam;
}

function readParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}


function summarizeAttendance(availability: Map<string, TeamAttendanceMember[]>): MatchdayAttendanceTotals {
  const totals: MatchdayAttendanceTotals = {yes: 0, no: 0, unconfirmed: 0};
  for (const players of availability.values()) {
    for (const player of players) {
      if (player.status === 'Playing') totals.yes += 1;
      else if (player.status === 'NotPlaying') totals.no += 1;
      else totals.unconfirmed += 1;
    }
  }
  return totals;
}

async function getLockedAttendanceTotals(
  supabase: Awaited<ReturnType<typeof createClient>>,
  matchId: string,
  rosters: OfficialMatchRoster[],
  teamOrder: string[],
): Promise<MatchdayAttendanceTotals> {
  const playerIds = rosters.flatMap((roster) => roster.players.map((player) => player.playerId));
  const rosterByTeam = new Map(rosters.map((roster) => [roster.teamId, roster]));
  const totals: MatchdayAttendanceTotals = {
    yes: playerIds.length,
    no: 0,
    unconfirmed: 0,
    teams: teamOrder.flatMap((teamId) => {
      const roster = rosterByTeam.get(teamId);
      return roster ? [{name: roster.teamNameSnapshot, count: roster.players.length}] : [];
    }),
  };
  if (!playerIds.length) return totals;

  const {data, error} = await (supabase as any)
    .from('launch_match_attendance')
    .select('player_id,status')
    .eq('match_id', matchId)
    .in('player_id', playerIds);

  if (error) return totals;

  totals.yes = 0;
  totals.unconfirmed = playerIds.length;
  for (const row of data ?? []) {
    if (row.status === 'Playing') {
      totals.yes += 1;
      totals.unconfirmed -= 1;
    } else if (row.status === 'NotPlaying') {
      totals.no += 1;
      totals.unconfirmed -= 1;
    }
  }
  return totals;
}

async function getLockedAvailability(
  supabase: Awaited<ReturnType<typeof createClient>>,
  matchId: string,
  teamIds: string[],
  rosters: OfficialMatchRoster[],
  rosterPlayerIdsByTeam: Map<string, Set<string>>,
): Promise<Map<string, TeamAttendanceMember[]>> {
  const {data, error} = await (supabase as any)
    .from('launch_match_attendance')
    .select('team_id,player_id,status')
    .eq('match_id', matchId)
    .in('team_id', teamIds);
  if (error) return new Map();

  const rows = (data ?? []) as Array<{team_id: string; player_id: string; status: TeamAttendanceMember['status']}>;
  const statuses = new Map(rows.map((row) => [row.player_id, row.status]));
  const officialNames = new Map(
    rosters.flatMap((roster) => roster.players.map((player) => [player.playerId, player.playerNameSnapshot] as const)),
  );
  const rosterPlayerIds = [...new Set([...rosterPlayerIdsByTeam.values()].flatMap((ids) => [...ids]))];
  const players = await getPlayersByIds(supabase, rosterPlayerIds);
  const names = new Map(players.map((player) => [player.id, player.name]));
  const genders = new Map(players.map((player) => [player.id, player.gender]));
  const availability = new Map(teamIds.map((teamId) => [teamId, [] as TeamAttendanceMember[]]));
  for (const teamId of teamIds) {
    for (const playerId of rosterPlayerIdsByTeam.get(teamId) ?? []) {
      const playerName = names.get(playerId) ?? officialNames.get(playerId);
      if (!playerName) continue;
      availability.get(teamId)?.push({
        playerId,
        playerName,
        gender: genders.get(playerId),
        teamId,
        status: statuses.get(playerId) ?? 'Unconfirmed',
      });
    }
  }
  return availability;
}
