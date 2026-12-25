import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import Link from 'next/link';
import {cache, Fragment, type CSSProperties, type ReactNode} from 'react';
import {unstable_cache} from 'next/cache';
import {createPublicClient} from '@/lib/supabase/public';
import {Footer, SiteHeader} from '@/components/SiteHeader';
import {StoryComments} from '@/components/stories/StoryComments';
import {isRoundRecapBlock, RoundRecapBlock} from '@/components/stories/RoundRecapBlock';
import type {RecapTeam} from '@/components/stories/RecapMatchdayHeader';
import challengeStyles from '@/app/clash-challenge/ClashChallenge.module.css';
import previewStyles from './RoundFourPreview.module.css';
import christmasStyles from './ChristmasLetter.module.css';
import {RoundFourMotion} from './RoundFourMotion';
import {getMediaAssetById} from '@/services/media/MediaLibraryService';
import {getStoryBySlug} from '@/services/stories/StoryService';
import {getPublicDirectoryData} from '@/services/public/PublicDirectoryDataService';
import {formatStoryDate, getStoryPreview} from '@/services/stories/storyPresentation';

export const dynamic = 'force-dynamic';

const CHRISTMAS_SLUG = 'christmas-2026-clash-rewind';
const ROUND_FOUR_SLUG = '2026-27-round-4-preview';
const ROUND_FOUR_COVER = '/stories/round-4-cougar-country.webp';
const SUNDAY_SHOWDOWN = 'riptide-at-dark-knights-2026-r4';

const getCachedStoryBySlug = cache(getStoryBySlug);
const getCachedMediaAssetById = cache(getMediaAssetById);
const getRecapPlayerNames = unstable_cache(async (): Promise<string[]> => {
  const db = createPublicClient() as any;
  const names: string[] = [];
  for (let offset = 0; ; offset += 500) {
    const {data, error} = await db.from('launch_players').select('name').order('id').range(offset, offset + 499);
    if (error) throw error;
    const rows = (data ?? []) as {name: string}[];
    names.push(...rows.map(row => row.name).filter(Boolean));
    if (rows.length < 500) return names;
  }
}, ['recap-player-names-v1'], {revalidate: 3600, tags: ['public:players']});

type StoryQuery = {storyNotice?: string; storyError?: string};
type StoryPageProps = {
  params: Promise<{slug: string}>;
  searchParams?: Promise<StoryQuery>;
};

export async function generateMetadata({params}: StoryPageProps): Promise<Metadata> {
  const {slug} = await params;
  const story = await getCachedStoryBySlug(slug);
  if (!story) return {};

  const description = getStoryPreview(story);
  const image = story.slug === ROUND_FOUR_SLUG ? ROUND_FOUR_COVER : isImageUrl(story.image) ? story.image : undefined;
  const asset = story.heroAssetId ? await getCachedMediaAssetById(story.heroAssetId) : null;
  const imageAlt = story.slug === ROUND_FOUR_SLUG ? 'Round 4 Preview — Cougar Country, Hole 7, AI-assisted winter artwork from a UDisc photograph' : asset?.altText || story.title;

  return {
    title: `${story.title} | CC Team Clash`,
    description,
    alternates: {canonical: `/stories/${story.slug}`},
    openGraph: {
      type: 'article',
      title: story.title,
      description,
      publishedTime: story.publishedAt ?? undefined,
      images: image ? [{url: image, alt: imageAlt}] : undefined,
    },
  };
}

