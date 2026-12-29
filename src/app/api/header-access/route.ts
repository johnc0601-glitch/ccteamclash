import {NextResponse} from 'next/server';
import type {HeaderAccessState} from '@/components/HeaderAccessProvider';
import {createClient} from '@/lib/supabase/server';
import {isAuthRefreshConflict} from '@/lib/supabase/authRefreshConflict';
import {readOrganization,organizationEnabled} from '@/services/clubhouse/OrganizationStore';
import {organizationTasks,unansweredPolls} from '@/services/home/HomeTeamActions';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store, max-age=0','Vary':'Cookie'};

const SIGNED_OUT: HeaderAccessState = {
  isSignedIn: false,
  role: null,
  canCaptainManage: false,
  canReadClashPulse: false,
  canManageClashCast: false,
  hasClubhouse: false,
  clubhouseHasUnread: false,
};

export async function GET() {
  const supabase = await createClient();
  // Clubhouse tables are newer than the checked-in generated database types.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const clubhouseDb = supabase as any;
  const {data: {user},error:authError} = await supabase.auth.getUser();

  if (isAuthRefreshConflict(authError)) return NextResponse.json({error:'Session refreshing'},{status:503,headers:{...headers,'Retry-After':'1'}});
  if (!user) return NextResponse.json(SIGNED_OUT,{headers});

  const signedIn: HeaderAccessState = {...SIGNED_OUT, isSignedIn: true};
  const {data: profile} = await supabase
    .from('launch_profiles')
    .select('id,role,status,player_id,captain_team_id,account_deleted_at')
    .eq('user_id', user.id)
    .maybeSingle();

  if (!profile || profile.status !== 'Approved' || profile.account_deleted_at) {
    return NextResponse.json(signedIn,{headers});
  }

  const role = profile.role === 'Commissioner'
    ? 'commissioner'
    : profile.role === 'Captain'
      ? 'captain'
      : null;
  const {data: pulseGrant} = await clubhouseDb.from('clash_pulse_readers').select('profile_id')
    .eq('profile_id', profile.id).maybeSingle();
  const canReadClashPulse = profile.role === 'Commissioner' || Boolean(pulseGrant);
  const {data: castGrant} = await clubhouseDb.from('clash_cast_editors').select('profile_id')
    .eq('profile_id', profile.id).maybeSingle();
  const canManageClashCast = profile.role === 'Commissioner' || Boolean(castGrant);
  const canCaptainManage = (
    profile.role === 'Captain' || profile.role === 'Commissioner'
  ) && Boolean(profile.captain_team_id);

  let activeTeamId: string | null = null;
  let activeSeasonId: string | null = null;
  const playerId = profile.player_id ?? null;
  let hasClubhouse = false;
  let clubhouseHasUnread = false;
  let unansweredTeamPolls=0;

  const player=profile.player_id?await supabase.from('launch_players').select('active').eq('id',profile.player_id).maybeSingle():null;
  if (profile.player_id && player?.data?.active===true && !player.error) {
    const {data: season} = await supabase
      .from('launch_seasons')
      .select('id')
      .eq('active', true)
      .eq('published', true)
      .eq('archived', false)
      .order('year', {ascending: false})
      .limit(1)
      .maybeSingle();

    if (season?.id) {
      activeSeasonId = season.id;
      const {data: membership} = await supabase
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
        const {data: readState,error:readError} = await clubhouseDb
          .from('launch_clubhouse_reads')
          .select('last_read_at')
          .eq('profile_id', profile.id)
          .eq('season_id', season.id)
          .eq('team_id', membership.team_id)
          .maybeSingle();

        let unreadQuery = clubhouseDb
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
        clubhouseHasUnread = !readError&&Boolean(unreadActivity?.length);
        if(organizationEnabled(membership.team_id)){
          const organization=await readOrganization(supabase,season.id,membership.team_id).catch(()=>null);
          const tasks=organizationTasks(organization,readState?.last_read_at??null);
          clubhouseHasUnread=clubhouseHasUnread||(!readError&&tasks.some(t=>t.kind==='announcement'));
          unansweredTeamPolls=unansweredPolls(organization).length;
        }
      }
    }
  }

  return NextResponse.json({
    isSignedIn: true,
    role,
    canCaptainManage,
    canReadClashPulse,
    canManageClashCast,
    hasClubhouse,
    clubhouseHasUnread,
    unansweredTeamPolls,
    activeTeamId,
    activeSeasonId,
    playerId,
  } satisfies HeaderAccessState,{headers});
}
