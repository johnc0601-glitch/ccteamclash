import Link from 'next/link';
import {Footer, SiteHeader} from '@/components/SiteHeader';
import styles from './ClashIndex.module.css';

export default function ClashIndexPage() {
  return (
    <>
      <SiteHeader />
      <main className={`shell page-shell ${styles.page}`}>
        <header className={styles.hero}>
          <span className="eyebrow">Player ratings</span>
          <h1>Clash Index</h1>
          <p>A measure of how you perform in Coastal Clash match play.</p>
        </header>

        <section className={styles.content}>
          <p className={styles.lead}>
            <strong>Clash Index (CI) measures your performance against the competition you face, not simply how often you win.</strong>
          </p>
          <p>Every rated singles and doubles result is compared with what was expected before the match. The more unexpected the result, the greater the potential change in CI.</p>

          <h2>How Your CI Changes</h2>
          <ul className={styles.movementList}>
            <li><strong>Beat a stronger opponent</strong><span>Earn a larger increase for an unexpected win.</span></li>
            <li><strong>Win as the favorite</strong><span>Earn a smaller increase for an expected win.</span></li>
            <li><strong>Lose to a stronger opponent</strong><span>Lose very little CI when the matchup is heavily against you.</span></li>
            <li><strong>Lose as the favorite</strong><span>Expect a larger decrease when the result falls short of expectations.</span></li>
          </ul>
          <p className={styles.callout}><strong>Players should not feel heavily penalized simply because they face much stronger competition.</strong> There is no minimum CI change for a rated result.</p>

          <h2>Singles and Doubles</h2>
          <p>Singles has the greatest impact on your CI because the result reflects your individual performance.</p>
          <p>In doubles, both partners contribute to the team&apos;s expected strength, with more weight given to the higher-rated player. Both partners receive the same, smaller CI adjustment. A win or loss decided in a doubles playoff carries less weight than an outright result, without changing the official match points.</p>

          <h2>Home-Course Advantage</h2>
          <p>Familiarity with a course matters. CI accounts for home-course advantage in both singles and doubles, so visiting players are not judged as though both sides have the same familiarity. Neither team receives a home advantage at a neutral venue.</p>

          <h2>Starting CI</h2>
          <p>New players normally start with their PDGA rating. Players without an established rating receive a provisional CI until more information is available.</p>
          <p>Returning players begin with a blend of their previous season&apos;s final CI and PDGA rating. If their PDGA rating has been updated since their last Clash match, the blend is 50/50. Otherwise, the previous CI carries 80% of the weight. Players without a PDGA rating carry forward their previous CI.</p>

          <h2>Following Your Progress</h2>
          <p>CI is updated after official results are published, using ratings from before the matchday. Player ratings are displayed as whole numbers, while smaller changes are retained and shown in match history.</p>
          <p>The 2026–27 season has been recalculated using the updated CI system. Previous seasons and official team results remain unchanged.</p>
          <p>Unlike a PDGA rating, which reflects scored rounds, CI measures performance within Coastal Clash match play.</p>

          <p className={styles.finish}><strong>CI adds context to the competition. It does not change official match points or league standings.</strong></p>

          <Link className={styles.backLink} href="/stats">← Back to Stats</Link>
        </section>
      </main>
      <Footer />
    </>
  );
}
