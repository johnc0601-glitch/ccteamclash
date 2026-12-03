import Link from 'next/link';
import styles from './PwaCaptainHub.module.css';

export function CaptainAppShortcuts({rosterCount}: {rosterCount: number}) {
  return <nav className={styles.actions} aria-label="Mobile captain shortcuts">
    <Link href="/captain?section=roster#team-roster"><b>Team roster</b><span>{rosterCount} active players</span></Link>
    <Link href="/captain/scouting"><b>Team scouting</b><span>Explore any team</span></Link>
    <Link href="/clubhouse"><b>Clubhouse</b><span>Team activity</span></Link>
    <Link href="/captain?section=settings#team-appearance"><b>Team settings</b><span>Logo &amp; colors</span></Link>
  </nav>;
}
