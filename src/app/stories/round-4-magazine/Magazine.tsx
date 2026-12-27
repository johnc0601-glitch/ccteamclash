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
type SeriesRecord={away:number;home:number;ties:number};
export type MagazinePresentation={round:number;season?:string;archiveLabel?:string;date:string;deck:string;series:Record<string,SeriesRecord>;cover?:{src:string;alt:string};closingPhoto?:string;referencePhotos?:boolean;originalUrl?:string};
function Series({match,seriesBySlug=archivedSeries,archiveLabel}:{match:MagazineChapter;seriesBySlug?:Record<string,SeriesRecord>;archiveLabel?:string}){
  const series=seriesBySlug[match.slug];if(!series) return null;
  const total=series.away+series.home+series.ties;
  return <section className={styles.series} aria-label="Archived team head-to-head">
    <div className={styles.seriesLabel}><h3>Head to head</h3><span>{archiveLabel??"2024–25 & 2025–26"}</span></div>
    {!total?<p className={styles.firstMeeting}>No archived team meetings. A fresh chapter for both teams.</p>:<>
      <div className={styles.seriesNumbers}><div><strong data-cc-type="numeric">{series.away}</strong><span>{match.away}</span></div><small>{total} {total===1?'meeting':'meetings'}{series.ties?` · ${series.ties} tied`:''}</small><div><strong data-cc-type="numeric">{series.home}</strong><span>{match.home}</span></div></div>
      <div className={styles.seriesTrack} aria-hidden="true">{series.away>0&&<span className={styles.awayBar} style={{flexGrow:series.away}}/>}{series.ties>0&&<span className={styles.tieBar} style={{flexGrow:series.ties}}/>}{series.home>0&&<span className={styles.homeBar} style={{flexGrow:series.home}}/>}</div>
    </>}
  </section>;
}
function Chapter({match,teams,course,presentation}:{match:MagazineChapter;teams:Map<string,Team>;course?:Course;presentation?:MagazinePresentation}){
  const away=teams.get(teamIds[match.away])??[...teams.values()].find(t=>t.name===match.away),home=teams.get(teamIds[match.home])??[...teams.values()].find(t=>t.name===match.home);
  const style={'--mag-away':safeColor(away?.primaryColor,colors[match.away]||'#476b75'),'--mag-home':safeColor(home?.primaryColor,colors[match.home]||'#c9a55d')} as CSSProperties;
  const featured=match.slug===SUNDAY_SLUG;
  return <section className={styles.chapter} id={match.slug} data-r4-chapter style={style} aria-labelledby={match.slug+'-title'}>
    <div className={styles.chapterTop}>
      <div className={styles.chapterMeta}><span>{presentation&&!presentation.referencePhotos?'Matchday':featured?'Sunday showdown':'Saturday matchup'}</span><span>{match.date}</span></div>
      <div className={styles.matchup}>
        <TeamSide name={match.away} record={match.awayRecord} role="Away" team={away}/>
        <div className={styles.vs} aria-hidden="true">VS</div>
        <TeamSide name={match.home} record={match.homeRecord} role="Home" team={home}/>
      </div>
      <div className={styles.venue}><span className={styles.pin} aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M12 22s7-7.3 7-13a7 7 0 1 0-14 0c0 5.7 7 13 7 13Z"/><circle cx="12" cy="9" r="2.4"/></svg></span><div><strong>{match.course}</strong>{course?.city&&<span>{course.city}, {course.state}</span>}</div>{isExternal(course?.udiscUrl)&&<a href={course!.udiscUrl} target="_blank" rel="noreferrer">Course guide <span aria-hidden="true">↗</span></a>}</div>
      <Series match={match} seriesBySlug={presentation?.series} archiveLabel={presentation?.archiveLabel}/>
    </div>
    <div className={styles.editorial}>
      <div className={styles.headline}><h2 id={match.slug+'-title'}>{match.headline}</h2></div>
      <div className={styles.storyGrid}>
        <div className={styles.prose}>{match.paragraphs.map((p,i)=><p key={i} className={i===0?styles.lead:undefined}>{inline(p)}</p>)}</div>
        <aside className={styles.watch}><span>What to watch</span><p>{inline(match.watch)}</p></aside>
      </div>
      <div className={styles.spotlights}><h3>Players to watch</h3><div className={styles.spotlightGrid}>{match.groups.map((group,i)=><section className={styles.spotlightGroup} key={group.team} style={{'--spot-color':i===0?'var(--mag-away)':'var(--mag-home)'} as CSSProperties}><h4><Badge name={i===0?match.away:match.home} team={i===0?away:home} mini/>{i===0?match.away:match.home}</h4>{group.players.map(player=><article key={player.name+'-'+player.ci} className={styles.player}><div><h5>{player.name}</h5><span data-cc-type="numeric">{player.ci?'CI '+player.ci:'CI not verified'}</span></div><p>{inline(player.text)}</p></article>)}</section>)}</div></div>
      <Link className={styles.matchLink} href={'/matches/'+match.slug}>Explore the matchup <span aria-hidden="true">→</span></Link>
    </div>
  </section>;
}
function Basket(){return <svg className={styles.basket} viewBox="0 0 260 100" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"><path d="M4 55H92 M168 55H256" opacity=".48"/><path d="M130 8V94 M115 94H145" strokeWidth="2.7"/><ellipse cx="130" cy="13" rx="28" ry="5" fill="currentColor"/><path d="M102 13V22Q130 28 158 22V13" fill="currentColor"/><path d="M107 24Q109 45 126 59M115 25Q116 46 128 60M123 26L130 60M137 26L130 60M145 25Q144 46 132 60M153 24Q151 45 134 59" strokeDasharray="2.2 1.4" strokeWidth="1.7"/><ellipse cx="130" cy="58" rx="34" ry="7" strokeWidth="2.4"/><path d="M96 58L103 76Q130 89 157 76L164 58M103 65L107 78M114 65L117 81M124 65L126 83M136 65L134 83M146 65L143 81M157 65L153 78M100 69Q130 81 160 69" strokeWidth="1.6"/></svg>}

export function Magazine({edition,directory,presentation}:{edition:MagazineEdition;directory:PublicDirectoryData|null;presentation?:MagazinePresentation}){
  const round=presentation?.round??4;
  const originalUrl=presentation?.originalUrl??ORIGINAL_URL;
  const teams=new Map((directory?.teams??[]).map(t=>[t.id,t]));
  const courseFor=(name:string)=>directory?.courses.find(c=>c.name.toLowerCase()===name.toLowerCase());
  return <main className={styles.page}>
    <RoundFourMotion/>
    <div className={styles.editionNav}>{(!presentation||presentation.originalUrl)&&<Link href={originalUrl}><span aria-hidden="true">←</span> Original preview</Link>}<span>{presentation?.season??"2026–27"} Season</span></div>
    <header className={styles.cover} style={presentation&&!presentation.cover?{gridTemplateColumns:'1fr'}:undefined}>
      <div className={styles.coverText}><div className={styles.kicker}>Matchday Magazine</div><h1>Round {round}<span>Preview</span></h1><div className={styles.coverRule}/><p className={styles.coverDeck}>{presentation?.deck??'Four matches. Three courses.'}</p><span className={styles.coverDate}>{presentation?.date??'January 2–3, 2027'}</span></div>
      {(!presentation||presentation.cover)&&<figure className={styles.coverPhoto}><img src={presentation?.cover?.src??cover} alt={presentation?.cover?.alt??"Cougar Country hole 7, winter artwork with the official Team Clash logo"} width={1672} height={941} fetchPriority="high"/>{(!presentation||presentation.cover?.src===cover)&&<figcaption>AI-assisted winter artwork · Source: hotrod62 via <a href="https://udisc.com/courses/cougar-country-7ZvT" target="_blank" rel="noreferrer">UDisc</a></figcaption>}</figure>}
    </header>
    <div className={styles.opening}>{edition.opening.map((p,i)=><p key={i} className={i===0?styles.openingLead:undefined}>{i===0?strip(p):inline(p)}</p>)}</div>
    <nav className={styles.fixtures} aria-label={'Jump to a Round '+round+' matchup'}>{edition.chapters.map(m=><a key={m.slug} href={'#'+m.slug} className={styles.fixture}><span className={styles.fixtureLogos}><Badge name={m.away} team={teams.get(teamIds[m.away])??[...teams.values()].find(t=>t.name===m.away)} mini/><span>at</span><Badge name={m.home} team={teams.get(teamIds[m.home])??[...teams.values()].find(t=>t.name===m.home)} mini/></span><strong>{shorthand[m.away]??m.away} @ {shorthand[m.home]??m.home}</strong><small>{m.date}</small></a>)}</nav>
    {edition.chapters.map((match,i)=><Fragment key={match.slug}><Chapter match={match} teams={teams} course={courseFor(match.course)} presentation={presentation}/>{i===1&&(!presentation||presentation.referencePhotos)&&<figure className={styles.photoSpread}><div><img width={960} height={540} loading="lazy" src="/rewind/first-half/matchday-wooded-throw.webp" alt="A disc golfer releasing a pink disc down a wooded fairway"/><img width={960} height={540} loading="lazy" src="/rewind/first-half/matchday-sandy-fairway.webp" alt="A player following through on a throw from a green tee pad"/></div><figcaption>From around the Clash · First-half matchday photography</figcaption></figure>}</Fragment>)}
    <section className={styles.closing} aria-label={'Round '+round+' closing note'} style={presentation&&!presentation.closingPhoto?{gridTemplateColumns:'1fr'}:undefined}>{(!presentation||presentation.closingPhoto)&&<figure><img src={presentation?.closingPhoto??"/rewind/first-half/meal-05.webp"} alt={!presentation||presentation.closingPhoto==="/rewind/first-half/meal-05.webp"?"League players sharing a potluck meal":"Team Clash fellowship"} width={800} height={500} loading="lazy"/></figure>}<div>{edition.closing.map((p,i)=><p key={i}>{inline(p)}</p>)}<Basket/><strong>Fun. Fellowship. Disc Golf.</strong></div></section>
    {edition.challenge.length>0&&<section className={styles.challenge}><div><h2>{edition.challenge[0].replace(/^##\s+/,'')}</h2>{edition.challenge.slice(1).filter(p=>!/^\[.*\]\(https:\/\/ccteamclash\.com\/clash-challenge\)$/.test(p)).map((p,i)=><p key={i}>{inline(p)}</p>)}</div><Link href="/clash-challenge">Play Clash Challenge <span aria-hidden="true">→</span></Link></section>}
    {(!presentation||presentation.originalUrl)&&<div className={styles.endLink}><Link href={originalUrl}>Read the original Round {round} preview</Link></div>}
  </main>;
}
