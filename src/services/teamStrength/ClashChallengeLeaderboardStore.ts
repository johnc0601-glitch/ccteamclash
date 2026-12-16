import 'server-only';
import {createAdminClient} from '@/lib/supabase/admin';
import {leaderboardLine,rankChallengePicks,type LeaderboardPick,type LeaderboardRow} from './ClashChallengeLeaderboard';

type Row=Record<string,any>;
type Board={seasonName:string;rounds:number[];rows:LeaderboardRow[]};
function checked(response:Row,label:string):Row[]{
  if(response.error){
    console.error('Challenge leaderboard read failed',{label,code:response.error.code});
    throw new Error('Leaderboard temporarily unavailable');
  }
  return response.data??[];
}

export async function loadClashChallengeLeaderboard(viewerId:string|null):Promise<Board>{
  const db=createAdminClient() as any;
  const seasonResponse=await db.from('launch_seasons').select('id,name').eq('active',true).maybeSingle();
  if(seasonResponse.error)throw new Error('Leaderboard temporarily unavailable');
  const season=seasonResponse.data;
  if(!season)return {seasonName:'Season leaderboard',rounds:[],rows:[]};
  const [roundResponse,matchResponse,windowResponse]=await Promise.all([
    db.from('launch_rounds').select('id,number,date').eq('season_id',season.id).eq('published',true).order('number'),
    db.from('launch_schedule_matches').select('id,round_id,home_team_id,away_team_id').eq('season_id',season.id),
    db.from('launch_clash_challenge_windows').select('round_id,opens_at,closes_at'),
  ]);
  const rounds=checked(roundResponse,'rounds');
  const roundMap=new Map<string,number>(rounds.map(r=>[r.id,Number(r.number)]));
  // Do not require a scheduled date: a postponed match can be settled later.
  const matches=checked(matchResponse,'matches').filter(m=>roundMap.has(m.round_id)&&m.home_team_id&&m.away_team_id);
  const windows=new Map<string,Row>(checked(windowResponse,'windows').map(w=>[w.round_id,w]));
  if(!matches.length)return {seasonName:season.name,rounds:[],rows:[]};
  const ids=matches.map(m=>m.id);
  const [resultResponse,pollResponse]=await Promise.all([
    db.from('launch_match_results').select('match_id,home_score,away_score,status,published_at').in('match_id',ids),
    db.from('launch_match_spread_polls').select('match_id,home_line').in('match_id',ids),
  ]);
  const polls=new Map<string,Row>(checked(pollResponse,'projections').map(p=>[p.match_id,p]));
  const results=new Map<string,Row>(checked(resultResponse,'results').filter(r=>
    (r.status==='Published'||!!r.published_at)&&r.home_score!=null&&r.away_score!=null
  ).map(r=>[r.match_id,r]));
  const offered=new Set(matches.filter(m=>polls.has(m.id)).map(m=>m.round_id));
  const now=Date.now();
  const dateParts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(now)).map(p=>[p.type,p.value]));
  const today=dateParts.year+'-'+dateParts.month+'-'+dateParts.day;
  const picks:LeaderboardPick[]=[];
  // Read only published match votes. Never return pending choices or account identifiers.
  for(const match of matches){
    const result=results.get(match.id);
    if(!result)continue;
    for(let start=0;;start+=500){
      const votes=checked(await db.from('launch_match_spread_votes')
        .select('profile_id,choice,accepted_home_line').eq('match_id',match.id)
        .order('profile_id').range(start,start+499),'votes');
      for(const vote of votes){
        if(vote.choice!=='low'&&vote.choice!=='high')continue;
        offered.add(match.round_id);
        picks.push({profileId:vote.profile_id,matchId:match.id,round:roundMap.get(match.round_id)!,
          choice:vote.choice,line:leaderboardLine(vote.accepted_home_line)??leaderboardLine(polls.get(match.id)?.home_line),
          homeScore:Number(result.home_score),awayScore:Number(result.away_score)});
      }
      if(votes.length<500)break;
    }
  }
  const shownRounds=rounds.filter(r=>offered.has(r.id)||(
    windows.has(r.id)?Date.parse(windows.get(r.id)!.closes_at)>now:r.date>=today
  )).map(r=>Number(r.number));
  const names=new Map<string,string>();
  const profileIds=[...new Set(picks.map(p=>p.profileId))];
  for(let start=0;start<profileIds.length;start+=100){
    const profiles=checked(await db.from('launch_profiles').select('id,display_name').in('id',profileIds.slice(start,start+100)),'display names');
    for(const profile of profiles){
      const name=String(profile.display_name??'').trim();
      names.set(profile.id,name&&!name.includes('@')?name:'Challenge player');
    }
  }
  return {seasonName:season.name,rounds:shownRounds,rows:rankChallengePicks(picks,names,viewerId)};
}
