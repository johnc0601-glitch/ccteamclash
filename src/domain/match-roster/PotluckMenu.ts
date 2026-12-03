import {POTLUCK_CATEGORIES,type PotluckCategory} from './MatchdayPreparation';

export type PotluckParticipant = {playerId:string;playerName:string;status:'Playing'|'NotPlaying'|'Unconfirmed'};
export type PotluckContribution = {playerId:string;category:PotluckCategory;item:string};

export function buildPotluckMenu(participants:PotluckParticipant[],contributions:PotluckContribution[]) {
  const attending = participants.filter(p=>p.status==='Playing');
  const byPlayer = new Map(contributions.map(c=>[c.playerId,c]));
  const groups = POTLUCK_CATEGORIES.filter(c=>c.value!=='none').map(category=>({
    ...category,
    items:attending.flatMap(p=>{
      const contribution=byPlayer.get(p.playerId);
      return contribution?.category===category.value && contribution.item.trim() ? [{...p,item:contribution.item.trim()}] : [];
    }).sort((a,b)=>a.playerName.localeCompare(b.playerName)),
  }));
  const none=attending.filter(p=>byPlayer.get(p.playerId)?.category==='none');
  const contributingIds=new Set(groups.flatMap(g=>g.items.map(p=>p.playerId)));
  const noneIds=new Set(none.map(p=>p.playerId));
  const unanswered=attending.filter(p=>!contributingIds.has(p.playerId)&&!noneIds.has(p.playerId));
  return {groups,none,unanswered,contributingCount:contributingIds.size,attendingCount:attending.length};
}
