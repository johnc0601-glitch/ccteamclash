'use client';

import Link from 'next/link';
import styles from './RouteFeedback.module.css';

export default function RouteError({reset}:{error:Error & {digest?:string};reset:()=>void}){
 return <main className={styles.shell}>
  <section className={styles.card} aria-labelledby="route-error-heading">
   <span className={styles.eyebrow}>Team Clash</span>
   <h1 id="route-error-heading">Page temporarily unavailable</h1>
   <p>Check your connection and try loading the page again.</p>
   <p>If you were saving a response, check its saved status before submitting again. We cannot confirm whether the request reached the server.</p>
   <div className={styles.actions}>
    <button type="button" onClick={reset}>Retry page</button>
    <Link href="/" prefetch={false}>Home</Link>
   </div>
  </section>
 </main>;
}
