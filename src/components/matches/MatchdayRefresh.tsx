'use client';
import {useEffect} from 'react';
import {useRouter} from 'next/navigation';

/** Refresh open matchday pages, plus visible pre-match Clash Lines every minute. */
export function MatchdayRefresh({date, followClashLine = false, rosterDeadlineAt}: {date: string | null; followClashLine?: boolean; rosterDeadlineAt?:number}) {
  const router = useRouter();
  useEffect(() => {
    if (!date) return;
    const refresh = () => {
      const today = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());
      if (document.visibilityState === 'visible' && (followClashLine || today >= date || (rosterDeadlineAt!==undefined && Math.abs(Date.now()-rosterDeadlineAt)<4*60*60*1000))) router.refresh();
    };
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {window.clearInterval(timer); document.removeEventListener('visibilitychange', refresh);};
  }, [date, followClashLine, rosterDeadlineAt, router]);
  return null;
}
