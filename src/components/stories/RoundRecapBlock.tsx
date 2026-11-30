import {RecapMatchdayHeader, type RecapTeam} from './RecapMatchdayHeader';
import type {CSSProperties} from 'react';
import Link from 'next/link';
import styles from './RecapMatchdayHeader.module.css';

type RecapBlockKind = 'match' | 'pulse' | 'discovery' | 'mover' | 'upcoming' | 'preview';

function cleanParts(paragraph: string): string[] {
  return paragraph.split('|').map((item) => item.trim());
}

/**
 * A small editable block grammar for commissioner Round Recap stories.
 *
 * :::match|Home Team|23|Away Team|13|October 3|Burnt Mill Creek
 * :::pulse|Singles upset|Richie Absher over Derek Hynds|22%|Pre-match win chance
 * :::discovery|Underdogs Had Their Day|21 upsets|Underdogs won 21 of 106 contests.
 * :::mover|1|Hastin McGill|Beast Mode|+25|918 to 943
 * :::preview|Away Team|2–0|Home Team|1–1|December 5 · 9 AM|Course|public-match-slug
 * :::upcoming|Beast Mode|Dark Knights|Two strong teams meet in Round 2.
 *
 * All blocks are ordinary editable paragraph text in the existing Story Manager.
 * Non-recap stories and ordinary paragraphs keep their existing rendering.
 */
export function RoundRecapBlock({
  paragraph,
  teams = {},
}: {
  paragraph: string;
  teams?: Record<string, RecapTeam>;
}) {
  if (!paragraph.startsWith(':::')) return null;
  const [tag, ...parts] = cleanParts(paragraph.slice(3));
  const kind = tag as RecapBlockKind;

  if (kind === 'preview' && parts.length >= 7) {
    const [away, awayRecord, home, homeRecord, date, course, slug] = parts;
    const team = (name: string) => teams[name.toLowerCase()];
    const color = (name: string) => {
      const value = team(name)?.primaryColor;
      return value && /^#[0-9a-fA-F]{6}$/.test(value) ? value : '#687782';
    };
    const colors = {'--match-away': color(away), '--match-home': color(home)} as CSSProperties;
    const side = (name: string, label: string) => {
      const logo = team(name)?.logo;
      return <div className={styles.team} data-side={label === 'Home' ? 'home' : 'away'}>
        {logo && (logo.startsWith('/') || /^https:\/\//.test(logo)) ? <img className={styles.logo} src={logo} alt={name + ' logo'} loading="lazy" /> : <span className={styles.logoFallback} aria-hidden="true">{name.split(/\s+/).map(part => part[0]).slice(0, 3).join('')}</span>}
        <strong>{name}</strong><span>{label}</span>
      </div>;
    };
    return <section className={styles.recapHeader} style={colors} aria-label={away + ' versus ' + home + ', Round 3 preview'}>
      <div className={styles.teams}>
        {side(away, 'Away')}
        <div className={styles.scoreboard}>
          <span className={styles.final}>Round preview</span>
          <div style={{fontWeight: 900, fontSize: 'clamp(15px, 3vw, 24px)', color: '#fff', whiteSpace: 'nowrap'}}>{awayRecord} · {homeRecord}</div>
          <span style={{fontSize: 10, color: '#cfd6da'}}>Season records</span>
          {/^[a-z0-9-]+$/.test(slug) ? <Link href={'/matches/' + slug} style={{color: '#f6c849', fontSize: 11, fontWeight: 800}}>Matchday →</Link> : null}
        </div>
        {side(home, 'Home')}
      </div>
      <div className={styles.meta}><span>{date}</span><span className={styles.separator} aria-hidden="true">·</span><span>{course}</span></div>
    </section>;
  }

  if (kind === 'match' && parts.length >= 6) {
    const [home, homeScore, away, awayScore, date, course] = parts;
    return (
      <RecapMatchdayHeader
        homeName={home}
        homeScore={homeScore}
        awayName={away}
        awayScore={awayScore}
        date={date}
        course={course}
        teams={teams}
      />
    );
  }

  if (kind === 'pulse' && parts.length >= 3) {
    const [category, subject, probability, explanation = 'Pre-match win chance'] = parts;
    return (
      <article className="round-recap-pulse" aria-label={category}>
        <div className="round-recap-pulse-text">
          <div className="round-recap-pulse-type">Clash Pulse · {category}</div>
          <strong>{subject}</strong>
        </div>
        <div className="round-recap-pulse-value">
          <strong>{probability}</strong>
          <span>{explanation}</span>
        </div>
      </article>
    );
  }

  if (kind === 'discovery' && parts.length >= 3) {
    const [heading, value, description] = parts;
    return (
      <article className="round-recap-discovery">
        <div className="round-recap-discovery-top">
          <h3>{heading}</h3>
          <strong>{value}</strong>
        </div>
        <p>{description}</p>
      </article>
    );
  }

  if (kind === 'mover' && parts.length >= 5) {
    const [position, player, team, change, movement] = parts;
    return (
      <div className="round-recap-mover">
        <span className="round-recap-mover-rank">{position}</span>
        <span className="round-recap-mover-player"><strong>{player}</strong><small>{team}</small></span>
        <span className="round-recap-mover-change"><strong>{change}</strong><small>{movement}</small></span>
      </div>
    );
  }

  if (kind === 'upcoming' && parts.length >= 3) {
    const [away, home, detail] = parts;
    return (
      <article className="round-recap-upcoming">
        <strong>{away} <span>at</span> {home}</strong>
        <p>{detail}</p>
      </article>
    );
  }

  // Malformed custom blocks are shown as plain text rather than silently lost.
  return <p className="article-paragraph">{paragraph}</p>;
}

export function isRoundRecapBlock(paragraph: string): boolean {
  return paragraph.trim().startsWith(':::');
}
