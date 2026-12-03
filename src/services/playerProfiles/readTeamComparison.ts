import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {Database} from '@/lib/supabase/database.current';
import type {LaunchPlayer} from '@/domain/launch/LaunchData';
import {StatisticsEngine} from '@/services/statistics';
import {SupabaseStatisticsRepository} from '@/services/statistics/SupabaseStatisticsRepository';
import {buildTeamComparison,type TeamComparison} from './TeamComparison';

export async function readTeamComparison(db:SupabaseClient<Database>,context:{playerId:string;seasonId:string;seasonName:string;teamId:string;teamName:string},players:readonly LaunchPlayer[]):Promise<TeamComparison|null>{
 const {data:season,error:seasonError}=await db.from('launch_seasons').select('id').eq('id',context.seasonId).eq('active',true).eq('published',true).eq('archived',false).maybeSingle();
 if(seasonError)throw seasonError;
 if(!season)return null;
 const {data,error}=await db.from('launch_season_roster_memberships').select('player_id').eq('season_id',context.seasonId).eq('team_id',context.teamId).eq('status','Active');
 if(error)throw error;
 const ids=new Set((data??[]).map(row=>row.player_id));
 if(!ids.has(context.playerId))return null;
 const active=players.filter(p=>p.active&&ids.has(p.id));
 if(!active.some(p=>p.id===context.playerId))return null;
 const engine=new StatisticsEngine(new SupabaseStatisticsRepository(db));
 const snapshot=await engine.getPlayerSeasonStatisticsSnapshot(active.map(p=>p.id),context.seasonId);
 return buildTeamComparison({ownPlayerId:context.playerId,rosterIds:[...ids],players:active,seasonId:context.seasonId,seasonName:context.seasonName,teamName:context.teamName,...snapshot});
}
