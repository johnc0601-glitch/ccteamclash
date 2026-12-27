/* eslint-disable @next/next/no-img-element -- Published official logos and approved article photography must retain their native aspect ratios. */
import Link from 'next/link';
import {Fragment,type CSSProperties,type ReactNode} from 'react';
import type {PublicDirectoryData} from '@/services/public/PublicDirectoryDataService';
import type {Team} from '@/models/Team';
import type {Course} from '@/domain/course/Course';
import {RoundFourMotion} from '../[slug]/RoundFourMotion';
import {archivedSeries,ORIGINAL_URL,SUNDAY_SLUG,type MagazineChapter,type MagazineEdition} from './magazineData';
import styles from './Magazine.module.css';

const cover='/stories/round-4-cougar-country.webp';
const shorthand:Record<string,string>={'Beast Mode':'BM','Ninjas':'NIN','Cougar Country':'CC','Kure Beach':'KB','Wild Turkey':'WT',"Hayneous OG's":'OG’s','Riptide':'RIP','Dark Knights':'DK'};
const teamIds:Record<string,string>={'Beast Mode':'beast-mode','Ninjas':'ninjas','Cougar Country':'cougar-country','Kure Beach':'kb','Wild Turkey':'wild-turkey',"Hayneous OG's":'hayneous-og-s','Riptide':'riptide','Dark Knights':'dark-knights'};
const colors:Record<string,string>={'Beast Mode':'#25820c','Ninjas':'#bf9222','Cougar Country':'#0000ff','Kure Beach':'#00ffff','Wild Turkey':'#006f71',"Hayneous OG's":'#0161fd','Riptide':'#ffe38d','Dark Knights':'#c20000'};
const circular = new Set(['Wild Turkey','Cougar Country','Riptide']);
const safeColor=(value:string|undefined,fallback:string)=>value&&/^#[a-f0-9]{6}$/i.test(value)?value:fallback;
const isImage=(url?:string)=>!!url && (/^\/(?!\/)/.test(url)||/^https:\/\//.test(url));
const isExternal=(url?:string)=>!!url && /^https:\/\//.test(url);
const strip=(text:string)=>text.replace(/^\*\*([\s\S]+)\*\*$/,'$1');
function inline(text:string):ReactNode {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|__[^_]+__|\[[^\]]+\]\(https:\/\/[^\s)]+\))/g).map((part,i)=>{
    if(part.startsWith('**')&&part.endsWith('**')) return <strong key={i}>{part.slice(2,-2)}</strong>;
    if(part.startsWith('*')&&part.endsWith('*')) return <em key={i}>{part.slice(1,-1)}</em>;
    if(part.startsWith('__')&&part.endsWith('__')) return <u key={i}>{part.slice(2,-2)}</u>;
    const link=part.match(/^\[([^\]]+)\]\((https:\/\/[^\s)]+)\)$/);
    if(link) return <a key={i} href={link[2]} rel="noreferrer">{link[1]}</a>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}
