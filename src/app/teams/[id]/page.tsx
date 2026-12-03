import {requestStatisticsSnapshot} from '@/services/statistics/requestStatisticsSnapshot';
import {SupabaseStatisticsRepository} from '@/services/statistics/SupabaseStatisticsRepository';
import {isUpcomingScheduleEvent} from '@/domain/schedule/PublicScheduleEventState';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {PublicPlayerDirectory} from '@/components/players/PublicPlayerDirectory';
import {MatchdayLink} from '@/components/matchday-intro/MatchdayLink';
import {Footer, SiteHeader} from '@/components/SiteHeader';
import {ClientTeamBanner} from '@/components/teams/ClientTeamBanner';
import {LazyTeamRosterDirectory} from '@/components/teams/LazyTeamRosterDirectory';
import {createServerPublicPlayerService} from '@/core/createServerPublicPlayerService';
import {createServerScheduleService} from '@/core/createServerScheduleService';
import {createServerTeamPageServices} from '@/core/createServerTeamPageServices';
import {SupabaseLaunchRepository} from '@/domain/launch/SupabaseLaunchRepository';
import {
  getHistoricalTeamSeasonSummaries,
  getHistoricalTeamSeasonTitles,
  getHistoricalTeamSeedSummary,
} from '@/data/historicalSeed';
import type {TeamScheduleEvent} from '@/domain/schedule/ScheduleService';
import {getStoredCourses} from '@/services/courses/CourseStore';
import {getStoredTeamById} from '@/services/teams/TeamStore';
import {buildPublicTeamRoster} from '@/services/public/PublicRosterService';
import type {RecordSummary} from '@/services/statistics';
import {createSlug} from '@/shared/utils';
import {createClient} from '@/lib/supabase/server';
import {PwaTeamHub} from '@/components/teams/PwaTeamHub';
import {getOwnClubhouseContext} from '@/lib/clubhouse';
import {readOrganization} from '@/services/clubhouse/OrganizationStore';
import {organizationTasks} from '@/services/home/HomeTeamActions';
import {getPreparationContext,loadMatchAttendanceSummary} from '@/services/matches/MatchdayPreparationStore';
import styles from './TeamDetail.module.css';

export const dynamic = 'force-dynamic';

type TeamPageProps = {
  params: Promise<{id: string}>;
};

function formatRecord(record: RecordSummary): string {
  return record.ties
    ? `${record.wins}-${record.losses}-${record.ties}`
    : `${record.wins}-${record.losses}`;
}

