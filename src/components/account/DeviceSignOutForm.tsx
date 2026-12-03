'use client';
import {useRef,useState} from 'react';
import {withDeadline} from '@/components/appInstallPolicy';
import {detachCurrentDevice} from '@/services/notifications/detachCurrentDevice';

export function DeviceSignOutForm({action,className}:{action:(data:FormData)=>Promise<void>;className?:string}){
 const busy=useRef(false);
 const [working,setWorking]=useState(false);
 return <form action={async(data)=>{
  if(busy.current)return;
  busy.current=true;setWorking(true);
  let incomplete=false;
  try{
   // getRegistration resolves even when this browser has never installed the app.
   const registration='serviceWorker' in navigator?await withDeadline(navigator.serviceWorker.getRegistration(),3000):undefined;
   const subscription=registration?.pushManager?await withDeadline(registration.pushManager.getSubscription(),3000):null;
   if(subscription){
    const result=await detachCurrentDevice(subscription,async endpoint=>{
     const controller=new AbortController();
     const timeout=setTimeout(()=>controller.abort(),3000);
     try{return (await fetch('/api/push/subscriptions',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({endpoint}),signal:controller.signal,cache:'no-store'})).ok;}
     finally{clearTimeout(timeout);}
    });
    incomplete=!result.serverRemoved&&!result.localRemoved;
   }
  }catch{incomplete=true;}
  // Never trap someone in a signed-in session because push cleanup failed.
  if(incomplete)data.set('deviceCleanupIncomplete','yes');
  try{await action(data);}finally{busy.current=false;setWorking(false);}
 }}>
 <button className={className} disabled={working} type="submit">{working?'Signing out…':'Sign out'}</button>
 </form>;
}
