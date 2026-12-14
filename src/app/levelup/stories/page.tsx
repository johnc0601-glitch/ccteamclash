import type { Metadata } from "next";
import { ArchiveCards, ArchiveHeader, ArchiveFooter } from "../ArchiveCards";
import { leagueScheduleUrl, seasonEvents } from "../seasonArchive";
import styles from "../levelup.module.css";

export const metadata: Metadata = { title: { absolute: "2026 Season Archive | Level Up Disc Golf" }, robots: { index: false, follow: false } };

export default function StoriesPage() {
  return <div className={styles.site}><ArchiveHeader /><main className={styles.wrap + " " + styles.archivePage}>
    <p className={styles.kicker}>2026 · OUR FIRST SEASON</p>
    <h1 className={styles.archiveTitle}>Every round.<br />Every memory.</h1>
    <p className={styles.archiveIntro}>A look back at the courses and dates that made up our first season. More stories and photographs will be added as the archive grows.</p>
    <div className={styles.archiveBar}><h2>Event archive</h2><a href={leagueScheduleUrl} className={styles.archiveLink}>View UDisc schedule ↗</a></div>
    <ArchiveCards events={seasonEvents} />
  </main><ArchiveFooter /></div>;
}