function Badge({name,team,mini=false}:{name:string;team?:Team;mini?:boolean}){
  return <span className={`${styles.badge} ${mini?styles.miniBadge:''}`} data-shape={circular.has(name)?'round':'square'}>{isImage(team?.logo)?<img src={team!.logo} alt="" width={160} height={160} loading="lazy"/>:<span>{shorthand[name]??name.slice(0,3)}</span>}</span>;
}
function TeamSide({name,record,role,team}:{name:string;record:string;role:'Away'|'Home';team?:Team}){
  return <div className={styles.side}>
    {isImage(team?.logo)&&<img className={styles.watermark} src={team!.logo} alt="" width={260} height={260} loading="lazy" aria-hidden="true"/>}
    <span className={styles.role}>{role}</span><Badge name={name} team={team}/><h3>{name}</h3><span className={styles.record} data-cc-type="numeric">{record}</span>
  </div>;
}
function Series({match}:{match:MagazineChapter}){
  const series=archivedSeries[match.slug];if(!series) return null;
  const total=series.away+series.home+series.ties;
  return <section className={styles.series} aria-label="Archived team head-to-head">
    <div className={styles.seriesLabel}><h3>Head to head</h3><span>2024–25 &amp; 2025–26</span></div>
    {!total?<p className={styles.firstMeeting}>No archived team meetings. A fresh chapter for both teams.</p>:<>
      <div className={styles.seriesNumbers}><div><strong data-cc-type="numeric">{series.away}</strong><span>{match.away}</span></div><small>{total} {total===1?'meeting':'meetings'}{series.ties?` · ${series.ties} tied`:''}</small><div><strong data-cc-type="numeric">{series.home}</strong><span>{match.home}</span></div></div>
      <div className={styles.seriesTrack} aria-hidden="true">{series.away>0&&<span className={styles.awayBar} style={{flexGrow:series.away}}/>}{series.ties>0&&<span className={styles.tieBar} style={{flexGrow:series.ties}}/>}{series.home>0&&<span className={styles.homeBar} style={{flexGrow:series.home}}/>}</div>
    </>}
  </section>;
}
function Chapter({match,teams,course}:{match:MagazineChapter;teams:Map<string,Team>;course?:Course}){
  const away=teams.get(teamIds[match.away]),home=teams.get(teamIds[match.home]);
  const style={'--mag-away':safeColor(away?.primaryColor,colors[match.away]||'#476b75'),'--mag-home':safeColor(home?.primaryColor,colors[match.home]||'#c9a55d')} as CSSProperties;
  const featured=match.slug===SUNDAY_SLUG;
  return <section className={styles.chapter} id={match.slug} data-r4-chapter style={style} aria-labelledby={match.slug+'-title'}>
    <div className={styles.chapterTop}>
      <div className={styles.chapterMeta}><span>{featured?'Sunday showdown':'Saturday matchup'}</span><span>{match.date}</span></div>
      <div className={styles.matchup}>
        <TeamSide name={match.away} record={match.awayRecord} role="Away" team={away}/>
        <div className={styles.vs} aria-hidden="true">VS</div>
        <TeamSide name={match.home} record={match.homeRecord} role="Home" team={home}/>
      </div>
      <div className={styles.venue}><span className={styles.pin} aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M12 22s7-7.3 7-13a7 7 0 1 0-14 0c0 5.7 7 13 7 13Z"/><circle cx="12" cy="9" r="2.4"/></svg></span><div><strong>{match.course}</strong>{course?.city&&<span>{course.city}, {course.state}</span>}</div>{isExternal(course?.udiscUrl)&&<a href={course!.udiscUrl} target="_blank" rel="noreferrer">Course guide <span aria-hidden="true">↗</span></a>}</div>
      <Series match={match}/>
    </div>
    <div className={styles.editorial}>
      <div className={styles.headline}><h2 id={match.slug+'-title'}>{match.headline}</h2></div>
      <div className={styles.storyGrid}>
        <div className={styles.prose}>{match.paragraphs.map((p,i)=><p key={i} className={i===0?styles.lead:undefined}>{inline(p)}</p>)}</div>
        <aside className={styles.watch}><span>What to watch</span><p>{inline(match.watch)}</p></aside>
      </div>
      <div className={styles.spotlights}><h3>Players to watch</h3><div className={styles.spotlightGrid}>{match.groups.map((group,i)=><section className={styles.spotlightGroup} key={group.team} style={{'--spot-color':i===0?'var(--mag-away)':'var(--mag-home)'} as CSSProperties}><h4><Badge name={i===0?match.away:match.home} team={i===0?away:home} mini/>{i===0?match.away:match.home}</h4>{group.players.map(player=><article key={player.name} className={styles.player}><div><h5>{player.name}</h5><span data-cc-type="numeric">CI {player.ci}</span></div><p>{inline(player.text)}</p></article>)}</section>)}</div></div>
      <Link className={styles.matchLink} href={'/matches/'+match.slug}>Explore the matchup <span aria-hidden="true">→</span></Link>
    </div>
  </section>;
}
function BasketChain({from,to,opacity}:{from:[number,number];to:[number,number];opacity:number}){
  const [x0,y0]=from,[x1,y1]=to,dx=x1-x0,dy=y1-y0;
  const count=Math.floor(Math.hypot(dx,dy)/3)+1;
  const round=(value:number)=>Math.round(value*100)/100;
  return <g opacity={opacity} strokeWidth=".7">{Array.from({length:count},(_,i)=>{
    const t=i/count, x=round(x0+dx*t-Math.sign(dx)*3*Math.sin(Math.PI*t)),y=round(y0+dy*t);
    const angle=round(-Math.atan2(dx-Math.sign(dx)*3*Math.PI*Math.cos(Math.PI*t),dy)*180/Math.PI);
    return <ellipse key={i} cx={x} cy={y} rx={i%2===0?.81:.43} ry={1.74} transform={`rotate(${angle} ${x} ${y})`}/>;
  })}</g>;
}
function Basket(){
  return <svg className={styles.basket} viewBox="0 0 260 116" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 66H78M182 66H255" strokeWidth=".75" opacity=".45"/>
      <g strokeWidth="1.05">
        <path d="M128.3 9V103M131.7 9V103" opacity=".8"/><path d="M128.3 99H131.7M130 103L110 110M130 103L151 110M130 103L129 113" strokeWidth="1.7"/><path d="M110 110h-7M151 110h6M126 113h6" strokeWidth="1.35"/>
      </g>
      {[-33,-21,-9,9,21,33].map((offset,i)=><BasketChain key={offset} from={[130+offset,22-3*Math.sin(Math.PI*i/5)]} to={[130+[-8,-5,-2,2,5,8][i],62]} opacity={.40}/>)}
      <g strokeWidth=".88" opacity=".38"><path d="M171.53 64.67L160.91 82.45"/><path d="M167.24 62.5L157.71 81"/><path d="M160.41 60.64L152.63 79.76"/><path d="M151.5 59.21L146 78.8"/><path d="M141.13 58.31L138.28 78.2"/><path d="M130 58L130 78"/><path d="M118.87 58.31L121.72 78.2"/><path d="M108.5 59.21L114 78.8"/><path d="M99.59 60.64L107.37 79.76"/><path d="M92.76 62.5L102.29 81"/><path d="M88.47 64.67L99.09 82.45"/><path d="M87 67C87 62 106 58 130 58C154 58 173 62 173 67M98 84C98 81 112 78 130 78C148 78 162 81 162 84"/></g>
      <g strokeWidth=".78" opacity=".52"><path d="M91 64L118 66M102 61L122 65M114 59L126 65M169 64L142 66M158 61L138 65M146 59L134 65"/></g>
      {[-36,-26,-15,-5,5,15,26,36].map((offset,i)=><BasketChain key={offset} from={[130+offset,25+4*Math.sin(Math.PI*i/7)]} to={[130+[-10,-7,-4,-1,1,4,7,10][i],65]} opacity={.96}/>)}
      <ellipse cx="130" cy="65" rx="12" ry="3.2" strokeWidth="1.3"/>
      <path d="M87 67L98 84M173 67L162 84" strokeWidth="1.5"/>
      <g strokeWidth=".95"><path d="M88.47 69.33L99.09 85.55"/><path d="M92.76 71.5L102.29 87"/><path d="M99.59 73.36L107.37 88.24"/><path d="M108.5 74.79L114 89.2"/><path d="M118.87 75.69L121.72 89.8"/><path d="M130 76L130 90"/><path d="M141.13 75.69L138.28 89.8"/><path d="M151.5 74.79L146 89.2"/><path d="M160.41 73.36L152.63 88.24"/><path d="M167.24 71.5L157.71 87"/><path d="M171.53 69.33L160.91 85.55"/></g>
      <path d="M92 75C92 79 109 83 130 83C151 83 168 79 168 75" strokeWidth="1" opacity=".83"/>
      <ellipse cx="130" cy="67" rx="43" ry="9" strokeWidth="1.65"/>
      <path d="M87.5 69C91 74 108 78 130 78C152 78 169 74 172.5 69" strokeWidth=".85" opacity=".83"/>
      <path d="M98 84C98 87.3 112.4 90 130 90C147.6 90 162 87.3 162 84" strokeWidth="1.55"/>
      <path d="M105 87C110 89 119 91 130 91C141 91 150 89 155 87" strokeWidth=".7" opacity=".5"/>
      <path d="M94 15V22C94 26 110 29 130 29C150 29 166 26 166 22V15" fill="currentColor" fillOpacity=".09" strokeWidth="1.3"/>
      <ellipse cx="130" cy="15" rx="36" ry="7" fill="currentColor" fillOpacity=".13" strokeWidth="1.5"/>
      <ellipse cx="130" cy="14" rx="31.5" ry="4.2" strokeWidth=".65" opacity=".7"/>
      <path d="M94 20C94 24 110 27 130 27C150 27 166 24 166 20" opacity=".6" strokeWidth=".65"/>
      <path d="M123 8H137M130 5V8" strokeWidth="1.1"/>
      <g fill="currentColor" stroke="none"><circle cx="100" cy="23" r=".8"/><circle cx="113" cy="26" r=".8"/><circle cx="147" cy="26" r=".8"/><circle cx="160" cy="23" r=".8"/></g>
    </svg>;
}

