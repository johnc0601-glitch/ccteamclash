import Link from 'next/link';
import {SiteHeader,Footer} from '@/components/SiteHeader';
import {PixelIcon} from '@/components/PixelIcon';
import {createClient} from '@/lib/supabase/server';
import {loadClashChallengeLeaderboard} from '@/services/teamStrength/ClashChallengeLeaderboardStore';
import styles from '../ClashChallenge.module.css';

export const dynamic='force-dynamic';
export const metadata={title:'Clash Challenge Leaderboard | CCTeamClash'};

export default async function ChallengeLeaderboardPage(){
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  const {data:profile}=user?await supabase.from('launch_profiles').select('id').eq('user_id',user.id).maybeSingle():{data:null};
  const board=await loadClashChallengeLeaderboard(profile?.id??null);
  return <>
    <SiteHeader/>
    <main className={styles.page}>
      <div className={styles.leaderboardWrap}>
        <Link className={styles.leaderboardBack} href="/clash-challenge">← Clash Challenge</Link>
        <header className={styles.hero}>
          <div className={styles.heroIcon} aria-hidden="true"><span className="cc-classic-icon">🏆</span><PixelIcon name="trophy" size={40}/></div>
          <h1>Clash Challenge Leaderboard</h1>
          <span className={styles.round}>{board.seasonName}</span>
        </header>
        {board.rows.length?<div className={styles.leaderboardTableWrap}>
          <table className={styles.leaderboardTable} aria-label="Season pick standings">
            <thead><tr><th scope="col">#</th><th scope="col">Player</th>
              {board.rounds.map(round=><th scope="col" key={round}>R{round}</th>)}
              <th scope="col">Total</th>
            </tr></thead>
            <tbody>{board.rows.map((row,index)=><tr key={index} data-mine={row.mine?'true':undefined}>
              <td>{row.rank}</td><th scope="row">{row.name}{row.mine?<small> (You)</small>:null}</th>
              {board.rounds.map(round=><td key={round}>{row.rounds[round]??'–'}</td>)}
              <td className={styles.leaderboardTotal}>{row.total}</td>
            </tr>)}</tbody>
          </table>
        </div>:<section className={styles.empty}><h2>No scored picks yet</h2><p>Standings appear after official matchup results are published.</p></section>}
        <p className={styles.footnote}>One point per correct pick. Tied players share a rank. A dash means no scored picks for that round. Only published results count.</p>
      </div>
    </main>
    <Footer/>
  </>;
}
