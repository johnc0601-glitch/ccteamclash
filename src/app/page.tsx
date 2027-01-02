import Link from 'next/link';
import {ThemeTrophy} from '@/components/PixelIcon';
import {PwaHomeDashboard} from '@/components/PwaHomeDashboard';
import {createPublicStandingsService} from '@/core/createPublicStandingsService';
import {getStoryPreview, homepageStoryHref} from '@/services/stories/storyPresentation';
import Image from 'next/image';
import styles from './matchday.module.css';
import type {ReactNode} from 'react';
import {ClashCountdown} from '@/components/ClashCountdown';
import {ClashPulse} from '@/components/ClashPulse';
import {HomeRoundScoreboard} from '@/components/HomeRoundScoreboard';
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
  const now = new Date();
  const today = easternDate(now);
  const christmasFeature = storyData.lead?.slug === 'christmas-2026-clash-rewind';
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
        roundMatches={homeEvents.length ? homeEvents.map((match) => <MatchCard key={match.id} match={match} teams={teamLogos} feedPreview={feedPreviews.get(match.id)} today={today} nowMs={now.getTime()} result={publishedScores.get(match.id)} />) : undefined}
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
                alt={christmasFeature ? "League members sharing a meal at Kure Beach" : `${storyData.lead.title} matchup artwork`}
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
        <div className={storyData.lead?.slug === '2026-27-round-3-recap' ? `${styles.content} ${styles.recapFeature}` : styles.content}>
          <span className="eyebrow">{storyData.lead ? 'Featured Story' : 'Round 2 Matchday'}</span>
          <h1 id="matchday-heading">{storyData.lead?.slug === '2026-27-round-3-recap' && storyData.lead.title.endsWith('Power Shifts') ? <>{storyData.lead.title.slice(0, -'Power Shifts'.length)}<span className={styles.recapHighlight}>Power Shifts</span></> : storyData.lead?.title ?? 'Round 2. Bring the Heat.'}</h1>
          <p>
            {storyData.lead?.body.find((paragraph) =>
              paragraph.trim().length > 90 &&
              !paragraph.trim().startsWith('**') &&
              !paragraph.trim().startsWith('#') &&
              !paragraph.trim().startsWith('http')
            ) ?? 'Fall is in the air, and Team Clash is back on the course. Round 2 brings fresh battles, hometown pride, and another chance to put points on the board.'}
          </p>
          {christmasFeature ? (
            <div className={styles.christmasActions}>
              <Link href="/rewind/first-half" className={styles.rewindFeature}>
                <span className={styles.rewindFeatureCopy}>
                  <span>CLASH REWIND · 2026/27</span>
                  <strong>Explore the Mid-Season Review</strong>
                </span>
                <span className={styles.rewindFeatureArrow} aria-hidden="true">→</span>
              </Link>
              <Link href="/stories/christmas-2026-clash-rewind" className={styles.christmasLetterLink}>Read the Christmas letter <span aria-hidden="true">→</span></Link>
            </div>
          ) : <>
          <strong>Fun. Fellowship. Disc Golf.</strong>
          <div className="home-actions">
            <Link href={storyData.lead ? homepageStoryHref(storyData.lead.slug) : '/schedule'} className="button gold-button">
              {storyData.lead ? 'Read the story' : 'View the schedule'} <span aria-hidden="true">→</span>
            </Link>
          </div>
          <Link href="/leaderboard" className={styles.challengeCompact}>
            <ThemeTrophy className={styles.challengeCompactIcon} />
            <span className={styles.challengeCompactCopy}>
              <strong>Leaderboard</strong>
              <span>See who is leading the Clash</span>
            </span>
            <span className={styles.challengeCompactLink} aria-hidden="true">VIEW →</span>
          </Link>
          <Link href="/clash-challenge" aria-label="Play Clash Challenge — Do you know the Clash?" className={styles.challengeCompact}>
            <ThemeTrophy className={styles.challengeCompactIcon} />
            <span className={styles.challengeCompactCopy}>
              <strong>Clash Challenge</strong>
              <span>Do you know the Clash?</span>
            </span>
            <span className={styles.challengeCompactLink} aria-hidden="true">PLAY →</span>
          </Link>
          </>}
        </div>
      </section>

      <section className="shell home-matches-section">
        <HomeScoreAutoRefresh enabled={hasUnpublishedMatchToday} />
        <div className="home-matches-heading">
          <h2>{roundLabel}</h2>
        </div>
        <HomeRoundScoreboard matches={homeEvents} teams={teamLogos} today={today} now={now} publishedScores={publishedScores} />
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
                  <Link href={homepageStoryHref(story.slug)}>Read more -&gt;</Link>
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