export default async function TeamPage({params}: TeamPageProps) {
  const {id} = await params;
  const team = await getStoredTeamById(id);
  if (!team?.active) notFound();

  const db = await createClient();
  const snapshot=requestStatisticsSnapshot(new SupabaseStatisticsRepository(db));
  const teamPageServices = await createServerTeamPageServices(snapshot);
  const eventsPromise=createServerScheduleService().then(service=>service.getTeamEvents(team.id));
  const [activeSeason, seasons, courses, launchPlayers] = await Promise.all([
    teamPageServices?.seasons.getActive() ?? Promise.resolve(undefined),
    teamPageServices?.seasons.getAll() ?? Promise.resolve([]),
    getStoredCourses({status: 'active'}),
    getLaunchPlayers(),
  ]);
  const currentSeasonName = activeSeason?.name ?? 'Current season';
  const publishedSeasons = seasons.filter(season=>season.published);
  const seasonStatisticsPromise=teamPageServices?Promise.all(publishedSeasons.map(async season=>({season,statistics:await teamPageServices.statistics.getTeamStatistics(team.id,season.id)}))):Promise.resolve([]);
  const rosterPlayerIds = activeSeason
    ? await getActiveSeasonRosterPlayerIds(activeSeason.id, team.id)
    : new Set<string>();
  const rosterLaunchPlayers = launchPlayers
    ? launchPlayers.filter((player) => player.active && rosterPlayerIds.has(player.id))
    : [];
  const rosterIdentities = rosterLaunchPlayers.map(({id: playerId, name}) => ({
    id: playerId,
    name,
  }));
  const serverPublicPlayers = launchPlayers
    ? await createServerPublicPlayerService(snapshot)
    : null;
  const rosterSummariesPromise = activeSeason && serverPublicPlayers
    ? serverPublicPlayers.getRosterSummariesForPlayerIdentities(rosterIdentities)
    : Promise.resolve([]);
  const historicalPlayersPromise = activeSeason && launchPlayers
    ? Promise.resolve([])
    : launchPlayers && serverPublicPlayers
      ? serverPublicPlayers.getForPlayerIdentities(rosterIdentities)
      : Promise.resolve([]);
  const [rosterSummaries, historicalPlayers, teamEvents, seasonStatistics] = await Promise.all([
    rosterSummariesPromise,
    historicalPlayersPromise,
    eventsPromise,
    seasonStatisticsPromise,
  ]);
  // Same canonical predicate as getTeamNextEvent, without a second schedule load.
  const nextMatch=teamEvents.find(event=>event.bucket==='upcoming'&&isUpcomingScheduleEvent(event.lifecycle));
  const roster = activeSeason && launchPlayers
    ? []
    : launchPlayers
      ? buildPublicTeamRoster(
        launchPlayers,
        historicalPlayers,
        team.id,
        team.name,
        currentSeasonName,
        rosterPlayerIds,
      )
      : historicalPlayers.filter(({player}) => player.teamId === team.id);
  const rosterCount = activeSeason && launchPlayers ? rosterLaunchPlayers.length : roster.length;
  const currentStatistics = activeSeason && teamPageServices
    ? seasonStatistics.find(({season}) => season.id === activeSeason.id)?.statistics
      ?? await teamPageServices.statistics.getTeamStatistics(team.id, activeSeason.id)
    : undefined;
  const historicalStatistics = getHistoricalTeamSeedSummary(team.id);
  const displayStatistics = historicalStatistics ?? currentStatistics;
  const historicalHistory = getHistoricalTeamSeasonSummaries(team.id);
  const seasonTitles = getHistoricalTeamSeasonTitles(team.id);
  const history = seasonStatistics.filter(({statistics}) => statistics.matchesPlayed > 0);
  const homeCourses = courses.filter((course) =>
    team.homeCourse && sameCourse(team.homeCourse, course.name));
  const displayedHomeCourseName = homeCourses[0]?.name ?? team.homeCourse;
  const courseDirections = new Map(courses.map((course) => [createSlug(course.name), course.mapUrl]));
  const preparation = nextMatch
    ? await getPreparationContext(nextMatch.id).catch(()=>null)
    : null;
  const preparationHref = preparation && nextMatch && (preparation.access?.teamId===team.id||(preparation.menuAllowed&&preparation.raw.homeTeamId===team.id))
    ? '/matches/'+encodeURIComponent(nextMatch.id)+'/preparation' : null;

  const appSurface=process.env.NEXT_PUBLIC_APP_SURFACE==='true';
  const privateHub=appSurface ? await (async()=>{
    const db=await createClient();
    const context=await getOwnClubhouseContext(db);
    if(!context||context.teamId!==team.id)return null;
    const [announcementResult,summary,ownResponse,organization]=await Promise.all([
      (db as any).from('launch_clubhouse_posts').select('id,title,body').eq('season_id',context.seasonId).eq('team_id',team.id).not('pinned_at','is',null).order('pinned_at',{ascending:false}).limit(1).maybeSingle(),
      nextMatch?loadMatchAttendanceSummary(db,nextMatch.id).catch(()=>null):null,
      nextMatch?(db as any).from('launch_match_attendance').select('status').eq('match_id',nextMatch.id).eq('team_id',team.id).eq('player_id',context.playerId).maybeSingle():null,
      readOrganization(db,context.seasonId,team.id).catch(()=>null),
    ]);
    const counts=summary?.teams.find(t=>t.teamId===team.id);
    const pinned=organization?.announcements.find(a=>a.pinned);
    const announcement=pinned?{id:pinned.id,title:pinned.title,body:pinned.body,href:'/clubhouse#announcement-'+encodeURIComponent(pinned.id)}:announcementResult.error||!announcementResult.data?null:{...announcementResult.data,href:'/clubhouse#post-'+encodeURIComponent(announcementResult.data.id)};
    const pollAction=organizationTasks(organization,null).find(a=>a.kind==='poll')??null;
    return {canManage:context.isCaptain||context.isCommissioner,announcement,pollAction,attendance:counts&&!ownResponse?.error?{yes:counts.yes,no:counts.no,unknown:counts.unknown,own:ownResponse?.data?.status??null}:null};
  })().catch(()=>null):null;

  return (
    <>
      <SiteHeader />
      <main className={styles.page}>
        <div className="shell">
          <Link className={styles.back} href="/teams">Back to teams</Link>
          {appSurface ? <PwaTeamHub team={team} nextMatch={nextMatch??undefined} rosterCount={rosterCount}
            record={currentStatistics?formatRecord(currentStatistics.record):'0-0'} pointsPercentage={currentStatistics?.pointsPercentage??0}
            isOwnTeam={Boolean(privateHub)} canManage={Boolean(privateHub?.canManage)} attendance={privateHub?.attendance??null}
            announcement={privateHub?.announcement??null} pollAction={privateHub?.pollAction??null} preparationHref={preparationHref??undefined}/> : <ClientTeamBanner initialTeam={team} />}

          {seasonTitles.length ? (
            <section className={styles.championBanner} aria-label="Season championships">
              <span>Season champion</span>
              <strong>{seasonTitles.map((title) => title.seasonName.replace('Coastal Clash Match Play ', '')).join(' / ')}</strong>
              <small>{team.name} won {seasonTitles.length === 1 ? 'this season' : 'these seasons'}.</small>
            </section>
          ) : null}

          <section className={styles.overview} hidden={appSurface}>
            <div className={styles.recordBlock}>
              <span>{historicalStatistics?.seasonName ?? activeSeason?.name ?? 'Current season'}</span>
              <strong>{displayStatistics ? formatRecord(displayStatistics.record) : '0-0'}</strong>
              <small>{historicalStatistics ? 'All-time record' : 'Current record'}</small>
            </div>
            <dl>
              <div><dt>Matches</dt><dd>{displayStatistics?.matchesPlayed ?? 0}</dd></div>
              <div><dt>Points %</dt><dd>{(displayStatistics?.pointsPercentage ?? 0).toFixed(1)}%</dd></div>
              <div><dt>Streak</dt><dd>{historicalStatistics ? '--' : currentStatistics?.currentStreak ?? '--'}</dd></div>
            </dl>
            <div className={styles.teamInfo}>
              <p><span>Captain</span><strong>{team.captain || 'To be announced'}</strong></p>
              <p><span>Home course</span><strong>{displayedHomeCourseName || 'To be announced'}</strong></p>
              {homeCourses.length ? (
                <div className={styles.courseLinks}>
                  {homeCourses.map((course) => (
                    <div key={course.id}>
                      {homeCourses.length > 1 ? <small>{course.name}</small> : null}
                      <a href={course.mapUrl} target="_blank" rel="noreferrer">Directions</a>
                      {course.udiscUrl ? <a href={course.udiscUrl} target="_blank" rel="noreferrer">UDisc</a> : null}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </section>

          {team.description ? <p className={styles.description}>{team.description}</p> : null}

          <section id="schedule" className={styles.section}>
            <header className={styles.sectionHeader}>
              <span>Team schedule</span>
              <h2>Matchdays</h2>
            </header>
            {nextMatch && !appSurface ? <NextMatchCard event={nextMatch} courseDirections={courseDirections} /> : null}
            {preparationHref && !appSurface ? <div className={styles.nextMatch}><div><span>Team preparation</span><h3>{(preparation?.access?.isHome||preparation?.menuAllowed)?'Attendance & potluck':'Attendance & round availability'}</h3></div><Link href={preparationHref}>Update response</Link></div> : null}
            <TeamSchedule events={teamEvents} courseDirections={courseDirections} appSurface={appSurface} />
          </section>

          <section id="roster" className={styles.section}>
            <header className={styles.sectionHeader}>
              <span>Current team</span>
              <h2>Roster</h2>
              <p>{rosterCount} {rosterCount === 1 ? 'player' : 'players'}</p>
            </header>
            {activeSeason && launchPlayers ? (
              <LazyTeamRosterDirectory
                players={rosterSummaries}
                teamId={team.id}
                teamName={team.name}
                seasonId={activeSeason.id}
                currentSeasonName={currentSeasonName}
              />
            ) : (
              <PublicPlayerDirectory
                players={roster}
                showFilters={false}
              />
            )}
          </section>

          <section className={styles.section}>
            <header className={styles.sectionHeader}>
              <span>League record</span>
              <h2>Season history</h2>
            </header>
            {historicalHistory.length ? (
              <div className={styles.historyWrap}>
                <table>
                  <thead><tr><th>Season</th><th>Matches</th><th>Record</th><th>Points %</th></tr></thead>
                  <tbody>{historicalHistory.map((entry) => (
                    <tr key={entry.seasonId}>
                      <td><strong>{entry.seasonName}</strong></td>
                      <td>{entry.matchesPlayed}</td>
                      <td>{formatRecord(entry.record)}</td>
                      <td>{entry.pointsPercentage.toFixed(1)}%</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            ) : history.length ? (
              <div className={styles.historyWrap}>
                <table>
                  <thead><tr><th>Season</th><th>Matches</th><th>Record</th><th>Points %</th></tr></thead>
                  <tbody>{history.map(({season, statistics}) => (
                    <tr key={season.id}>
                      <td><strong>{season.name}</strong></td>
                      <td>{statistics.matchesPlayed}</td>
                      <td>{formatRecord(statistics.record)}</td>
                      <td>{statistics.pointsPercentage.toFixed(1)}%</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            ) : <p className={styles.empty}>No published season history yet.</p>}
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}

async function getLaunchPlayers() {
  const supabase = await createClient();
  return new SupabaseLaunchRepository(supabase).getPlayers();
}

async function getActiveSeasonRosterPlayerIds(seasonId: string, teamId: string): Promise<ReadonlySet<string>> {
  const supabase = await createClient();
  const {data, error} = await supabase
    .from('launch_season_roster_memberships')
    .select('player_id')
    .eq('season_id', seasonId)
    .eq('team_id', teamId)
    .eq('status', 'Active');
  if (error) {
    throw new Error(`Failed to load active roster for team ${teamId}: ${error.message}`);
  }
  return new Set((data ?? []).map((membership) => membership.player_id));
}

function sameCourse(left: string, right: string): boolean {
  return left.trim().toLocaleLowerCase() === right.trim().toLocaleLowerCase();
}

function findDirections(courseName: string, courseDirections: Map<string, string>): string | undefined {
  const courseSlug = createSlug(courseName);
  const exact = courseDirections.get(courseSlug);
  if (exact) return exact;

  for (const [candidate, directions] of courseDirections) {
    const sharedWords = candidate
      .split('-')
      .filter((word) => word.length > 3 && courseSlug.includes(word));
    if (sharedWords.length >= 2) return directions;
  }

  return undefined;
}

function NextMatchCard({event, courseDirections}: {
  event: TeamScheduleEvent;
  courseDirections: Map<string, string>;
}) {
  const directions = findDirections(event.course, courseDirections);

  return (
    <div className={styles.nextMatch}>
      <div>
        <span>Next match</span>
        <h3>{event.isHome ? 'Home vs' : 'Away at'} {event.opponent}</h3>
        <p>
          {event.date} / {event.time} /{' '}
          {directions ? <a href={directions} target="_blank" rel="noreferrer">{event.course}</a> : event.course}
        </p>
      </div>
      <MatchdayLink href={event.href} matchDate={event.scheduledDate}>Match page</MatchdayLink>
    </div>
  );
}

function TeamSchedule({events, courseDirections, appSurface}: {
  events: TeamScheduleEvent[];
  courseDirections: Map<string, string>;
  appSurface: boolean;
}) {
  if (!events.length) {
    return <p className={styles.empty}>No scheduled matchdays have been posted for this team yet.</p>;
  }

  if (appSurface) return <ul className={styles.appSchedule} aria-label="Team match schedule">
    {events.map(event=>{
      const directions=findDirections(event.course,courseDirections);
      return <li key={event.id}>
        <div className={styles.appScheduleCopy}>
          <small>{event.date} · {event.time}</small>
          <strong>{event.isHome?'vs':'at'} {event.opponent}</strong>
          <span>{directions?<a href={directions} target="_blank" rel="noreferrer">{event.course}</a>:event.course}</span>
          <small>{event.status}</small>
        </div>
        <MatchdayLink href={event.href} matchDate={event.scheduledDate}>Open</MatchdayLink>
      </li>;
    })}
  </ul>;

  return (
    <div className={styles.matchHistoryWrap}>
      <table>
        <thead><tr><th>Date</th><th>Opponent</th><th>Course</th><th>Status</th><th>Page</th></tr></thead>
        <tbody>{events.map((event) => {
          const directions = findDirections(event.course, courseDirections);
          return (
            <tr key={event.id}>
              <td><strong>{event.date}</strong><small>{event.time}</small></td>
              <td>{event.isHome ? 'vs' : 'at'} {event.opponent}</td>
              <td>{directions ? <a href={directions} target="_blank" rel="noreferrer">{event.course}</a> : event.course}</td>
              <td>{event.status}</td>
              <td><MatchdayLink href={event.href} matchDate={event.scheduledDate}>Open</MatchdayLink></td>
            </tr>
          );
        })}</tbody>
      </table>
    </div>
  );
}
