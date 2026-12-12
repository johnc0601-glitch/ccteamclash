import {RecapMatchdayHeader, type RecapTeam} from './RecapMatchdayHeader';
import type {CSSProperties, ReactNode} from 'react';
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
  hidePreviewLink = false,
  renderText = value => value,
}: {
  paragraph: string;
  teams?: Record<string, RecapTeam>;
  hidePreviewLink?: boolean;
  renderText?: (value: string) => ReactNode;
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
    const neutral = /neutral site/i.test(course);
    const side = (name: string, record: string, homeSide: boolean) => {
      const logo = team(name)?.logo;
      const logoStyle = {width: 'clamp(46px, 13.5vw, 88px)', height: 'clamp(46px, 13.5vw, 88px)', flexShrink: 0};
      return <div style={{position: 'relative', zIndex: 1, display: 'flex', flexDirection: homeSide ? 'row-reverse' : 'row', alignItems: 'center', gap: 8, minWidth: 0, textAlign: homeSide ? 'right' : 'left'}}>
        {logo && (logo.startsWith('/') || /^https:\/\//.test(logo))
          ? <img className={styles.logo} style={logoStyle} src={logo} alt="" loading="lazy" />
          : <span className={styles.logoFallback} style={logoStyle} aria-hidden="true">{name.split(/\s+/).map(part => part[0]).slice(0, 3).join('')}</span>}
        <div style={{minWidth: 0}}>
          <strong style={{display: 'block', fontFamily: 'var(--cc-font-display)', fontWeight: 900, fontStyle: 'italic', textTransform: 'uppercase', fontSize: 'clamp(13px, 3.6vw, 23px)', lineHeight: 1.12, color: '#fff', overflowWrap: 'anywhere'}}>{name}</strong>
          <span style={{display: 'block', marginTop: 5, fontSize: 15, fontWeight: 800, color: '#e0e5e8', lineHeight: 1.1, fontVariantNumeric: 'tabular-nums'}} aria-label={'Season record ' + record}>{record}</span>
        </div>
      </div>;
    };
    return <section className={styles.recapHeader} style={{...colors, margin: '24px 0 12px', borderRadius: 12, boxShadow: 'none'}} aria-label={away + ' versus ' + home + ', match preview'}>
      <div className={styles.teams} style={{gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)', minHeight: 'clamp(94px, 15vw, 132px)', padding: '20px 10px', gap: 7}}>
        {side(away, awayRecord, false)}
        <span style={{position: 'relative', zIndex: 1, color: '#e0e5e8', fontSize: 12, fontWeight: 900, textTransform: 'uppercase', letterSpacing: '.03em'}}>{neutral ? 'VS' : 'AT'}</span>
        {side(home, homeRecord, true)}
      </div>
      <div className={styles.meta} style={{flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: 5, minHeight: 0, padding: '10px 12px', fontSize: 12}}>
        <div style={{minWidth: 0, lineHeight: 1.35}}>
          <span>{date}</span><span aria-hidden="true"> · </span><span>{course}</span>
        </div>
        {!hidePreviewLink && /^[a-z0-9-]+$/.test(slug) ? <Link href={'/matches/' + slug} style={{color: '#f6c849', fontSize: 13, fontWeight: 800, lineHeight: 1.35, padding: '3px 8px', whiteSpace: 'nowrap'}}>Matchday Details →</Link> : null}
      </div>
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
        <p>{renderText(description)}</p>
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
        <p>{renderText(detail)}</p>
      </article>
    );
  }

  // Malformed custom blocks are shown as plain text rather than silently lost.
  return <p className="article-paragraph">{paragraph}</p>;
}

export function isRoundRecapBlock(paragraph: string): boolean {
  return paragraph.trim().startsWith(':::');
}
