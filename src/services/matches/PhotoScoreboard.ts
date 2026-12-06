import type {WhiteboardImportMatch} from './TCWhiteboardImport';

export type PhotoRound = 'Singles' | 'Doubles';
export type PhotoSide = 'left' | 'right';
export type PhotoRow = {
  round: PhotoRound; hole: string; left: string[]; right: string[];
  kind: 'played' | 'award' | 'unknown';
  winner: PhotoSide | 'tie' | 'unknown';
  leftStrokes: number | null; rightStrokes: number | null;
  resultText: string; points: number | null;
  category: 'WomenBonus' | 'NoShow' | 'Penalty' | 'Other' | 'unknown';
  note: string; uncertain: boolean;
};
export type PhotoBoard = {leftLabel:string; rightLabel:string; writtenTotals:string; warnings:string[]; rows:PhotoRow[]};
export const emptyPhotoRow = (round:PhotoRound):PhotoRow => ({round,hole:'',left:[],right:[],kind:'unknown',winner:'unknown',leftStrokes:null,rightStrokes:null,resultText:'',points:null,category:'unknown',note:'',uncertain:true});
type Dict = Record<string,unknown>;
const obj=(v:unknown):Dict=>v && typeof v==='object' && !Array.isArray(v)?v as Dict:{};
const str=(v:unknown,max=200)=>typeof v==='string'?v.trim().slice(0,max):'';
const names=(v:unknown)=>Array.isArray(v)?v.slice(0,3).map(x=>str(x,100)):[];
const number=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1000&&Number.isInteger(v*2)?v:null;
export function parsePhotoBoard(raw:unknown):PhotoBoard {
  const v=obj(raw);
  if(!Array.isArray(v.rows)||v.rows.length>80) throw new Error('Invalid extracted scoreboard rows.');
  const rows=v.rows.map((raw):PhotoRow=>{
    const r=obj(raw);
    if(r.round!=='Singles'&&r.round!=='Doubles')throw new Error('Unidentified round; review photo or enter manually.');
    return {round:r.round,hole:str(r.hole,20),left:names(r.left),right:names(r.right),
      kind:r.kind==='played'||r.kind==='award'?r.kind:'unknown',
      winner:r.winner==='left'||r.winner==='right'||r.winner==='tie'?r.winner:'unknown',
      leftStrokes:number(r.leftStrokes),rightStrokes:number(r.rightStrokes),resultText:str(r.resultText),
      points:number(r.points),category:r.category==='WomenBonus'||r.category==='NoShow'||r.category==='Penalty'||r.category==='Other'?r.category:'unknown',
      note:str(r.note,500),uncertain:r.uncertain!==false};
  });
  return {leftLabel:str(v.leftLabel),rightLabel:str(v.rightLabel),writtenTotals:str(v.writtenTotals,500),warnings:Array.isArray(v.warnings)?v.warnings.slice(0,30).map(x=>str(x,300)):[],rows};
}
export type PhotoOrientation = Record<PhotoRound,'home'|'away'|''>;
export function reconcilePhotoBoard(board:PhotoBoard, expected:WhiteboardImportMatch, orientation:PhotoOrientation, officialHome:number|null,officialAway:number|null){
  const errors:string[]=[];
  if(!expected.homeTeamId||!expected.awayTeamId||!expected.date) errors.push('Select a scheduled match.');
  if(!orientation.Singles||!orientation.Doubles)errors.push('Confirm which team is on the left for each round.');
  if(officialHome===null||officialAway===null||number(officialHome)===null||number(officialAway)===null)errors.push('Enter the handwritten final scores for both teams.');
  const rounds=(['Singles','Doubles'] as const).map(round=>{
    const matchups:unknown[]=[]; const penalties:unknown[]=[]; const points={home:0,away:0};
    const rows=board.rows.filter(r=>r.round===round);
    if(!rows.length)errors.push(round+' has no rows.');
    const leftHome=orientation[round]==='home';
    for(const [i,r] of rows.entries()){
      const label=round+' row '+(i+1);
      if(r.uncertain){errors.push(label+' requires confirmation.');continue;}
      const left=r.left.map(n=>n.trim()),right=r.right.map(n=>n.trim());
      const side=(w:'left'|'right')=> (w==='left')===leftHome?'home':'away';
      if(r.kind==='played'){
        const format=left.length===1&&right.length===1?'Singles':left.length===2&&right.length===2?'Doubles':null;
        if(!format||left.some(n=>!n)||right.some(n=>!n)||(round==='Singles'&&format!=='Singles')||r.winner==='unknown'){
          errors.push(label+' has incomplete players or result.');continue;
        }
        if([r.leftStrokes,r.rightStrokes].some(s=>s!==null&&(!Number.isInteger(s)||s<0||s>1000))){errors.push(label+' has invalid strokes.');continue;}
        if(round==='Doubles'&&format==='Doubles'&&r.leftStrokes!==null&&r.rightStrokes!==null&&r.leftStrokes!==r.rightStrokes){
          const lower=r.leftStrokes<r.rightStrokes?'left':'right';
          if(r.winner!==lower){errors.push(label+' winner disagrees with the lower stroke score.');continue;}
        }
        const max=format==='Singles'?1:2;
        const winner=r.winner==='tie'?null:side(r.winner);
        const home=winner===null?max/2:winner==='home'?max:0,away=max-home;
        points.home+=home;points.away+=away;
        const players=(names:string[])=>names.map(name=>({name,pdgaNumber:null}));
        matchups.push({card:i+1,startingHole:r.hole,home:{players:players(leftHome?left:right),points:home,strokes:(leftHome?r.leftStrokes:r.rightStrokes)??undefined},away:{players:players(leftHome?right:left),points:away,strokes:(leftHome?r.rightStrokes:r.leftStrokes)??undefined},result:{winner,forfeitedBy:null,text:r.resultText}});
      }else if(r.kind==='award'){
        if(r.winner!=='left'&&r.winner!=='right'||r.points===null||number(r.points)===null||r.points<=0||r.category==='unknown'||!r.note.trim()){errors.push(label+' needs an awarded team, points, category and explanation.');continue;}
        const credited=side(r.winner),against=credited==='home'?'away':'home';
        if(r.category==='WomenBonus' && (r.winner==='left'?left:right).filter(Boolean).length!==r.points){errors.push(label+' must name one participating woman per awarded point.');continue;}
        points[credited]+=r.points;
        const names=(r.winner==='left'?left:right).filter(Boolean).join(', ');
        penalties.push({against,teamId:against==='home'?expected.homeTeamId:expected.awayTeamId,points:r.points,category:r.category,note:r.note+(names?' — participants: '+names:'')});
      }else errors.push(label+' needs a scoring classification.');
    }
    return {name:round,points,matchups,penalties};
  });
  const home=rounds.reduce((s,r)=>s+r.points.home,0),away=rounds.reduce((s,r)=>s+r.points.away,0);
  if(home!==officialHome||away!==officialAway)errors.push('Calculated scores '+away+'–'+home+' do not match the confirmed written final.');
  return {errors,home,away,rounds,payload:errors.length?null:{schema:'ccteamclash.photo/v1',match:{id:'photo-'+expected.id,status:'final',date:expected.date,home:{id:expected.homeTeamId,name:expected.homeTeamName,points:home},away:{id:expected.awayTeamId,name:expected.awayTeamName,points:away}},rounds}};
}
