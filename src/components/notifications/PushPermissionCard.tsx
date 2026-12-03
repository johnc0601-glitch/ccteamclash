'use client';

import {useEffect,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {isAppleMobile,withDeadline} from '../appInstallPolicy';
import {InstallTeamClashCard} from '../InstallTeamClashCard';

type State='checking'|'unsupported'|'install-required'|'not-configured'|'ready'|'subscribed'|'denied'|'working'|'error';

export function PushPermissionCard({activeDeviceCount}:{activeDeviceCount:number|null}){
 const router=useRouter();
 const [state,setState]=useState<State>('checking');
 const [message,setMessage]=useState('');
 const [publicKey,setPublicKey]=useState<string|null>(null);
 const [revision,setRevision]=useState(0);
 const busy=useRef(false);
 const mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{
  if(isAppleMobile(navigator.platform,navigator.userAgent,navigator.maxTouchPoints)&&
    !window.matchMedia('(display-mode: standalone)').matches&&!(navigator as Navigator&{standalone?:boolean}).standalone){
   setState('install-required');return;
  }
  if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window)){setState('unsupported');return;}
  let cancelled=false;const controller=new AbortController();
  setState('checking');setPublicKey(null);
  void (async()=>{
   const registration=await withDeadline(navigator.serviceWorker.ready);
   const subscription=await registration.pushManager.getSubscription();
   if(subscription){
    const response=await fetch('/api/push/subscriptions',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({endpoint:subscription.endpoint}),cache:'no-store',signal:controller.signal});
    if(!response.ok)throw Error('Subscription status unavailable');
    const result=await response.json() as {registered?:boolean};
    if(result.registered&&Notification.permission==='granted')return 'subscribed' as const;
    if(result.registered&&Notification.permission==='denied')return 'denied' as const;
   }
   if(Notification.permission==='denied')return 'denied' as const;
   const response=await fetch('/api/push/vapid-key',{cache:'no-store',signal:controller.signal});
   if(!response.ok)return 'not-configured' as const;
   const data=await response.json() as {publicKey?:string};
   if(!data.publicKey)return 'not-configured' as const;
   if(!cancelled)setPublicKey(data.publicKey);
   return 'ready' as const;
  })().then(next=>{if(!cancelled)setState(next);}).catch(()=>{if(!cancelled)setState('error');});
  return()=>{cancelled=true;controller.abort();};
 },[revision]);
 async function enablePush(){
  if(!publicKey||busy.current)return;
  busy.current=true;setState('working');setMessage('');
  try{
   // Request permission directly in the click handler, before network awaits.
   const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();
   if(permission!=='granted'){if(mounted.current)setState(permission==='denied'?'denied':'ready');return;}
   const registration=await withDeadline(navigator.serviceWorker.ready);
   let subscription=await registration.pushManager.getSubscription();
   if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlBase64ToUint8Array(publicKey)});
   const json=subscription.toJSON();
   const response=await fetch('/api/push/subscriptions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({endpoint:json.endpoint,keys:json.keys})});
   if(response.status===409){
    // A shared browser may still have an endpoint belonging to the old account.
    // Never transfer another account's endpoint; revoke locally and retry explicitly.
    try{await subscription.unsubscribe();}catch{}
    throw Error('Device subscription conflict. Check again to reconnect.');
   }
   if(!response.ok)throw Error('Subscription could not be saved');
   if(mounted.current){setState('subscribed');setMessage('Notifications are enabled on this device.');router.refresh();}
  }catch{if(mounted.current){setState('error');setMessage('Notifications could not be enabled. Check settings and try again.');}}
  finally{busy.current=false;}
 }
 async function disablePush(){
  if(busy.current)return;
  busy.current=true;setState('working');setMessage('');
  try{
   const registration=await withDeadline(navigator.serviceWorker.ready);
   const subscription=await registration.pushManager.getSubscription();
   if(subscription){
    const response=await fetch('/api/push/subscriptions',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({endpoint:subscription.endpoint})});
    if(!response.ok)throw Error('Subscription removal failed');
    // Server removal stops Team Clash delivery even if local unsubscribe fails.
    try{await subscription.unsubscribe();}catch{}
   }
   if(mounted.current){setMessage('Team Clash alerts are disabled on this device.');setRevision(n=>n+1);router.refresh();}
  }catch{if(mounted.current){setState('error');setMessage('Notifications could not be disabled. Check your connection and try again.');}}
  finally{busy.current=false;}
 }
 const labels:Record<State,string>={
  checking:'Checking this device…',unsupported:'This browser does not support Web Push.',
  'install-required':'On iPhone or iPad, install Team Clash to your Home Screen and open it there to enable push alerts.',
  'not-configured':'Push delivery is not enabled for this environment yet.',
  ready:'Enable or reconnect Team Clash alerts on this device.',
  subscribed:'This device is subscribed. Delivery also requires enabled alert preferences.',
  denied:'Notifications are blocked in this device’s browser settings.',
  working:'Updating notification settings…',error:'Notification settings could not be checked.',
 };
 return <div style={{display:'grid',gap:12}}>
  <div><strong style={{display:'block'}}>Push notifications</strong><span role="status" style={{fontSize:13}}>{labels[state]}</span></div>
  {state==='install-required'?<InstallTeamClashCard/>:null}
  {activeDeviceCount!==null?<span style={{fontSize:12}}>{activeDeviceCount} subscribed {activeDeviceCount===1?'device':'devices'} on this account</span>:<span style={{fontSize:12}}>Device count unavailable.</span>}
  {state==='ready'&&publicKey?<button type="button" style={{minHeight:44}} onClick={enablePush}>Enable on this device</button>:null}
  {state==='subscribed'?<button type="button" style={{minHeight:44}} onClick={disablePush}>Disable on this device</button>:null}
  {['error','denied','not-configured'].includes(state)?<button type="button" style={{minHeight:44}} onClick={()=>{setMessage('');setRevision(n=>n+1);}}>Check again</button>:null}
  {message?<span role="status" style={{fontSize:13}}>{message}</span>:null}
 </div>;
}
function urlBase64ToUint8Array(value:string){
 const padding='='.repeat((4-value.length%4)%4);
 const raw=window.atob((value+padding).replace(/-/g,'+').replace(/_/g,'/'));
 return Uint8Array.from([...raw].map(c=>c.charCodeAt(0)));
}
