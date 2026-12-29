import 'server-only';
import {createClient} from '@/lib/supabase/server';
import type {PotluckItem} from '@/domain/match-roster/PotluckInventory';
import type {PotluckCategory} from '@/domain/match-roster/MatchdayPreparation';
import type {PotluckParticipant,PotluckContribution} from '@/domain/match-roster/PotluckMenu';

type RawPotluck={
 teamName:string; awayName:string; homeTeamId:string; date:string|null; publicSlug:string|null; readOnly:boolean; course:string|null; round:number;
 playerId:string|null; canManage:boolean; attendanceOpen:boolean;
 personal:{status:PotluckParticipant['status'];category:PotluckCategory;items:PotluckItem[]}|null;
 menu:{playerId:string;playerName:string;category:PotluckCategory|null;items:PotluckItem[]}[];
 managerPlayers?:PotluckParticipant[];
 needs:string[]; attendanceCounts:{teamId:string;yes:number}[]|null;
};
export type StandalonePotluck=Omit<RawPotluck,'menu'|'attendanceCounts'>&{
 homeLogo:string|null;participants:PotluckParticipant[]; contributions:PotluckContribution[];
};
type PotluckClient=Awaited<ReturnType<typeof createClient>>;
async function readRawStandalonePotluck(matchId:string,db:PotluckClient,verifyUser:boolean):Promise<RawPotluck|null>{
 if(verifyUser){const {data:{user}}=await db.auth.getUser();if(!user)return null;}
 // The standalone RPC predates the generated database types. Limit the adapter to its actual signature.
 const rpcClient=db as unknown as {rpc:(name:'get_standalone_potluck',args:{target_match_id:string})=>PromiseLike<{data:RawPotluck|null;error:{code:string;message:string}|null}>};
 const {data,error}=await rpcClient.rpc('get_standalone_potluck',{target_match_id:matchId});
 if(error){if(['PGRST202','42883','42501'].includes(error.code))return null;throw error;}
 return data;
}

/** Same authorization/RPC as the inventory page; avoid fetching a logo and
 * constructing participant/menu UI data when only the shortcut is needed. */
export async function readStandalonePotluckLink(matchId:string,client?:PotluckClient):Promise<{publicSlug:string|null;readOnly:boolean}|null>{
 const db=client??await createClient();
 const raw=await readRawStandalonePotluck(matchId,db,!client);
 return raw?{publicSlug:raw.publicSlug??null,readOnly:raw.readOnly===true}:null;
}
export async function readStandalonePotluck(matchId:string,client?:PotluckClient):Promise<StandalonePotluck|null>{
 const db=client??await createClient();
 const raw=await readRawStandalonePotluck(matchId,db,!client);
 if(!raw)return null;
 // Only potluck-specific information is returned to the standalone client.
 const {menu,teamName,awayName,homeTeamId,date,publicSlug,readOnly,course,round,playerId,canManage,attendanceOpen,personal,needs,managerPlayers}=raw;
 const {data:team}=await db.from('launch_teams').select('logo').eq('id',raw.homeTeamId).maybeSingle();
 return {teamName,awayName,homeTeamId,date,course,round,playerId,canManage,personal,needs,managerPlayers:canManage?(managerPlayers??menu.map(p=>({playerId:p.playerId,playerName:p.playerName,status:'Playing' as const}))):undefined,publicSlug:publicSlug??null,readOnly:readOnly===true,attendanceOpen:attendanceOpen===true,homeLogo:team?.logo??null,participants:menu.map(p=>({playerId:p.playerId,playerName:p.playerName,status:'Playing'})),
  contributions:menu.flatMap<PotluckContribution>(p=>p.category==='none'?[{playerId:p.playerId,category:'none',item:''}]:p.items.map(i=>({...i,playerId:p.playerId})))};
}
