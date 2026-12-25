import type {Metadata} from 'next';
import Link from 'next/link';
import Image from 'next/image';
import type {CSSProperties, ReactNode} from 'react';
import styles from './rewind.module.css';
import {CountUp,RewindMotion,ShareRewind,AchievementShare} from './RewindMotion';
import {rewindPhotos,mealGallery,competitionGallery,type RewindPhoto} from './rewindPhotos';
import {TeamRewindExplorer} from './TeamRewindExplorer';
import {teamRewindSnapshots} from './teamRewindSnapshot';

export const metadata: Metadata = {
  robots: {index: false, follow: false},
  title: 'Clash Rewind — The First Half | CCTeamClash',
  description: 'Three rounds, eight teams, one community. Relive the first half of the 2026–27 Coastal Carolina Team Clash.',
};

const teams = [
  ['Dark Knights','3–0','60.7%','dark-knights/logo.jpg'],
  ['Kure Beach','2–1','54.6%','/team-logos/kb.png'],
  ['Riptide','2–1','54.2%','riptide/logo.jpg'],
  ['Ninjas','1–1','59.9%','/team-logos/ninjas.jpg'],
  ['Cougar Country','1–1','55.4%','/team-logos/cougar-country.jpg'],
  ['Beast Mode','1–2','50.0%','beast-mode/logo.svg'],
  ["Hayneous OG's",'1–2','37.6%','hayneous-og-s/logo.webp'],
  ['Wild Turkey','0–3','33.0%','wild-turkey/logo.png'],
] as const;
const travel = [['Wild Turkey',296],['Riptide',186],['Beast Mode',184],["Hayneous OG's",156],['Ninjas',134],['Dark Knights',76],['Cougar Country',64],['Kure Beach',38]] as const;
const logoRoot = 'https://iwyssbrekhwkjnlagxzc.supabase.co/storage/v1/object/public/team-logos/teams/';
const round3Art = 'https://raw.githubusercontent.com/johnc0601-glitch/ccteamclash/4be90d2f3950e6eb173bd7238b7caa01a6a27d51/public/stories/round-3-recap-brunswick-town.webp';
const chapters = [
 ['start','Opening'],['people','Participation'],['competition','Competition'],['home','Home advantage'],['teams','Teams'],['team-stories','Team stories'],['upsets','Upsets'],['players','Players'],['miles','Travel'],['meals','Fellowship'],['volunteers','Community'],['next','What’s next'],
] as const;

