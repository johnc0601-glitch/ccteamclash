import type {CSSProperties} from 'react';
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
  now: Date;
  publishedScores: Map<string, HomepagePublishedScore>;
};

export function HomeRoundScoreboard({matches, teams, today, now, publishedScores}: Props) {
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
      {[...groups.values()].flat().map((match) => (
        <ScoreboardCard
          key={match.id}
          match={match}
          teams={teams}
          today={today}
          now={now}
          result={publishedScores.get(match.id)}
        />
      ))}
    </div>
  );
}

function ScoreboardCard({match, teams, today, now, result}: {
  match: PublicScheduleEvent;
  teams: Team[];
  today: string;
  now: Date;
  result?: HomepagePublishedScore;
}) {
  const awayTeam = findTeam(teams, match.awayTeamId, match.away);
  const homeTeam = findTeam(teams, match.homeTeamId, match.home);
  const isMatchday = match.scheduledDate === today;
  const isPast = Boolean(match.scheduledDate && match.scheduledDate < today);
  const awayWins = Boolean(result && result.awayScore > result.homeScore);
  const homeWins = Boolean(result && result.homeScore > result.awayScore);
  const liveHref = getLiveScoringHref(match, {now, hasPublishedResult: Boolean(result)});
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
          <span className={styles.cardDate}>{compactMatchDate(match.date)}</span>
          <span className={styles.course}>{match.course}</span>
          <span className={styles.time}>{match.time}</span>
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

function compactMatchDate(date: string) {
  return date.replace(/\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|June|July|August|September|October|November|December)\b/g,
    (word) => word.slice(0, 3));
}
