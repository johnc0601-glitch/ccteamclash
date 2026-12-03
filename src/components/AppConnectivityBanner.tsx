'use client';

import {useEffect,useState} from 'react';
import styles from './AppConnectivityBanner.module.css';

export function AppConnectivityBanner(){
 const [online,setOnline]=useState(true);
 const [blocked,setBlocked]=useState(false);
 useEffect(()=>{
  const sync=()=>{setOnline(navigator.onLine);if(navigator.onLine)setBlocked(false);};
  const onBlocked=()=>{setOnline(false);setBlocked(true);};
  sync();
  window.addEventListener('online',sync);
  window.addEventListener('offline',sync);
  window.addEventListener('teamclash-offline-submit',onBlocked);
  return()=>{window.removeEventListener('online',sync);window.removeEventListener('offline',sync);window.removeEventListener('teamclash-offline-submit',onBlocked);};
 },[]);
 if(online)return null;
 return <div className={styles.banner} role="status" aria-live="polite">
  <strong>Offline</strong>
  <span>{blocked?'Not submitted. Your entries remain on this page. Reconnect and submit again.':'Live data may be out of date. Reconnect before submitting changes.'}</span>
 </div>;
}
