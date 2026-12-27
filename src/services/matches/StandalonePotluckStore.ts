import 'server-only';
import {createClient} from '@/lib/supabase/server';
import type {PotluckItem} from '@/domain/match-roster/PotluckInventory';
import type {PotluckCategory} from '@/domain/match-roster/MatchdayPreparation';
import type {PotluckParticipant,PotluckContribution} from '@/domain/match-roster/PotluckMenu';

type RawPotluck={
 teamName:string; awayName:string; homeTeamId:string; date:string; course:string|null; round:number;
 playerId:string|null; canManage:boolean;
 personal:{status:PotluckParticipant['status'];category:PotluckCategory;items:PotluckItem[]}|null;
 menu:{playerId:string;playerName:string;category:PotluckCategory|null;items:PotluckItem[]}[];
 needs:string[]; attendanceCounts:{teamId:string;yes:number}[]|null;
};
export type StandalonePotluck=Omit<RawPotluck,'menu'|'attendanceCounts'>&{
 participants:PotluckParticipant[]; contributions:PotluckContribution[];homeAttending:number;awayAttending:number;
};
export async function readStandalonePotluck(matchId:string, client?:Awaited<ReturnType<typeof createClient>>):Promise<StandalonePotluck|null>{
 const db=client??await createClient();
 if(!client){const {data:{user}}=await db.auth.getUser();if(!user)return null;}
 const {data,error}=await (db as any).rpc('get_standalone_potluck',{target_match_id:matchId});
 if(error){if(['PGRST202','42883','42501'].includes(error.code))return null;throw error;}
 const raw=data as RawPotluck|null;
 if(!raw)return null;
 const {menu,attendanceCounts,...rest}=raw;
 return {...rest,participants:menu.map(p=>({playerId:p.playerId,playerName:p.playerName,status:'Playing'})),
  contributions:menu.flatMap<PotluckContribution>(p=>p.category==='none'?[{playerId:p.playerId,category:'none',item:''}]:p.items.map(i=>({...i,playerId:p.playerId}))),
  homeAttending:attendanceCounts?.find(t=>t.teamId===raw.homeTeamId)?.yes??menu.length,
  awayAttending:attendanceCounts?.find(t=>t.teamId!==raw.homeTeamId)?.yes??0};
}
