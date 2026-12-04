import Link from 'next/link';
import {Clash86ThemeSwitcher} from '@/components/Clash86Theme';
import {PwaHomeDashboard} from '@/components/PwaHomeDashboard';
import {createPublicStandingsService} from '@/core/createPublicStandingsService';
import {getStoryPreview} from '@/services/stories/storyPresentation';
import Image from 'next/image';
import styles from './matchday.module.css';
import type {ReactNode} from 'react';
import {ClashCountdown} from '@/components/ClashCountdown';
import {ClashPulse} from '@/components/ClashPulse';
import {HomeMatchCarousel} from '@/components/HomeMatchCarousel';
import {HomeScoreAutoRefresh} from '@/components/HomeScoreAutoRefresh';
import {Intro} from '@/components/intro/Intro';
import {Footer, SiteHeader} from '@/components/SiteHeader';
import {MatchCard} from '@/components/MatchCard';
import {getHomepageData} from '@/services/home/HomepageDataService';
import {getHomepageClashPulseItems} from '@/services/home/ClashPulseService';
import {easternDate} from '@/services/weather/MatchWeather';
import {formatStoryDate} from '@/services/stories/storyPresentation';

// Regenerate the score cards regularly on Matchday while the other homepage
// queries stay cached. Result publication also invalidates this route.
export const revalidate = 60;

