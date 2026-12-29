'use client';

import Link from 'next/link';
import {createContext, type ReactNode, useContext, useEffect, useState} from 'react';
import {createClient} from '@/lib/supabase/client';
import {hasSupabaseConfig} from '@/lib/supabase/config';
import {createAccessRequestGuard,shouldRefreshAccess} from './headerAccessRequestGuard';

type HeaderRole = 'commissioner' | 'captain' | null;

export type HeaderAccessState = {
  activeTeamId?: string | null;
  activeSeasonId?: string | null;
  playerId?: string | null;
  isSignedIn: boolean;
  role: HeaderRole;
  canCaptainManage: boolean;
  canReadClashPulse: boolean;
  canManageClashCast?: boolean;
  hasClubhouse: boolean;
  clubhouseHasUnread: boolean;
  unansweredTeamPolls?: number;
};

const EMPTY_ACCESS: HeaderAccessState = {
  isSignedIn: false,
  role: null,
  canCaptainManage: false,
  canReadClashPulse: false,
  canManageClashCast: false,
  hasClubhouse: false,
  clubhouseHasUnread: false,
};

const HeaderAccessContext = createContext<HeaderAccessState>(EMPTY_ACCESS);

export function HeaderAccessProvider({children}: {children: ReactNode}) {
  const [access, setAccess] = useState<HeaderAccessState>(EMPTY_ACCESS);

  useEffect(() => {
    if (!hasSupabaseConfig()) return;

    const supabase=createClient();
    let mounted=true;
    let userId:string|null|undefined;
    let request:AbortController|null=null;
    let lastSuccess:number|null=null;
    let queuedRefresh=false;
    let retryTimer:ReturnType<typeof setTimeout>|undefined;
    const guard=createAccessRequestGuard();
    const clear=()=>{
      guard.invalidate();request?.abort();request=null;lastSuccess=null;queuedRefresh=false;
      if(retryTimer!==undefined){clearTimeout(retryTimer);retryTimer=undefined;}
      if(mounted)setAccess(EMPTY_ACCESS);
    };
    const refresh=async(force=false,retry=false)=>{
      if(!mounted||document.visibilityState==='hidden'||userId===null||!navigator.onLine)return;
      // A read-triggered update arriving during another request is handled after
      // it finishes, instead of aborting a request that may be rotating auth cookies.
      if(request&&force){queuedRefresh=true;return;}
      if(!shouldRefreshAccess({inFlight:Boolean(request),lastSuccess,now:Date.now(),force}))return;
      const controller=new AbortController();request=controller;
      const generation=guard.begin();
      try{
        const response=await fetch('/api/header-access',{cache:'no-store',signal:controller.signal});
        if(response.status===503&&!retry&&mounted&&guard.current(generation)&&!controller.signal.aborted){
          // One bounded retry of a transient session-refresh conflict. A
          // persistent failure still clears access rather than trusting it.
          setAccess(EMPTY_ACCESS);
          if(retryTimer!==undefined)clearTimeout(retryTimer);
          retryTimer=setTimeout(()=>{retryTimer=undefined;void refresh(true,true);},1000);
          return;
        }
        if(!response.ok)throw new Error('Access unavailable');
        const next=await response.json() as HeaderAccessState;
        if(mounted&&guard.current(generation)&&!controller.signal.aborted){lastSuccess=Date.now();setAccess(next);}
      }catch{
        // Never retain privileged navigation or private identity on a failed
        // authoritative refresh. A subsequent focus or reconnect retries.
        if(mounted&&guard.current(generation)&&!controller.signal.aborted){lastSuccess=null;setAccess(EMPTY_ACCESS);}
      }finally{
        if(request===controller){
          request=null;
          if(queuedRefresh&&mounted){queuedRefresh=false;void refresh(true);}
        }
      }
    };
    const passive=()=>{void refresh();};
    const handleRead=()=>{void refresh(true);};
    const onOffline=()=>clear();
    window.addEventListener('clubhouse-read',handleRead);
    window.addEventListener('focus',passive);
    window.addEventListener('pageshow',passive);
    window.addEventListener('online',passive);
    window.addEventListener('offline',onOffline);
    document.addEventListener('visibilitychange',passive);
    const timer=window.setInterval(passive,60000);
    void refresh();
    const {data:listener}=supabase.auth.onAuthStateChange((event,session)=>{
      const nextId=session?.user?.id??null;
      // Server-side sign-in may hydrate before the browser session is ready.
      // Only an explicit sign-out is definitive; initial null still checks the server.
      if(event==='INITIAL_SESSION'&&!nextId){void refresh();return;}
      const identityChanged=nextId!==userId;
      if(event==='SIGNED_OUT'||identityChanged){clear();userId=nextId;}
      if(nextId)window.setTimeout(()=>{void refresh(identityChanged||event==='USER_UPDATED');},0);
    });
    return ()=>{
      mounted=false;guard.invalidate();request?.abort();
      window.clearInterval(timer);
      if(retryTimer!==undefined)clearTimeout(retryTimer);
      window.removeEventListener('clubhouse-read',handleRead);
      window.removeEventListener('focus',passive);
      window.removeEventListener('pageshow',passive);
      window.removeEventListener('online',passive);
      window.removeEventListener('offline',onOffline);
      document.removeEventListener('visibilitychange',passive);
      listener.subscription.unsubscribe();
    };
  }, []);

  return <HeaderAccessContext.Provider value={access}>{children}</HeaderAccessContext.Provider>;
}

export function useHeaderAccess(): HeaderAccessState {
  return useContext(HeaderAccessContext);
}

export function ClubhouseUnreadDisc() {
  return (
    <span className="clubhouse-unread-disc" aria-label="New Clubhouse activity" title="New Clubhouse activity">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <ellipse cx="12" cy="12" rx="9.5" ry="5.3" />
        <path d="M4.1 11.1c2.5 1.3 5.1 1.9 7.9 1.9 2.9 0 5.5-.6 7.9-1.9" />
      </svg>
    </span>
  );
}

export function DesktopRoleLinks() {
  const {role, canCaptainManage, canReadClashPulse, canManageClashCast, hasClubhouse, clubhouseHasUnread} = useHeaderAccess();
  const canOpenOffice = role === 'commissioner';
  const canOpenCaptain = canCaptainManage;

  if (!canOpenOffice && !canOpenCaptain && !hasClubhouse && !canReadClashPulse && !canManageClashCast) return null;

  return (
    <details className="desktop-more desktop-tools" name="cc-desktop-navigation">
      <summary>Tools {clubhouseHasUnread && hasClubhouse ? <ClubhouseUnreadDisc /> : null}<span aria-hidden="true">▾</span></summary>
      <div className="desktop-more-menu">
      {hasClubhouse ? (
        <Link className="desktop-role-link clubhouse-nav-link" href="/clubhouse">
          Clubhouse
          {clubhouseHasUnread ? <ClubhouseUnreadDisc /> : null}
        </Link>
      ) : null}
      {canReadClashPulse ? <Link className="desktop-role-link" href="/clash-pulse">Clash Pulse</Link> : null}
      {canManageClashCast ? <Link className="desktop-role-link" href="/clash-cast">Clash Cast</Link> : null}
      {canOpenOffice ? <Link className="desktop-role-link" href="/admin">Create post</Link> : null}
      {canOpenOffice ? <Link className="desktop-role-link" href="/office">Office</Link> : null}
      {canOpenCaptain ? <Link className="desktop-role-link" href="/captain">Captain</Link> : null}
      </div>
    </details>
  );
}
