import Image from 'next/image';
import type {CSSProperties} from 'react';
import {signed, summarizeTeam, teamAccentForeground, type TeamRewindSnapshot} from './teamRewindSnapshot';
import {TeamRewindShare} from './TeamRewindShare';
import styles from './teamRewind.module.css';

export function TeamRewindProfile({profile}: {profile: TeamRewindSnapshot}) {
  const stats = summarizeTeam(profile);
  return <article className={styles.profile} aria-labelledby={profile.slug + '-heading'}
    style={{'--team-primary': profile.primaryColor, '--team-secondary': profile.secondaryColor, '--team-on-primary': teamAccentForeground(profile.primaryColor)} as CSSProperties}>
    <div className={styles.hero} data-rewind-reveal>
      <div className={styles.heroCopy}>
        <div className={styles.teamIdentity}>
          <Image src={profile.logo} alt={profile.name + ' logo'} width={64} height={64} unoptimized/>
          <div><span className={styles.label}>FIRST HALF / TEAM REWIND</span><h3 id={profile.slug + '-heading'}>{profile.name}</h3></div>
        </div>
        <p className={styles.headline}>{profile.headline}</p>
        <p className={styles.story}>{profile.story}</p>
      </div>
      <div className={styles.recordPanel}><strong>{stats.record}</strong><span>TEAM RECORD</span></div>
    </div>
    <section className={styles.results} aria-label="Round results">
      {profile.matches.map(match => <div className={styles.result} key={match.matchId}>
        <span className={styles.label}>ROUND {String(match.round).padStart(2, '0')}</span>
        <strong>{match.points} <small>–</small> {match.opponentPoints}</strong>
        <span>vs. {match.opponent}</span>
        <span className={styles.resultStatus}>{match.points > match.opponentPoints ? 'WIN' : match.points < match.opponentPoints ? 'LOSS' : 'TIE'}</span>
      </div>)}
      {profile.postponed && <div className={styles.result}>
        <span className={styles.label}>ROUND {String(profile.postponed.round).padStart(2, '0')}</span>
        <strong className={styles.postponedResult}>Postponed</strong>
        <span>vs. {profile.postponed.opponent}</span>
        <span className={styles.resultStatus}>NOT PLAYED</span>
      </div>}
    </section>
    <div className={styles.details}>
      <section className={styles.panel} aria-labelledby={profile.slug + '-performance'}>
        <h4 id={profile.slug + '-performance'}>{stats.pointShare > 50 ? 'Where they win.' : 'On the course.'}</h4>
        <div className={styles.primaryMetric}><strong>{stats.pointShare.toFixed(1)}%</strong><span>Official match point share · {stats.points} of {stats.points + stats.opponentPoints} points</span></div>
        <div className={styles.formatBars}>
          {stats.formats.map(f => <div key={f.label} className={styles.formatRow}>
            <span>{f.label}</span>
            <div className={styles.barTrack} aria-hidden="true"><div className={styles.barFill} style={{'--fill': f.pointShare + '%'} as CSSProperties}/><i className={styles.midpoint}/></div>
            <strong>{f.pointShare.toFixed(1)}%</strong>
          </div>)}
        </div>
        <p className={styles.qualification}>Format shares use CI-rated contests only. Dashed marker = 50%.</p>
        <div className={styles.expectation}>
          <strong>{signed(stats.aboveExpected)}</strong>
          <div><b>{stats.aboveExpected > 0 ? 'Points above expectation' : stats.aboveExpected < 0 ? 'Points below expectation' : 'Points vs. expectation'}</b><p>{stats.actual.toFixed(1)} actual vs. {stats.expected.toFixed(1)} expected CI-rated contest points.</p></div>
        </div>
      </section>
      <section className={styles.panel} aria-labelledby={profile.slug + '-participation'}>
        <h4 id={profile.slug + '-participation'}>Showing up.</h4>
        <div className={styles.primaryMetric}><strong>{profile.uniquePlayers}</strong><span>Different players with recorded results</span></div>
        <div className={styles.supportMetrics}>
          <div><strong>{stats.averageParticipants.toLocaleString('en-US', {maximumFractionDigits: 1})}</strong><span>Average players per matchday</span></div>
          <div><strong>{profile.travelMiles}</strong><span>Estimated team round-trip miles</span></div>
        </div>
        <div className={styles.attendanceLine}>
          {profile.matches.map(m => <div key={m.round}><span>R{m.round}</span><b>{m.participants}</b></div>)}
          {profile.postponed && <div><span>R{profile.postponed.round}</span><b aria-label="Postponed">—</b></div>}
        </div>
        <p className={styles.qualification}>Distinct recorded players, not roster commitments. Travel is an estimate from the existing snapshot.</p>
      </section>
    </div>
    <section className={styles.spotlight} aria-label="Clash Index movement">
      <div><span className={styles.label}>TEAM CI MOVEMENT</span><strong>{signed(profile.netCi)}</strong><p>Sum of player CI changes across the first three rounds.</p></div>
      <div><span className={styles.label}>PLAYER SPOTLIGHT</span><strong>{signed(profile.spotlight.gain)}</strong><h4>{profile.spotlight.name}</h4><p>{profile.spotlight.detail}</p></div>
    </section>
    <TeamRewindShare profile={profile}/>
    <p className={styles.qualification}>Frozen December 14, 2026 snapshot. Published results from Rounds 1–3; CI metrics use the recorded rating facts, not a new calculation.{profile.postponed && ' Postponed match excluded from totals and averages.'}</p>
  </article>;
}
