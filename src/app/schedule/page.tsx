import {ScheduleTabs} from '@/components/ScheduleTabs';
import {Footer, SiteHeader} from '@/components/SiteHeader';
import {MatchdayLink} from '@/components/matchday-intro/MatchdayLink';
import {createPublicScheduleService} from '@/core/createPublicScheduleService';
import {createPublicStandingsService} from '@/core/createPublicStandingsService';
import type {TeamStanding} from '@/services/standings/StandingsTypes';
import styles from './schedule.module.css';
import {scheduleEasternDate, splitRoundByRelevance} from './roundVisibility';

export const revalidate = 21_600;

function formatRecord(standing: TeamStanding | undefined): string {
  if (!standing) return '0–0';
  const ties = Math.max(0, standing.gamesPlayed - standing.wins - standing.losses);
  return ties > 0
    ? `${standing.wins}–${standing.losses}–${ties}`
    : `${standing.wins}–${standing.losses}`;
}

export default async function SchedulePage() {
  const [publicMatches, standings] = await Promise.all([
    createPublicScheduleService().getPublishedEvents(),
    createPublicStandingsService().getActiveSeasonStandings(),
  ]);
  const standingsByTeam = new Map(
    (standings?.entries ?? []).map((entry) => [entry.team.id, entry]),
  );
  const groupedRounds = new Map<string, (typeof publicMatches)[number][]>();

  for (const match of publicMatches) {
    const round = groupedRounds.get(match.roundId) ?? [];
    round.push(match);
    groupedRounds.set(match.roundId, round);
  }

  const today = scheduleEasternDate();
  const rounds = Array.from(groupedRounds.entries()).map(([roundId, matches], index) => ({
    roundId,
    roundNumber: index + 1,
    month: new Intl.DateTimeFormat('en-US', {month: 'long'}).format(matches[0].dateTime),
    matches,
    ...splitRoundByRelevance(matches, today),
  }));

  function renderMatchCards(matches: typeof publicMatches) {
    return (
      <div className={styles.matches}>
        {matches.map((match) => {
          const awayStanding = standingsByTeam.get(match.awayTeamId);
          const homeStanding = standingsByTeam.get(match.homeTeamId);
          return (
            <article className={styles.match} key={match.id}>
              <a className={styles.matchLink} href={match.href}>
                <div className={styles.matchMeta}>
                  <span>{match.date}</span>
                  <span>{match.time}</span>
                </div>
  
                <div className={styles.teams}>
                  <span className={styles.team}>
                    {awayStanding?.team.logo ? (
                      <img
                        className={styles.teamLogo}
                        src={awayStanding.team.logo}
                        data-cc-team-logo={match.awayTeamId}
                        alt={`${match.away} logo`}
                        loading="lazy"
                      />
                    ) : null}
                    <span className={styles.teamCopy}>
                      <strong>{match.away}</strong>
                      <small>{formatRecord(awayStanding)}</small>
                    </span>
                  </span>
  
                  <span className={styles.at} aria-hidden="true">@</span>
  
                  <span className={`${styles.team} ${styles.homeTeam}`}>
                    <span className={`${styles.teamCopy} ${styles.homeCopy}`}>
                      <strong>{match.home}</strong>
                      <small>{formatRecord(homeStanding)}</small>
                    </span>
                    {homeStanding?.team.logo ? (
                      <img
                        className={styles.teamLogo}
                        src={homeStanding.team.logo}
                        data-cc-team-logo={match.homeTeamId}
                        alt={`${match.home} logo`}
                        loading="lazy"
                      />
                    ) : null}
                  </span>
                </div>
              </a>
  
              <div className={styles.matchFooter}>
                {match.directionsUrl ? (
                  <a
                    className={styles.courseLink}
                    href={match.directionsUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {match.course}
                  </a>
                ) : (
                  <span className={styles.courseLink}>{match.course}</span>
                )}
                <MatchdayLink className={styles.matchdayLink} href={match.href} matchDate={match.scheduledDate}>Matchday →</MatchdayLink>
              </div>
            </article>
          );
        })}
      </div>
    );
  }

  return (
    <>
      <SiteHeader />
      <main className={`shell page-shell schedule-page ${styles.page}`}>
        <header className={styles.pageHeader}>
          <h1>Schedule</h1>
          <p>Away team is listed first. Tap any matchup to open Matchday.</p>
        </header>

        <ScheduleTabs active="clash" />
        {rounds.length ? (
          <>
            <div className={styles.seasonBanner}>
              <strong>2026–27 Regular Season</strong>
              <span>{publicMatches.length} matchups · {rounds.length} rounds</span>
            </div>

            <div className={styles.rounds}>
              {rounds.map((round) => (
                <details className={styles.roundCard} key={round.roundId} open={round.active.length>0}>
                  <summary className={styles.roundRail}>
                    <span className={styles.roundKicker}>Round {round.roundNumber}</span>
                    <h2>{round.month}</h2>
                    <small>
                      <span className={styles.roundCount}>{round.matches.length} matchups</span>
                      <span>{round.active.length ? `${round.active.length} remaining` : 'Past'}</span>
                    </small>
                  </summary>
                  {round.active.length>0&&round.earlier.length>0&&(
                    <details className={styles.earlierMatches}>
                      <summary>Earlier matchups ({round.earlier.length})</summary>
                      {renderMatchCards(round.earlier)}
                    </details>
                  )}
                  {renderMatchCards(round.active.length ? round.active : round.matches)}
                </details>
              ))}
            </div>
          </>
        ) : (
          <div className={styles.empty}>No published matches are currently available.</div>
        )}
      </main>
      <Footer />
    </>
  );
}
