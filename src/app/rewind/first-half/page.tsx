import type {Metadata} from 'next';
import Link from 'next/link';
import Image from 'next/image';
import type {CSSProperties, ReactNode} from 'react';
import styles from './rewind.module.css';

export const metadata: Metadata = {
  title: 'Clash Rewind — The First Half | CCTeamClash',
  description: 'Three rounds, eight teams, one community. Relive the first half of the 2026–27 Coastal Carolina Team Clash.',
};

const teams = [
  ['Dark Knights','3–0','60.7%',93.9,'dark-knights/logo.jpg'],
  ['Kure Beach','2–1','54.6%',28.8,'/team-logos/kb.png'],
  ['Riptide','2–1','54.2%',-127.1,'riptide/logo.jpg'],
  ['Ninjas','1–1','59.9%',32.6,'/team-logos/ninjas.jpg'],
  ['Cougar Country','1–1','55.4%',-4.8,'/team-logos/cougar-country.jpg'],
  ['Beast Mode','1–2','50.0%',26.4,'beast-mode/logo.svg'],
  ["Hayneous OG's",'1–2','37.6%',3.9,'hayneous-og-s/logo.webp'],
  ['Wild Turkey','0–3','33.0%',-53.5,'wild-turkey/logo.png'],
] as const;
const travel = [['Wild Turkey',296],['Riptide',186],['Beast Mode',184],["Hayneous OG's",156],['Ninjas',134],['Dark Knights',76],['Cougar Country',64],['Kure Beach',38]] as const;
const logoRoot = 'https://iwyssbrekhwkjnlagxzc.supabase.co/storage/v1/object/public/team-logos/teams/';
const round3Art = 'https://raw.githubusercontent.com/johnc0601-glitch/ccteamclash/4be90d2f3950e6eb173bd7238b7caa01a6a27d51/public/stories/round-3-recap-brunswick-town.webp';
const chapters = [
 ['start','Opening'],['people','Participation'],['competition','Competition'],['home','Home advantage'],['teams','Teams'],['upsets','Upsets'],['players','Players'],['miles','Travel'],['meals','Fellowship'],['volunteers','Community'],['next','What’s next'],
] as const;

function Chapter({id, index, bg, fg, children}: {id: string; index: number; bg: string; fg: string; children: ReactNode}) {
  return <section id={id} aria-labelledby={id+'-heading'} className={styles.chapter} style={{'--chapter-bg':bg,'--chapter-fg':fg} as CSSProperties}>
    <div className={styles.contours} aria-hidden="true"/>
    <div className={styles.inner}><div className={styles.kicker}>CLASH REWIND / {String(index).padStart(2,'0')}</div>{children}</div>
  </section>;
}
function Metric({children}: {children: ReactNode}) {return <div className={styles.metric}>{children}</div>}
function Logo({name,path}: {name:string; path:string}) {
  return <Image alt={name+' logo'} src={path.startsWith('/')?path:logoRoot+path} width={52} height={52} className={styles.logo} unoptimized/>;
}
function Bars({items,max}: {items:ReadonlyArray<readonly [string,number]>; max:number}) {
  return <div className={styles.bars}>{items.map(([name,value])=><div className={styles.barRow} key={name}><span>{name}</span><div className={styles.track} aria-hidden="true"><span style={{'--bar-width':(value/max*100)+'%'} as CSSProperties}/></div><strong>{value.toLocaleString('en-US')}</strong></div>)}</div>;
}

