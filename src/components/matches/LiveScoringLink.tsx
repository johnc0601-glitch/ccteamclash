'use client';

import {useEffect, useState} from 'react';
import {liveScoringWindowRemainingMs} from '@/services/matches/LiveScoringLink';
import styles from './LiveScoringLink.module.css';

export function LiveScoringLink({href, matchup}: {href: string; matchup: string}) {
  const [expiredHref, setExpiredHref] = useState<string | null>(null);
  // Even on an open or briefly cached page, remove the button at the cutoff.
  useEffect(() => {
    const remaining = liveScoringWindowRemainingMs(new Date());
    const deadline = Date.now() + remaining;
    const expire = () => setExpiredHref(href);
    const timer = window.setTimeout(expire, remaining);
    const onVisibility = () => { if (Date.now() >= deadline) expire(); };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [href]);
  if (expiredHref === href) return null;

  return (
    <a
      className={styles.link}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`LIVE SCORES: Follow live scoring for ${matchup} on TC Whiteboard (opens in a new tab)`}
      title="Follow live scoring on TC Whiteboard"
    >
      <strong>LIVE <span aria-hidden="true">(•)</span></strong>
    </a>
  );
}
