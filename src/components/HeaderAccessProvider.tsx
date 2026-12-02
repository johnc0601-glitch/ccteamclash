'use client';

import Link from 'next/link';
import {createContext, type ReactNode, useContext, useEffect, useState} from 'react';
import {createClient} from '@/lib/supabase/client';
import {hasSupabaseConfig} from '@/lib/supabase/config';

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

    const supabase = createClient();
    const db = supabase as any;
    let mounted = true;

    const refreshServerAccess = async () => {
      try {
        const response = await fetch('/api/header-access', {cache: 'no-store'});
        if (!response.ok) return false;
        const nextAccess = await response.json() as HeaderAccessState;
        if (mounted) setAccess(nextAccess);
        return true;
      } catch {
        return false;
      }
    };

    const applySession = async (session: {user?: {id?: string}} | null) => {
      const userId = session?.user?.id;
      if (!userId) {
        if (mounted) setAccess(EMPTY_ACCESS);
        return;
      }

      if (mounted) {
        setAccess({
          isSignedIn: true,
          role: null,
          canCaptainManage: false,
          canReadClashPulse: false,
          hasClubhouse: false,
          clubhouseHasUnread: false,
        });
      }

      const {data: profile} = await supabase
        .from('launch_profiles')
        .select('id,role,status,player_id,captain_team_id')
        .eq('user_id', userId)
        .maybeSingle();

      if (!mounted) return;
      if (profile?.status !== 'Approved') {
        setAccess({
          isSignedIn: true,
          role: null,
          canCaptainManage: false,
          canReadClashPulse: false,
          hasClubhouse: false,
          clubhouseHasUnread: false,
        });
        return;
      }

      const canCaptainManage = (
        profile.role === 'Captain' || profile.role === 'Commissioner'
      ) && Boolean(profile.captain_team_id);
      const {data: pulseGrant} = await db.from('clash_pulse_readers').select('profile_id')
        .eq('profile_id', profile.id).maybeSingle();
      const canReadClashPulse = profile.role === 'Commissioner' || Boolean(pulseGrant);
      const {data: castGrant} = await db.from('clash_cast_editors').select('profile_id')
        .eq('profile_id', profile.id).maybeSingle();
      const canManageClashCast = profile.role === 'Commissioner' || Boolean(castGrant);
      let activeTeamId: string | null = null;
      let activeSeasonId: string | null = null;
      const playerId = profile.player_id ?? null;
      let hasClubhouse = false;
      let clubhouseHasUnread = false;

      if (profile.player_id) {
        const {data: season} = await db
          .from('launch_seasons')
          .select('id')
          .eq('active', true)
          .eq('archived', false)
          .order('year', {ascending: false})
          .limit(1)
          .maybeSingle();

        if (season?.id) {
          activeSeasonId = season.id;
          const {data: membership} = await db
            .from('launch_season_roster_memberships')
            .select('team_id')
            .eq('season_id', season.id)
            .eq('player_id', profile.player_id)
            .eq('status', 'Active')
            .limit(1)
            .maybeSingle();

          if (membership?.team_id) {
            activeTeamId = membership.team_id;
            hasClubhouse = true;

            const {data: readState} = await db
              .from('launch_clubhouse_reads')
              .select('last_read_at')
              .eq('profile_id', profile.id)
              .eq('season_id', season.id)
              .eq('team_id', membership.team_id)
              .maybeSingle();

            let unreadQuery = db
              .from('launch_clubhouse_activity')
              .select('activity_id')
              .eq('season_id', season.id)
              .eq('team_id', membership.team_id)
              .neq('author_profile_id', profile.id)
              .order('created_at', {ascending: false})
              .limit(1);

            if (readState?.last_read_at) {
              unreadQuery = unreadQuery.gt('created_at', readState.last_read_at);
            }

            const {data: unreadActivity} = await unreadQuery;
            clubhouseHasUnread = Boolean(unreadActivity?.length);
          }
        }
      }

      if (!mounted) return;
      if (profile.role === 'Commissioner') {
        setAccess({isSignedIn: true, role: 'commissioner', canCaptainManage, canReadClashPulse, canManageClashCast, hasClubhouse, clubhouseHasUnread, activeTeamId, activeSeasonId, playerId});
      } else if (profile.role === 'Captain') {
        setAccess({isSignedIn: true, role: 'captain', canCaptainManage, canReadClashPulse, canManageClashCast, hasClubhouse, clubhouseHasUnread, activeTeamId, activeSeasonId, playerId});
      } else {
        setAccess({isSignedIn: true, role: null, canCaptainManage, canReadClashPulse, canManageClashCast, hasClubhouse, clubhouseHasUnread, activeTeamId, activeSeasonId, playerId});
      }
    };

    const handleClubhouseRead = () => {
      if (!mounted) return;
      setAccess((current) => ({...current, clubhouseHasUnread: false}));
    };

    window.addEventListener('clubhouse-read', handleClubhouseRead);

    // The header must agree with server-rendered protected pages. Reading access
    // through the server also works when the browser client has not hydrated its
    // Supabase session yet (for example, immediately after a server-side sign-in).
    void refreshServerAccess().then((loaded) => {
      if (!loaded) void supabase.auth.getSession().then(({data}) => applySession(data.session));
    });

    const {data: listener} = supabase.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => {
        void refreshServerAccess().then((loaded) => {
          if (!loaded) void applySession(session);
        });
      }, 0);
    });

    return () => {
      mounted = false;
      window.removeEventListener('clubhouse-read', handleClubhouseRead);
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
    <>
      <span className="primary-nav-separator" aria-hidden="true" />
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
    </>
  );
}