const palette=['#101820','#F6C344','#2148C0','#154D3B','#F37658','#101820','#553198','#C8F35C','#006B70','#FFF0D6','#A13C28','#B9DDF2'] as const;
const locations=[
 ['SC','Splinter City',33.6589785,-78.9295735],['CC','Cougar Country',34.020893,-78.063835],['BT','Brunswick Town',34.0404327,-77.9461752],['KB','Joe Eakes Park',33.997681,-77.911537],['BMC','Burnt Mill Creek',34.2397359,-77.922419],['CH','Castle Hayne Park',34.333984,-77.90461],['WT','Wild Turkey',34.4205159,-77.6453644],['NC','Northeast Creek Park',34.7470506,-77.3581653],
] as const;
const journeys=[['WT','CC'],['CH','BMC'],['KB','BMC'],['CH','NC'],['BT','SC'],['BT','BMC'],['CC','CH'],['NC','KB'],['WT','SC'],['CH','BT'],['SC','KB'],['CH','WT']] as const;
function TravelMap(){
 const project=(lat:number,lon:number)=>[48+(lon+78.95)*318,40+(34.78-lat)*325] as const;
 const pin=(key:string)=>{const p=locations.find(item=>item[0]===key)!;return project(p[2],p[3]);};
 return <figure className={styles.travelFigure} data-rewind-reveal>
  <svg viewBox="0 0 600 450" role="img" aria-label="Schematic geographic diagram connecting eight course locations used by completed first-half trips. Lines are not driving routes.">
    <defs><pattern id="mapGrid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" stroke="#fff" strokeOpacity=".12" fill="none"/></pattern></defs>
    <rect width="600" height="450" rx="22" fill="#004d52"/><rect width="600" height="450" rx="22" fill="url(#mapGrid)"/>
    {journeys.map(([from,to],i)=>{const [x1,y1]=pin(from),[x2,y2]=pin(to);const d=Math.hypot(x2-x1,y2-y1);const mx=(x1+x2)/2, my=(y1+y2)/2-Math.min(60,d*.2);return <path key={from+to} d={'M '+x1+' '+y1+' Q '+mx+' '+my+' '+x2+' '+y2} pathLength={1} className={styles.routeLine} style={{'--route-delay':i*65+'ms'} as CSSProperties} fill="none" stroke="#e3faac" strokeWidth="2.5" strokeOpacity=".86"/>;})}
    {locations.map(([key,name,lat,lon],i)=>{const [x,y]=project(lat,lon);const offset=key==='BT'?-15:key==='KB'?15:key==='CC'?-10:0;return <g key={key}><title>{name}</title><circle cx={x} cy={y} r="5" fill="#fff"/><path d={'M '+x+' '+y+' L '+(x+offset)+' '+(y+(key==='KB'?20:-13))} stroke="#fff" strokeOpacity=".7"/><circle cx={x+offset} cy={y+(key==='KB'?26:-20)} r="12" fill="#c8f35c"/><text x={x+offset} y={y+(key==='KB'?30:-16)} textAnchor="middle" fontSize="12" fontWeight="900" fill="#101820">{i+1}</text></g>;})}
    <path d="M560 80V45M552 54L560 45 568 54" fill="none" stroke="#fff" strokeWidth="2"/><text x="560" y="36" fill="#fff" textAnchor="middle" fontSize="13" fontWeight="800">N</text>
    <text x="20" y="430" fill="#fff" fontSize="12" fontWeight="700">COASTAL CAROLINA / COURSE CONNECTIONS</text>
  </svg>
  <ol className={styles.mapLegend}>{locations.map(([key,name],i)=><li key={key}><b>{i+1}</b>{name}</li>)}</ol>
  <figcaption>Course locations and connections for completed matches. Lines are illustrative, not verified road routes.</figcaption>
 </figure>;
}
const historical=[['2024–25',80,'12–3'],['2025–26',56.25,'9–7'],['2026–27',87.5,'7–1']] as const;
function HomeHistory(){
 return <div className={styles.history}><h3>Home advantage over time</h3>{historical.map(([year,pct,record])=><div className={styles.historyRow} key={year}><span>{year}</span><div className={styles.track} aria-hidden="true"><span style={{'--bar-width':pct+'%'} as CSSProperties}/></div><strong>{pct.toFixed(1)}%</strong><small>{record}</small></div>)}<p className={styles.note}>Earlier seasons: recorded non-neutral matches. Current season: completed first-half matches only.</p></div>;
}
const recapArt=[
 ['/stories/round-2-recap.webp','Round 2 recap artwork','ROUND 02'],
 [round3Art,'Round 3 recap artwork at Brunswick Town','ROUND 03'],
 ['https://iwyssbrekhwkjnlagxzc.supabase.co/storage/v1/object/public/league-media/stories/f198bffa-6d83-4873-93f2-5d2f076b2998/65edad1f-c8d2-45c7-b4dd-5417eb00d781.webp','Round 1 recap artwork','ROUND 01'],
] as const;
function SeasonMontage(){
 return <div className={styles.montage} data-rewind-reveal>{[recapArt[2],recapArt[0],recapArt[1]].map(([src,alt,round])=><figure key={round}><Image src={src} alt={alt} fill sizes="(max-width:650px) 100vw, 33vw" unoptimized/><figcaption>{round}</figcaption></figure>)}</div>;
}

const formatShares=[
 ['Riptide',56.1,65.6],['Dark Knights',59.4,63.0],['Ninjas',55.7,58.8],['Cougar Country',55.6,58.3],['Kure Beach',52.0,55.0],['Beast Mode',52.8,42.3],["Hayneous OG's",39.6,35.2],['Wild Turkey',32.7,28.8],
] as const;
const honors=[
 {name:'Ian Roberts',team:'Dark Knights',value:'+22.2',description:'Leading male CI gainer',bg:'#101820',fg:'#C8F35C',slug:'ian-roberts'},
 {name:'Brianna Kinsman',team:'Ninjas',value:'+13.4',description:'Leading female CI gainer',bg:'#553198',fg:'#FFFFFF',slug:'brianna-kinsman'},
 {name:'Will Deering',team:'Riptide',value:'6–0',description:'Six rated contests, six wins',bg:'#006B70',fg:'#FFFFFF',slug:'will-deering'},
] as const;
function PhotoSlot({photo,label,kind}: {photo:RewindPhoto|null;label:string;kind:'meal'|'volunteers'|'community'}){
 return <figure className={styles.photoSlot} data-rewind-reveal>
  {photo?<Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 750px) 100vw, 50vw" unoptimized style={{objectPosition:photo.position??'center'}}/>:
   <div className={styles.photoPlaceholder}><svg viewBox="0 0 160 120" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
   {kind==='meal'?<><circle cx="80" cy="60" r="40"/><circle cx="80" cy="60" r="28"/><path d="M23 20v38m-9-38v22q9 12 18 0V20M23 58v43M136 20v81m0-81q-19 20-12 43h12"/></>:kind==='volunteers'?<><path d="M80 18v86M43 30h74M50 30l9 42h42l9-42M42 72h76l-10 17H52zM63 104h34"/><path d="M61 32l8 37m30-37-8 37M80 32v37"/></>:<><circle cx="80" cy="28" r="14"/><circle cx="35" cy="43" r="11"/><circle cx="125" cy="43" r="11"/><path d="M54 102V77a26 26 0 0 1 52 0v25M12 96V78a23 23 0 0 1 40-15m96 33V78a23 23 0 0 0-40-15"/></>}
   </svg><small>PHOTO SPACE</small><strong>{label}</strong></div>}
  {photo?.caption&&<figcaption>{photo.caption}</figcaption>}
 </figure>;
}

