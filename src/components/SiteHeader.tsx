import Link from 'next/link';
import {DesktopRoleLinks} from '@/components/HeaderAccessProvider';
import {HeaderPodcastPlayer} from '@/components/HeaderPodcastPlayer';
import {getPodcastStatus, isPodcastEpisodeNew} from '@/services/podcast/PodcastEpisodeStatus';
import {MobileAccountLink} from '@/components/MobileAccountLink';
import {MobileNav} from '@/components/MobileNav';
import {ThemeSwitcher} from '@/components/Clash86Theme';
import {BRAND_LOGO, BRAND_NAME, BRAND_TAGLINE, FOOTER_COPY} from '@/shared/constants';

const FACEBOOK_GROUP_URL = 'https://facebook.com/groups/780013754161635/';

function FacebookLink({size = 20}: {size?: number}) {
  return (
    <a
      href={FACEBOOK_GROUP_URL}
      target="_blank"
      rel="noreferrer"
      aria-label="Team Clash Facebook group"
      title="Facebook group"
      style={{display: 'inline-flex', alignItems: 'center', justifyContent: 'center', lineHeight: 0}}
    >
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="12" fill="#1877F2" />
        <path
          fill="#fff"
          d="M13.7 8.3V6.9c0-.7.5-.9.9-.9h2.3V2.2L13.7 2C10.5 2 9.4 3.9 9.4 6.5v1.8H7v4.2h2.4V22h4.3v-9.5h3.1l.5-4.2h-3.6z"
        />
      </svg>
    </a>
  );
}

/** Decorative only: never replace the real logo or navigation with artwork. */
function HolidayGarland({footer = false}: {footer?: boolean}) {
  return (
    <div className={`holiday-garland${footer ? ' holiday-garland-footer' : ''}`} aria-hidden="true">
      {!footer ? <div className="holiday-garland-lights">
        <span className="holiday-bulb holiday-bulb-red" />
        <span className="holiday-bulb holiday-bulb-blue" />
      </div> : null}
    </div>
  );
}

export async function SiteHeader() {
  const podcast = await getPodcastStatus();
  const podcastIsNew = isPodcastEpisodeNew(podcast.newEpisodeAt);
  return (
      <header className="site-header">
        <div className="primary-header">
          <div className="shell nav-wrap primary-nav-wrap">
            <Link href="/" className="brand" aria-label="Team Clash home">
              <span className="brand-mark">
                <img src={BRAND_LOGO} alt="Team Clash logo" width={48} height={48} />
                
              </span>
              <span><strong className="classic-header-name">{BRAND_NAME}</strong><strong className="clash86-header-name">CCTEAMCLASH</strong><small className="classic-header-tagline">{BRAND_TAGLINE}</small><small className="clash86-header-tagline">’86 EDITION</small><small className="christmas-header-tagline">Holiday Edition</small></span>
            </Link>

            <nav className="desktop-nav primary-nav" aria-label="Primary navigation">
              <HeaderPodcastPlayer isNew={podcastIsNew} episodeTitle={podcast.latestEpisodeTitle} episodeUrl={podcast.latestEpisodeUrl} />
              <Link href="/clash-challenge" prefetch={false}>Clash Challenge</Link>
              <Link href="/schedule" prefetch={false}>Schedule</Link>
              <Link href="/standings" prefetch={false}>Standings</Link>
              <Link href="/stats" prefetch={false}>Players</Link>
              <details className="desktop-more desktop-league" name="cc-desktop-navigation">
                <summary>League <span aria-hidden="true">▾</span></summary>
                <div className="desktop-more-menu">
                  <Link href="/teams" prefetch={false}>Teams</Link>
                  <Link href="/stories" prefetch={false}>Stories</Link>
                  <Link href="/courses" prefetch={false}>Courses</Link>
                  <Link href="/history" prefetch={false}>History</Link>
                  <Link href="/rules" prefetch={false}>Rules</Link>
                  <Link href="/bring-the-clash" prefetch={false}>Bring the Clash</Link>
                  <div className="desktop-more-community"><FacebookLink size={20} /><span>Facebook</span></div>
                </div>
              </details>
              <DesktopRoleLinks />
              <details className="desktop-more desktop-theme" name="cc-desktop-navigation">
                <summary>Change Theme <span aria-hidden="true">▾</span></summary>
                <div className="desktop-more-menu desktop-theme-menu">
                  <label><span>Choose theme</span><ThemeSwitcher inMenu /></label>
                </div>
              </details>
              <Link className="desktop-account" href="/account" prefetch={false}>My Profile</Link>
            </nav>

            <div className="mobile-header-actions">
              <HeaderPodcastPlayer isNew={podcastIsNew} episodeTitle={podcast.latestEpisodeTitle} episodeUrl={podcast.latestEpisodeUrl} />
              <MobileAccountLink />
              <MobileNav />
            </div>
          </div>
          <HolidayGarland />
        </div>
      </header>
  );
}

export function Footer() {
  return (
    <footer>
      <HolidayGarland footer />
      <div className="shell footer-wrap">
        <div className="brand">
          <span className="brand-mark">
            <img src={BRAND_LOGO} alt="Team Clash logo" width={48} height={48} />
          </span>
          <span><strong>{BRAND_NAME}</strong><small>{BRAND_TAGLINE}</small><small className="christmas-footer-greeting">Happy Holidays from the Clash</small></span>
        </div>
        <p>{FOOTER_COPY}</p>
        <div className="footer-links">
          <Link href="/clash-challenge" prefetch={false}>Clash Challenge</Link>
          <Link href="/schedule" prefetch={false}>Schedule</Link>
          <Link href="/standings" prefetch={false}>Standings</Link>
          <Link href="/stats" prefetch={false}>Players</Link>
          <Link href="/history" prefetch={false}>History</Link>
              <Link href="/rules" prefetch={false}>Rules</Link>
          <Link href="/teams" prefetch={false}>Teams</Link>
          <Link href="/courses" prefetch={false}>Courses</Link>
          <Link href="/bring-the-clash" prefetch={false}>Bring the Clash</Link>
          <FacebookLink size={20} />
          <Link href="/league" prefetch={false}>League</Link>
        </div>
      </div>
    </footer>
  );
}
