import styles from './RouteFeedback.module.css';

export default function Loading(){
 return <main className={styles.shell}>
  <section className={styles.card} role="status" aria-live="polite" aria-busy="true">
   <span className={styles.eyebrow}>Team Clash</span>
   <h1>Loading your page</h1>
   <div className={styles.progress} aria-hidden="true"><span/></div>
   <p>Fetching the latest league information.</p>
  </section>
 </main>;
}
