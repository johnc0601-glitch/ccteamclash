import Link from 'next/link';
import {notFound} from 'next/navigation';
import {readPreparation,preparationEnabled} from '@/services/matches/MatchdayPreparationStore';
import {MatchdayPreparationForm} from '@/components/matches/MatchdayPreparationForm';
import {PotluckMenu} from '@/components/matches/PotluckMenu';
import {saveMatchdayPreparation,managePotluck} from './actions';
import styles from './PreparationPage.module.css';

export const dynamic='force-dynamic';
export const metadata={title:'Matchday preparation',robots:{index:false,follow:false}};

export default async function PreparationPage({params,searchParams}:{
  params:Promise<{id:string}>; searchParams:Promise<{saved?:string;error?:string;print?:string;menu?:string}>;
}){
  if(!preparationEnabled())notFound();
  const [{id},query]=await Promise.all([params,searchParams]);
  const base='/matches/'+encodeURIComponent(id)+'/preparation';
  let data:Awaited<ReturnType<typeof readPreparation>>;
  try{data=await readPreparation(id);}
  catch{
    return <main className={styles.page}><h1>Matchday preparation</h1><p role="alert">Preparation is temporarily unavailable. No response was changed.</p><Link href={'/matches/'+encodeURIComponent(id)}>Back to Matchday</Link></main>;
  }
  if(!data)notFound();
  if(query.print==='1'){
    if(!data.menu?.canManage)notFound();
    return <main className={styles.printPage} data-cc-classic-only="true"><PotluckMenu {...data.menu} printable/></main>;
  }
  const {initial,access,menu}=data;
  return <main className={styles.page}>
    <Link href={query.menu==='1'?'/':'/matches/'+encodeURIComponent(id)}>{query.menu==='1'?'Back to Home':'Back to Matchday'}</Link>
    <header><small>{access?.isHome||(!access&&menu)?'Home match':'Away match'}</small><h1>Matchday preparation</h1></header>
    {query.saved==='1' ? <p role="status" className={styles.notice}>Your response has been saved.</p> : null}
    {query.error ? <p role="alert" className={styles.error}>{query.error}</p> : null}
    {menu ? <details id="potluck-menu" open={query.menu==='1'||menu.canManage}><summary>View shared potluck menu</summary><PotluckMenu {...menu} printHref={base+'?print=1'} matchId={id} manageAction={managePotluck}/></details> : null}
    {access&&initial?<section className={styles.card}>
      <MatchdayPreparationForm key={id+JSON.stringify(initial)} matchId={id} initial={initial} isHome={access.isHome}
        attendanceOpen={access.attendanceOpen} potluckOpen={access.potluckOpen} saveAction={saveMatchdayPreparation}/>
    </section>:null}
  </main>;
}
