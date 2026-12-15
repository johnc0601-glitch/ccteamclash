import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import styles from "./levelup.module.css";
import { ArchiveCards } from "./ArchiveCards";
import { seasonEvents } from "./seasonArchive";
import { annual } from "./participation2026";

export const metadata: Metadata = {
  title: { absolute: "Level Up Disc Golf | Youth League · Wilmington, NC" },
  description: "A youth disc golf league in Wilmington, North Carolina. Learn the game, build confidence, and enjoy time outdoors.",
  robots: { index: false, follow: false },
};

const links = [
  { href: "#about", label: "About" },
  { href: "#season", label: "Our season" },
  { href: "/levelup/stories", label: "Stories" },
  { href: "#next", label: "What's next" },
];

export default function LevelUpPage() {
  return (
    <div className={styles.site}>
      <header className={styles.header}>
        <div className={styles.wrap + " " + styles.nav}>
          <Link href="/levelup" className={styles.brand} aria-label="Level Up Disc Golf homepage">
            <Image src="/levelup/level-up-retro-logo.svg" width={100} height={100} className={styles.headerLogo} alt="Level Up Disc Golf Youth League" unoptimized />
          </Link>
          <nav aria-label="Level Up navigation" className={styles.links}>
            {links.map(({ href, label }) => <a key={href} href={href}>{label}</a>)}
          </nav>
        </div>
      </header>
      <main>
        <section className={styles.hero} aria-labelledby="levelup-heading">
          <div className={styles.wrap + " " + styles.heroGrid}>
            <div>
              <p className={styles.kicker}>WILMINGTON, NORTH CAROLINA</p>
              <h1 id="levelup-heading">A game for<br />a lifetime<span>.</span></h1>
              <p className={styles.lede}>Helping the next generation of disc golfers learn, play, and grow together.</p>
              <a href="#about" className={styles.cta}>Meet Level Up <span aria-hidden="true">↗</span></a>
            </div>
            <div className={styles.logoHero}>
              <Image src="/levelup/level-up-retro-logo.svg" width={768} height={768} className={styles.heroLogo} alt="Retro Level Up Disc Golf Youth League logo with an upward arrow, Wilmington, NC" unoptimized priority />
            </div>
          </div>
        </section>
        <section id="season" className={styles.season} aria-labelledby="season-heading">
          <div className={styles.wrap + " " + styles.stats}>
            <div><p className={styles.kicker}>OUR FIRST YEAR · 2026</p><h2 id="season-heading">Look how far<br />we've come.</h2><Link href="/levelup/year-in-review" className={styles.reviewLink}>2026 year in review ↗</Link></div>
            <div className={styles.stat}><strong>{annual.players}</strong><span>Participating players*</span></div>
            <div className={styles.stat}><strong>{annual.visits}</strong><span>Attendances across {annual.sessions} events</span></div>
          </div>
          <div className={styles.wrap}><p className={styles.note}>*Provisional player count from spring and fall attendance records.</p></div>
        </section>
        <section id="about" className={styles.about} aria-labelledby="about-heading">
          <div className={styles.wrap + " " + styles.split}>
            <div><p className={styles.kicker}>THE LEVEL UP MISSION</p><h2 id="about-heading">More than a round of disc golf.</h2></div>
            <div><p>Level Up is a youth disc golf league serving Wilmington and the surrounding communities. Our goal is to introduce kids to a sport they can enjoy for the rest of their lives.</p><p>From learning to throw their first disc to building confidence on the course, we celebrate progress, friendships, and having fun outdoors.</p></div>
          </div>
        </section>
        <section id="stories" className={styles.archiveSection} aria-labelledby="stories-heading">
          <div className={styles.wrap}>
            <p className={styles.kicker}>THE 2026 SEASON</p>
            <div className={styles.archiveBar}><h2 id="stories-heading">From the fairway.</h2><Link href="/levelup/stories" className={styles.archiveLink}>Explore the season archive ↗</Link></div>
            <ArchiveCards events={seasonEvents.slice(0, 3)} />
          </div>
        </section>
        <section id="next" className={styles.next} aria-labelledby="next-heading">
          <div className={styles.wrap}>
            <p className={styles.kicker}>COMING NEXT SEASON</p>
            <h2 id="next-heading">Keep leveling up.</h2>
            <div className={styles.cards}>
              <article><span>01 / GROW</span><h3>Another season</h3><p>More opportunities to learn, practice, and play together.</p></article>
              <article><span>02 / THROW</span><h3>Custom discs</h3><p>Our first Level Up custom discs have been ordered.</p></article>
              <article><span>03 / REPRESENT</span><h3>League shirts</h3><p>New Level Up shirts are in development. Merchandise proceeds support the youth league.</p></article>
            </div>
            <p className={styles.note}>Registration details and the next season's schedule will be announced when available.</p><Link href="/levelup/register" className={styles.reviewLink}>Spring 2027 registration ↗</Link>
          </div>
        </section>
      </main>
      <footer className={styles.footer}><div className={styles.wrap + " " + styles.footerRow}><strong>LEVEL UP DISC GOLF</strong><span>Youth League · Wilmington, NC</span><Link href="/levelup/office" className={styles.adminLink}>Admin sign in</Link><a href="#levelup-heading">Back to top ↑</a></div></footer>
    </div>
  );
}
