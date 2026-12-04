import {BRAND_LOGO} from '@/shared/constants';
import styles from './RouteFeedback.module.css';

export default function Loading(){
 return <main className={styles.shell} data-route-loading="true">
  <section className={styles.card} data-loading-card role="status" aria-live="polite" aria-busy="true">
   <span className={styles.eyebrow} data-loading-classic>Team Clash</span>
   <div data-loading-retro-brand>
    <img src={BRAND_LOGO} alt="" width={44} height={44} />
    <div><strong>CCTEAMCLASH</strong><small>’86 EDITION</small></div>
   </div>
   <h1><span data-loading-classic>Loading your page</span><span data-loading-retro>LOADING...</span></h1>
   <div className={styles.progress} data-loading-progress aria-hidden="true"><span/></div>
   <p>Fetching the latest league information.</p>
  </section>
 </main>;
}
