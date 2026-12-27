import {POTLUCK_CATEGORIES,type PotluckCategory} from './MatchdayPreparation';

export type PotluckParticipant = {playerId:string;playerName:string;status:'Playing'|'NotPlaying'|'Unconfirmed'};
export type PotluckContribution = {playerId:string;category:PotluckCategory;item:string;quantity?:string};

export function buildPotluckMenu(participants:PotluckParticipant[],contributions:PotluckContribution[]) {
  const attending = participants.filter(p=>p.status==='Playing');
  const byPlayer=new Map<string,PotluckContribution[]>();
  for(const c of contributions)byPlayer.set(c.playerId,[...(byPlayer.get(c.playerId)??[]),c]);
  const groups=POTLUCK_CATEGORIES.filter(c=>c.value!=='none').map(category=>({
    ...category,
    items:attending.flatMap(p=>(byPlayer.get(p.playerId)??[]).filter(c=>c.category===category.value&&c.item.trim()).map(c=>({...p,item:c.item.trim(),quantity:c.quantity?.trim()??''}))).sort((a,b)=>a.playerName.localeCompare(b.playerName)),
  }));
  const contributingIds=new Set(groups.flatMap(g=>g.items.map(p=>p.playerId)));
  const none=attending.filter(p=>!contributingIds.has(p.playerId)&&byPlayer.get(p.playerId)?.some(c=>c.category==='none'));
  const noneIds=new Set(none.map(p=>p.playerId));
  const unanswered=attending.filter(p=>!contributingIds.has(p.playerId)&&!noneIds.has(p.playerId));
  return {groups,none,unanswered,contributingCount:contributingIds.size,attendingCount:attending.length,itemCount:groups.reduce((sum,g)=>sum+g.items.length,0)};
}
