import {POTLUCK_CATEGORIES,type PreparationResponse} from '@/domain/match-roster/MatchdayPreparation';
export type HomeAction={kind:'attendance'|'rounds'|'potluck'|'polls'|'announcements';title:string;detail:string;href:string;count?:number};
export type HomeActionInput={
 preparation?:{matchId:string;dateLabel:string;opponent:string;attendanceOpen:boolean;potluckOpen:boolean;isHome:boolean;response:PreparationResponse;deadline:string|null};
 organization?:{canVote:boolean;announcements:Array<{createdAt:string}>;polls:Array<{closed:boolean;closesAt:string;myChoice:number|null}>;readThrough:string|null};
 now?:Date;
};
export function buildHomeActions(input:HomeActionInput):HomeAction[]{
 const actions:HomeAction[]=[];
 const p=input.preparation, now=(input.now??new Date()).getTime();
 if(p){
  const href='/matches/'+encodeURIComponent(p.matchId)+'/preparation', label=p.dateLabel+' · '+p.opponent;
  const open=p.attendanceOpen&&(!p.deadline||Date.parse(p.deadline)>now);
  if(open&&p.response.status==='Unconfirmed'){
   actions.push({kind:'attendance',title:'Confirm Matchday attendance',detail:label+' · Due Friday noon ET',href});
  }else if(p.response.status==='Playing'){
   if(open&&!p.response.singlesAvailable&&!p.response.doublesAvailable)actions.push({kind:'rounds',title:'Select your available rounds',detail:label+' · Choose singles or doubles',href});
   const validCategory=POTLUCK_CATEGORIES.some(c=>c.value===p.response.category);
   const validItem=p.response.category==='none'||Boolean(p.response.item.trim()&&p.response.item.trim().length<=120);
   if(p.isHome&&p.potluckOpen&&(!validCategory||!validItem))actions.push({kind:'potluck',title:'Choose a potluck contribution',detail:label+' · Select an item or None',href});
  }
 }
 const o=input.organization;
 if(o){
  const unanswered=o.canVote?o.polls.filter(p=>!p.closed&&p.myChoice===null&&Date.parse(p.closesAt)>now):[];
  if(unanswered.length)actions.push({kind:'polls',title:unanswered.length===1?'Vote in a team poll':'Vote in team polls',detail:unanswered.length+' unanswered '+(unanswered.length===1?'poll':'polls'),href:'/clubhouse#team-polls',count:unanswered.length});
  const read=o.readThrough?Date.parse(o.readThrough):0;
  const unread=o.announcements.filter(a=>Number.isFinite(Date.parse(a.createdAt))&&Date.parse(a.createdAt)>(Number.isFinite(read)?read:0));
  if(unread.length)actions.push({kind:'announcements',title:unread.length===1?'Read a captain announcement':'Read captain announcements',detail:unread.length+' new '+(unread.length===1?'announcement':'announcements'),href:'/clubhouse#team-announcements',count:unread.length});
 }
 return actions;
}
