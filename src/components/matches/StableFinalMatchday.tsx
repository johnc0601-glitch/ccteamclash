import {Suspense,type CSSProperties} from 'react';
import {createClient} from '@/lib/supabase/server';
import {createAdminClient} from '@/lib/supabase/admin';
import {createServerScheduleService} from '@/core/createServerScheduleService';
import {SupabaseLaunchRepository} from '@/domain/launch/SupabaseLaunchRepository';
import {SupabaseCourseRepository} from '@/domain/course/SupabaseCourseRepository';
import {SupabaseMatchRosterRepository} from '@/domain/match-roster/SupabaseMatchRosterRepository';
import type {FinalMatchdaySnapshot} from '@/services/matches/FinalMatchdaySnapshot';
import type {FinalMatchdayV2Snapshot} from '@/services/matches/FinalMatchdayCanary';
import type {PublishedUpsetMatch} from '@/services/matches/FinalMatchdayUpsets';
import {resolveMatchday} from '@/services/matches/MatchdayService';
import {usesStableMatchday} from '@/services/matches/StableMatchday';
import {getWhiteboardHref} from '@/services/matches/LiveScoringLink';
import {loadSavedMatchPrediction} from '@/services/teamStrength/SavedMatchPrediction';
import {canViewMatchPrediction} from '@/services/settings/MatchPredictionVisibility';
import {loadMatchBriefing} from '@/services/matches/loadMatchBriefing';
import {MatchBriefingHero,MatchBriefingDetails} from './MatchBriefing';
import {StableFinalResults} from './FinalMatchdayV2';
import {StableMatchdayRosters} from './StableMatchdayRosters';
import {MatchdayInfoStrip} from './MatchdayInfoStrip';
import {MatchdaySection} from './MatchdaySection';
import {MatchPredictionCard} from './MatchPredictionCard';
import {MatchPreview} from './MatchPreview';
import {MatchTeamStats} from './MatchTeamStats';
import {MatchCourseInfo} from './MatchCourseInfo';
import {MatchFeed} from './MatchFeed';
import {SavedPreparation} from './FinalMatchdayExtras';
import styles from '@/app/matches/[id]/Matchday.module.css';

