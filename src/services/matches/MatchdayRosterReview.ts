// Strictly synthetic roster scenarios for the preview-only design route. Never
// pass these names, counts, attendance or scores into live match services.
export const REVIEW_STAGES = [
  {id:'upcoming',label:'Upcoming',time:'Before Friday'},
  {id:'friday',label:'Friday AM',time:'Friday · before noon'},
  {id:'noon',label:'Noon',time:'Friday · 12:00–3:00 PM'},
  {id:'locked',label:'Locked',time:'Friday · after 3:00 PM'},
  {id:'live',label:'Live',time:'Saturday · in progress'},
  {id:'awaiting',label:'Awaiting',time:'Saturday · awaiting results'},
  {id:'final',label:'Final',time:'Published results'},
  {id:'postponed',label:'Postponed',time:'New date pending'},
  {id:'unavailable',label:'Unavailable',time:'Roster recovery'},
] as const;
export const REVIEW_ROLES = ['public','player','captain','commissioner'] as const;
export type ReviewStage = typeof REVIEW_STAGES[number]['id'];
export type ReviewRole = typeof REVIEW_ROLES[number];
export function reviewStage(value:string|undefined):ReviewStage {
  return REVIEW_STAGES.find(s=>s.id===value)?.id??'upcoming';
}
export function reviewRole(value:string|undefined):ReviewRole {
  return REVIEW_ROLES.find(r=>r===value)??'public';
}
export function reviewState(stage:ReviewStage) {
  const frozen = ['locked','live','awaiting','final'].includes(stage);
  const available = stage==='noon';
  return {
    frozen, available,
    totalsVisible:frozen||available,
    personalOpen:stage==='upcoming'||stage==='friday',
    captainOpen:stage==='friday'||stage==='noon',
    canUnlock:stage==='locked',
    canPrint:frozen,
    score:stage==='live'?{away:8.5,home:9.5,label:'Live score'}:stage==='final'?{away:17.5,home:19.5,label:'Final score'}:undefined,
  };
}
export type SamplePlayer={id:string;name:string;gender:'M'|'F';response:'Yes'|'No'|'Unconfirmed';singles:boolean;doubles:boolean};
export function sampleRoster(side:'away'|'home'):SamplePlayer[]{
  const size=side==='away'?25:26;
  const yes=side==='away'?17:18;
  return Array.from({length:size},(_,i)=>{
    const n=i+1;
    return {id:side+'-'+n,name:'Sample '+(side==='away'?'A':'H')+String(n).padStart(2,'0'),gender:(n===yes-1||n===yes||n>22?'F':'M'),response:n<=yes?'Yes':n<=yes+4?'No':'Unconfirmed',singles:n!==2,doubles:n!==3};
  });
}
export function sampleCounts(players:SamplePlayer[]){
  const roster=players.filter(p=>p.response==='Yes');
  return {yes:roster.length,no:players.filter(p=>p.response==='No').length,unknown:players.filter(p=>p.response==='Unconfirmed').length,men:roster.filter(p=>p.gender==='M').length,women:roster.filter(p=>p.gender==='F').length,singles:roster.filter(p=>p.singles).length,doubles:roster.filter(p=>p.doubles).length};
}
export function reviewVisibleNames(stage:ReviewStage,players:SamplePlayer[]){
  if(stage==='unavailable')return [];
  return reviewState(stage).frozen?players.filter(p=>p.response==='Yes'):players;
}