function Chapter({id, index, bg, fg, children}: {id: string; index: number; bg: string; fg: string; children: ReactNode}) {
  return <section id={id} aria-labelledby={id+'-heading'} data-rewind-chapter={index} className={styles.chapter} style={{'--chapter-bg':bg,'--chapter-fg':fg,'--previous-bg':palette[Math.max(0,index-2)]} as CSSProperties}>
    <div className={styles.contours} aria-hidden="true"/>
    <div className={styles.inner}><div className={styles.kicker}>CLASH REWIND / {String(index).padStart(2,'0')}</div>{children}</div>
  </section>;
}
function Metric({value,decimals=0,suffix=""}: {value:number;decimals?:number;suffix?:string}) {return <div className={styles.metric}><CountUp value={value} decimals={decimals} suffix={suffix}/></div>}
function Logo({name,path}: {name:string; path:string}) {
  return <Image alt={name+' logo'} src={path.startsWith('/')?path:logoRoot+path} width={52} height={52} className={styles.logo} unoptimized/>;
}
function Bars({items,max}: {items:ReadonlyArray<readonly [string,number]>; max:number}) {
  return <div className={styles.bars}>{items.map(([name,value])=><div className={styles.barRow} key={name}><span>{name}</span><div className={styles.track} aria-hidden="true"><span style={{'--bar-width':(value/max*100)+'%'} as CSSProperties}/></div><strong>{value.toLocaleString('en-US')}</strong></div>)}</div>;
}

