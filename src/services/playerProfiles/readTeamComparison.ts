import 'server-only';
import type {StatisticsRepository} from '@/services/statistics/StatisticsRepository';

import type {SupabaseClient} from '@supabase/supabase-js';
import type {Database} from '@/lib/supabase/database.current';
import type {LaunchPlayer} from '@/domain/launch/LaunchData';
import {StatisticsEngine} from '@/services/statistics';
import {SupabaseStatisticsRepository} from '@/services/statistics/SupabaseStatisticsRepository';
import {buildTeamComparison,type TeamComparison} from './TeamComparison';

export async function readTeamComparison(db:SupabaseClient<Database>,context:{playerId:string;seasonId:string;seasonName:string;teamId:string;teamName:string},players:readonly LaunchPlayer[],snapshotRepository?:StatisticsRepository):Promise<TeamComparison|null>{
 const {data:season,error:seasonError}=await db.from('launch_seasons').select('id').eq('id',context.seasonId).eq('active',true).eq('published',true).eq('archived',false).maybeSingle();
 if(seasonError)throw seasonError;
 if(!season)return null;
 // Keep the signed-in member's own roster check, then use all active league rosters.
 const {data,error}=await db.from('launch_season_roster_memberships').select('player_id,team_id').eq('season_id',context.seasonId).eq('status','Active');
 if(error)throw error;
 const memberships=data??[];
 if(!memberships.some(row=>row.player_id===context.playerId&&row.team_id===context.teamId))return null;
 const ids=new Set(memberships.map(row=>row.player_id));
 const {data:teams,error:teamError}=await db.from('launch_teams').select('id,name').in('id',[...new Set(memberships.map(row=>row.team_id))]);
 if(teamError)throw teamError;
 const names=new Map((teams??[]).map(row=>[row.id,row.name]));
 const teamNamesByPlayer=new Map(memberships.map(row=>[row.player_id,names.get(row.team_id)??'Team not listed']));
 const active=players.filter(p=>p.active&&ids.has(p.id));
 if(!active.some(p=>p.id===context.playerId))return null;
 const engine=new StatisticsEngine(snapshotRepository??new SupabaseStatisticsRepository(db));
 const snapshot=await engine.getPlayerSeasonStatisticsSnapshot(active.map(p=>p.id),context.seasonId);
 return buildTeamComparison({ownPlayerId:context.playerId,rosterIds:[...ids],players:active,seasonId:context.seasonId,seasonName:context.seasonName,teamName:context.teamName,teamNamesByPlayer,...snapshot});
}
