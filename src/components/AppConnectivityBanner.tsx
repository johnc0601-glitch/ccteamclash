'use client';

import {useEffect,useState} from 'react';
import {updateConnectivityNotice,type ConnectivityNotice} from './offlineSubmission';
import styles from './AppConnectivityBanner.module.css';

export function AppConnectivityBanner(){
 const [notice,setNotice]=useState<ConnectivityNotice>({online:true,blocked:false});
 useEffect(()=>{
  const sync=()=>setNotice(s=>updateConnectivityNotice(s,navigator.onLine?'online':'offline'));
  const onBlocked=()=>setNotice(s=>updateConnectivityNotice(s,'blocked'));
  sync();
  window.addEventListener('online',sync);
  window.addEventListener('offline',sync);
  window.addEventListener('teamclash-offline-submit',onBlocked);
  return()=>{window.removeEventListener('online',sync);window.removeEventListener('offline',sync);window.removeEventListener('teamclash-offline-submit',onBlocked);};
 },[]);
 if(notice.online&&!notice.blocked)return null;
 return <div className={styles.banner} role="status" aria-live="polite">
  <strong>{notice.online?'Reconnected':'Offline'}</strong>
  <span>{notice.online?'Your blocked submission was not sent. Return to your form and submit again.':notice.blocked?'Not submitted. Reconnect before submitting your entries again.':'Live data may be out of date. Reconnect before submitting changes.'}</span>
  {notice.online?<button type="button" aria-label="Dismiss reconnection notice" onClick={()=>setNotice(s=>updateConnectivityNotice(s,'dismiss'))}>Dismiss</button>:null}
 </div>;
}
