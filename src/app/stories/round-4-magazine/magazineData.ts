/** Parse the published Round 4 story without duplicating its editable prose. */
export type PreviewFixture = {away:string; awayRecord:string; home:string; homeRecord:string; date:string; course:string; slug:string};
export type Spotlight = {name:string; ci:string; text:string};
export type SpotlightGroup = {team:string; players:Spotlight[]};
export type MagazineChapter = PreviewFixture & {headline:string; paragraphs:string[]; groups:SpotlightGroup[]; watch:string};
export type MagazineEdition = {opening:string[]; chapters:MagazineChapter[]; closing:string[]; challenge:string[]};

export const ORIGINAL_URL = '/stories/2026-27-round-4-preview';
export const SUNDAY_SLUG = 'riptide-at-dark-knights-2026-r4';
// Team-only archived meetings, verified against both 2024–25 and 2025–26 results on Dec 26.
export const archivedSeries: Record<string,{away:number;home:number;ties:number}> = {
  'beast-mode-at-ninjas-2026-r4': {away:0,home:0,ties:0},
  'cougar-country-at-kb-2026-r4': {away:2,home:0,ties:0},
  'wild-turkey-at-hayneous-og-s-2026-r4': {away:0,home:2,ties:0},
  [SUNDAY_SLUG]: {away:1,home:0,ties:0},
};

function fixture(line:string): PreviewFixture|null {
  const [tag,away,awayRecord,home,homeRecord,date,course,slug,...extra] = line.split('|').map(x=>x.trim());
  if (tag !== ':::preview' || extra.length || ![away,awayRecord,home,homeRecord,date,course,slug].every(Boolean) || !/^[a-z0-9-]+$/.test(slug)) return null;
  return {away,awayRecord,home,homeRecord,date,course,slug};
}
const playerPattern = /^\*\*(.+?)\s+—\s+CI\s+(\d+)\*\*\s*(?:\n|\\n)\s*([\s\S]+)$/;
export function parseMagazine(body:readonly string[]): MagazineEdition|null {
  const out:MagazineEdition={opening:[],chapters:[],closing:[],challenge:[]};
  let chapter:MagazineChapter|null=null;
  let group:SpotlightGroup|null=null;
  let afterWatch=false;
  let challenge=false;
  for(const raw of body){
    const line=raw.trim(); if(!line) continue;
    if(line.startsWith(':::preview|')){
      const match=fixture(line);
      if(!match || out.chapters.some(c=>c.slug===match.slug) || (chapter&&!afterWatch)) return null;
      chapter={...match,headline:'',paragraphs:[],groups:[],watch:''};out.chapters.push(chapter);group=null;afterWatch=false;continue;
    }
    if(!chapter){out.opening.push(line);continue;}
    if(afterWatch){
      if(/^##\s+Think you know the Clash\?/i.test(line)) challenge=true;
      (challenge?out.challenge:out.closing).push(line); continue;
    }
    if(line.startsWith('## ') && !chapter.headline){chapter.headline=line.slice(3);continue;}
    const heading=line.match(/^###\s+Players to watch\s+—\s+(.+)$/i);
    if(heading){group={team:heading[1],players:[]};chapter.groups.push(group);continue;}
    const player=line.match(playerPattern);
    if(player && group){group.players.push({name:player[1],ci:player[2],text:player[3]});continue;}
    if(line.startsWith('**What to watch:**')){chapter.watch=line.slice('**What to watch:**'.length).trim();afterWatch=true;group=null;continue;}
    if(group) return null; // Never silently drop or misclassify amended spotlight copy.
    chapter.paragraphs.push(line);
  }
  if(out.chapters.length!==4 || out.chapters.some(c=>!c.headline||!c.paragraphs.length||!c.watch||c.groups.length!==2||c.groups.some(g=>!g.players.length))||!out.opening.length||!out.closing.length) return null;
  return out;
}
