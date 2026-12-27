import {parseMagazine,type MagazineEdition,type MagazineChapter} from '@/app/stories/round-4-magazine/magazineData';
export type Fixture={number:number;id:string;public_slug:string;date:string;time:string;status:string;away:string;home:string;course:string;away_id:string;home_id:string;season_id:string;awayRecord:string;homeRecord:string;awayPoints:{record:string;points:number;available:number};homePoints:{record:string;points:number;available:number};series:{away:number;home:number;ties:number;meetings:{season:string;away:number;home:number}[]}};
export type Candidate={id:string;name:string;team:string;gender:string;ci:number|null;provisional:boolean|null;pdga:number|null;pdgaEffectiveDate:string|null;current:(string|number)[][];currentByRound?:Record<number,(string|number)[][]>;archive:(string|number)[][]};
export type CoverageKind="spotlight"|"preview mention"|"recap recognition"|"recap opponent"|"recap mention";
export type Coverage={id:string;round:number;url:string;kind:CoverageKind};
export type Snapshot={captured:string;season:string;seasonId?:string;live?:boolean;staging?:boolean;body:string[];fixtures:Fixture[];players:Candidate[];coverage:Coverage[];round4Ids:Record<string,string>;unresolved:string[];coverageNote:string};
export type Pick={id:string;name:string;ci:string;text:string};
export type ChapterCopy={slug:string;headline:string;paragraphs:string[];players:[Pick[],Pick[]];watch:string};
export type PhotoReference={src:string;assetId?:string};
export type DraftPhotos={opening:PhotoReference|null;fellowship:PhotoReference|null};
export type Draft={round:number;seasonId?:string;opening:string[];chapters:ChapterCopy[];closing:string[];challenge:string[];photos:DraftPhotos};
export const REFERENCE_COVER='/stories/round-4-cougar-country.webp';
export const REFERENCE_FELLOWSHIP='/rewind/first-half/meal-05.webp';
export const MAX_LOCAL_PHOTO_LENGTH=450000;
export function initialPhotos(round:number,reference=true):DraftPhotos{return round===4&&reference?{opening:{src:REFERENCE_COVER},fellowship:{src:REFERENCE_FELLOWSHIP}}:{opening:null,fellowship:null};}
function importPhoto(value:unknown,allowLocal:boolean):PhotoReference|null{
  if(value===null)return null;
  if(!value||typeof value!=='object')throw new Error('Invalid photo reference.');
  const v=value as Partial<PhotoReference>;
  if(typeof v.src!=='string')throw new Error('Invalid photo reference.');
  const reference=v.src===REFERENCE_COVER||v.src===REFERENCE_FELLOWSHIP;
  const local=allowLocal&&v.src.length<=MAX_LOCAL_PHOTO_LENGTH&&/^data:image\/(?:jpeg|webp|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(v.src);
  const stored=v.src.length<=1200&&/^https:\/\/(?:smnhoxujttckdvjsrhsz|iwyssbrekhwkjnlagxzc)\.supabase\.co\/storage\/v1\/object\/public\/league-media\/stories\/[a-zA-Z0-9/_-]+\.webp$/.test(v.src);
  if(!reference&&!local&&!stored)throw new Error('Choose a photo directly in the photo slot. Browser-only photos cannot be saved to the Commissioner Office.');
  if(v.assetId!==undefined&&(typeof v.assetId!=='string'||!stored||!/^[0-9a-f-]{36}$/i.test(v.assetId)))throw new Error('Invalid photo asset.');
  return {src:v.src,...(v.assetId?{assetId:v.assetId}:{})};
}
export function importPhotos(raw:unknown,fallback:DraftPhotos,allowLocal=true):DraftPhotos{
  if(raw===undefined)return {opening:importPhoto(fallback.opening,allowLocal),fellowship:importPhoto(fallback.fellowship,allowLocal)};
  if(!raw||typeof raw!=='object')throw new Error('Invalid photo slots.');
  const p=raw as Partial<DraftPhotos>;
  return {opening:importPhoto(p.opening===undefined?fallback.opening:p.opening,allowLocal),fellowship:importPhoto(p.fellowship===undefined?fallback.fellowship:p.fellowship,allowLocal)};
}
export const originals=(facts:Snapshot)=>{const edition=parseMagazine(facts.body);if(!edition)throw new Error('The approved Round 4 story is not parseable.');return edition;};
const blank=():Pick=>({id:'',name:'',ci:'',text:''});
export function hasReference(facts:Snapshot,round:number){return round===4&&facts.body.length>0;}
export function availableRounds(facts:Snapshot){return [...new Set(facts.fixtures.map(f=>f.number))].sort((a,b)=>a-b);}
export function initialDraft(facts:Snapshot,round:number):Draft {
  const season=facts.seasonId?{seasonId:facts.seasonId}:{};
  if(hasReference(facts,round)){const edition=originals(facts);return {...season,round,opening:edition.opening,closing:edition.closing,challenge:edition.challenge,photos:initialPhotos(round),chapters:edition.chapters.map(m=>({slug:m.slug,headline:m.headline,paragraphs:m.paragraphs,players:m.groups.map(group=>group.players.map(p=>({...p,id:facts.round4Ids[p.name]??''}))) as [Pick[],Pick[]],watch:m.watch}))};}
  return {...season,round,opening:['',''],closing:[''],challenge:[],photos:initialPhotos(round,false),chapters:facts.fixtures.filter(f=>f.number===round).map(f=>({slug:f.public_slug,headline:'',paragraphs:[''],players:[[blank(),blank()],[blank(),blank()]],watch:''}))};
}
export function formatDate(f:Fixture){if(f.status==='Cancelled'||f.status==='Canceled')return 'Cancelled';if(!f.date)return (f.status==='Postponed'?'Postponed · ':'')+'Date TBD';const day=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',month:'long',day:'numeric'}).format(new Date(f.date+'T12:00:00-05:00'));if(!f.time)return day+' · Time TBD';const [h,m]=f.time.split(':').map(Number);return day+' · '+(h%12||12)+(m?':'+String(m).padStart(2,'0'):'')+(h<12?' AM':' PM');}
export function projectMagazine(draft:Draft,facts:Snapshot):MagazineEdition {
  const historical=hasReference(facts,draft.round)?originals(facts):undefined;
  const chapters=draft.chapters.map(m=>{
    const f=facts.fixtures.find(f=>f.number===draft.round&&f.public_slug===m.slug)!;
    const old=historical?.chapters.find(v=>v.slug===m.slug);
    const fixture={away:f.away,home:f.home,awayRecord:f.awayRecord,homeRecord:f.homeRecord,course:f.course,date:formatDate(f),slug:f.public_slug};
    return {...fixture,...(old&&!facts.live?{away:old.away,home:old.home,awayRecord:old.awayRecord,homeRecord:old.homeRecord,date:old.date,course:old.course}:{}),headline:m.headline,paragraphs:m.paragraphs,watch:m.watch,groups:m.players.map((list,i)=>({team:old?.groups[i]?.team??(i===0?f.away:f.home),players:list.filter(p=>p.id||p.name).map(({name,ci,text})=>({name,ci,text}))}))} satisfies MagazineChapter;
  });
  return {opening:draft.opening,chapters,closing:draft.closing,challenge:draft.challenge};
}
/** Compare semantic data, not object insertion order. */
export function matchesOriginal(draft:Draft,facts:Snapshot){
  const canonical=(value:unknown)=>JSON.stringify(value,(_key,item)=>item&&typeof item==='object'&&!Array.isArray(item)?Object.fromEntries(Object.keys(item).sort().map(key=>[key,item[key]])):item);
  return hasReference(facts,draft.round)&&canonical(projectMagazine(draft,facts))===canonical(originals(facts));
}
/** Same compact BRIEFING format consumed by the existing stable MatchPreview renderer. */
export function projectMatchday(m:ChapterCopy){const copy={headline:m.headline,story:m.paragraphs.map(p=>p.replace(/\*\*/g,'').trim()).filter(Boolean).join(' '),watch:m.watch};return {copy,excerpt:['BRIEFING',copy.headline,copy.story,'What to watch: '+copy.watch].join('\n\n')};}
export function excludedInRound(id:string,round:number,facts?:Snapshot){return round===4&&(!facts?.seasonId||facts.season==='2026–27')&&['carson-ham','dwain-gunnels'].includes(id);}
export function coverageFor(facts:Snapshot,id:string,round:number){return facts.coverage.filter(c=>c.id===id&&c.round<round).sort((a,b)=>a.round-b.round);}
export function spotlightCoverageFor(facts:Snapshot,id:string,round:number){return coverageFor(facts,id,round).filter(c=>c.kind==='spotlight');}
export function informationalCoverageFor(facts:Snapshot,id:string,round:number){return coverageFor(facts,id,round).filter(c=>c.kind==='recap recognition'||c.kind==='preview mention');}
export function coverageRounds(rows:Coverage[]){return [...new Set(rows.map(c=>c.round))].sort((a,b)=>a-b).join(', ');}
export function coverageLabel(facts:Snapshot,id:string,round:number){
  if(spotlightCoverageFor(facts,id,round).length)return ' · previously featured';
  const info=informationalCoverageFor(facts,id,round);
  return info.length?(info.some(c=>c.kind==='recap recognition')?' · recap recognition':' · earlier preview mention'):'';
}
export function currentFor(p:Candidate,round:number){return p.currentByRound?.[round]??p.current;}
export function contests(p:Candidate,round?:number){return (round===undefined?p.current:currentFor(p,round)).reduce((s,v)=>s+Number(v[2]),0);}
export function validateDraft(draft:Draft,facts:Snapshot){
  const errors:string[]=[],warnings:string[]=[],notes:string[]=[];let women=0;const ids=new Set<string>();
  if(!draft.opening.some(x=>x.trim()))errors.push('Opening is missing.');
  if(!draft.closing.some(x=>x.trim()))errors.push('Closing is missing.');
  for(const ch of draft.chapters){const f=facts.fixtures.find(f=>f.public_slug===ch.slug&&f.number===draft.round);if(!f){errors.push('Unknown fixture.');continue;}
    if(!ch.headline.trim()||!ch.paragraphs.some(x=>x.trim())||!ch.watch.trim())errors.push(f.away+' at '+f.home+': finish headline, synopsis and What to Watch.');
    if(projectMatchday(ch).excerpt.length>2000)errors.push(f.away+' at '+f.home+': Matchday excerpt exceeds 2,000 characters.');
    ch.players.forEach((group,i)=>{const team=i===0?f.away:f.home;if(group.length!==2)errors.push(team+': select two players.');
      for(const pick of group){const p=facts.players.find(p=>p.id===pick.id&&p.team===team);
        if(!p||!pick.text.trim()){errors.push(team+': select and write two verified players.');continue;}
        if(excludedInRound(p.id,draft.round,facts))errors.push(p.name+': explicitly excluded from Round 4 by the commissioner.');
        if(p.gender==='Female')women++;
        if(ids.has(p.id))errors.push(p.name+': duplicate selection.');ids.add(p.id);
        if(!contests(p,draft.round))warnings.push(p.name+': no published contests this season; confirm recent participation.');
        if(p.ci===null||p.provisional)warnings.push(p.name+': CI missing or provisional; verify before publication.');
        if(String(p.ci??'')!==pick.ci)warnings.push(p.name+': saved CI differs from the dated snapshot. Review; historical copy is not auto-updated.');
        const prior=spotlightCoverageFor(facts,p.id,draft.round);
        if(prior.length)warnings.push(p.name+': featured in Players to Watch in round(s) '+coverageRounds(prior)+'. Review before repeating.');
        const info=informationalCoverageFor(facts,p.id,draft.round);
        for(const kind of ['recap recognition','preview mention'] as const){
          const rows=info.filter(c=>c.kind===kind);
          if(rows.length)notes.push(p.name+': '+kind+' in '+(coverageRounds(rows).includes(',')?'Rounds ':'Round ')+coverageRounds(rows)+'.');
        }
      }
    });
  }
  if(women<1)errors.push('Select at least one eligible woman this round.');
  return {errors:[...new Set(errors)],warnings:[...new Set(warnings)],notes:[...new Set(notes)],women};
}
/** Imports editorial-only fields: fixture labels, teams, ratings and player identities are not AI-editable. */
export function importDraft(raw:unknown,facts:Snapshot,round:number,options?:{fallbackPhotos?:DraftPhotos;allowLocalPhotos?:boolean;restoreSaved?:boolean}):Draft {
  const base=initialDraft(facts,round);
  const o=raw as Partial<Draft>|null;
  const string=(v:unknown,max=10000):string=>{if(typeof v!=='string'||v.length>max)throw new Error('Invalid or overlong text field.');return v;};
  const lines=(v:unknown):string[]=>{if(!Array.isArray(v)||v.length>20)throw new Error('Expected an array of paragraphs.');return v.map(x=>string(x));};
  if(!availableRounds(facts).includes(round)||!o||(facts.seasonId&&o.seasonId!==facts.seasonId)||o.round!==round||!Array.isArray(o.chapters)||o.chapters.length!==base.chapters.length)throw new Error('Round or fixture count does not match the verified schedule.');
  if(new Set(o.chapters.map(c=>c.slug)).size!==o.chapters.length)throw new Error('Duplicate fixture in draft.');
  const chapters=base.chapters.map((b,i)=>{const c=options?.restoreSaved?o.chapters!.find(c=>c.slug===b.slug):o.chapters![i];const f=facts.fixtures.find(f=>f.public_slug===b.slug)!;
    if(c?.slug!==b.slug||!Array.isArray(c.players)||c.players.length!==2)throw new Error('Fixture order or player groups do not match the schedule.');
    const groups=c.players.map((g,side)=>{if(!Array.isArray(g)||g.length!==2)throw new Error('Two player slots per team are required.');
      return g.map(p=>{const id=string(p?.id,160);const text=string(p?.text,3000);if(!id)return {...blank(),text};
        const original=b.players[side].find(p=>p.id===id);const candidate=facts.players.find(x=>x.id===id&&x.team===(side===0?f.away:f.home));
        if(options?.restoreSaved)return {id,name:string(p.name,160),ci:string(p.ci,32),text};
        if(excludedInRound(id,round,facts))throw new Error('This player was excluded from Round 4 by the commissioner.');
        if(!candidate)throw new Error('Player does not belong to the verified active team: '+id);
        if(original)return {...original,text};
        return {id,name:candidate.name,ci:candidate.ci===null?'':String(candidate.ci),text};
      });
    }) as [Pick[],Pick[]];
    return {slug:b.slug,headline:string(c.headline,200),paragraphs:lines(c.paragraphs),players:groups,watch:string(c.watch,2000)};
  });
  return {...(facts.seasonId?{seasonId:facts.seasonId}:{}),round,opening:lines(o.opening),chapters,closing:lines(o.closing),challenge:lines(o.challenge),photos:importPhotos(o.photos,options?.fallbackPhotos??base.photos,options?.allowLocalPhotos??true)};
}
export function researchPacket(facts:Snapshot,round:number){
  const fixtures=facts.fixtures.filter(f=>f.number===round);
  const {opening,chapters,closing,challenge}=initialDraft(facts,round);
  return {snapshotDate:facts.captured,warning:facts.live?'Fetched from the current published schedule, roster membership, CI, and published results. Verify date-scoped claims and check again before publication; attendance is not confirmed. No private availability.':'Frozen reference; re-run production read-only data checks before drafting/publishing. Attendance is not confirmed. No private availability.',instructions:'Write neutral mascot-led team synopses, two distinct active players per team, at least one woman in the round, avoid repeating explicit Players to Watch spotlights; recap recognition and earlier preview mentions are informational only; opponent-only and unclassified recap mentions do not count as spotlights, short What to Watch question, warm collective fellowship closing. Return exactly the draft schema; use player IDs, no invented stats. Use archived vs current scope and sample. No homepage placement. Photo slots are selected by the commissioner; omit photos from the returned draft.',coverageNote:facts.coverageNote,fixtures:fixtures.map(f=>({...f,candidates:facts.players.filter(p=>(p.team===f.away||p.team===f.home)&&!excludedInRound(p.id,round,facts)).map(p=>(({currentByRound,...candidate})=>({...candidate,current:currentByRound?.[round]??candidate.current,archive:candidate.archive.filter(a=>a[0]===(candidate.team===f.away?f.home_id:f.away_id)),previousCoverage:coverageFor(facts,candidate.id,round)}))(p))})),draft:{...(facts.seasonId?{seasonId:facts.seasonId}:{}),round,opening,chapters,closing,challenge}};
}
