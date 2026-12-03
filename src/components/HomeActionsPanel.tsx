'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {useHeaderAccess} from '@/components/HeaderAccessProvider';
import type {HomeAction} from '@/domain/home/HomeActions';
import styles from './HomeActionsPanel.module.css';
type Snapshot={playerId:string;teamId:string;seasonId:string;enabled:boolean;incomplete:boolean;actions:HomeAction[]};
export function HomeActionsPanel(){
 const {isSignedIn,playerId,activeTeamId,activeSeasonId}=useHeaderAccess();
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
 const [failed,setFailed]=useState(false);
 const [loading,setLoading]=useState(false);
 useEffect(()=>{
  setSnapshot(null);setFailed(false);
  if(!isSignedIn||!playerId||!activeTeamId||!activeSeasonId){setLoading(false);return;}
  let disposed=false,controller:AbortController|null=null;
  const refresh=async()=>{
   controller?.abort();
   const request=new AbortController();controller=request;
   setLoading(true);
   try{
    const r=await fetch('/api/home-actions',{cache:'no-store',credentials:'same-origin',signal:request.signal});
    if(!r.ok)throw Error('Unavailable');
    const data=await r.json() as Snapshot|null;
    if(disposed||request.signal.aborted)return;
    if(!data||data.playerId!==playerId||data.teamId!==activeTeamId||data.seasonId!==activeSeasonId){setSnapshot(null);setFailed(true);return;}
    setSnapshot(data);setFailed(false);
   }catch{
    if(!disposed&&!request.signal.aborted){setSnapshot(null);setFailed(true);}
   }finally{if(!disposed&&!request.signal.aborted)setLoading(false);}
  };
  const onVisible=()=>{if(document.visibilityState==='visible')void refresh();};
  void refresh();
  window.addEventListener('focus',onVisible);
  window.addEventListener('pageshow',onVisible);
  window.addEventListener('clubhouse-read',onVisible);
  document.addEventListener('visibilitychange',onVisible);
  return()=>{disposed=true;controller?.abort();window.removeEventListener('focus',onVisible);window.removeEventListener('pageshow',onVisible);window.removeEventListener('clubhouse-read',onVisible);document.removeEventListener('visibilitychange',onVisible);};
 },[isSignedIn,playerId,activeTeamId,activeSeasonId]);
 if(!isSignedIn||!playerId||!activeTeamId||!activeSeasonId)return null;
 const data=snapshot?.playerId===playerId&&snapshot.teamId===activeTeamId&&snapshot.seasonId===activeSeasonId?snapshot:null;
 if(!data?.enabled&&!failed)return null;
 return <section className={styles.panel} aria-label="Your outstanding actions">
  <header><div><span>MY TEAM</span><h2>Needs your attention</h2></div>{data?.actions.length?<b className={styles.count}>{data.actions.length}</b>:null}</header>
  {data?.actions.map(a=><Link key={a.kind} href={a.href} className={styles.action}>
   <span className={styles.symbol} aria-hidden="true">{a.kind==='attendance'||a.kind==='rounds'?'✓':a.kind==='potluck'?'☰':a.kind==='polls'?'?':'!'}</span>
   <span className={styles.copy}><strong>{a.title}</strong><small>{a.detail}</small></span><span className={styles.arrow} aria-hidden="true">›</span>
  </Link>)}
  {data&&!data.actions.length&&!failed&&!data.incomplete&&!loading?<p className={styles.done}>You're all caught up.</p>:null}
  {failed||data?.incomplete?<p className={styles.notice} role="status">Some team updates couldn't be checked. Open your <Link href="/clubhouse">Clubhouse</Link> or <Link href="/matchday">Matchday</Link> to confirm.</p>:null}
  {loading?<span className={styles.refresh} role="status">Checking for updates…</span>:null}
 </section>;
}
