import Image from "next/image";
import Link from "next/link";
import type { LeagueEvent } from "./seasonArchive";
import { formatEventDate } from "./seasonArchive";
import styles from "./levelup.module.css";

export function EventPhoto({ event }: { event: LeagueEvent }) {
  return (
    <div className={styles.eventPhoto}>
      {event.photo ? <Image src={event.photo.src} alt={event.photo.alt} fill sizes="(max-width: 740px) 100vw, 380px" style={{objectFit:"cover"}} /> : <div className={styles.photoPlaceholder}><span aria-hidden="true">↗</span><small>PHOTO TO BE SELECTED</small></div>}
    </div>
  );
}

export function ArchiveCards({ events }: { events: readonly LeagueEvent[] }) {
  return <div className={styles.archiveGrid}>{events.map(event => (
    <article className={styles.archiveCard} key={event.slug}>
      <Link href={"/levelup/stories/" + event.slug}>
        <EventPhoto event={event} />
        <div className={styles.archiveCardBody}>
          {event.date ? <time dateTime={event.date}>{formatEventDate(event.date)}</time> : <span className={styles.eventDate}>{event.dateLabel ?? "Date to be confirmed"}</span>}
          <h3>{event.course}</h3>
          <p>{event.city}, NC{event.detail ? " · " + event.detail : ""}</p>
          {event.attendance !== undefined && <p><strong>{event.attendance} players attended</strong></p>}
          <span className={styles.archiveLink}>Event details <span aria-hidden="true">↗</span></span>
        </div>
      </Link>
    </article>
  ))}</div>;
}

export function ArchiveHeader() {
  return <header className={styles.header}><div className={styles.wrap + " " + styles.nav}>
    <Link href="/levelup" className={styles.brand} aria-label="Level Up homepage"><Image src="/levelup/level-up-retro-logo.svg" width={100} height={100} className={styles.headerLogo} alt="Level Up Disc Golf Youth League" unoptimized /></Link>
    <nav aria-label="Level Up navigation" className={styles.links}><Link href="/levelup">Home</Link><Link href="/levelup/stories">Season archive</Link><Link href="/levelup/year-in-review">Year in review</Link><Link href="/levelup#next">What's next</Link></nav>
  </div></header>;
}

export function ArchiveFooter() {
  return <footer className={styles.footer}><div className={styles.wrap + " " + styles.footerRow}><strong>LEVEL UP DISC GOLF</strong><span>Youth League · Wilmington, NC</span><Link href="/levelup/office" className={styles.adminLink}>Admin sign in</Link><Link href="/levelup">Return home ↗</Link></div></footer>;
}
