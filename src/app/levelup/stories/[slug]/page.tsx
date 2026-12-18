import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArchiveHeader, ArchiveFooter, EventPhoto } from "../../ArchiveCards";
import { formatEventDate, leagueScheduleUrl, seasonEvents } from "../../seasonArchive";
import styles from "../../levelup.module.css";

type Props = { params: Promise<{ slug: string }> };
export function generateStaticParams() { return seasonEvents.map(event => ({slug: event.slug})); }
export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {slug} = await params;
  const event = seasonEvents.find(item => item.slug === slug);
  return { title: { absolute: event ? event.course + " | Level Up Disc Golf" : "Level Up Disc Golf" }, robots: {index:false,follow:false} };
}

export default async function EventPage({params}: Props) {
  const {slug} = await params;
  const event = seasonEvents.find(item => item.slug === slug);
  if (!event) notFound();
  const index = seasonEvents.findIndex(item => item.slug === slug);
  const older = seasonEvents[index + 1];
  const newer = seasonEvents[index - 1];
  return <div className={styles.site}><ArchiveHeader /><main className={styles.wrap + " " + styles.archivePage}>
    <Link className={styles.archiveLink} href="/levelup/stories">← Season archive</Link>
    <p className={styles.kicker + " " + styles.eventKicker}>{event.date ? <time dateTime={event.date}>{formatEventDate(event.date)}</time> : <span className={styles.eventDate}>{event.dateLabel ?? "Date to be confirmed"}</span>}</p>
    <h1 className={styles.archiveTitle}>{event.course}</h1>
    <p className={styles.archiveIntro}>{event.city}, NC{event.detail ? " · " + event.detail : ""}</p>
    {event.attendance !== undefined && <p className={styles.archiveIntro}><strong>{event.attendance} players attended</strong></p>}
    <div className={styles.detailPhoto}><EventPhoto event={event} /></div>
    <section className={styles.eventRecap}><h2>Event recap</h2>{event.recap ? <p>{event.recap}</p> : <p>Recap and photographs will be added to the archive.</p>}
      {!event.date && <p className={styles.note}>The event was rescheduled; the exact date is pending confirmation.</p>}
      {event.albumUrl && <a className={styles.archiveLink} href={event.albumUrl}>View event photo album ↗</a>}
      {event.recapSource && <p className={styles.note}>Recap adapted from the <a href={event.recapSource}>original Level Up website</a>.</p>}
      <p><a className={styles.archiveLink} href={leagueScheduleUrl}>View the league schedule on UDisc ↗</a></p>
    </section>
    <nav className={styles.eventPager} aria-label="Other league events">{newer && <Link href={"/levelup/stories/" + newer.slug}>← Newer event: {newer.course}</Link>}{older && <Link href={"/levelup/stories/" + older.slug}>Older event: {older.course} →</Link>}</nav>
  </main><ArchiveFooter /></div>;
}