export default async function Page({params, searchParams}: StoryPageProps) {
  const {slug} = await params;
  const query: StoryQuery = searchParams ? await searchParams : {};
  const story = await getCachedStoryBySlug(slug);

  if (!story) notFound();

  const asset = story.heroAssetId ? await getCachedMediaAssetById(story.heroAssetId) : null;
  const heroAlt = asset?.altText || story.title;
  const roundFour = story.slug === ROUND_FOUR_SLUG;
  const christmasLetter = story.slug === CHRISTMAS_SLUG;
  const isRecap = story.category === 'Round Recap' || story.body.some(isRoundRecapBlock);
  const isEditorialRecap = /recap/i.test(story.category) || story.body.some(p => p.trim().startsWith(':::match|'));
  const playerNames = isEditorialRecap ? await getRecapPlayerNames().catch(() => []) : [];
  const namePattern = isEditorialRecap ? buildRecapNamePattern(story.body, playerNames) : undefined;
  // Preview cards already link to Matchday. Keep other editorial links intact.
  const inlineMatchdayLinks = new Set(story.body.flatMap(paragraph => {
    const parts = paragraph.trim().split('|').map(part => part.trim());
    const slug = parts[7];
    return parts[0] === ':::preview' && slug && /^[a-z0-9-]+$/.test(slug) ? ['/matches/' + slug] : [];
  }));
  const directory = (isRecap || roundFour) ? await getPublicDirectoryData().catch(() => null) : null;
  const recapTeams = Object.fromEntries(
    (directory?.teams ?? []).flatMap((team) => {
      const info = {
        id: team.id,
        name: team.name,
        logo: team.logo,
        primaryColor: team.primaryColor,
        shortName: team.shortName,
      };
      return [
        [team.name.toLowerCase(), info],
        [team.shortName.toLowerCase(), info],
        ...(team.id === 'kb' ? [['kure beach', info] as const] : []),
      ];
    }),
  );

  return (
    <>
      <SiteHeader />
      <main className={`${isEditorialRecap ? "article shell recap-editorial" : "article shell"}${roundFour ? " " + previewStyles.page : ""}${christmasLetter ? " " + christmasStyles.page : ""}`}>
        <Link href="/stories" className="back">&lt;- All stories</Link>
        {christmasLetter ? (
          <ChristmasLetter title={story.title} publishedAt={formatStoryDate(story.publishedAt)} image={story.image} alt={heroAlt} body={story.body} links={story.links} />
        ) : <>
        {roundFour ? <><RoundFourCover title={story.title} publishedAt={formatStoryDate(story.publishedAt)} /><RoundFourMotion /></> : <>
          <span className={isEditorialRecap ? "eyebrow recap-editorial-pill" : "eyebrow"}>{story.category} | {formatStoryDate(story.publishedAt)}</span>
          <h1>{story.title}</h1>
          <StoryPhoto className={isRecap ? "article-image round-recap-cover" : "article-image"} image={story.image} alt={heroAlt} />
        </>}
        <div className={(isRecap ? 'article-copy round-recap-article' : 'article-copy') + (roundFour ? ' ' + previewStyles.copy : '')}>
          {renderStoryBody(story.body, isRecap, recapTeams, isEditorialRecap, namePattern, story.slug === '2026-27-round-3-recap', roundFour)}
          {story.links?.filter(link => !inlineMatchdayLinks.has(link.url)).map((link) => (
            <Link className="button" href={link.url} key={`${link.label}-${link.url}`}>{link.label}</Link>
          ))}
        </div>
        </>}
        <StoryComments
          storyId={story.id}
          storySlug={story.slug}
          notice={query.storyNotice}
          error={query.storyError}
        />
      </main>
      <Footer />
    </>
  );
}


/** The Christmas greeting gets a letter-specific layout; all wording remains editable in the story editor. */
function ChristmasLetter({title, publishedAt, image, alt, body, links}: {
  title: string; publishedAt: string; image: string; alt: string; body: string[];
  links?: readonly {url: string; label: string}[] | null;
}) {
  const reviewLink = /^\[([^\]]+)\]\(https:\/\/ccteamclash\.com\/rewind\/first-half\/?\)$/;
  const rendered: ReactNode[] = [];
  for (let i = 0; i < body.length; i++) {
    const paragraph = body[i].trim();
    if (!paragraph) continue;
    const nextLink = body[i + 1]?.trim().match(reviewLink);
    const link = paragraph.match(reviewLink);
    if (nextLink || link) {
      rendered.push(
        <section key={i} className={christmasStyles.rewindCard} aria-labelledby="christmas-rewind-title">
          <span className={christmasStyles.season}>2026 / 27 · First Half</span>
          <h2 id="christmas-rewind-title">Clash Rewind<span>.</span></h2>
          {nextLink && <p>{renderInline(paragraph)}</p>}
          <Link href="/rewind/first-half" className={christmasStyles.rewindButton}>
            <span>{(nextLink || link)?.[1]}</span><span aria-hidden="true">→</span>
          </Link>
        </section>
      );
      if (nextLink) i++;
      continue;
    }
    const signature = paragraph.match(/^\*\*([^*\n]+)\*\*\s*\n([\s\S]+)$/);
    if (signature) {
      rendered.push(<div key={i} className={christmasStyles.signature}>
        <strong>{signature[1]}</strong>
        <span>{renderInline(signature[2])}</span>
      </div>);
      continue;
    }
    rendered.push(<p key={i} className={christmasStyles.paragraph}>{renderInline(paragraph)}</p>);
  }
  return (
    <article className={christmasStyles.letter}>
      <header className={christmasStyles.heading}>
        <time>{publishedAt}</time>
        <h1>{title}</h1>
        <span className={christmasStyles.rule} aria-hidden="true" />
      </header>
      {isImageUrl(image) && (
        <figure className={christmasStyles.photo}>
          <img src={image} alt={image === '/rewind/first-half/meal-03.webp' ? 'League members sharing a meal in the community hall at Kure Beach' : alt} width={1000} height={750} fetchPriority="high" />
          {image === '/rewind/first-half/meal-03.webp' && <figcaption>Thank you, Kure Beach, for your hospitality.</figcaption>}
        </figure>
      )}
      <div className={christmasStyles.copy}>
        {rendered}
        {links?.filter(link => !/^https:\/\/ccteamclash\.com\/rewind\/first-half\/?$|^\/rewind\/first-half\/?$/.test(link.url)).map(link => <Link key={link.url} href={link.url} className={christmasStyles.extraLink}>{link.label}</Link>)}
      </div>
    </article>
  );
}