export default function FirstHalfRewind() {
  return <main className={styles.rewind}>
    <header className={styles.nav}><Link href="/" className={styles.back}>← The Clash</Link><span data-rewind-current>2026–27 / FIRST HALF</span><a href="#chapters">Chapters ↓</a></header>
    <div className={styles.progress} data-rewind-progress aria-hidden="true"/><RewindMotion/>
    <Chapter id="start" index={1} bg="#101820" fg="#FFF6E3">
      <div className={styles.flight} aria-hidden="true"><svg viewBox="0 0 500 450"><path d="M-40 410Q130 -90 410 120T520 10" fill="none" stroke="currentColor" strokeWidth="4" strokeDasharray="8 10"/><g transform="translate(350 75) rotate(-22)"><ellipse cx="0" cy="0" rx="90" ry="28" fill="#c8f35c"/><ellipse cx="0" cy="-7" rx="74" ry="18" fill="none" stroke="#101820" strokeWidth="3"/></g></svg></div><div className={styles.season}>2026<span>/27</span></div>
      <h1 id="start-heading" className={styles.hero}>CLASH<br/>REWIND<span>.</span></h1>
      <p className={styles.lead}>Three rounds. Eight teams. One community.</p>
      <div className={styles.pill}>FIRST HALF · 11 OF 20 MATCHES PLAYED</div><div className={styles.logoStrip} aria-label="Eight competing teams">{teams.map(([name,,,logo])=><Logo key={name} name={name} path={logo}/>)}</div>
      <a className={styles.cta} href="#people">Scroll to relive it ↓</a>
    </Chapter>
    <Chapter id="people" index={2} bg="#F6C344" fg="#101820">
      <h2 id="people-heading">We showed up.</h2><Metric value={202}/><div className={styles.peopleDots} data-rewind-reveal aria-hidden="true">{Array.from({length:202},(_,i)=><i key={i} className={i>=175?styles.womenDot:undefined}/>)}</div><p className={styles.lead}>Different players with recorded results.</p>
      <div className={styles.pair}><div><strong>175</strong> men</div><div><strong>27</strong> women</div></div>
    </Chapter>
    <Chapter id="competition" index={3} bg="#2148C0" fg="#FFFFFF">
      <h2 id="competition-heading">Every throw counts.</h2><Metric value={287}/><p className={styles.lead}>Recorded contests across the first three rounds.</p>
      <div className={styles.formatCards}><article><strong>192</strong><span>SINGLES</span><small>Individual battles</small></article><article><strong>95</strong><span>DOUBLES</span><small>Partnerships on the course</small></article></div>
      <p className={styles.note}>286 contests had CI rating facts. Published results include one additional recorded contest.</p>
      <div className={styles.competitionGallery} role="group" aria-label="First-half disc golf action photographs">{competitionGallery.map((photo,index)=><figure key={photo.src} data-rewind-reveal><Image src={photo.src} alt={photo.alt} width={1536} height={864} sizes={index===0?"(max-width: 650px) 90vw, (max-width: 1150px) 60vw, 690px":"(max-width: 650px) 90vw, (max-width: 1150px) 30vw, 340px"} unoptimized/></figure>)}</div>
    </Chapter>
    <Chapter id="home" index={4} bg="#154D3B" fg="#FFF6E3">
      <h2 id="home-heading">Protect your turf.</h2><Metric value={87.5} decimals={1} suffix="%"/><p className={styles.lead}>Home-course win rate. Seven victories in eight non-neutral matches.</p>
      <div className={styles.pair}><div><strong>59.8%</strong> singles point share</div><div><strong>62.9%</strong> doubles point share</div></div><p className={styles.note}>Three neutral fixtures excluded. Small sample; not adjusted for team strength.</p><HomeHistory/>
    </Chapter>
    <Chapter id="teams" index={5} bg="#F37658" fg="#101820">
      <h2 id="teams-heading">Changing the narrative.</h2><p className={styles.lead}>Dark Knights stand alone at 3–0. Kure Beach has won two in a row.</p>
      <div className={styles.teamSpotlight} data-rewind-reveal><Logo name="Dark Knights" path="dark-knights/logo.jpg"/><div><span>THE ONLY UNBEATEN TEAM</span><strong>3–0</strong><h3>Dark Knights</h3></div></div><div className={styles.teamGrid}>{teams.map(([name,record,pct,logo])=><article key={name} className={styles.team}><Logo name={name} path={logo}/><div><strong>{name}</strong><span>{record} · {pct} points</span></div></article>)}</div>
      <p className={styles.note}>Ninjas and Cougar Country have a postponed matchup.</p><details className={styles.detailPanel}><summary>Explore singles vs. doubles performance</summary><div className={styles.formatTable}><div className={styles.formatLegend}><span>Team</span><span>Singles</span><span>Doubles</span></div>{formatShares.map(([name,s,d])=><div key={name} className={styles.formatRow}><strong>{name}</strong><span>{s.toFixed(1)}%</span><span>{d.toFixed(1)}%</span></div>)}</div><p className={styles.note}>CI-rated contest point share, excluding additional participation and penalty points.</p></details>
    </Chapter>
    <Chapter id="team-stories" index={6} bg="#101820" fg="#FFF6E3">
      <h2 id="team-stories-heading">Eight teams.<br/>Eight stories.</h2>
      <TeamRewindExplorer profiles={teamRewindSnapshots}/>
    </Chapter>
    <Chapter id="upsets" index={7} bg="#553198" fg="#FFFFFF">
      <h2 id="upsets-heading">Never count anyone out.</h2><Metric value={59}/><div className={styles.oddsDots} data-rewind-reveal aria-hidden="true">{Array.from({length:100},(_,i)=><i key={i} className={i<9?styles.oddsHighlight:undefined}/>)}</div><p className={styles.lead}>Underdog victories in CI-rated contests.</p>
      <div className={styles.feature}><strong>9.2%</strong><span>Tony Robbins · Wild Turkey<br/>Lowest recorded pre-match win probability for a winner.</span></div>
      <p className={styles.note}>Underdog wins count each contest once, using frozen win probabilities below 50%.</p>
    </Chapter>
    <Chapter id="players" index={8} bg="#C8F35C" fg="#101820">
      <h2 id="players-heading">Leveling up.</h2>
      <div className={styles.honors} data-rewind-reveal>{honors.map(h=><article key={h.slug} style={{background:h.bg,color:h.fg}}><span className={styles.awardLabel}>{h.description}</span><strong>{h.value}</strong><h3>{h.name}</h3><p>{h.team}</p><AchievementShare {...h}/></article>)}</div>
    </Chapter>
    <Chapter id="miles" index={9} bg="#006B70" fg="#FFFFFF">
      <h2 id="miles-heading">Going the extra mile.</h2><Metric value={1134}/><p className={styles.lead}>Estimated team round-trip miles so far.</p><div className={styles.feature}><strong>21,866</strong><span>Estimated combined player-miles.</span></div>
      <div className={styles.travelLayout}><TravelMap/><Bars items={travel} max={296}/></div><p className={styles.note}>Preliminary regional driving estimates, not verified road routes. Home-course origins; Beast Mode uses Brunswick Town. Completed matches only. Player-miles are not vehicle-miles.</p>
    </Chapter>
    <Chapter id="meals" index={10} bg="#FFF0D6" fg="#101820">
      <h2 id="meals-heading">More than a meal.</h2><Metric value={383}/><p className={styles.lead}>Estimated meals served, based on recorded individual singles appearances.</p>
      <p className={styles.copy}>The lunch break is part of the tradition. Host teams bring people together around the table, not just around the basket.</p>
      <div className={styles.mealGallery} aria-label="First-half fellowship and hospitality photographs">{mealGallery.map(photo=><figure key={photo.src} data-rewind-reveal data-layout={photo.layout}><Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 700px) 90vw, (max-width: 1100px) 45vw, 540px" unoptimized style={{objectPosition:photo.position??'center'}}/></figure>)}</div>
      <p className={styles.photoQuote}>A shared table.<br/>A shared game.</p>
    </Chapter>
    <Chapter id="volunteers" index={11} bg="#A13C28" fg="#FFFFFF">
      <h2 id="volunteers-heading">Building something special.</h2>
      <div className={styles.pair}><div><strong>2</strong> temporary courses</div><div><strong>2</strong> extra community days at Burnt Mill Creek</div></div>
      <p className={styles.lead}>Temporary today. Permanent tomorrow?</p><p className={styles.copy}>Every temporary course we build is an opportunity to demonstrate the value of disc golf to our community. By bringing players together, showcasing these properties and demonstrating their potential, our volunteers are greatly increasing the chances that Burnt Mill Creek and Brunswick Town/Fort Anderson could become permanent additions to our local disc golf community.</p>
      <div className={`${styles.photoSpread} ${styles.communitySpread}`}><PhotoSlot photo={rewindPhotos.volunteers} label="Building temporary courses" kind="volunteers"/><PhotoSlot photo={rewindPhotos.community} label="Introducing Burnt Mill Creek" kind="community"/></div><div className={styles.photo}><Image src={round3Art} alt="Round 3 recap artwork at Brunswick Town" fill sizes="(max-width: 800px) 100vw, 800px" unoptimized/></div>
      <p className={styles.copy}>Thank you to the volunteers who bring temporary courses to life and introduce more people to disc golf.</p>
    </Chapter>
    <Chapter id="next" index={12} bg="#B9DDF2" fg="#101820">
      <h2 id="next-heading">Eight teams.<br/>One community.</h2><Metric value={9}/><p className={styles.lead}>Regular-season matches still to be played.</p>
      {rewindPhotos.finale.length?<div className={styles.montage} data-rewind-reveal>{rewindPhotos.finale.map(photo=><figure key={photo.src}><Image src={photo.src} alt={photo.alt} fill sizes="(max-width:650px) 100vw, 33vw" unoptimized style={{objectPosition:photo.position??'center'}}/>{photo.caption&&<figcaption>{photo.caption}</figcaption>}</figure>)}</div>:<><SeasonMontage/><p className={styles.note}>Artwork from the first three round recaps.</p></>}<p className={styles.closing}>Fun. Fellowship. Disc Golf.</p><ShareRewind/>
      <div className={styles.links}><Link className={styles.cta} href="/schedule">See the remaining schedule →</Link><Link className={styles.cta} href="/stories/2026-27-round-3-recap">Round 3 recap →</Link><a className={styles.cta} href="#start">Replay ↑</a></div>
      <p className={styles.note}>First-half snapshot · December 14, 2026 · published Rounds 1–3 only. Excludes postponed Cougar Country–Ninjas. Final season Rewind will follow the championship.</p>
    </Chapter>
    <nav id="chapters" aria-label="Rewind chapters" className={styles.chapterNav}>{chapters.map(([id,label])=><a key={id} data-rewind-link={id} href={'#'+id}>{label}</a>)}</nav>
  </main>;
}
