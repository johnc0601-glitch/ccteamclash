import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import styles from "./coming-soon.module.css";

export const metadata: Metadata = {
  title: { absolute: "Level Up Disc Golf | Coming Soon" },
  description: "The future home of Level Up Disc Golf Youth League in Wilmington, North Carolina. Spring 2027 registration coming soon.",
  alternates: { canonical: "https://levelupdg.com/" },
  robots: { index: true, follow: false },
  icons: { icon: "/levelup/level-up-retro-logo.svg" },
};

export default function ComingSoon() {
  return (
    <main className={styles.page}>
      <div className={styles.content}>
        <Image className={styles.logo} src="/levelup/level-up-retro-logo.svg" alt="Level Up Disc Golf Youth League" width={768} height={768} unoptimized priority />
        <p className={styles.location}>Wilmington, NC</p>
        <h1>The future home of<br className={styles.break} /> Level Up Disc Golf<span>.</span></h1>
        <p className={styles.intro}>A new season. A new website. More opportunities to grow the game.</p>
        <div className={styles.registration}>Spring 2027 registration coming soon.</div>
      </div>
      <footer className={styles.footer}><Link href="/levelup/office">Admin sign in</Link></footer>
    </main>
  );
}