/** Round 4 is a page-specific editorial treatment; other stories and Matchday remain unchanged. */
function RoundFourCover({title, publishedAt}: {title: string; publishedAt: string}) {
  const [series, ...headlineParts] = title.split(' — ');
  const headline = headlineParts.join(' — ');
  return (
    <header className={previewStyles.cover}>
      <figure className={previewStyles.coverFigure}>
        <img src={ROUND_FOUR_COVER} alt="Round 4 Preview: Cougar Country, Hole 7, in winter" fetchPriority="high" width={1672} height={941} />
        <figcaption>AI-assisted winter artwork · Source photo: hotrod62 via <a href="https://udisc.com/courses/cougar-country-7ZvT" target="_blank" rel="noreferrer">UDisc</a></figcaption>
      </figure>
      <div className={previewStyles.coverContent}>
        <h1 aria-label={title}>
          {headline ? <><span className={previewStyles.coverKicker}>{series}</span><span className={previewStyles.coverHeadline}>{headline}</span></> : title}
        </h1>
        <span className={previewStyles.coverDate}>{publishedAt}</span>
      </div>
    </header>
  );
}

function parsePreviewMatch(paragraph: string) {
  const [tag, away, awayRecord, home, homeRecord, date, course, slug] = paragraph.trim().split('|').map(part => part.trim());
  if (tag !== ':::preview' || !away || !home || !date || !course || !/^[a-z0-9-]+$/.test(slug || '')) return null;
  return {away, awayRecord, home, homeRecord, date, course, slug};
}
type PreviewMatch = NonNullable<ReturnType<typeof parsePreviewMatch>>;


// Verified archived team meetings (2024–25 and 2025–26). No Round 4 pairing
// has played earlier in the 2026–27 season. These are team wins, not singles/doubles.
const roundFourHeadToHead: Record<string, {awayWins:number; homeWins:number; ties:number}> = {
  'beast-mode-at-ninjas-2026-r4': {awayWins:0,homeWins:0,ties:0},
  'cougar-country-at-kb-2026-r4': {awayWins:2,homeWins:0,ties:0},
  'wild-turkey-at-hayneous-og-s-2026-r4': {awayWins:0,homeWins:2,ties:0},
  'riptide-at-dark-knights-2026-r4': {awayWins:1,homeWins:0,ties:0},
};

// Keep circular presentation for circular emblems; square artwork has a
// separate unclipped holder so no corner or letter in the official logo is lost.
const roundFourRoundBadges = new Set(['Wild Turkey','Cougar Country','Riptide']);

const roundFourShortNames: Record<string,string> = {
  'Beast Mode':'BM', 'Ninjas':'NIN', 'Cougar Country':'CC', 'Kure Beach':'KB',
  'Wild Turkey':'WT', "Hayneous OG's":'OG’s', 'Riptide':'RIP', 'Dark Knights':'DK',
};

function PreviewJumpNav({matches}: {matches: PreviewMatch[]; teams: Record<string, RecapTeam>}) {
  return <nav aria-label="Jump to matchup" data-r4-nav className={previewStyles.jumpNav}>
    <div className={previewStyles.navHeading}>
      <span>Jump to matchup</span>
    </div>
    <div className={previewStyles.jumpGrid}>
      {matches.map((match) => (
        <a className={previewStyles.jumpTile} href={'#' + match.slug} aria-label={match.away + ' at ' + match.home + ', ' + match.date} key={match.slug} data-featured={match.slug === SUNDAY_SHOWDOWN ? 'true' : undefined}>
          {roundFourShortNames[match.away] ?? match.away}<span aria-hidden="true"> @ </span>{roundFourShortNames[match.home] ?? match.home}
        </a>
      ))}
    </div>
  </nav>;
}

