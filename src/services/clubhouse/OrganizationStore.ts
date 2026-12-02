import 'server-only';
import {leagueReleaseEnabled} from '@/domain/match-roster/LeagueReleasePolicy';

import {isPreparationPilotTeam} from '@/domain/match-roster/PreparationPilot';
import type {SupabaseClient} from '@supabase/supabase-js';

export function organizationEnabled(teamId:string){
  if(process.env.NEXT_PUBLIC_APP_SURFACE==='true'&&leagueReleaseEnabled(process.env))return true;
  const normalize=(value:string|undefined)=>value?.replace(/\/$/,'');
  const connected=normalize(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const pilot=normalize(process.env.MATCHDAY_PREPARATION_PILOT_SUPABASE_URL);
  const production=normalize(process.env.MATCHDAY_PREPARATION_PRODUCTION_SUPABASE_URL);
  return process.env.NEXT_PUBLIC_APP_SURFACE==='true'&&process.env.CLUBHOUSE_ORGANIZATION_PILOT==='true'
    &&process.env.VERCEL_ENV!=='production'&&Boolean(connected&&pilot&&production&&connected===pilot&&pilot!==production)
    &&isPreparationPilotTeam(teamId,process.env.MATCHDAY_PREPARATION_PILOT_TEAMS);
}

export type OrganizationAnnouncement={id:string;title:string;body:string;pinned:boolean;createdAt:string;author:string};
export type OrganizationPoll={id:string;question:string;anonymous:boolean;closesAt:string;closed:boolean;myChoice:number|null;resultsVisible:boolean;options:Array<{label:string;choice:number;count:number|null;voters:string[]|null}>};
export type OrganizationData={canManage:boolean;canVote:boolean;announcements:OrganizationAnnouncement[];polls:OrganizationPoll[]};

export async function readOrganization(client:SupabaseClient,seasonId:string,teamId:string):Promise<OrganizationData|null>{
  if(!organizationEnabled(teamId))return null;
  const {data,error}=await (client as any).rpc('get_clubhouse_organization',{sid:seasonId,tid:teamId});
  if(error)throw new Error('Clubhouse updates are temporarily unavailable.');
  return data as OrganizationData|null;
}
