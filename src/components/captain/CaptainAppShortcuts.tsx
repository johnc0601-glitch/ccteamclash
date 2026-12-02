import Link from 'next/link';
import styles from './PwaCaptainHub.module.css';

export function CaptainAppShortcuts({pendingCount, rosterCount}: {pendingCount: number; rosterCount: number}) {
  return <nav className={styles.actions} aria-label="Mobile captain shortcuts">
    <Link href="#season-requests"><b>Player requests</b><span>{pendingCount ? `${pendingCount} waiting` : 'Nothing pending'}</span></Link>
    <Link href="#team-roster"><b>Team roster</b><span>{rosterCount} active players</span></Link>
    <Link href="/clubhouse"><b>Clubhouse</b><span>Team activity</span></Link>
    <Link href="#team-appearance"><b>Team settings</b><span>Logo &amp; colors</span></Link>
  </nav>;
}
