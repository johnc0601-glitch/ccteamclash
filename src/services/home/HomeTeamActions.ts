import type {PreparationResponse} from '@/domain/match-roster/MatchdayPreparation';
import {POTLUCK_CATEGORIES} from '@/domain/match-roster/MatchdayPreparation';
import type {OrganizationData} from '@/services/clubhouse/OrganizationStore';

export type HomeAction={id:string;kind:'attendance'|'rounds'|'potluck'|'announcement'|'poll';title:string;detail:string;href:string};
export type HomeMatch={id:string;href:string;date:string;time:string;course:string;home:string;away:string;homeTeamId:string;awayTeamId:string};
export type HomeAttendance={yes:number;no:number;unknown:number;own:string|null};
export type HomeTeamActions={teamId:string;seasonId:string;playerId:string;match:HomeMatch|null;attendance:HomeAttendance|null;potluckHref?:string;actions:HomeAction[];complete:boolean};
export type PreparationTaskInput={matchId:string;response:PreparationResponse;attendanceOpen:boolean;potluckOpen:boolean;isHome:boolean;deadline:string|null};

export function preparationTasks(input:PreparationTaskInput|null):HomeAction[]{
 if(!input)return [];
 const {response:r,attendanceOpen,potluckOpen,isHome,matchId,deadline}=input;
 const href='/matches/'+encodeURIComponent(matchId)+'/preparation';
 const detail=deadline&&Number.isFinite(Date.parse(deadline))?'Due '+new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(new Date(deadline)):'Confirm before Friday noon Eastern.';
 if(r.status==='Unconfirmed'&&attendanceOpen)return [{id:'attendance:'+matchId,kind:'attendance',title:'Confirm Matchday attendance',detail,href}];
 if(r.status!=='Playing')return [];
 const tasks:HomeAction[]=[];
 if(attendanceOpen&&!r.singlesAvailable&&!r.doublesAvailable)tasks.push({id:'rounds:'+matchId,kind:'rounds',title:'Select your rounds',detail,href});
 const valid=POTLUCK_CATEGORIES.some(c=>c.value===r.category)&&(r.category==='none'||Boolean(r.item.trim())&&r.item.trim().length<=120);
 if(isHome&&potluckOpen&&!valid)tasks.push({id:'potluck:'+matchId,kind:'potluck',title:'Choose a potluck contribution',detail:'Select a dish, supplies or None.',href});
 return tasks;
}
export function unansweredPolls(data:OrganizationData|null,now=new Date()){
 return data?.canVote?data.polls.filter(p=>!p.closed&&p.myChoice===null&&Date.parse(p.closesAt)>now.getTime()).sort((a,b)=>Date.parse(a.closesAt)-Date.parse(b.closesAt)):[];
}
export function organizationTasks(data:OrganizationData|null,lastRead:string|null,now=new Date()):HomeAction[]{
 if(!data)return [];
 const actions:HomeAction[]=[];
 const read=lastRead?Date.parse(lastRead):NaN;
 const announcements=data.announcements.filter(a=>{
  const created=Date.parse(a.createdAt);return Number.isFinite(created)&&(!Number.isFinite(read)||created>read);
 });
 if(announcements.length)actions.push({id:'announcements',kind:'announcement',title:announcements.length===1?'Read captain announcement':'Read '+announcements.length+' captain announcements',detail:announcements[0].title,href:announcements.length===1?'/clubhouse#announcement-'+encodeURIComponent(announcements[0].id):'/clubhouse#team-updates'});
 if(data.canVote){
  const polls=unansweredPolls(data,now);
  if(polls.length)actions.push({id:'polls',kind:'poll',title:polls.length===1?'Vote in a team poll':'Vote in '+polls.length+' team polls',detail:polls[0].question,href:'/clubhouse#poll-'+encodeURIComponent(polls[0].id)});
 }
 return actions;
}
