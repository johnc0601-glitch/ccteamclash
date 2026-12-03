import Link from 'next/link';
import type {CSSProperties} from 'react';
import type {MatchResult} from '@/domain/results/MatchResult';
import type {Match} from '@/domain/schedule/Match';
import type {PersonalAttendance} from '@/domain/match-roster/MatchAttendance';
import type {PublicMatchday} from '@/services/matches/MatchdayService';
import type {PublicMatchPrediction} from '@/services/teamStrength/PublicMatchPrediction';
import {
  formatPwaPredictionPercent,
  getPwaMatchdayPhaseCopy,
  resolvePwaMatchdayPhase,
} from '@/components/matches/PwaMatchdayPhase';
import styles from './PwaMatchdayHub.module.css';

export function PwaMatchdayHub({
  matchday,
  match,
  result,
  prediction,
  attendance,
  preparationHref,
  preparationUnavailable=false,
  hasPotluckMenu=false,
  hasManagedRoster,
  locked,
  lockedRostersReady,
  canManageRoster,
  printHref,
  liveScoringHref,
  roundLabel,
}: {
  matchday: PublicMatchday;
  match: Match;
  result: MatchResult | undefined;
  prediction: PublicMatchPrediction | undefined;
  attendance: PersonalAttendance | undefined;
  preparationHref?:string;
  preparationUnavailable?:boolean;
  hasPotluckMenu?:boolean;
  hasManagedRoster: boolean;
  locked: boolean;
  lockedRostersReady: boolean;
  canManageRoster: boolean;
  printHref?: string;
  liveScoringHref?: string;
  roundLabel?: string;
}) {
  const phase = resolvePwaMatchdayPhase(match, Boolean(result));
  const phaseCopy = getPwaMatchdayPhaseCopy(phase);
  const awayChance = prediction?.state === 'calculated' ? prediction.awayChanceOfVictory : null;
  const homeChance = prediction?.state === 'calculated' ? prediction.homeChanceOfVictory : null;
  const awayPercent = awayChance === null ? null : formatPwaPredictionPercent(awayChance);
  const homePercent = homeChance === null ? null : formatPwaPredictionPercent(homeChance);
  const style = {
    '--pwa-away': matchday.awayTeam.team?.primaryColor || '#0b4fb3',
    '--pwa-home': matchday.homeTeam.team?.primaryColor || '#a20b78',
  } as CSSProperties;

  return (
    <section className={styles.hub} data-pwa-surface="matchday" style={style} aria-label="Matchday overview">
      <div className={styles.state}>
        <span data-phase={phase}>{phaseCopy.label}{roundLabel ? ' · '+roundLabel : ''}</span>
        <strong>{phase === 'upcoming' ? (locked ? (lockedRostersReady ? 'Official rosters locked' : 'Roster lock passed · official rosters pending') : 'Prepare for Matchday') : phaseCopy.detail}</strong>
      </div>

      <div className={styles.matchup}>
        <Team
          name={matchday.awayTeam.name}
          logo={matchday.awayTeam.logo}
          score={result?.awayScore ?? undefined}
          side="away"
        />
        <div className={styles.center}>
          <b>{result ? 'FINAL' : 'VS'}</b>
          <span>{matchday.date}</span>
        </div>
        <Team
          name={matchday.homeTeam.name}
          logo={matchday.homeTeam.logo}
          score={result?.homeScore ?? undefined}
          side="home"
        />
      </div>

      <div className={styles.meta}>
        <span>{matchday.time}</span>
        {matchday.courseDetails?.mapUrl ? (
          <a href={matchday.courseDetails.mapUrl} target="_blank" rel="noreferrer">
            {matchday.courseDetails.name}
          </a>
        ) : (
          <span>{matchday.courseDetails?.name ?? matchday.course}</span>
        )}
      </div>

      {prediction?.state === 'calculated' && awayPercent !== null && homePercent !== null ? (
        <div className={styles.prediction}>
          <div className={styles.predictionSides}>
            <div>
              <span>{matchday.awayTeam.team?.shortName || matchday.awayTeam.name}</span>
              <strong>{awayPercent}%</strong>
            </div>
            <div>
              <strong>{homePercent}%</strong>
              <span>{matchday.homeTeam.team?.shortName || matchday.homeTeam.name}</span>
            </div>
          </div>
          <div className={styles.predictionTrack} aria-label={`${matchday.awayTeam.name} ${awayPercent}%, ${matchday.homeTeam.name} ${homePercent}%`}>
            <i style={{width: `${awayPercent}%`}} />
          </div>
          <small>{prediction.stageLabel}</small>
        </div>
      ) : null}

      {attendance ? (
        <div className={styles.personal}>
          <div>
            <span>Your availability</span>
            <strong>{attendance.status === 'Playing' ? 'Yes' : attendance.status === 'NotPlaying' ? 'No' : 'Not answered'}</strong>
          </div>
          {preparationUnavailable ? <em>Response unavailable</em> : attendance.attendanceOpen
            ? <a href="#app-availability">Change</a>
            : <em>Locked</em>}
        </div>
      ) : null}

      <nav className={styles.shortcuts} aria-label="Matchday sections">
        {liveScoringHref ? <a className={styles.primaryShortcut} href={liveScoringHref} target="_blank" rel="noreferrer">Live scoring</a> : null}
        {result ? <a className={styles.primaryShortcut} href="#app-results">Results</a> : null}
        {canManageRoster ? <Link className={styles.primaryShortcut} href={hasManagedRoster ? '#app-captain-roster' : '?manage=roster#app-captain-roster'}>Manage roster</Link> : null}
        {printHref && lockedRostersReady ? <Link href={printHref} prefetch={false}>Print locked rosters</Link> : null}
        {preparationHref ? <Link className={styles.primaryShortcut} href={preparationHref}>{hasPotluckMenu?'Attendance & potluck':'Matchday preparation'}</Link> : attendance ? <a href="#app-availability">Availability</a> : null}
        <a href="#app-match-rosters">{locked ? 'Locked rosters' : 'Rosters'}</a>
        <a href="#app-preview">Preview</a>
        <a href="#app-course">Course</a>
        <a href="#app-match-feed">Feed</a>
      </nav>

      {phase === 'postponed' || phase === 'rain' || phase === 'cancelled' ? (
        <Link className={styles.scheduleLink} href="/schedule">View league schedule</Link>
      ) : null}
    </section>
  );
}

function Team({
  name,
  logo,
  score,
  side,
}: {
  name: string;
  logo: string;
  score: number | undefined;
  side: 'away' | 'home';
}) {
  return (
    <div className={styles.team} data-side={side}>
      <div className={styles.logo}>
        {logo ? <img src={logo} alt="" /> : <span>{initials(name)}</span>}
      </div>
      <strong>{name}</strong>
      {score !== undefined ? <b>{score}</b> : <small>{side === 'away' ? 'Away' : 'Home'}</small>}
    </div>
  );
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
}