export function Magazine({edition,directory}:{edition:MagazineEdition;directory:PublicDirectoryData|null}){
  const teams=new Map((directory?.teams??[]).map(t=>[t.id,t]));
  const courseFor=(name:string)=>directory?.courses.find(c=>c.name.toLowerCase()===name.toLowerCase());
  return <main className={styles.page}>
    <RoundFourMotion/>
    <div className={styles.editionNav}><Link href={ORIGINAL_URL}><span aria-hidden="true">←</span> Original preview</Link><span>2026–27 Season</span></div>
    <header className={styles.cover}>
      <div className={styles.coverText}><div className={styles.kicker}>Matchday Magazine</div><h1>Round 4<span>Preview</span></h1><div className={styles.coverRule}/><p className={styles.coverDeck}>Four matches. Three courses.</p><span className={styles.coverDate}>January 2–3, 2027</span></div>
      <figure className={styles.coverPhoto}><img src={cover} alt="Cougar Country hole 7, winter artwork with the official Team Clash logo" width={1672} height={941} fetchPriority="high"/><figcaption>AI-assisted winter artwork · Source: hotrod62 via <a href="https://udisc.com/courses/cougar-country-7ZvT" target="_blank" rel="noreferrer">UDisc</a></figcaption></figure>
    </header>
    <div className={styles.opening}>{edition.opening.map((p,i)=><p key={i} className={i===0?styles.openingLead:undefined}>{i===0?strip(p):inline(p)}</p>)}</div>
    <nav className={styles.fixtures} aria-label="Jump to a Round 4 matchup">{edition.chapters.map(m=><a key={m.slug} href={'#'+m.slug} className={styles.fixture}><span className={styles.fixtureLogos}><Badge name={m.away} team={teams.get(teamIds[m.away])} mini/><span>at</span><Badge name={m.home} team={teams.get(teamIds[m.home])} mini/></span><strong>{shorthand[m.away]??m.away} @ {shorthand[m.home]??m.home}</strong><small>{m.date}</small></a>)}</nav>
    {edition.chapters.map(match=><Chapter key={match.slug} match={match} teams={teams} course={courseFor(match.course)}/>)}
    <section className={styles.closing} aria-label="Round 4 closing note"><figure><img src="/rewind/first-half/meal-05.webp" alt="League players sharing a potluck meal" width={800} height={500} loading="lazy"/></figure><div>{edition.closing.map((p,i)=><p key={i}>{inline(p)}</p>)}<Basket/><strong>Fun. Fellowship. Disc Golf.</strong></div></section>
    {edition.challenge.length>0&&<section className={styles.challenge}><div><h2>{edition.challenge[0].replace(/^##\s+/,'')}</h2>{edition.challenge.slice(1).filter(p=>!/^\[.*\]\(https:\/\/ccteamclash\.com\/clash-challenge\)$/.test(p)).map((p,i)=><p key={i}>{inline(p)}</p>)}</div><Link href="/clash-challenge">Play Clash Challenge <span aria-hidden="true">→</span></Link></section>}
    <div className={styles.endLink}><Link href={ORIGINAL_URL}>Read the original Round 4 preview</Link></div>
  </main>;
}
