import type {CalendarEvent} from './calendar';

export type GroupMarker={id:string;label:string;color:string};
type ClubGroup=GroupMarker&{name:string;aliases:readonly string[]};

// Stable regional identifiers. These are calendar colors, not claims about club branding. Prioritize distinct hues for neighboring club schedules; tournament and Clash retain dedicated block colors.
// Only explicit organizer aliases are matched; a shared course never implies shared ownership.
export const CLUB_GROUPS:readonly ClubGroup[]=[
  {id:'new-hanover',label:'New Hanover',name:'New Hanover Disc Golf Club',color:'#2c743e',aliases:['NHDGC','New Hanover DGC']},
  {id:'pleasure-island',label:'Pleasure Island',name:'Pleasure Island Disc Golf Club',color:'#087d82',aliases:['Pleasure Island Disc Golf 458','PIDGC','Pleasure Island DGC','Pleasure Island Disc Golf']},
  {id:'leland',label:'Leland',name:'Leland Disc Golf Club',color:'#783c8c',aliases:['Leland Monthly','Leland DGC','Leland Club']},
  {id:'ofda',label:'OFDA',name:'Onslow Flying Disc Association',color:'#765532',aliases:['OFDA Events','OFDA','Onslow Flying Disc Association (OFDA)']},
  {id:'jdc-nc',label:'JDC of NC',name:'JDC of NC',color:'#b32543',aliases:['JDC NC','JDC of North Carolina']},
  {id:'greenville',label:'Greenville',name:'Greenville Disc Golf Club',color:'#606b13',aliases:['GVDG','Greenville DGC']},
  {id:'discin-disciples',label:'Discin’ Disciples',name:'Discin’ Disciples of Eastern NC',color:'#38318b',aliases:["Discin' Disciples of Eastern NC",'Discin Disciples of Eastern NC']},
  {id:'kinston',label:'Kinston',name:'Kinston Disc Golf',color:'#743728',aliases:['Kinston Disc Golf Club','Kinston DGC']},
  {id:'fayetteville',label:'Fayetteville / Fort Bragg',name:'Fayetteville / Fort Bragg DGC',color:'#465d73',aliases:['Fayetteville Disc Golf Club','Fayetteville / Fort Bragg Disc Golf Club','Fayetteville Fort Bragg DGC']},
  {id:'port-city',label:'Port City Disc Chicks',name:'Port City Disc Chicks',color:'#a34288',aliases:[]},
  {id:'level-up',label:'Level Up Youth',name:'Level Up Youth Disc Golf',color:'#b65400',aliases:['Level Up Youth League','Level Up Disc Golf','Level Up DG']},
  {id:'splinter-monday',label:'Splinter Monday League',name:'Splinter City Monday League',color:'#916600',aliases:['Monday League','Monday League at Splinter City']},
  {id:'bill-smith-glow',label:'Bill Smith Glow Dubs',name:'Bill Smith Glow Dubs',color:'#252c34',aliases:['Tuesday Night Glow Dubs','Tuesday night glow dubs']},
  {id:'scorpion',label:'Scorpion Disc Golf',name:'Scorpion Disc Golf',color:'#205641',aliases:[]},
  {id:'252-disc-golf',label:'252 Disc Golf',name:'252DiscGolf',color:'#006796',aliases:['252 Disc Golf']},
  {id:'another-round-mb',label:'Another Round MB',name:'Another Round Myrtle Beach',color:'#984c62',aliases:['Another Round MB']},
];
export const TOURNAMENT_MARKER:GroupMarker={id:'tournament',label:'Tournament',color:'#8e3215'};
export const CLASH_MARKER:GroupMarker={id:'clash',label:'Team Clash',color:'#275d9f'};
export const OTHER_MARKER:GroupMarker={id:'other',label:'Other organizers',color:'#65737a'};
const norm=(text:string)=>text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g,'');
export function clubForHost(host:string):ClubGroup|undefined{
  const name=norm(host);
  return CLUB_GROUPS.find(group=>[group.name,...group.aliases].some(alias=>norm(alias)===name));
}
export function organizerIdentity(host:string):{id:string;name:string}{
  if(norm(host)==='ccteamclash'||norm(host)==='teamclash')return {id:CLASH_MARKER.id,name:'CCTeamClash'};
  const group=clubForHost(host);
  return group?{id:group.id,name:group.name}:{id:'host:'+norm(host),name:host};
}
export function organizerMarker(event:CalendarEvent):GroupMarker{
  return event.category==='clash'?CLASH_MARKER:clubForHost(event.host)??OTHER_MARKER;
}
export function calendarMarker(event:CalendarEvent):GroupMarker{
  return event.category==='tournament'?TOURNAMENT_MARKER:organizerMarker(event);
}
export function markersForEvents(events:CalendarEvent[]):GroupMarker[]{
  return [...new Map(events.map(event=>{const marker=calendarMarker(event);return [marker.id,marker] as const;})).values()].sort((a,b)=>{
    if(a.id==='tournament')return -1;if(b.id==='tournament')return 1;
    if(a.id==='clash')return -1;if(b.id==='clash')return 1;
    if(a.id==='other')return 1;if(b.id==='other')return -1;
    return a.label.localeCompare(b.label);
  });
}