function RoundFourChapter({match, teams, featured, children}: {match: PreviewMatch; teams: Record<string,RecapTeam>; featured:boolean; children:ReactNode}) {
  const away = teams[match.away.toLowerCase()];
  const home = teams[match.home.toLowerCase()];
  const safeColor = (value: string | undefined, fallback: string) => value && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
  const style = {'--r4-away':safeColor(away?.primaryColor,'#526a7d'),'--r4-home':safeColor(home?.primaryColor,'#b48c47')} as CSSProperties;
  const team = (name:string, record:string, info:RecapTeam|undefined, role:string) => {
    const logo=info?.logo;
    return <div className={previewStyles.chapterTeam}>
      <div className={previewStyles.teamBadge} data-shape={roundFourRoundBadges.has(name) ? 'round' : 'square'}>
        {logo && (logo.startsWith('/') || /^https:\/\//.test(logo)) ? <img src={logo} alt="" width={128} height={128} loading="lazy"/> : <span aria-hidden="true">{roundFourShortNames[name] ?? name.slice(0,3)}</span>}
      </div>
      <span className={previewStyles.teamRole}>{role}</span>
      <strong className={previewStyles.teamName}>{name}</strong>
      <span className={previewStyles.teamRecord} aria-label={'Record ' + record}>{record}</span>
    </div>;
  };
  const history = roundFourHeadToHead[match.slug];
  const meetings = history ? history.awayWins + history.homeWins + history.ties : 0;
  return <section id={match.slug} data-r4-chapter data-r4-name={match.away + ' at ' + match.home} className={`${previewStyles.matchSection}${featured ? ' ' + previewStyles.featured : ''}`} aria-label={match.away + ' at ' + match.home} style={style}>
    <header className={previewStyles.chapterIntro}>
      <div className={previewStyles.chapterInner}>
        {featured && <p className={previewStyles.showdownLabel}>Sunday showdown · Reigning champions vs. last unbeaten team</p>}
        <p className={previewStyles.chapterDate}>{match.date}</p>
        <div className={previewStyles.matchup}>
          {team(match.away,match.awayRecord,away,'Away')}
          <span className={previewStyles.versus} aria-hidden="true">VS</span>
          {team(match.home,match.homeRecord,home,'Home')}
        </div>
        <p className={previewStyles.chapterCourse}>{match.course}</p>
        {history && <div className={previewStyles.headToHead} aria-label="Archived team head-to-head">
          <div className={previewStyles.headToHeadTitle}>Head to head</div>
          <div className={previewStyles.headToHeadSubtitle}>{meetings === 0 ? 'No archived team meetings' : meetings + (meetings === 1 ? ' archived team meeting' : ' archived team meetings') + (history.ties ? ' · ' + history.ties + ' tied' : '')}</div>
          {meetings > 0 && <div className={previewStyles.headToHeadWins}>
            <div className={previewStyles.headToHeadTeam}><strong>{history.awayWins}</strong><span>{match.away} {history.awayWins === 1 ? 'win' : 'wins'}</span></div>
            <span className={previewStyles.headToHeadDash} aria-hidden="true">–</span>
            <div className={previewStyles.headToHeadTeam}><strong>{history.homeWins}</strong><span>{match.home} {history.homeWins === 1 ? 'win' : 'wins'}</span></div>
          </div>}
        </div>}
      </div>
    </header>
    <div className={previewStyles.chapterCopy}>{children}
      <Link className={previewStyles.matchupLink} href={'/matches/' + match.slug}>
        <span><strong>Explore the matchup</strong><small>Matchday, team stats and course info</small></span><span aria-hidden="true">→</span>
      </Link>
    </div>
  </section>;
}

/** Keep the editable story paragraphs as the source of truth. Only preview
 * stories group player paragraphs into cards; other article layouts are unchanged. */
/** Editorial sign-off: the approved paragraph stays first, followed by the basket and league motto. */
function RoundFourWrapUp({paragraph}: {paragraph: string}) {
  const closing = paragraph.trim().match(/^([\s\S]+[.!?])\s+([^.!?]+[.!?])$/);
  return <section className={previewStyles.wrapCard} data-r4-wrap-up aria-label="Round 4 closing note">
    <p className={previewStyles.wrapProse}>{renderInline(closing?.[1] ?? paragraph)}</p>
    {closing && <p className={previewStyles.wrapClosing}>{renderInline(closing[2])}</p>}
    <svg className={previewStyles.wrapBasket} viewBox="0 0 300 110" width="300" height="110" aria-hidden="true" focusable="false">
      <g stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 57H106 M194 57H288" strokeWidth="1" opacity=".6"/>
        <path d="M150 9V101" strokeWidth="3.5"/>
        <path d="M138 101H162" strokeWidth="3"/>
        <ellipse cx="150" cy="14" rx="29" ry="5" fill="currentColor" strokeWidth="1"/>
        <path d="M121 14V22Q150 32 179 22V14" fill="currentColor" opacity=".84" strokeWidth="1.5"/>
        {[-24,-17,-10,0,10,17,24].map(x=><path key={x} d={`M${150+x} 24 Q${150+x*.9} 47 ${150+x*.25} 62`} strokeWidth="1.5" strokeDasharray="3 1.6"/>)}
        <ellipse cx="150" cy="60" rx="32" ry="7" strokeWidth="2.5"/>
        <path d="M118 60L124 75Q150 86 176 75L182 60" strokeWidth="2.5"/>
        <path d="M122 69Q150 82 178 69" strokeWidth="1.5"/>
        {[-23,-15,-7,0,7,15,23].map(x=><path key={x} d={`M${150+x} ${64+3*(1-Math.abs(x)/23)}L${150+x*.8} ${76+5*(1-Math.abs(x)/23)}`} strokeWidth="1.3"/>)}
      </g>
    </svg>
    <div className={previewStyles.wrapTagline}>Fun. Fellowship. Disc Golf.</div>
  </section>;
}

function renderStoryBody(body: string[], recap: boolean, teams: Record<string, RecapTeam>, editorial = false, namePattern?: RegExp, groupOpening = false, roundFour = false) {
  const preview = body.some(paragraph => paragraph.trim().startsWith(':::preview|'));
  const nodes: ReactNode[] = [];
  const matches = roundFour ? body.map(parsePreviewMatch).filter((match): match is PreviewMatch => match !== null) : [];
  let activeMatch: {match: PreviewMatch; start: number} | undefined;
  let navAdded = false;
  const lastWatchIndex = roundFour ? body.reduce((last, paragraph, index) => paragraph.trim().startsWith('**What to watch:**') ? index : last, -1) : -1;
  function finishMatch() {
    if (!activeMatch) return;
    const {match, start} = activeMatch;
    const featured = match.slug === SUNDAY_SHOWDOWN;
    const children = nodes.splice(start);
    nodes.push(<RoundFourChapter key={match.slug} match={match} teams={teams} featured={featured}>{children}</RoundFourChapter>);
    activeMatch = undefined;
  }
  const relocatedHeaders = new Set<number>();
  const summaryLinks = new Map<number, string>();
  for (let start = 0; start < body.length; start++) {
    const parts = body[start].trim().split('|').map(part => part.trim());
    if (parts[0] !== ':::preview' || !/^[a-z0-9-]+$/.test(parts[7] || '')) continue;
    for (let end = start + 1; end < body.length; end++) {
      const item = body[end].trim();
      if (item.startsWith(':::preview|')) break;
      if (/^###\s+Players to watch\s+—\s+.+$/i.test(item)) {
        relocatedHeaders.add(start);
        summaryLinks.set(end, '/matches/' + parts[7]);
        break;
      }
    }
  }
  const playerPattern = /^\*\*(.+?)\s+—\s+CI\s+(\d+)\*\*\s*\n([\s\S]+)$/;
  for (let i = 0; i < body.length; i++) {
    const paragraph = body[i];
    const key = i + '-' + paragraph.slice(0, 40);
    const match = roundFour ? parsePreviewMatch(paragraph) : null;
    if (match) {
      finishMatch();
      if (!navAdded) {
        nodes.push(<PreviewJumpNav key="round-four-jump-nav" matches={matches} teams={teams} />);
        navAdded = true;
      }
      activeMatch = {match, start: nodes.length};
      continue;
    }
    // The closing prose immediately after the last matchup becomes the league sign-off.
    if (roundFour && lastWatchIndex >= 0 && i === lastWatchIndex + 1 &&
        paragraph.trim() && !/^(?:#|:::|[-*] )/.test(paragraph.trim())) {
      finishMatch();
      nodes.push(<RoundFourWrapUp key={key} paragraph={paragraph} />);
      continue;
    }
    // The Round 3 tribute is two paragraphs with one continuous accent.
    if (i === 0 && editorial && groupOpening && body.length >= 2 &&
        body.slice(0, 2).every(p => p.trim() && !/^(?:#|:::|[-*] )/.test(p.trim()))) {
      nodes.push(
        <div key={key + '-opening'} className="recap-opening-group">
          <StoryBodyBlock paragraph={body[0]} recap={recap} lead namePattern={namePattern} />
          <StoryBodyBlock paragraph={body[1]} recap={recap} namePattern={namePattern} />
        </div>
      );
      i += 1;
      continue;
    }
    // Give editorial leads a clear hierarchy without adding another card.
    const afterMatchup = i > 0 && body[i - 1].trim().startsWith(':::preview|');
    if (preview && afterMatchup && paragraph.trim().startsWith('## ')) {
      nodes.push(<div key={key} style={{margin: '20px 0 13px'}}>
        <span style={{display: 'block', fontSize: 10, fontWeight: 800, letterSpacing: '.12em', textTransform: 'uppercase', color: 'var(--cc-story-muted, #575b5a)', marginBottom: 5}}>The storyline</span>
        <h2 style={{fontFamily: 'var(--cc-font-display)', fontWeight: 900, fontStyle: 'italic', textTransform: 'uppercase', fontSize: 'clamp(23px, 4vw, 32px)', lineHeight: 1.1, margin: 0}}>{renderInline(paragraph.trim().slice(3))}</h2>
      </div>);
      continue;
    }
    const isMatchLead = i >= 2 && body[i - 2].trim().startsWith(':::preview|') && body[i - 1].trim().startsWith('## ');
    if (preview && (i === 0 || isMatchLead) && /^\*\*[^*]+\*\*$/.test(paragraph.trim())) {
      nodes.push(<p key={key} style={{borderLeft: '3px solid var(--cc-story-border, #303634)', paddingLeft: 12, margin: '0 0 16px', fontFamily: 'var(--cc-font-body)', fontSize: 'clamp(18px, 3.4vw, 21px)', fontWeight: 750, lineHeight: 1.4, color: 'var(--cc-story-text, #252727)'}}>{paragraph.trim().slice(2, -2)}</p>);
      continue;
    }
    const matchdayHref = summaryLinks.get(i);
    if (matchdayHref && !roundFour) {
      nodes.push(<Link key={key + '-matchday'} href={matchdayHref} style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '12px 15px', margin: '14px 0 22px', background: '#121920', borderRadius: 9, color: '#f6c849', lineHeight: 1.3}}>
        <span style={{minWidth: 0}}>
          <strong style={{display: 'block', fontSize: 15, fontWeight: 850}}>Explore the Matchup</strong>
          <span style={{display: 'block', fontSize: 12, color: '#cfd6da', marginTop: 3}}>Team stats, course info &amp; more</span>
        </span>
        <span aria-hidden="true" style={{fontWeight: 900, fontSize: 19}}>→</span>
      </Link>);
    }
    const challengeLink = body[i + 2]?.trim().match(/^\[([^\]]+)\]\(https:\/\/ccteamclash\.com\/clash-challenge\)$/);
    if (preview && paragraph.trim().toLowerCase() === '## think you know the clash?' && body[i + 1] && challengeLink) {
      nodes.push(
        <section key={key} aria-label="Clash Challenge" style={{
          margin: '26px 0 20px', borderRadius: 16, border: '1px solid #ffffff2e',
          padding: '24px 18px', textAlign: 'center', color: '#f2f5f9',
          background: 'radial-gradient(ellipse at 15% 0%, #17334b 0%, transparent 48%), linear-gradient(155deg, #101d30 0%, #091421 100%)',
        }}>
          <div className={challengeStyles.heroIcon} aria-hidden="true">🏆</div>
          <span style={{display: 'block', margin: '7px 0 4px', fontSize: 12, fontWeight: 850, letterSpacing: '.1em', textTransform: 'uppercase', color: '#ffe0a5'}}>Clash Challenge</span>
          <h2 style={{fontFamily: 'var(--cc-font-display)', fontWeight: 900, fontSize: 'clamp(22px, 5vw, 30px)', fontStyle: 'italic', lineHeight: 1.12, margin: '6px 0 9px', color: '#f5f8fc'}}>Think you know the Clash?</h2>
          <p style={{fontSize: 16, lineHeight: 1.5, color: '#b7c8dc', maxWidth: 490, margin: '0 auto 16px'}}>{renderInline(body[i + 1])}</p>
          <Link className={challengeStyles.saveButton} href="/clash-challenge" style={{display: 'inline-block'}}>{challengeLink[1]}</Link>
        </section>
      );
      i += 2;
      continue;
    }
    const teamHeading = preview && paragraph.trim().match(/^###\s+Players to watch\s+—\s+(.+)$/i);
    if (teamHeading) {
      const players: {name: string; ci: string; description: string}[] = [];
      let next = i + 1;
      while (next < body.length) {
        const player = body[next].trim().match(playerPattern);
        if (!player) break;
        players.push({name: player[1], ci: player[2], description: player[3]});
        next++;
      }
      if (players.length) {
        nodes.push(
          <section key={key} data-editorial="players" aria-label={'Players to watch — ' + teamHeading[1]} style={{margin: '20px 0 24px'}}>
            <h3 style={{fontFamily: 'var(--cc-font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 'clamp(20px, 3vw, 26px)', lineHeight: 1.1, textTransform: 'uppercase', margin: '0 0 10px'}}>
              <span style={{display: 'block', fontFamily: 'var(--cc-font-body)', fontStyle: 'normal', fontSize: 11, fontWeight: 800, letterSpacing: '.09em', marginBottom: 5}}>Players to watch</span>
              {teamHeading[1]}
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {players.map(player => (
                <article key={player.name} data-editorial="player" style={{background: 'var(--cc-story-panel, #e8e5dc)', color: 'var(--cc-story-text, #252727)', borderRadius: 6, padding: '10px 12px', minWidth: 0}}>
                  <div style={{display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 4}}>
                    <h4 style={{fontFamily: 'var(--cc-font-body)', fontSize: 16, fontWeight: 750, lineHeight: 1.3, margin: 0, overflowWrap: 'anywhere'}}>{player.name}</h4>
                    <span data-editorial="ci" style={{flexShrink: 0, fontSize: 12, fontWeight: 600, color: 'var(--cc-story-muted, #575b5a)', fontVariantNumeric: 'tabular-nums'}}>CI {player.ci}</span>
                  </div>
                  <p style={{fontFamily: 'var(--cc-font-body)', fontSize: 14, lineHeight: 1.5, margin: 0}}>{renderInline(player.description)}</p>
                </article>
              ))}
            </div>
          </section>
        );
        i = next - 1;
        continue;
      }
    }
    if (preview && paragraph.trim().startsWith('**What to watch:**')) {
      nodes.push(<aside key={key} data-editorial="watch" style={{background: 'var(--cc-story-emphasis, #dad7cf)', color: 'var(--cc-story-text, #252727)', borderRadius: 9, padding: '14px 16px', margin: '20px 0 30px', fontSize: 16, lineHeight: 1.5}}>
        <strong style={{display: 'block', fontFamily: 'var(--cc-font-display)', fontWeight: 900, fontStyle: 'italic', textTransform: 'uppercase', marginBottom: 5}}>What to watch</strong>
        {renderInline(paragraph.trim().slice('**What to watch:**'.length).trim())}
      </aside>);
      if (roundFour) finishMatch();
      continue;
    }
    const matchLead = editorial && i > 0 && body[i - 1].trim().startsWith(':::match|') && !paragraph.trim().startsWith(':::') && !paragraph.trim().startsWith('#');
    if (matchLead) {
      const firstSentence = paragraph.trim().match(/^(.+?[.!?])(?:\s|$)/)?.[1];
      nodes.push(<div key={key + '-label'} className="recap-storyline-label">The storyline</div>);
      // Preserve all original prose, emphasizing only the opening sentence.
      if (firstSentence && !firstSentence.includes('**')) {
        nodes.push(<p key={key} className="article-paragraph recap-match-lead"><span className="recap-match-opening">{renderInline(firstSentence, namePattern)}</span>{renderInline(paragraph.trim().slice(firstSentence.length), namePattern)}</p>);
        continue;
      }
    }
    nodes.push(recap && isRoundRecapBlock(paragraph)
      ? <RoundRecapBlock key={key} paragraph={paragraph} teams={teams} hidePreviewLink={relocatedHeaders.has(i)} renderText={editorial ? value => renderInline(value, namePattern) : undefined} />
      : <StoryBodyBlock key={key} paragraph={paragraph} recap={recap} preview={preview} lead={editorial && i === 0} namePattern={namePattern} />);
  }
  finishMatch();
  return nodes;
}

function StoryBodyBlock({paragraph, recap = false, preview = false, lead = false, namePattern}: {paragraph: string; recap?: boolean; preview?: boolean; lead?: boolean; namePattern?: RegExp}) {
  const trimmed = paragraph.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('### ')) {
    return <h3 className="article-subheading article-subheading-small">{renderInline(trimmed.slice(4), namePattern)}</h3>;
  }
  if (trimmed.startsWith('## ')) {
    return <h2 className="article-subheading" style={preview ? {fontFamily: "var(--cc-font-display)", fontStyle: "italic", fontWeight: 900, textTransform: "uppercase", fontSize: "clamp(20px, 3.3vw, 28px)", lineHeight: 1.12, margin: "20px 0 12px"} : undefined}>{renderInline(trimmed.slice(3), namePattern)}</h2>;
  }

  const lines = trimmed.split('\n').map((line) => line.trim()).filter(Boolean);
  if (lines.length > 0 && lines.every((line) => /^[-*] /.test(line))) {
    return <ul className="article-list">{lines.map((line, index) => <li key={index}>{renderInline(line.slice(2), namePattern)}</li>)}</ul>;
  }
  if (lines.length > 0 && lines.every((line) => /^\d+\. /.test(line))) {
    return <ol className="article-list">{lines.map((line, index) => <li key={index}>{renderInline(line.replace(/^\d+\. /, ''), namePattern)}</li>)}</ol>;
  }

  return (
    <p data-editorial={/^(?:CI checked|Ratings checked|Records refer to)/i.test(trimmed.replace(/^\*\*/, "")) ? "note" : "prose"} className={recap && trimmed.startsWith("**The takeaway:**") ? "article-paragraph round-recap-takeaway" : lead ? "article-paragraph recap-editorial-lead" : "article-paragraph"} style={preview ? {fontSize: 16, lineHeight: 1.5, margin: "0 0 13px"} : undefined}>
      {lines.map((line, index) => (
        <span className="article-line" key={index}>{renderInline(line, namePattern)}</span>
      ))}
    </p>
  );
}

// Use full names from the directory plus the story's existing player cards.
function buildRecapNamePattern(body: string[], names: string[]): RegExp | undefined {
  const cardNames = body.flatMap(line => {
    const p = line.trim().split('|');
    if (p[0] === ':::mover') return [p[2] ?? ''];
    if (p[0] === ':::pulse') return (p[2] ?? '').split(/\s+(?:over|vs\.?|defeated|beat|&|and)\s+/i);
    return [];
  });
  const escape = (value: string) => value.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&').replace(/['’]/g, "['’]");
  const all = [...new Set([...names, ...cardNames].map(n => n.trim()).filter(n => /\s/.test(n) && n.length >= 5))];
  const article = body.join('\n');
  const mentioned = all.flatMap(n => [...article.matchAll(new RegExp('(?<![\\p{L}\\p{N}])' + escape(n) + '(?![\\p{L}\\p{N}])', 'giu'))].map(m => m[0]));
  const surnames = mentioned.map(n => n.split(/\s+/).filter(x => !/^(?:Jr\.?|Sr\.?|II|III|IV)$/i.test(x)).at(-1) ?? '').filter(n => n.length >= 4 && /^[\p{Lu}][\p{L}'’-]+$/u.test(n));
  // Use the spelling actually printed in the article, including case variants.
  const alternatives = [...new Set([...mentioned, ...surnames])].sort((a,b) => b.length-a.length).map(escape);
  return alternatives.length ? new RegExp('(?<![\\p{L}\\p{N}])(?:' + alternatives.join('|') + ')(?![\\p{L}\\p{N}])', 'gu') : undefined;
}

function renderPlayerNames(value: string, pattern?: RegExp): ReactNode {
  if (!pattern) return value;
  const matches = [...value.matchAll(pattern)];
  if (!matches.length) return value;
  const parts: ReactNode[] = [];
  let end = 0;
  for (const match of matches) {
    const at = match.index ?? 0;
    parts.push(value.slice(end, at), <strong key={at} className="recap-player-name">{match[0]}</strong>);
    end = at + match[0].length;
  }
  parts.push(value.slice(end));
  return parts;
}

function renderInline(value: string, namePattern?: RegExp) {
  const tokens = value.split(/(\[[^\]]+\]\(https?:\/\/[^\s)]+\)|\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*)/g);
  return tokens.map((token, index) => {
    const link = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (link) return <a className="article-link" href={link[2]} target="_blank" rel="noopener noreferrer" key={index}>{renderPlayerNames(link[1], namePattern)}</a>;
    if (token.startsWith('**') && token.endsWith('**')) return <strong key={index}>{token.slice(2, -2)}</strong>;
    if (token.startsWith('__') && token.endsWith('__')) return <u key={index}>{renderPlayerNames(token.slice(2, -2), namePattern)}</u>;
    if (token.startsWith('*') && token.endsWith('*')) return <em key={index}>{renderPlayerNames(token.slice(1, -1), namePattern)}</em>;
    if (/^https?:\/\/\S+$/.test(token)) return <a className="article-link" href={token} target="_blank" rel="noopener noreferrer" key={index}>{token.replace(/^https?:\/\//, '')}</a>;
    return namePattern ? <Fragment key={index}>{renderPlayerNames(token, namePattern)}</Fragment> : token;
  });
}

function StoryPhoto({className, image, alt}: {className: string; image: string; alt: string}) {
  const isUrl = isImageUrl(image);

  return (
    <div
      className={isUrl ? className : `${className} ${image}`}
      style={isUrl ? {backgroundImage: `url(${image})`} : undefined}
      aria-label={isUrl ? alt : 'CC Team Clash story artwork'}
      role="img"
    >
      {isUrl ? null : <span>TEAM CLASH</span>}
    </div>
  );
}

function isImageUrl(image: string): boolean {
  return image.startsWith('http://') || image.startsWith('https://') || image.startsWith('/');
}
