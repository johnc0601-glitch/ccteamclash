import {SupabaseMatchRosterRepository} from '@/domain/match-roster/SupabaseMatchRosterRepository';
import {getPlayerAttendanceLockAt, isMatchRosterLocked} from '@/domain/match-roster/MatchRosterLock';
import {PlayerName} from '@/components/players/PlayerName';
import Link from 'next/link';
import {Footer, SiteHeader} from '@/components/SiteHeader';
import {createServerScheduleService} from '@/core/createServerScheduleService';
import type {LaunchPlayer, LaunchTeam} from '@/domain/launch/LaunchData';
import type {TeamScheduleEvent} from '@/domain/schedule/ScheduleService';
import {SupabaseLaunchRepository} from '@/domain/launch/SupabaseLaunchRepository';
import {hasSupabaseConfig} from '@/lib/supabase';
import {createClient} from '@/lib/supabase/server';
import {returnRosteredPlayerToCommissioner, saveRosterPlayerRegistration, saveTeamAppearance} from './actions';
import {CaptainApprovalQueue} from './CaptainApprovalQueue';
import {CaptainAppShortcuts} from "@/components/captain/CaptainAppShortcuts";
import styles from './Captain.module.css';

export const dynamic = 'force-dynamic';

type CaptainPageProps = {searchParams?: Promise<Record<string, string | string[] | undefined>>};
type TeamApplication = {id: string; profileId: string; displayName: string; playerType: string; gender: string; createdAt: string};
type ApplicationRow = {id: string; profile_id: string; requested_team_id: string; player_type: string; gender: string; status: string; created_at: string};
type SeasonMembershipRow = {player_id: string; roster_category: string};
type CaptainSeason = {id: string; name: string; startDate: string; canEditRegistrations: boolean};
type CaptainRosterPlayer = LaunchPlayer & {rosterCategory: string};
type CaptainMatchEvent = TeamScheduleEvent & {roundLabel?: string; opponentLogo?: string; lockedRostersReady?: boolean; lockedRosterActionsOpen?: boolean};

export default async function CaptainPage({searchParams}: CaptainPageProps) {
  const params = searchParams ? await searchParams : {};
  const notice = readParam(params.notice);
  const error = readParam(params.error);
  const captainData = await getCaptainData();
  const section = readParam(params.section);
  const appAdminRequested = process.env.NEXT_PUBLIC_APP_SURFACE === 'true' && ['requests','roster','settings'].includes(section ?? '');

  return (
    <main>
      <SiteHeader />
      <section className={styles.page}>
        <div className="shell">
          <header className={styles.compactHeader}>
            <span>Captain home</span>
            <div className={styles.captainTeamHeading}>{captainData.ok && captainData.team.logo ? <img className={styles.captainTeamLogo} src={captainData.team.logo} alt="" data-cc-team-logo={captainData.team.id} /> : null}<h1>{captainData.ok ? captainData.team.name : 'Team control'}</h1></div>
            {captainData.ok ? <p>{captainData.roster.length} players · {captainData.events.filter(event => event.bucket === 'upcoming').length} upcoming matches</p> : null}
          </header>
          {notice ? <p className={styles.notice}>{notice}</p> : null}
          {error ? <p className={styles.error}>{error}</p> : null}
          {!captainData.ok ? <AccessMessage message={captainData.message} /> : (
            <CaptainDashboard events={captainData.events} pendingApplications={captainData.pendingApplications} roster={captainData.roster} season={captainData.season} team={captainData.team} showAdmin={Boolean(notice || error || appAdminRequested)} />
          )}
        </div>
      </section>
      <Footer />
    </main>
  );
}

