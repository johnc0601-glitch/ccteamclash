'use client';

import {useEffect,useMemo,useState} from 'react';
import {emptyPhotoRow,reconcilePhotoBoard,type PhotoBoard,type PhotoRound,type PhotoRow,type PhotoOrientation} from '@/services/matches/PhotoScoreboard';
import type {WhiteboardImportMatch,WhiteboardImportPlayer} from '@/services/matches/TCWhiteboardImport';
import styles from './PhotoScoreboardReview.module.css';

const emptyBoard=():PhotoBoard=>({leftLabel:'',rightLabel:'',writtenTotals:'',warnings:[],rows:[]});
const numeric=(s:string)=>s.trim()?Number(s):null;

async function compressPhoto(file:File):Promise<Blob>{
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('Use JPEG, PNG or WebP. For HEIC, export as JPEG first.');
  if(file.size<=1_000_000)return file;
  const bitmap=await createImageBitmap(file);
  try{
    const canvas=document.createElement('canvas');
    const ratio=Math.min(1,3000/Math.max(bitmap.width,bitmap.height));
    canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
    const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Cannot resize photo.');
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    return await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Cannot resize photo.')),'image/jpeg',0.88));
  }finally{bitmap.close();}
}

export function PhotoScoreboardReview({match,players,onApply,disabled}:{match:WhiteboardImportMatch;players:WhiteboardImportPlayer[];onApply:(payload:unknown)=>void;disabled:boolean}){
  const [board,setBoard]=useState<PhotoBoard|null>(null);
  const [orientation,setOrientation]=useState<PhotoOrientation>({Singles:'',Doubles:''});
  const [round,setRound]=useState<PhotoRound>('Singles');
  const [home,setHome]=useState(''),[away,setAway]=useState('');
  const [files,setFiles]=useState<File[]>([]);
  const [urls,setUrls]=useState<string[]>([]);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const [reviewed,setReviewed]=useState(false);
  useEffect(()=>{const next=files.map(f=>URL.createObjectURL(f));setUrls(next);return()=>next.forEach(u=>URL.revokeObjectURL(u));},[files]);
  const result=useMemo(()=>board?reconcilePhotoBoard(board,match,orientation,numeric(home),numeric(away)):null,[board,match,orientation,home,away]);
  const update=(index:number,patch:Partial<PhotoRow>)=>{setReviewed(false);setBoard(current=>current?{...current,rows:current.rows.map((r,i)=>i===index?{...r,...patch,uncertain:patch.uncertain??true}:r)}:current);};
  const leftTeamId=orientation[round]==='home'?match.homeTeamId:orientation[round]==='away'?match.awayTeamId:null;
  const rightTeamId=orientation[round]==='home'?match.awayTeamId:orientation[round]==='away'?match.homeTeamId:null;
  const teamLabel=(side:'left'|'right')=>orientation[round]?((side==='left')===(orientation[round]==='home')?match.homeTeamName:match.awayTeamName):side==='left'?'Left side':'Right side';
  const load=async()=>{
    if(!files.length||busy||disabled)return;
    setBusy(true);setError('');
    try{
      const form=new FormData();form.append('matchId',match.id);
      const blobs=await Promise.all(files.map(compressPhoto));
      if(blobs.reduce((s,b)=>s+b.size,0)>3_500_000)throw new Error('Photos are too large after resizing. Use a tighter crop or fewer photos.');
      blobs.forEach((b,i)=>form.append('photos',b,'scoreboard-'+i+'.'+(b.type==='image/png'?'png':b.type==='image/webp'?'webp':'jpg')));
      const response=await fetch('/api/commissioner/photo-scoreboard',{method:'POST',body:form});
      const data=await response.json();
      if(!response.ok||!data.board)throw new Error(data.error||'Unable to read scoreboard.');
      setBoard(data.board);setOrientation({Singles:'',Doubles:''});setHome('');setAway('');setReviewed(false);setRound('Singles');
    }catch(e){setError(e instanceof Error?e.message:'Photo import failed.');}finally{setBusy(false);}
  };
  return <section className={styles.panel}>
    <h3>Scoreboard photo review <small>Development preview</small></h3>
    <p>Upload one photo of the entire board, or up to three overlapping views. Review all handwriting and confirm the actual final score before sending to the official results editor.</p>
    <label className={styles.field}>Scoreboard photo(s)<input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy||disabled} onChange={e=>{setFiles(Array.from(e.target.files||[]).slice(0,3));setReviewed(false);}}/></label>
    <div className={styles.actions}><button type="button" className={styles.primary} disabled={busy||disabled||!files.length} onClick={()=>void load()}>{busy?'Reading scoreboard…':'Read scoreboard photo'}</button><button type="button" disabled={busy||disabled} onClick={()=>{setBoard(emptyBoard());setOrientation({Singles:'',Doubles:''});setHome('');setAway('');setReviewed(false);setError('');}}>Start manual scoreboard</button></div>
    {urls.length>0&&<details><summary>View original photograph(s)</summary><div className={styles.photos}>{urls.map((url,i)=><a key={url} href={url} target="_blank" rel="noreferrer">Open photo {i+1}<img src={url} alt={'Scoreboard photo '+(i+1)}/></a>)}</div></details>}
    {error&&<p role="alert" className={styles.error}>{error}</p>}
    {board&&<>
      <p className={styles.source}><strong>Read from board:</strong> {board.leftLabel||'Unknown left label'} / {board.rightLabel||'Unknown right label'} · {board.writtenTotals||'No legible totals'}</p>
      {board.warnings.map((w,i)=><p className={styles.error} key={i}>{w}</p>)}
      <div className={styles.totals}><label className={styles.field}>{match.awayTeamName} written final<input type="number" min="0" step=".5" value={away} onChange={e=>{setAway(e.target.value);setReviewed(false);}}/></label><label className={styles.field}>{match.homeTeamName} written final<input type="number" min="0" step=".5" value={home} onChange={e=>{setHome(e.target.value);setReviewed(false);}}/></label></div>
      <div className={styles.totals}><div><small>{match.awayTeamName} calculated</small><strong>{result?.away??0}</strong></div><div><small>{match.homeTeamName} calculated</small><strong>{result?.home??0}</strong></div></div>
      <nav className={styles.tabs} aria-label="Scoring round">{(['Singles','Doubles'] as const).map(r=><button key={r} type="button" aria-pressed={round===r} onClick={()=>setRound(r)}>{r} ({board.rows.filter(x=>x.round===r).length})</button>)}</nav>
      <label className={styles.field}>Which team is on the left in {round.toLowerCase()}?<select value={orientation[round]} onChange={e=>{setOrientation(o=>({...o,[round]:e.target.value as 'home'|'away'|''}));setReviewed(false);}}><option value="">Choose team</option><option value="away">{match.awayTeamName}</option><option value="home">{match.homeTeamName}</option></select></label>
      {(['left','right'] as const).map(side=><datalist key={side} id={'photo-roster-'+side}>{players.filter(p=>p.teamId===(side==='left'?leftTeamId:rightTeamId)).map(p=><option key={p.id} value={p.name}/>)}</datalist>)}
      {board.rows.map((r,i)=>({r,i})).filter(({r})=>r.round===round).map(({r,i})=><details key={i} className={r.uncertain?styles.uncertain:styles.row} open={r.uncertain?true:undefined}>
        <summary><span>{r.hole?'H'+r.hole:'Row '+(i+1)}</span><span>{r.left.filter(Boolean).join(' / ')||'No player'}</span><b>{r.kind==='award'?'+'+(r.points??'?'):r.winner==='tie'?'Tie':r.resultText||(r.leftStrokes!==null&&r.rightStrokes!==null?r.leftStrokes+'–'+r.rightStrokes:r.winner==='unknown'?'?':r.winner==='left'?'←':'→')}</b><span>{r.right.filter(Boolean).join(' / ')||'No player'}</span><span>{r.uncertain?'Review':'Edit'}</span></summary>
        <div className={styles.fields}>
          <label className={styles.field}>Starting hole<input value={r.hole} onChange={e=>update(i,{hole:e.target.value})}/></label>
          <label className={styles.field}>Scoring type<select value={r.kind} onChange={e=>update(i,{kind:e.target.value as PhotoRow['kind']})}><option value="unknown">Choose type</option><option value="played">Played matchup</option><option value="award">Team-only points / unopposed</option></select></label>
          {(['left','right'] as const).map(side=><div key={side} className={styles.names}><strong>{teamLabel(side)}</strong>{r[side].map((name,j)=><div key={j} className={styles.name}><input aria-label={teamLabel(side)+' player '+(j+1)} list={'photo-roster-'+side} value={name} onChange={e=>update(i,{[side]:r[side].map((n,k)=>k===j?e.target.value:n)})}/><button type="button" onClick={()=>update(i,{[side]:r[side].filter((_,k)=>k!==j)})}>Remove</button></div>)}<button type="button" disabled={r[side].length>=3} onClick={()=>update(i,{[side]:[...r[side],'']})}>Add player</button>{!r[side].length&&<small>No player</small>}</div>)}
          <label className={styles.field}>{r.kind==='award'?'Awarded team':'Official outcome'}<select value={r.winner} onChange={e=>update(i,{winner:e.target.value as PhotoRow['winner']})}><option value="unknown">Choose outcome</option><option value="left">{teamLabel('left')}</option><option value="right">{teamLabel('right')}</option>{r.kind!=='award'&&<option value="tie">Tie</option>}</select></label>
          {r.kind==='award'?<><label className={styles.field}>Points<input type="number" min=".5" step=".5" value={r.points??''} onChange={e=>update(i,{points:numeric(e.target.value)})}/></label><label className={styles.field}>Category<select value={r.category} onChange={e=>update(i,{category:e.target.value as PhotoRow['category']})}><option value="unknown">Choose reason</option><option value="WomenBonus">Women's participation</option><option value="NoShow">No-show</option><option value="Penalty">Penalty</option><option value="Other">Short roster / other</option></select></label></>:<><label className={styles.field}>Result / margin<input value={r.resultText} onChange={e=>update(i,{resultText:e.target.value})}/></label>{round==='Doubles'&&(['left','right'] as const).map(side=><label className={styles.field} key={side}>{teamLabel(side)} strokes<input type="number" min="0" step="1" value={(side==='left'?r.leftStrokes:r.rightStrokes)??''} onChange={e=>update(i,side==='left'?{leftStrokes:numeric(e.target.value)}:{rightStrokes:numeric(e.target.value)})}/></label>)}</>}
          <label className={styles.field}>Evidence / explanation<input value={r.note} onChange={e=>update(i,{note:e.target.value})}/></label>
          <div className={styles.actions}><button type="button" className={styles.primary} onClick={()=>update(i,{uncertain:false})}>Confirm row</button><button type="button" onClick={()=>{setReviewed(false);setBoard(b=>b?{...b,rows:b.rows.filter((_,j)=>j!==i)}:b);}}>Remove row</button></div>
        </div>
      </details>)}
      <button type="button" onClick={()=>{setReviewed(false);setBoard(b=>b?{...b,rows:[...b.rows,emptyPhotoRow(round)]}:b);}}>Add {round.toLowerCase()} row</button>
      {result?.errors.length?<details className={styles.error}><summary>{result.errors.length} review items remain</summary><ul>{result.errors.map((e,i)=><li key={i}>{e}</li>)}</ul></details>:<p className={styles.ok}>Calculated final reconciles with confirmed board totals.</p>}
      <label className={styles.confirm}><input type="checkbox" checked={reviewed} onChange={e=>setReviewed(e.target.checked)}/> I checked every row, team orientation and written final against the board.</label>
      <button type="button" className={styles.primary} disabled={disabled||busy||!reviewed||!result?.payload} onClick={()=>result?.payload&&onApply(result.payload)}>Send to official results review</button>
      <small>Nothing is published here. Player identity, roster and CI checks still run in the official editor. Photo review is not yet saved to the server.</small>
    </>}
  </section>;
}
