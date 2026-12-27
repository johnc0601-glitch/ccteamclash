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
import {LiveScoringLink} from './LiveScoringLink';
import styles from './PwaMatchdayHub.module.css';

export function PwaMatchdayHub({
  matchday,
  match,
  result,
  prediction,
  attendance,
  preparationHref,
  potluckHref,
  preparationUnavailable=false,
  hasPotluckMenu=false,
  hasManagedRoster,
  locked,
  lockedRostersReady,
  canManageRoster,
  printHref,
  liveScoringHref,
  roundLabel,
  actionsOnly=false,
}: {
  matchday: PublicMatchday;
  match: Match;
  result: MatchResult | undefined;
  prediction: PublicMatchPrediction | undefined;
  attendance: PersonalAttendance | undefined;
  preparationHref?:string;
  potluckHref?:string;
  preparationUnavailable?:boolean;
  hasPotluckMenu?:boolean;
  hasManagedRoster: boolean;
  locked: boolean;
  lockedRostersReady: boolean;
  canManageRoster: boolean;
  printHref?: string;
  liveScoringHref?: string;
  roundLabel?: string;
  actionsOnly?:boolean;
}) {
  const phase = resolvePwaMatchdayPhase(match, Boolean(result));
  const phaseCopy = getPwaMatchdayPhaseCopy(phase);
  const directionsHref = matchday.courseDetails?.mapUrl || matchday.directionsUrl;
  const preparationLabel = hasPotluckMenu ? 'Attendance & potluck' : 'My attendance & rounds';
  const showPrimaryActions = Boolean(liveScoringHref || result || canManageRoster || preparationHref || potluckHref || attendance || directionsHref);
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
      {!actionsOnly?<><div className={styles.state}>
        <span data-phase={phase}>{phase === 'final' && !result ? 'Awaiting results' : phaseCopy.label}{roundLabel ? ' · '+roundLabel : ''}</span>
        <strong>{phase === 'upcoming' ? (locked ? (lockedRostersReady ? 'Official rosters locked' : 'Roster lock passed · official rosters pending') : 'Prepare for Matchday') : phase === 'final' && !result ? 'Awaiting official results' : phaseCopy.detail}</strong>
      </div>

      <div className={styles.matchup}>
        <Team
          name={matchday.awayTeam.name}
          teamId={matchday.awayTeam.team?.id}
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
          teamId={matchday.homeTeam.team?.id}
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

      </>:null}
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
          {preparationUnavailable ? <em>Response unavailable</em> : preparationHref
            ? <Link href={preparationHref}>{attendance.attendanceOpen ? 'Change' : 'View response'}</Link>
            : attendance.attendanceOpen ? <a href="#app-availability">Change</a> : <em>Locked</em>}
        </div>
      ) : null}

      {showPrimaryActions ? <nav className={styles.primaryActions} aria-label="Matchday actions">
        {liveScoringHref ? <div className={styles.liveAction}><LiveScoringLink href={liveScoringHref} matchup={matchday.awayTeam.name+' at '+matchday.homeTeam.name} /></div> : null}
        {result ? <a className={styles.mainAction} href="#app-results">Official results</a> : null}
        {canManageRoster ? <Link className={styles.mainAction} href={hasManagedRoster ? '#app-captain-roster' : '?manage=roster#app-captain-roster'}>Manage Matchday roster</Link> : null}
        {preparationHref ? <Link className={styles.mainAction} href={preparationHref}>{preparationLabel}</Link> : attendance ? <a className={styles.mainAction} href="#app-availability">{preparationUnavailable ? 'Open preparation' : 'My attendance'}</a> : null}
        {potluckHref ? <Link className={styles.mainAction} href={potluckHref}>Team Potluck</Link> : null}
        {directionsHref ? <a className={styles.directionsAction} href={directionsHref} target="_blank" rel="noopener noreferrer">Course directions <span aria-hidden="true">↗</span></a> : null}
      </nav> : null}
      <nav className={styles.shortcuts} aria-label="More match information">
        {printHref && lockedRostersReady ? <Link href={printHref} prefetch={false}>Print locked rosters</Link> : null}
        <a href="#app-match-rosters">{locked ? 'Locked rosters' : 'Rosters'}</a>
        <a href="#app-preview">Preview</a>
        <a href="#app-course">Course details</a>
        <a href="#app-match-feed">Feed &amp; photos</a>
      </nav>

      {phase === 'postponed' || phase === 'rain' || phase === 'cancelled' ? (
        <Link className={styles.scheduleLink} href="/schedule">View league schedule</Link>
      ) : null}
    </section>
  );
}

function Team({
  name,
  teamId,
  logo,
  score,
  side,
}: {
  name: string;
  teamId?: string;
  logo: string;
  score: number | undefined;
  side: 'away' | 'home';
}) {
  return (
    <div className={styles.team} data-side={side}>
      <div className={styles.logo}>
        {logo ? <img src={logo} data-cc-team-logo={teamId} alt="" /> : <span data-cc-team-logo={teamId}>{initials(name)}</span>}
      </div>
      <strong>{name}</strong>
      {score !== undefined ? <b>{score}</b> : <small>{side === 'away' ? 'Away' : 'Home'}</small>}
    </div>
  );
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
}