function CaptainDashboard({events, pendingApplications, roster, season, team, showAdmin}: {events: CaptainMatchEvent[]; pendingApplications: TeamApplication[]; roster: CaptainRosterPlayer[]; season: CaptainSeason | null; team: LaunchTeam; showAdmin: boolean}) {
  const upcomingEvents = events.filter((event) => event.bucket === 'upcoming').sort((a,b) => a.dateTime.getTime() - b.dateTime.getTime());
  const shortDate = (event: TeamScheduleEvent) => event.scheduledDate ? new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(event.scheduledDate+'T12:00:00Z')) : event.date;
  const scoutHref = (event: TeamScheduleEvent) => '/captain/scouting?'+new URLSearchParams({team:event.isHome?event.awayTeamId:event.homeTeamId}).toString();
  const rosterCounts = {
    women: roster.filter((player) => player.rosterCategory === 'Women').length,
    men: roster.filter((player) => player.rosterCategory === 'Men').length,
    junior: roster.filter((player) => player.rosterCategory === 'Junior').length,
  };
  const appSurface = process.env.NEXT_PUBLIC_APP_SURFACE === 'true';
  const primaryColor = team.primaryColor || '#006f71';
  const secondaryColor = team.secondaryColor || '#f4f6f2';

  const renderMatch = (event: CaptainMatchEvent, index: number) => <article key={event.id} className={styles.nextMatch}>
          <header className={styles.matchCardHeader} data-next={index===0}>
            <span className={styles.nextMatchLabel}>{index===0 ? 'Next match'+(event.roundLabel?' · '+event.roundLabel:'') : event.roundLabel??'Upcoming match'}</span>
            <span className={styles.matchVenue}>{event.isHome?'Home':'Away'}</span>
          </header>
          <div className={styles.matchIdentity}>
            {event.opponentLogo ? <img className={styles.opponentLogo} src={event.opponentLogo} alt="" data-cc-team-logo={event.isHome?event.awayTeamId:event.homeTeamId} /> : null}
            <div><h2>vs {event.opponent}</h2><p>{shortDate(event)} · {event.time}{event.course?' · '+event.course:''}</p></div>
          </div>
          <nav className={styles.captainActions} aria-label={'Match preparation against '+event.opponent}>
            <Link className={styles.matchAction} href={event.href + '?manage=roster'}>Manage Matchday Roster</Link>
            <div className={styles.lockedRosterActions}>
              {event.lockedRosterActionsOpen ? <>
                <Link className={styles.lockedPrintAction} href={scoutHref(event)+'&locked=1&match='+encodeURIComponent(event.id)} prefetch={false}>View Locked Rosters</Link>
                <Link className={styles.lockedPrintAction} href={scoutHref(event)+'&print=1&locked=1&match='+encodeURIComponent(event.id)} prefetch={false}>Print Locked Rosters</Link>
                {!event.lockedRostersReady && <span className={styles.lockedPrintPending}>Preliminary rosters available · Final lock Friday 3 PM ET</span>}
              </> : <>
                <button type="button" className={styles.lockedPrintAction} disabled>View Locked Rosters</button>
                <button type="button" className={styles.lockedPrintAction} disabled>Print Locked Rosters</button>
                <span className={styles.lockedPrintPending}>Available Friday at noon ET.</span>
              </>}
            </div>
            <Link className={styles.scoutingAction} href={scoutHref(event)}>Scout Opponent</Link>
          </nav>
          <Link className={styles.worksheetAction} href={scoutHref(event)+'&print=1&match='+encodeURIComponent(event.id)} prefetch={false}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6zM18 12h.01"/></svg>
            Print Match Worksheet
          </Link>
        </article>;
  return (
    <>
      <section className={styles.matchCards} aria-label={appSurface ? 'Next match' : 'Upcoming matches'}>
        {upcomingEvents.length ? (appSurface ? renderMatch(upcomingEvents[0],0) : upcomingEvents.map(renderMatch)) : <article className={styles.nextMatch}><p>No upcoming matches are posted yet.</p></article>}
      </section>
      {appSurface ? <>
        <CaptainAppShortcuts rosterCount={roster.length} />
        {upcomingEvents.length > 1 ? <details className={styles.appLaterMatches}>
          <summary>Later matches <span>{upcomingEvents.length - 1}</span></summary>
          <div className={styles.matchCards}>{upcomingEvents.slice(1).map((event,index)=>renderMatch(event,index+1))}</div>
        </details> : null}
      </> : <nav className={styles.scoutingEntry} aria-label="Team research">
        <Link className={styles.scoutingAction} href="/captain/scouting">
          <span>Team Scouting<small>Explore any team</small></span><span aria-hidden="true">›</span>
        </Link>
      </nav>}
      <nav className={styles.scoutingEntry} aria-label="Team communication"><Link className={styles.scoutingAction} href="/captain/email" prefetch={false}><span>Email team</span><span aria-hidden="true">›</span></Link></nav>
      <details id="team-administration" className={styles.adminDetails} open={showAdmin || pendingApplications.length > 0 ? true : undefined}>
        <summary className={styles.adminSummary}><div>Team Administration<br/><small>{roster.length} players · {pendingApplications.length} pending registrations</small></div><span aria-hidden="true">⌄</span></summary>
      <div className={styles.grid}>
        <section className={styles.panel} id="season-requests">
          <header className={styles.panelHeader}><span>Captain confirmation</span><h2>Pending registrations</h2><p className={styles.muted}>Approve players here without reloading Captain Home after every request.</p></header>
          <CaptainApprovalQueue applications={pendingApplications} />
        </section>

        <section className={styles.panel}>
          <header className={styles.panelHeader}>
            <span>Season information</span>
            <h2>{season?.name ?? 'Current season'}</h2>
            {season ? (
              <p className={styles.muted}>
                Season starts {formatSeasonDate(season.startDate)}. Captains may edit player name, PDGA #, Male/Female, and Junior status until the season start date.
              </p>
            ) : <p className={styles.muted}>No published active season is configured.</p>}
          </header>
          {season ? (
            <strong>{season.canEditRegistrations ? 'Player registration editing is open.' : 'Player registration editing is locked for this season.'}</strong>
          ) : null}
        </section>

        <section className={styles.panel} id="team-appearance">
          <header className={styles.panelHeader}>
            <span>Team appearance</span>
            <h2>Brand your team</h2>
            <p className={styles.muted}>Your logo and colors are used on Teams and Rankings.</p>
          </header>
          <form action={saveTeamAppearance} className={styles.appearanceForm}>
            <div className={styles.brandPreview} style={{borderColor: primaryColor, background: secondaryColor}}>
              {team.logo ? <img src={team.logo} alt={`${team.name} logo`} data-cc-original-logo="true" /> : <div className={styles.logoPlaceholder}>{team.shortName}</div>}
              <div><strong>{team.name}</strong><span>Live team preview</span></div>
            </div>
            <label className={styles.fileField}>
              <span>Team logo</span>
              <input name="logoFile" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" />
              <small>PNG, JPG, WebP or SVG. Uploading replaces the current logo.</small>
            </label>
            <div className={styles.colorGrid}>
              <label><span>Primary color</span><input name="primaryColor" type="color" defaultValue={primaryColor} /></label>
              <label><span>Secondary color</span><input name="secondaryColor" type="color" defaultValue={secondaryColor} /></label>
            </div>
            <button className={styles.primaryButton} type="submit">Save appearance</button>
          </form>
        </section>

        <section className={styles.panel} id="team-roster">
          <header className={styles.panelHeader}><span>Season roster</span><h2>{team.name}</h2><p className={styles.muted}>{rosterCounts.women} women · {rosterCounts.men} men · {rosterCounts.junior} juniors</p><p className={styles.muted}>{season?.canEditRegistrations ? 'Tap Edit registration to update player details or remove a player from your roster.' : 'Registration details are locked, but captains may still remove players. A player removed after the season starts cannot rejoin that season.'}</p></header>
          <div className={styles.list}>{roster.length ? roster.map((player) => (
            <article className={styles.row} key={player.id}>
              <div className={styles.playerIdentity}>
                <strong className={styles.playerName}><PlayerName gender={player.gender}>{player.name}</PlayerName></strong>
                <span className={styles.rosterMeta}>
                  <span>CI: {formatClashIndex(player)}</span>
                  <span>{player.gender}</span>
                  {player.rosterCategory === 'Junior' ? <span>Junior</span> : null}
                  <span>{player.pdgaNumber ? `PDGA #${player.pdgaNumber}` : 'No PDGA #'}</span>
                </span>
              </div>
              <details className={styles.registrationDetails}>
                <summary>{season?.canEditRegistrations ? 'Edit registration' : 'Roster options'}</summary>
                <div className={styles.registrationPanel}>
                  {season?.canEditRegistrations ? (
                    <form action={saveRosterPlayerRegistration} className={styles.registrationForm}>
                      <input name="playerId" type="hidden" value={player.id} />
                      <label><span className={styles.muted}>Player name</span><input name="name" type="text" required maxLength={100} defaultValue={player.name} /></label>
                      <label><span className={styles.muted}>PDGA #</span><input name="pdgaNumber" type="text" inputMode="numeric" pattern="[0-9]*" maxLength={10} defaultValue={player.pdgaNumber} /></label>
                      <label><span className={styles.muted}>Male / Female</span><select name="gender" required defaultValue={player.gender === 'Male' || player.gender === 'Female' ? player.gender : ''}><option value="" disabled>Choose</option><option value="Male">Male</option><option value="Female">Female</option></select></label>
                      <label className={styles.juniorField}><input name="isJunior" type="checkbox" value="true" defaultChecked={player.rosterCategory === 'Junior'} /><input name="isJunior" type="hidden" value="false" /><span className={styles.muted}>Junior</span></label>
                      <button className={styles.primaryButton} type="submit">Save player</button>
                    </form>
                  ) : null}
                  <form action={returnRosteredPlayerToCommissioner} className={styles.removeForm}>
                    <input name="playerId" type="hidden" value={player.id} />
                    <button className={styles.removeButton} type="submit">Remove from roster</button>
                  </form>
                </div>
              </details>
            </article>
          )) : <p className={styles.empty}>No players are on this season roster yet.</p>}</div>
        </section>
      </div>
      </details>
    </>
  );
}

