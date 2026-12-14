import type { Metadata } from "next";
import Link from "next/link";
import { ArchiveHeader, ArchiveFooter } from "../ArchiveCards";
import { annual, courses, fall, spring, total } from "../participation2026";
import styles from "../levelup.module.css";

export const metadata: Metadata = { title: { absolute: "2026 Year in Review | Level Up Disc Golf" }, robots:{index:false,follow:false} };
export default function ReviewPage() {
  return <div className={styles.site}><ArchiveHeader /><main>
    <section className={styles.hero}><div className={styles.wrap}><p className={styles.kicker}>SPRING + FALL 2026</p><h1>Our first year<span>.</span></h1><p className={styles.lede}>Two seasons, eight events each, and a growing community of young disc golfers.</p></div></section>
    <section className={styles.season}><div className={styles.wrap + " " + styles.reviewStats}>
      <div className={styles.stat}><strong>{annual.players}</strong><span>Participating players*</span></div>
      <div className={styles.stat}><strong>{annual.visits}</strong><span>Total attendances</span></div>
      <div className={styles.stat}><strong>{annual.sessions}</strong><span>Recorded events</span></div>
      <div className={styles.stat}><strong>{annual.returning}</strong><span>Returned for both seasons*</span></div>
    </div></section>
    <section className={styles.archiveSection}><div className={styles.wrap}>
      <p className={styles.kicker}>EIGHT EVENTS EACH</p><h2>Spring vs. fall</h2>
      <div className={styles.reviewSeasons}>{[{label:"Spring",data:spring},{label:"Fall",data:fall}].map(({label,data})=><article key={label}><h3>{label} 2026</h3><p><strong>{total(data.counts)}</strong> attendances</p><p>{data.players} participating players* · {data.counts.length} events</p><p>{(total(data.counts)/data.counts.length).toFixed(1)} average per event</p></article>)}</div>
      <div className={styles.reviewTableWrap}><table className={styles.reviewTable}><caption>Attendance by course and season</caption><thead><tr><th scope="col">Course</th><th scope="col">Spring</th><th scope="col">Fall</th><th scope="col">Total</th></tr></thead><tbody>{courses.map((course,i)=><tr key={course}><th scope="row">{course}</th><td>{spring.counts[i]}</td><td>{fall.counts[i]}</td><td>{spring.counts[i]+fall.counts[i]}</td></tr>)}</tbody><tfoot><tr><th scope="row">Total</th><td>{total(spring.counts)}</td><td>{total(fall.counts)}</td><td>{annual.visits}</td></tr></tfoot></table></div>
      <p className={styles.note}>Castle Hayne Back 9 was rescheduled in fall. The attendance record includes 14 visits for that event; the revised date is not yet confirmed.</p>
      <p className={styles.note}>*Player counts are provisional, matched by normalized names across the attendance sheets. Session totals count recorded attendance checkmarks.</p>
      <p><Link className={styles.archiveLink} href="/levelup/stories">Explore the event archive ↗</Link></p>
    </div></section>
  </main><ArchiveFooter /></div>;
}
