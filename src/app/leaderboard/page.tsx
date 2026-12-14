import Link from 'next/link';
import {unstable_cache} from 'next/cache';
import {Footer, SiteHeader} from '@/components/SiteHeader';
import {createPublicStatsQueryService} from '@/core/createPublicStatsQueryService';
import {LIVE_LEAGUE_CACHE_SECONDS} from '@/core/liveLeagueCachePolicy';
import {toLiveStatsRow, type StatsRow} from '@/services/stats/StatsPageModel';
import styles from './Leaderboard.module.css';

export const metadata = {title: 'Leaderboard | CCTeamClash', description: 'Current season player leaders across Coastal Carolina Team Clash.'};

const getLeaders = unstable_cache(async () => {
  const {playerViews} = await createPublicStatsQueryService().getSnapshot();
  return {
    season: playerViews.find(view => view.currentSeasonId)?.currentSeasonName ?? 'Current season',
    rows: playerViews.flatMap(view => {
      const row = toLiveStatsRow(view);
      return row ? [row] : [];
    }),
  };
}, ['public-current-leaderboard-v1'], {
  revalidate: LIVE_LEAGUE_CACHE_SECONDS,
  tags: ['public:stats', 'public:players', 'public:teams', 'public:season'],
});

type Category = {
  title: string;
  detail: string;
  value: (row: StatsRow) => number | undefined;
  format?: (value: number) => string;
};
const categories: Category[] = [
  {title: 'Points earned', detail: '1 per win · ½ per tie', value: row => row.points},
  {title: 'Clash Index', detail: 'Current match-play rating', value: row => row.clashIndex, format: value => value.toFixed(0)},
  {title: 'CI gain', detail: 'Positive rating movement this season', value: row => row.ciGain != null && row.ciGain > 0 ? row.ciGain : undefined, format: value => '+' + value.toFixed(1)},
  {title: 'Singles wins', detail: 'Most singles victories', value: row => row.singlesWins > 0 ? row.singlesWins : undefined},
  {title: 'Doubles wins', detail: 'Most doubles victories', value: row => row.doublesWins > 0 ? row.doublesWins : undefined},
  {title: 'Win percentage', detail: 'Minimum 3 individual matchups · ties count as half', value: row => row.matchesPlayed >= 3 ? row.winPercentage : undefined, format: value => value.toFixed(1) + '%'},
];

function LeaderCard({category, rows}: {category: Category; rows: StatsRow[]}) {
  const ranked = rows.flatMap(row => {
    const value = category.value(row);
    return value != null && Number.isFinite(value) ? [{row, value}] : [];
  }).sort((a,b) => b.value - a.value || a.row.playerName.localeCompare(b.row.playerName));
  const top = ranked.filter((entry, index) => index < 5 || entry.value === ranked[4]?.value);
  return <article className={styles.card}>
    <header><h3>{category.title}</h3><p>{category.detail}</p></header>
    {top.length ? <ol className={styles.list}>
      {top.map(({row,value}) => {
        const rank = ranked.findIndex(entry => entry.value === value) + 1;
        return <li key={row.playerId} className={rank === 1 ? styles.first : undefined}>
          <span className={styles.rank} aria-label={'Rank ' + rank}>{rank}</span>
          <div className={styles.identity}>
            <Link href={'/players?player=' + encodeURIComponent(row.playerId)}>{row.playerName}</Link>
            <small>{row.teamName} · {row.wins}–{row.losses}{row.ties ? '–' + row.ties : ''}</small>
          </div>
          <strong className={styles.value}>{category.format ? category.format(value) : value}</strong>
        </li>;
      })}
    </ol> : <p className={styles.empty}>No qualifying results yet.</p>}
  </article>;
}

export default async function LeaderboardPage() {
  const {season, rows} = await getLeaders();
  return <>
    <SiteHeader />
    <main className={`shell page-shell ${styles.page}`}>
      <header className={styles.hero}>
        <span className="eyebrow">{season} · Season leaders</span>
        <h1>Leaderboard</h1>
        <p>See who is leading the Clash. Rankings use the same published player statistics as the Players page.</p>
        <div className={styles.actions}>
          <Link className="button gold-button" href="/stats">Full player stats →</Link>
          <Link href="/standings">Team standings →</Link>
        </div>
      </header>
      {(['Open', 'Women'] as const).map(division => <section key={division} className={styles.division} aria-labelledby={'division-' + division}>
        <div className={styles.sectionTitle}><h2 id={'division-' + division}>{division} leaders</h2><span>{rows.filter(row => row.gender === division).length} players with results</span></div>
        <div className={styles.grid}>{categories.map(category => <LeaderCard key={category.title} category={category} rows={rows.filter(row => row.gender === division)} />)}</div>
      </section>)}
      <p className={styles.note}>Rankings show up to five places per category, including ties at the cutoff. Doubles results count toward each participating player&apos;s individual record, not twice toward the team score.</p>
    </main>
    <Footer />
  </>;
}