function formatClashIndex(player: LaunchPlayer): string {
  if (player.clashIndex == null) return '—';
  const ghost = player.clashIndexProvisional === true || (
    player.pdgaRating == null
    && ((player.gender === 'Female' && player.clashIndex === 725)
      || (player.gender === 'Male' && player.clashIndex === 850))
  );
  return `${Math.round(player.clashIndex)}${ghost ? '*' : ''}`;
}

function formatSeasonDate(value: string): string {
  const date = new Date(`${value.slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('en-US', {month: 'long', day: 'numeric', year: 'numeric'});
}

function easternDateKey(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(date);
  const year = parts.find((part) => part.type === 'year')?.value ?? '';
  const month = parts.find((part) => part.type === 'month')?.value ?? '';
  const day = parts.find((part) => part.type === 'day')?.value ?? '';
  return `${year}-${month}-${day}`;
}

function AccessMessage({message}: {message: string}) {return <section className={styles.alert}><strong>{message}</strong><p className={styles.muted}>Sign in with the account your commissioner approved for captain access.</p><Link href={message==='Sign in to open Captain Home.'?'/account?next=%2Fcaptain':'/account'}>Open account page</Link></section>;}

async function getCaptainData(): Promise<{ok: true; team: LaunchTeam; roster: CaptainRosterPlayer[]; events: CaptainMatchEvent[]; pendingApplications: TeamApplication[]; season: CaptainSeason | null} | {ok: false; message: string}> {
  if (!hasSupabaseConfig()) return {ok: false, message: 'League accounts are not configured yet.'};
  try {
    const supabase = await createClient();
    const {data: {user}} = await supabase.auth.getUser();
    if (!user) return {ok: false, message: 'Sign in to open Captain Home.'};
    const repository = new SupabaseLaunchRepository(supabase);
    const profile = await repository.getProfileByUserId(user.id);
    if (!profile || profile.status !== 'Approved') return {ok: false, message: 'Captain access is not approved yet.'};
    if (profile.role !== 'Captain' && profile.role !== 'Commissioner') return {ok: false, message: 'Captain access is required.'};
    if (!profile.captainTeamId) return {ok: false, message: 'No captain team has been assigned yet.'};

    const scheduleService = await createServerScheduleService();
    const [baseTeam, players, events, activeSeason, branding, allTeams] = await Promise.all([
      repository.getTeam(profile.captainTeamId), repository.getPlayers(), scheduleService.getTeamEvents(profile.captainTeamId),
      supabase.from('launch_seasons').select('id, name, start_date').eq('active', true).eq('published', true).order('year', {ascending: false}).limit(1).maybeSingle(),
      (supabase as any).from('launch_teams').select('logo, primary_color, secondary_color').eq('id', profile.captainTeamId).maybeSingle(),
      repository.getTeams().catch(()=>[] as LaunchTeam[]),
    ]);
    if (!baseTeam) return {ok: false, message: 'Captain team could not be found.'};
    if (activeSeason.error) throw activeSeason.error;
    if (branding.error) throw branding.error;
    const team: LaunchTeam = {...baseTeam, logo: branding.data?.logo || baseTeam.logo, primaryColor: branding.data?.primary_color || '#006f71', secondaryColor: branding.data?.secondary_color || '#f4f6f2'};
    const launchSupabase = supabase as any;
    const seasonId = activeSeason.data?.id ?? null;
    const season: CaptainSeason | null = activeSeason.data ? {
      id: activeSeason.data.id,
      name: activeSeason.data.name,
      startDate: activeSeason.data.start_date,
      canEditRegistrations: Boolean(activeSeason.data.start_date) && easternDateKey() < activeSeason.data.start_date.slice(0, 10),
    } : null;
    const [{data: applicationRows, error: applicationError}, {data: membershipRows, error: membershipError}] = seasonId ? await Promise.all([
      launchSupabase.from('launch_player_applications').select('id, profile_id, requested_team_id, player_type, gender, status, created_at').eq('season_id', seasonId).eq('requested_team_id', team.id).eq('status', 'Pending').order('created_at', {ascending: true}),
      launchSupabase.from('launch_season_roster_memberships').select('player_id, roster_category').eq('season_id', seasonId).eq('team_id', team.id).eq('status', 'Active'),
    ]) : [{data: [] as ApplicationRow[], error: null}, {data: [] as SeasonMembershipRow[], error: null}];
    if (applicationError) throw applicationError;
    if (membershipError) throw membershipError;
    const pendingRows = (applicationRows ?? []) as ApplicationRow[];
    const profileIds = [...new Set(pendingRows.map((application) => application.profile_id))];
    const profiles = profileIds.length ? (await supabase.from('launch_profiles').select('id, display_name').in('id', profileIds)).data ?? [] : [];
    const profileNames = new Map(profiles.map((candidate) => [candidate.id, candidate.display_name]));
    const pendingApplications = pendingRows.map((application): TeamApplication => ({id: application.id, profileId: application.profile_id, displayName: profileNames.get(application.profile_id) ?? 'Unknown player', playerType: application.player_type, gender: application.gender, createdAt: application.created_at}));
    const memberships = (membershipRows ?? []) as SeasonMembershipRow[];
    const membershipByPlayer = new Map(memberships.map((membership) => [membership.player_id, membership.roster_category]));
    const roster = players.filter((player) => player.active && membershipByPlayer.has(player.id)).map((player): CaptainRosterPlayer => ({...player, rosterCategory: membershipByPlayer.get(player.id) ?? 'Men'}));
    const teamEvents = events.filter((event) => event.homeTeamId === team.id || event.awayTeamId === team.id);
    const roundLabels = new Map<string,string>();
    const upcomingIds = teamEvents.filter(event=>event.bucket==='upcoming').map(event=>event.id);
    if (upcomingIds.length) {
      // Labels are supplemental; a failed lookup must not block roster management.
      try {
        const matchRows = await supabase.from('launch_schedule_matches').select('id,round_id').in('id',upcomingIds);
        if (!matchRows.error && matchRows.data?.length) {
          const rounds = await supabase.from('launch_rounds').select('id,number,name').in('id',[...new Set(matchRows.data.map(m=>m.round_id))]);
          if (!rounds.error) {
            const labels = new Map((rounds.data??[]).map(r=>[r.id,/playoff|final|championship|place/i.test(r.name)?r.name:'Round '+r.number]));
            for (const m of matchRows.data) {const label=labels.get(m.round_id);if(label)roundLabels.set(m.id,label);}
          }
        }
      } catch { /* Keep the match links available if round metadata cannot load. */ }
    }
    const rosterRepository = new SupabaseMatchRosterRepository(supabase);
    const lockedIds = new Set<string>();
    const openIds = new Set<string>();
    const now = new Date();
    await Promise.all(upcomingIds.map(async id => {
      try {
        const match = await rosterRepository.getAttendanceMatch(id);
        if (!match?.date || !['Scheduled','Postponed','Rain Delay'].includes(match.status)) return;
        const noon = getPlayerAttendanceLockAt(match.date);
        if (noon && now >= noon) openIds.add(id);
        if (isMatchRosterLocked(match,now) && await rosterRepository.hasCompleteSnapshot(id)) lockedIds.add(id);
      } catch { /* Keep roster management available. */ }
    }));
    const logos = new Map(allTeams.map(t=>[t.id,t.logo]));
    return {ok: true, team, roster, events:teamEvents.map(event=>({...event,lockedRostersReady:lockedIds.has(event.id),lockedRosterActionsOpen:openIds.has(event.id),roundLabel:roundLabels.get(event.id),opponentLogo:logos.get(event.isHome?event.awayTeamId:event.homeTeamId)})), pendingApplications, season};
  } catch {return {ok: false, message: 'Captain Home could not load right now.'};}
}

function readParam(value: string | string[] | undefined): string | undefined {return Array.isArray(value) ? value[0] : value;}