export default async function Home() {
  const appSurface=process.env.NEXT_PUBLIC_APP_SURFACE==='true';
  const [homepageData, clashPulseItems, standingsData] = await Promise.all([
    getHomepageData(),
    getHomepageClashPulseItems(),
    appSurface?createPublicStandingsService().getActiveSeasonStandings():Promise.resolve(null),
  ]);
  const {storyData, teams: teamLogos, homeEvents, publishedScores, feedPreviews, roundLabel} = homepageData;
  const today = easternDate();
  const hasUnpublishedMatchToday = homeEvents.some((match) => match.scheduledDate === today && !publishedScores.has(match.id));
  if (appSurface) {
    const lead = storyData.lead;
    return <main className="home-page">
      <SiteHeader />
      <HomeScoreAutoRefresh enabled={hasUnpublishedMatchToday} />
      <PwaHomeDashboard
        matches={homeEvents.map(({id, href, date, time, course, home, away, homeTeamId, awayTeamId}) => ({id, href, date, time, course, home, away, homeTeamId, awayTeamId}))}
        teams={teamLogos.map(({id, name, shortName, logo, primaryColor, secondaryColor}) => ({id, name, shortName, logo, primaryColor, secondaryColor}))}
        standings={(standingsData?.entries ?? []).map(({rank, team, wins, losses, gamesPlayed}) => ({rank, teamId: team.id, shortName: team.shortName, wins, losses, gamesPlayed}))}
        story={lead ? {slug: lead.slug, title: lead.title, preview: getStoryPreview(lead)} : null}
        pulse={clashPulseItems}
        roundLabel={roundLabel}
        roundMatches={homeEvents.length ? homeEvents.map((match) => <MatchCard key={match.id} match={match} teams={teamLogos} feedPreview={feedPreviews.get(match.id)} today={today} result={publishedScores.get(match.id)} />) : undefined}
      />
    </main>;
  }
  return (
    <main className="home-page">
      <SiteHeader />
      <ClashCountdown />

      <section className={styles.banner} aria-labelledby="matchday-heading">
        <div className={styles.poster}>
          {storyData.lead?.image && (storyData.lead.image.startsWith('https://') || storyData.lead.image.startsWith('http://') || storyData.lead.image.startsWith('/')) ? (
            <div className={styles.posterArtwork}>
              <Image
                src={storyData.lead.image}
                alt={`${storyData.lead.title} matchup artwork`}
                fill
                sizes="(max-width: 900px) 100vw, 60vw"
                preload
                unoptimized={!isOptimizableStoryImage(storyData.lead.image)}
              />
            </div>
          ) : (
            <Image
              src="/matchday/round-2-fall.png"
              alt="Coastal Carolina Team Clash Round 2 Matchday crest over an autumn coastal sunset"
              width={1672}
              height={941}
              sizes="(max-width: 900px) 100vw, 60vw"
              preload
            />
          )}
        </div>
        <div className={styles.content}>
          <div className={styles.editionBar}>
            <span className={styles.clash86Wordmark}><span>86</span> CLASH</span>
            <Clash86ThemeSwitcher />
          </div>
          <span className="eyebrow">{storyData.lead ? 'Featured Story' : 'Round 2 Matchday'}</span>
          <h1 id="matchday-heading">{storyData.lead?.title ?? 'Round 2. Bring the Heat.'}</h1>
          <p>
            {storyData.lead?.body.find((paragraph) =>
              paragraph.trim().length > 90 &&
              !paragraph.trim().startsWith('**') &&
              !paragraph.trim().startsWith('#') &&
              !paragraph.trim().startsWith('http')
            ) ?? 'Fall is in the air, and Team Clash is back on the course. Round 2 brings fresh battles, hometown pride, and another chance to put points on the board.'}
          </p>
          <strong>Fun. Fellowship. Disc Golf.</strong>
          <div className="home-actions">
            <Link href={storyData.lead ? `/stories/${storyData.lead.slug}` : '/schedule'} className="button gold-button">
              {storyData.lead ? 'Read the story' : 'View the schedule'} <span aria-hidden="true">→</span>
            </Link>
          </div>
          <Link href="/clash-challenge" aria-label="Play Clash Challenge — Do you know the Clash?" className={styles.challengeCompact}>
            <svg className={styles.challengeCompactIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M8 21h8M12 17v4M7 4h10v7a5 5 0 0 1-10 0V4ZM17 6h4v3a4 4 0 0 1-4 4M7 6H3v3a4 4 0 0 0 4 4" />
            </svg>
            <span className={styles.challengeCompactCopy}>
              <strong>Clash Challenge</strong>
              <span>Do you know the Clash?</span>
            </span>
            <span className={styles.challengeCompactLink} aria-hidden="true">PLAY →</span>
          </Link>
        </div>
      </section>

      <section className="shell home-matches-section">
        <HomeScoreAutoRefresh enabled={hasUnpublishedMatchToday} />
        <div className="home-matches-heading">
          <h2>{roundLabel}</h2>
        </div>
        <HomeMatchCarousel count={homeEvents.length}>
          {homeEvents.map((match) => (
            <MatchCard key={match.id} match={match} teams={teamLogos} feedPreview={feedPreviews.get(match.id)} today={today} result={publishedScores.get(match.id)} />
          ))}
        </HomeMatchCarousel>
      </section>

      <section className="shell story-home-bottom">
        <section className="dark-panel latest-panel">
          <div className="panel-heading">
            <span className="panel-title">Latest stories</span>
            <Link href="/stories">View all -&gt;</Link>
          </div>
          <div className="compact-story-grid">
            {storyData.latest.map((story) => (
              <article className="compact-story" key={story.id}>
                <StoryPhoto className="compact-photo" image={story.image}><span>League story</span></StoryPhoto>
                <div>
                  <small>{formatStoryDate(story.publishedAt)}</small>
                  <h3>{story.title}</h3>
                  <Link href={`/stories/${story.slug}`}>Read more -&gt;</Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      </section>

      <Footer />
      <Intro />
      <ClashPulse items={clashPulseItems} />
    </main>
  );
}

function StoryPhoto({className, image, children}: {className: string; image: string; children?: ReactNode}) {
  const isUrl = image.startsWith('http://') || image.startsWith('https://') || image.startsWith('/');

  return (
    <div
      className={isUrl ? className : `${className} ${image}`}
      style={isUrl ? {backgroundImage: `url(${image})`} : undefined}
      aria-hidden={!children}
    >
      {children}
    </div>
  );
}

// Only use the optimizer for the configured public asset origins. Keep
// external story artwork compatible with the existing public-image behavior.
function isOptimizableStoryImage(src:string):boolean{
 if(src.startsWith('/')&&!src.startsWith('//'))return true;
 try{
  const url=new URL(src);
  if(url.protocol!=='https:')return false;
  return (url.hostname==='iwyssbrekhwkjnlagxzc.supabase.co'||(process.env.VERCEL_ENV==='preview'&&url.hostname==='smnhoxujttckdvjsrhsz.supabase.co'))&&url.pathname.startsWith('/storage/v1/object/public/')||url.hostname.endsWith('.public.blob.vercel-storage.com');
 }catch{return false;}
}