/** Read-only final path. If archived context is missing, retain the original final display. */
export async function loadStableFinalMatchday(snapshot:FinalMatchdaySnapshot,displaySnapshot:FinalMatchdayV2Snapshot,publishedUpsets:PublishedUpsetMatch[]){
  if(snapshot.roundNumber!==4&&snapshot.roundNumber!==5)return null;
  try {
    const client=await createClient(),schedule=await createServerScheduleService();
    const match=await schedule.getMatch(snapshot.matchId);
    if(!match||!usesStableMatchday(await schedule.getRound(match.roundId)))return null;
    const repository=new SupabaseLaunchRepository(client),rosterRepository=new SupabaseMatchRosterRepository(client);
    const [event,away,home,course,rosters,claims]=await Promise.all([
      schedule.getPublishedEventById(snapshot.matchId),repository.getTeam(snapshot.awayTeam.id),repository.getTeam(snapshot.homeTeam.id),
      new SupabaseCourseRepository(client).getById(snapshot.course.id),
      rosterRepository.getOfficialMatchRosters(snapshot.matchId).catch(()=>[]),client.auth.getClaims()
    ]);
    if(!event)return null;
    const date=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'long',month:'long',day:'numeric'}).format(new Date(snapshot.date+'T12:00:00Z'));
    const current=resolveMatchday({...event,date,time:snapshot.time?formatTime(snapshot.time):event.time,scheduledDate:snapshot.date,course:snapshot.course.name,directionsUrl:snapshot.course.mapUrl??''},{...match,courseId:snapshot.course.id,homeTeamId:snapshot.homeTeam.id,awayTeamId:snapshot.awayTeam.id},[away,home].filter((team):team is NonNullable<typeof team>=>Boolean(team)),[],course?[{...course,name:snapshot.course.name,mapUrl:snapshot.course.mapUrl??''}]:[],true,new Map());
    if(!current)return null;
    const matchday={...current,awayTeam:{...current.awayTeam,name:snapshot.awayTeam.name,logo:snapshot.awayTeam.logo},homeTeam:{...current.homeTeam,name:snapshot.homeTeam.name,logo:snapshot.homeTeam.logo}};
    const briefing=await loadMatchBriefing(client,matchday,match.seasonId,snapshot.date,snapshot.course.id);
    const userId=claims.data?.claims?.sub;
    const actor=typeof userId==='string'?await rosterRepository.getAttendanceActor(userId):undefined;
    const permitted=canViewMatchPrediction('Commissioner',actor);
    const prediction=permitted?await loadSavedMatchPrediction(process.env.SUPABASE_SERVICE_ROLE_KEY?createAdminClient():client,snapshot.matchId,snapshot.date,snapshot.homeTeam.id,snapshot.awayTeam.id):undefined;
    const complete=rosters.length===2&&rosters.some(r=>r.teamId===snapshot.homeTeam.id)&&rosters.some(r=>r.teamId===snapshot.awayTeam.id);
    const colors={'--match-away':snapshot.awayTeam.primaryColor||'#0b7285','--match-home':snapshot.homeTeam.primaryColor||'#a31621'} as CSSProperties;
    const sourceHref=getWhiteboardHref({id:snapshot.matchId,scheduledDate:snapshot.date,homeTeamId:snapshot.homeTeam.id,awayTeamId:snapshot.awayTeam.id});
    const totals=complete?{yes:rosters.reduce((sum,r)=>sum+r.players.length,0),no:0,unconfirmed:0,teams:[matchday.awayTeam,matchday.homeTeam].map(t=>({name:t.team?.shortName||t.name,count:rosters.find(r=>r.teamId===t.id)!.players.length}))}:undefined;
    const ids=rosters.flatMap(r=>r.players.map(p=>p.playerId));
    const rosterPlayers=ids.length?await client.from('launch_players').select('id,gender').in('id',ids).then(({data})=>(data??[]).map(p=>({id:p.id,gender:p.gender as 'Male'|'Female'|'Unknown'}))):[];
    return <main className={styles.page} style={colors} data-stable-matchday>
      <MatchBriefingHero matchday={matchday} data={briefing} roundLabel={'Round '+snapshot.roundNumber} statusLabel="Final" score={{away:snapshot.awayScore,home:snapshot.homeScore,label:'Final score'}}/>
      <div className={`shell ${styles.content}`}>
        <StableFinalResults snapshot={displaySnapshot} publishedUpsets={publishedUpsets} sourceHref={sourceHref}/>
        <MatchdayInfoStrip matchday={matchday} attendance={totals} attendanceLabel="Official roster" finalWeather={snapshot.weather}/>
        <StableMatchdayRosters matchday={matchday} phase="locked" date={snapshot.date} players={rosterPlayers} official={complete?{status:'complete',rosters}:{status:'unavailable',rosters:[]}}/>
        <Suspense fallback={null}><SavedPreparation matchId={snapshot.matchId}/></Suspense>
        {permitted?<MatchdaySection title="Saved prematch estimates">{prediction?<MatchPredictionCard actor={actor} prediction={prediction} awayTeamName={snapshot.awayTeam.name} homeTeamName={snapshot.homeTeam.name} awayLogo={snapshot.awayTeam.logo} homeLogo={snapshot.homeTeam.logo}/>:<p>No prematch estimate was saved for this match.</p>}</MatchdaySection>:null}
        <MatchdaySection id="app-preview" title="Match preview"><>{briefing?<MatchBriefingDetails matchday={matchday} data={briefing}/>:null}<MatchPreview matchId={snapshot.matchId} matchday={matchday} readOnly compact/></></MatchdaySection>
        <MatchdaySection title="Detailed team statistics"><p>Season statistics include results published after this match.</p><MatchTeamStats awayTeam={{id:snapshot.awayTeam.id,name:snapshot.awayTeam.name}} homeTeam={{id:snapshot.homeTeam.id,name:snapshot.homeTeam.name}} seasonId={match.seasonId}/></MatchdaySection>
        <MatchdaySection id="app-course" title="Course"><MatchCourseInfo course={course}/></MatchdaySection>
        <MatchdaySection id="app-match-feed" title="Match feed & photos"><Suspense fallback={null}><MatchFeed matchId={snapshot.matchId} matchDate={snapshot.date}/></Suspense></MatchdaySection>
      </div>
    </main>;
  }catch(error){console.error('Stable final Matchday context unavailable',{matchId:snapshot.matchId,errorClass:error instanceof Error?error.name:'UnknownError'});return null;}
}

function formatTime(value:string){
  const [hour,minute]=value.split(':').map(Number);
  return Number.isFinite(hour)&&Number.isFinite(minute)?new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit',timeZone:'UTC'}).format(new Date(Date.UTC(2000,0,1,hour,minute))):value;
}