export default function FirstHalfRewind() {
  return <main className={styles.rewind}>
    <header className={styles.nav}><Link href="/" className={styles.back}>← The Clash</Link><span>2026–27 / FIRST HALF</span><a href="#chapters">Chapters ↓</a></header>
    <div className={styles.progress} aria-hidden="true"/>
    <Chapter id="start" index={1} bg="#101820" fg="#FFF6E3">
      <div className={styles.season}>2026<span>/27</span></div>
      <h1 id="start-heading" className={styles.hero}>CLASH<br/>REWIND<span>.</span></h1>
      <p className={styles.lead}>Three rounds. Eight teams. One community.</p>
      <div className={styles.pill}>FIRST HALF · 11 OF 20 MATCHES PLAYED</div>
      <a className={styles.cta} href="#people">Scroll to relive it ↓</a>
    </Chapter>
    <Chapter id="people" index={2} bg="#F6C344" fg="#101820">
      <h2 id="people-heading">We showed up.</h2><Metric>202</Metric><p className={styles.lead}>Different players with recorded results.</p>
      <div className={styles.pair}><div><strong>175</strong> men</div><div><strong>27</strong> women</div></div>
    </Chapter>
    <Chapter id="competition" index={3} bg="#2148C0" fg="#FFFFFF">
      <h2 id="competition-heading">Every throw counts.</h2><Metric>287</Metric><p className={styles.lead}>Recorded contests across the first three rounds.</p>
      <Bars items={[['Singles',192],['Doubles',95]]} max={192}/>
      <p className={styles.note}>286 contests had CI rating facts. Published results include one additional recorded contest.</p>
    </Chapter>
    <Chapter id="home" index={4} bg="#154D3B" fg="#FFF6E3">
      <h2 id="home-heading">Protect your turf.</h2><Metric>87.5<span>%</span></Metric><p className={styles.lead}>Home-course win rate. Seven victories in eight non-neutral matches.</p>
      <div className={styles.pair}><div><strong>59.8%</strong> singles point share</div><div><strong>62.9%</strong> doubles point share</div></div><p className={styles.note}>Three neutral fixtures excluded. Small sample; not adjusted for team strength.</p>
    </Chapter>
    <Chapter id="teams" index={5} bg="#F37658" fg="#101820">
      <h2 id="teams-heading">Changing the narrative.</h2><p className={styles.lead}>Dark Knights stand alone at 3–0. Kure Beach has won two in a row.</p>
      <div className={styles.teamGrid}>{teams.map(([name,record,pct,ci,logo])=><article key={name} className={styles.team}><Logo name={name} path={logo}/><div><strong>{name}</strong><span>{record} · {pct} points</span></div><b>{ci>0?'+':''}{ci.toFixed(1)}<small> net CI</small></b></article>)}</div>
      <p className={styles.note}>Team CI totals measure performance versus rating expectations, not team rankings. Ninjas and Cougar Country have a postponed matchup.</p>
    </Chapter>
    <Chapter id="upsets" index={6} bg="#553198" fg="#FFFFFF">
      <h2 id="upsets-heading">Never count anyone out.</h2><Metric>59</Metric><p className={styles.lead}>Underdog victories in CI-rated contests.</p>
      <div className={styles.feature}><strong>9.2%</strong><span>Tony Robbins · Wild Turkey<br/>Lowest recorded pre-match win probability for a winner.</span></div>
      <p className={styles.note}>Underdog wins count each contest once, using frozen win probabilities below 50%.</p>
    </Chapter>
    <Chapter id="players" index={7} bg="#C8F35C" fg="#101820">
      <h2 id="players-heading">Leveling up.</h2>
      <div className={styles.honors}><article><strong>+22.2</strong><h3>Ian Roberts</h3><p>Dark Knights · Leading male CI gainer</p></article><article><strong>+13.4</strong><h3>Brianna Kinsman</h3><p>Ninjas · Leading female CI gainer</p></article><article><strong>6–0</strong><h3>Will Deering</h3><p>Riptide · Six rated contests, six wins</p></article></div>
    </Chapter>
    <Chapter id="miles" index={8} bg="#006B70" fg="#FFFFFF">
      <h2 id="miles-heading">Going the extra mile.</h2><Metric>1,134</Metric><p className={styles.lead}>Estimated team round-trip miles so far.</p><div className={styles.feature}><strong>21,866</strong><span>Estimated combined player-miles.</span></div>
      <Bars items={travel} max={296}/><p className={styles.note}>Preliminary regional driving estimates, not verified road routes. Home-course origins; Beast Mode uses Brunswick Town. Completed matches only. Player-miles are not vehicle-miles.</p>
    </Chapter>
    <Chapter id="meals" index={9} bg="#FFF0D6" fg="#101820">
      <h2 id="meals-heading">More than a meal.</h2><Metric>383</Metric><p className={styles.lead}>Estimated meals served, based on recorded individual singles appearances.</p>
      <p className={styles.copy}>The lunch break is part of the tradition. Host teams bring people together around the table, not just around the basket.</p>
      <p className={styles.note}>A participation-based estimate, not an audited food count.</p>
    </Chapter>
    <Chapter id="volunteers" index={10} bg="#A13C28" fg="#FFFFFF">
      <h2 id="volunteers-heading">Building something special.</h2>
      <div className={styles.pair}><div><strong>3</strong> temporary courses</div><div><strong>2</strong> extra community days at Burnt Mill Creek</div></div>
      <div className={styles.photo}><Image src={round3Art} alt="Round 3 recap artwork at Brunswick Town" fill sizes="(max-width: 800px) 100vw, 800px" unoptimized/></div>
      <p className={styles.copy}>Thank you to the volunteers who bring temporary courses to life and introduce more people to disc golf.</p>
    </Chapter>
    <Chapter id="next" index={11} bg="#B9DDF2" fg="#101820">
      <h2 id="next-heading">Eight teams.<br/>One community.</h2><Metric>9</Metric><p className={styles.lead}>Regular-season matches still to be played.</p>
      <p className={styles.closing}>Fun. Fellowship. Disc Golf.</p>
      <div className={styles.links}><Link className={styles.cta} href="/schedule">See the remaining schedule →</Link><Link className={styles.cta} href="/stories/2026-27-round-3-recap">Round 3 recap →</Link><a className={styles.cta} href="#start">Replay ↑</a></div>
      <p className={styles.note}>First-half snapshot · December 14, 2026 · published Rounds 1–3 only. Excludes postponed Cougar Country–Ninjas. Final season Rewind will follow the championship.</p>
    </Chapter>
    <nav id="chapters" aria-label="Rewind chapters" className={styles.chapterNav}>{chapters.map(([id,label])=><a key={id} href={'#'+id}>{label}</a>)}</nav>
  </main>;
}
