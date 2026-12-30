import Link from 'next/link';
import styles from './ScheduleTabs.module.css';
export function ScheduleTabs({active}:{active:'clash'|'calendar'|'tournaments'}) {
  const tabs = [{id:'clash',label:'Clash Schedule',href:'/schedule'},{id:'calendar',label:'Community Calendar',href:'/calendar'},{id:'tournaments',label:'Upcoming Tournaments',href:'/calendar/tournaments'}] as const;
  return <nav className={styles.tabs} aria-label="Schedule views">{tabs.map(tab=><Link key={tab.id} href={tab.href} prefetch={false} aria-current={tab.id===active?'page':undefined}>{tab.label}</Link>)}</nav>;
}
