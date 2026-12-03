import type {ReactNode} from 'react';
import styles from './MatchdaySection.module.css';

export function MatchdaySection({id, title, collapsed = true, children}: {id?: string; title: string; collapsed?: boolean; children: ReactNode}) {
  if (!collapsed) return id ? <div id={id} style={{scrollMarginTop: 90}}>{children}</div> : <>{children}</>;
  return <details id={id} className={styles.section} style={id ? {scrollMarginTop:90} : undefined}><summary>{title}</summary><div className={styles.body}>{children}</div></details>;
}
