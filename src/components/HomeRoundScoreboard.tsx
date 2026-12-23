import type {CSSProperties} from 'react';
import {Fragment} from 'react';
import type {Team} from '@/models/Team';
import type {PublicScheduleEvent} from '@/domain/schedule/ScheduleService';
import type {HomepagePublishedScore} from '@/services/home/HomepageDataService';
import {createSlug} from '@/shared/utils';
import {getLiveScoringHref} from '@/services/matches/LiveScoringLink';
import {MatchdayLink} from '@/components/matchday-intro/MatchdayLink';
import {LiveScoringLink} from '@/components/matches/LiveScoringLink';
import {TeamMatchLogo} from './MatchCard';
import styles from './HomeRoundScoreboard.module.css';

type Props = {
  matches: PublicScheduleEvent[];
  teams: Team[];
  today: string;
  publishedScores: Map<string, HomepagePublishedScore>;
};

export function HomeRoundScoreboard({matches, teams, today, publishedScores}: Props) {
  // Group the public schedule, not a hard-coded round. Keep the existing
  // within-date match order, even when a round spans multiple dates.
  const groups = new Map<string, PublicScheduleEvent[]>();
  for (const match of matches) {
    const key = match.scheduledDate ?? match.date;
    const group = groups.get(key);
    if (group) group.push(match);
    else groups.set(key, [match]);
  }

  if (!matches.length) return null;

  return (
    <div className={styles.grid}>
      {[...groups].map(([key, group]) => (
        <Fragment key={key}>
          <h3 className={styles.dateHeading}>{group[0].date}</h3>
          {group.map((match) => (
            <ScoreboardCard
              key={match.id}
              match={match}
              teams={teams}
              today={today}
              result={publishedScores.get(match.id)}
            />
          ))}
        </Fragment>
      ))}
    </div>
  );
}

function ScoreboardCard({match, teams, today, result}: {
  match: PublicScheduleEvent;
  teams: Team[];
  today: string;
  result?: HomepagePublishedScore;
}) {
  const awayTeam = findTeam(teams, match.awayTeamId, match.away);
  const homeTeam = findTeam(teams, match.homeTeamId, match.home);
  const isMatchday = match.scheduledDate === today;
  const isPast = Boolean(match.scheduledDate && match.scheduledDate < today);
  const awayWins = Boolean(result && result.awayScore > result.homeScore);
  const homeWins = Boolean(result && result.homeScore > result.awayScore);
  const liveHref = getLiveScoringHref(match, {today, hasPublishedResult: Boolean(result)});
  const state = result ? 'Final' : isMatchday ? 'Matchday' : isPast ? 'Result pending' : 'Upcoming';
  const name = `${match.away} at ${match.home}`;
  const label = `${name}, ${match.date}, ${match.course}, ${match.time}. ${state}${result ? `: ${result.awayScore} to ${result.homeScore}` : ''}`;
  const accents = {
    '--away-accent': awayTeam?.primaryColor || 'var(--cc-panel-border)',
    '--home-accent': homeTeam?.primaryColor || 'var(--cc-panel-border)',
  } as CSSProperties;

  return (
    <article className={styles.card} data-cc-surface="card" style={accents}>
      <MatchdayLink className={styles.matchLink} href={match.href} matchDate={match.scheduledDate} aria-label={label}>
        <span className={styles.cardDate}>{match.date}</span>
        <div className={styles.matchup}>
          <div className={styles.team}>
            <TeamMatchLogo name={match.away} logo={awayTeam?.logo} />
            <strong className={styles.teamName}>{match.away}</strong>
          </div>
          <div className={styles.center}>
            {result ? (
              <>
                <span className={styles.status}>Final</span>
                <span className={styles.score} data-cc-type="numeric">
                  <strong className={awayWins ? styles.winner : undefined}>{result.awayScore}</strong>
                  <span className={styles.scoreDash} aria-hidden="true">–</span>
                  <strong className={homeWins ? styles.winner : undefined}>{result.homeScore}</strong>
                </span>
              </>
            ) : (
              <>
                <strong className={styles.versus}>VS</strong>
                {isPast || isMatchday ? (
                  <span className={styles.status}>{isPast ? 'Pending' : 'Matchday'}</span>
                ) : null}
              </>
            )}
          </div>
          <div className={`${styles.team} ${styles.home}`}>
            <TeamMatchLogo name={match.home} logo={homeTeam?.logo} />
            <strong className={styles.teamName}>{match.home}</strong>
          </div>
        </div>
        <div className={styles.meta}>
          <span className={styles.course}>
            <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 10c0 5-8 10-8 10S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>
            </svg>
            {match.course}
          </span>
          <span className={styles.time}>{match.time}</span>
          <svg className={styles.chevron} aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m9 18 6-6-6-6"/>
          </svg>
        </div>
      </MatchdayLink>
      {liveHref ? (
        <div className={styles.liveAction}>
          <LiveScoringLink href={liveHref} matchup={name} />
        </div>
      ) : null}
    </article>
  );
}

function findTeam(teams: Team[], id: string, name: string) {
  return teams.find((team) => team.id === id) ??
    teams.find((team) => createSlug(team.name) === createSlug(name));
}
