'use client';
import {useMemo,useState} from 'react';
import type {WhiteboardImportMatch,WhiteboardImportPlayer} from '@/services/matches/TCWhiteboardImport';
import {compilePhotoBoard,emptyBoard,emptyRow,matchPhotoNames,parsePhotoBoard,type BoardRow,type BoardKind,type BoardWinner,type BoardRound,type PhotoBoard} from '@/services/matches/PhotoScoreboard';
import styles from './PhotoScoreboardEditor.module.css';

type Compiled=ReturnType<typeof compilePhotoBoard>;
type Props={match:WhiteboardImportMatch;players:WhiteboardImportPlayer[];onApply:(result:Compiled)=>void;onClose:()=>void};
const categories:Record<BoardKind,string>={unknown:'Needs review',played:'Played matchup',women:"Unopposed women",short:'Short-roster points',noShow:'No-show penalty',penalty:'Penalty points',other:'Other adjustment'};
async function photoData(file:File):Promise<string>{
  if(!file.type.startsWith('image/')||file.size>30_000_000)throw new Error('Choose a JPEG/PNG image under 30 MB.');
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=url;await img.decode();
    const scale=Math.min(1,3500/Math.max(img.naturalWidth,img.naturalHeight));
    const canvas=document.createElement('canvas');canvas.width=Math.round(img.naturalWidth*scale);canvas.height=Math.round(img.naturalHeight*scale);
    const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Image processing unavailable.');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
    let data=canvas.toDataURL('image/jpeg',.92);
    for(let quality=.82;data.length>1_200_000&&quality>=.42;quality-=.1)data=canvas.toDataURL('image/jpeg',quality);
    if(data.length>1_200_000)throw new Error('Photo too large. Crop to the board or split into two photos.');
    return data;
  }finally{URL.revokeObjectURL(url);}
}
export function PhotoScoreboardEditor({match,players,onApply,onClose}:Props){
  const [board,setBoard]=useState<PhotoBoard>(()=>({...emptyBoard(),homeLabel:match.homeTeamName,awayLabel:match.awayTeamName}));
  const [tab,setTab]=useState<BoardRound|'Adjustments'>('Singles');
  const [expanded,setExpanded]=useState<number|null>(null);
  const [photos,setPhotos]=useState<string[]>([]);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [verified,setVerified]=useState(false);
  const [manual,setManual]=useState(false);
  const result=useMemo(()=>compilePhotoBoard(board,match,players),[board,match,players]);
  const storageKey='cctc-photo-scoreboard-v1:'+match.id;
  function change(update:Partial<PhotoBoard>){setBoard(b=>({...b,...update}));setVerified(false);}
  function patch(i:number,update:Partial<BoardRow>){setBoard(b=>({...b,rows:b.rows.map((r,j)=>j===i?{...r,...update}:r)}));setVerified(false);}
  function add(round:BoardRound,kind:BoardKind){
    const row=emptyRow(round);const count=round==='Singles'?1:2;
    const next={...row,kind,homeNames:kind==='played'?Array(count).fill(''):[],awayNames:kind==='played'?Array(count).fill(''):[],homeIds:kind==='played'?Array(count).fill(''):[],awayIds:kind==='played'?Array(count).fill(''):[]};
    setExpanded(board.rows.length);setBoard(b=>({...b,rows:[...b.rows,next]}));setVerified(false);
  }
  function remove(i:number){setBoard(b=>({...b,rows:b.rows.filter((_,j)=>i!==j)}));setExpanded(null);setVerified(false);}
  async function choose(files:FileList|null){
    if(!files?.length||busy)return;
    if(files.length>3){setMessage('Choose up to three photos. One full-board photo is preferred.');return;}
    setBusy(true);setMessage('');setVerified(false);
    try{setPhotos(await Promise.all(Array.from(files).map(photoData)));}catch(e){setMessage(e instanceof Error?e.message:'Cannot open these photos.');}finally{setBusy(false);}
  }
  async function extract(){
    if(!photos.length||busy)return;
    if(board.rows.length&&!window.confirm('Replace the current scoreboard draft with this photo transcription?'))return;
    setBusy(true);setMessage('');setVerified(false);
    try{
      const response=await fetch('/api/commissioner/scoreboard-photo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({matchId:match.id,images:photos})});
      const payload=await response.json();
      if(!response.ok)throw new Error(payload.message||'Recognition unavailable.');
      setBoard(matchPhotoNames(parsePhotoBoard(payload.board),match,players));setTab('Singles');setExpanded(null);setManual(true);
      setMessage('Photo read. Verify the team columns, every row, and final scores before applying.');
    }catch(e){setMessage(e instanceof Error?e.message:'Photo recognition failed.');}finally{setBusy(false);}
  }
  function slots(i:number,side:'home'|'away',count:number){
    const row=board.rows[i];
    const raw=side==='home'?row.homeNames:row.awayNames, ids=side==='home'?row.homeIds:row.awayIds;
    const nextRaw=Array.from({length:count},(_,j)=>raw[j]||''),nextIds=Array.from({length:count},(_,j)=>ids[j]||'');
    patch(i,side==='home'?{homeNames:nextRaw,homeIds:nextIds}:{awayNames:nextRaw,awayIds:nextIds});
  }
  function playerPick(i:number,side:'home'|'away',j:number,id:string){
    const row=board.rows[i];const current=side==='home'?row.homeIds:row.awayIds;
    const next=[...current];next[j]=id;
    patch(i,side==='home'?{homeIds:next}:{awayIds:next});
  }
  function saveLocal(){try{sessionStorage.setItem(storageKey,JSON.stringify(board));setMessage('Draft saved in this browser tab, not published.');}catch{setMessage('Browser draft storage is unavailable.');}}
  function restoreLocal(){
    try{
      const raw=sessionStorage.getItem(storageKey);if(!raw){setMessage('No saved browser draft for this match.');return;}
      const saved=JSON.parse(raw);const parsed=parsePhotoBoard(saved);
      parsed.rows=parsed.rows.map((r,i)=>({...r,homeIds:r.homeNames.map((_,j)=>typeof saved.rows[i]?.homeIds?.[j]==='string'?saved.rows[i].homeIds[j]:''),awayIds:r.awayNames.map((_,j)=>typeof saved.rows[i]?.awayIds?.[j]==='string'?saved.rows[i].awayIds[j]:'')}));
      setBoard(parsed);setVerified(false);setManual(true);setMessage('Browser draft restored. Review before applying.');setExpanded(null);
    }catch{setMessage('Could not restore the browser draft.');}
  }
  const candidate=(id:string)=>players.find(p=>p.id===id)?.name;
  const display=(r:BoardRow,side:'home'|'away')=>{
    const ids=side==='home'?r.homeIds:r.awayIds,names=side==='home'?r.homeNames:r.awayNames;
    return ids.length?ids.map((id,j)=>candidate(id)||names[j]||'Choose player').join(' / '):'—';
  };
  const rowIncomplete=(r:BoardRow)=>r.kind==='unknown'||r.winner==='Unknown'||(r.kind==='played'&&(!r.homeIds.length||!r.awayIds.length||[...r.homeIds,...r.awayIds].some(id=>!id)))||(r.kind==='women'&&(!(r.winner==='Home'?r.homeIds:r.awayIds).length||(r.winner==='Home'?r.homeIds:r.awayIds).some(id=>!id)));
  const renderPlayers=(r:BoardRow,i:number,side:'home'|'away')=>{
    const team=side==='home'?match.homeTeamId:match.awayTeamId;
    const name=side==='home'?match.homeTeamName:match.awayTeamName;
    const ids=side==='home'?r.homeIds:r.awayIds,raw=side==='home'?r.homeNames:r.awayNames;
    const roster=players.filter(p=>p.teamId===team).sort((a,b)=>a.name.localeCompare(b.name));
    return <div className={styles.teamEdit}>
      <label>{name} player slots<select value={ids.length} onChange={e=>slots(i,side,Number(e.target.value))}><option value={0}>No player</option><option value={1}>1 player</option><option value={2}>2 players</option><option value={3}>3 players (review only)</option></select></label>
      {ids.map((id,j)=><label key={j}>Player {j+1}{raw[j]?<small>Board: {raw[j]}</small>:null}<select value={id} onChange={e=>playerPick(i,side,j,e.target.value)}>
        <option value="">Choose player</option>
        <optgroup label="Locked roster">{roster.filter(p=>!p.outsideLockedRoster).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>
        <optgroup label="Team players — not locked">{roster.filter(p=>p.outsideLockedRoster).map(p=><option key={p.id} value={p.id}>{p.name} (not locked)</option>)}</optgroup>
      </select></label>)}
    </div>;
  };
  const visible=board.rows.map((row,index)=>({row,index})).filter(({row})=>tab==='Adjustments'?row.kind!=='played'&&row.kind!=='unknown':row.round===tab);
  return <section className={styles.panel} aria-label="Scoreboard workspace">
    <header><div><small>COMMISSIONER · PHOTO SCOREBOARD</small><h3>Enter match results</h3></div><button type="button" disabled={busy} onClick={onClose}>Close workspace</button></header>
    <div className={styles.score}><div><span>{match.awayTeamName}</span><strong>{result.awayScore}</strong></div><b>–</b><div><span>{match.homeTeamName}</span><strong>{result.homeScore}</strong></div></div>
    <p>Take one photo of the entire scoreboard. Add close-ups only if needed. Photos are sent to the recognition service when you select Read scoreboard; nothing is published.</p>
    <div className={styles.upload}><label className={styles.file}>Choose scoreboard photo(s)<input type="file" accept="image/*" multiple disabled={busy} onChange={e=>void choose(e.target.files)}/></label>
      <button className={styles.primary} type="button" disabled={busy||!photos.length} onClick={()=>void extract()}>{busy?'Working…':'Read scoreboard'}</button>
      <button type="button" disabled={busy} onClick={()=>setManual(true)}>Enter manually</button></div>
    {photos.length?<details><summary>{photos.length} selected photo(s) — view evidence</summary><div className={styles.photos}>{photos.map((src,i)=><a key={i} href={src} target="_blank" rel="noreferrer"><img src={src} alt={'Scoreboard photo '+(i+1)} /></a>)}</div></details>:null}
    {message?<p role="status" className={styles.message}>{message}</p>:null}
    {manual||board.rows.length>0?<fieldset disabled={busy} className={styles.fields}>
      <div className={styles.reported}><label>{match.awayTeamName} · written final<input inputMode="decimal" value={board.awayFinal} onChange={e=>change({awayFinal:e.target.value})}/><small>Board label: {board.awayLabel||'Unreadable — verify'}</small></label><label>{match.homeTeamName} · written final<input inputMode="decimal" value={board.homeFinal} onChange={e=>change({homeFinal:e.target.value})}/><small>Board label: {board.homeLabel||'Unreadable — verify'}</small></label></div>
      {board.warnings.length?<details open><summary>Photo reading notes ({board.warnings.length})</summary><ul>{board.warnings.map((w,i)=><li key={i}>{w}</li>)}</ul></details>:null}
      <div className={styles.tabs} role="group" aria-label="Scoreboard section">{(['Singles','Doubles','Adjustments'] as const).map(t=><button type="button" key={t} aria-pressed={tab===t} className={tab===t?styles.selected:''} onClick={()=>{setTab(t);setExpanded(null);}}>{t}</button>)}</div>
      {tab!=='Adjustments'?<div className={styles.subtotal}>{match.awayTeamName} {result.totals[tab].Away} – {result.totals[tab].Home} {match.homeTeamName}</div>:null}
      <div className={styles.columns}><span>{match.awayTeamName}</span><span>Result</span><span>{match.homeTeamName}</span></div>
      {visible.map(({row:r,index:i})=><article className={rowIncomplete(r)?styles.warningRow:styles.row} key={i}>
        <button type="button" className={styles.rowButton} aria-expanded={expanded===i} onClick={()=>setExpanded(expanded===i?null:i)}>
          <span>{display(r,'away')}</span><span><b>{r.kind==='played'?(r.round==='Doubles'&&r.awayStrokes&&r.homeStrokes?r.awayStrokes+'–'+r.homeStrokes:r.result||r.winner):r.kind==='unknown'?'Review':(r.winner==='Away'?match.awayTeamName:r.winner==='Home'?match.homeTeamName:'?')+' +'+(r.points||'?')}</b><small>{r.hole?'H'+r.hole+' · ':''}{rowIncomplete(r)?'Review':categories[r.kind]} · Edit</small></span><span>{display(r,'home')}</span>
        </button>
        {expanded===i?<div className={styles.rowEdit}>
          <div className={styles.two}><label>Round<select value={r.round} onChange={e=>patch(i,{round:e.target.value as BoardRound})}><option>Singles</option><option>Doubles</option></select></label><label>Scoring type<select value={r.kind} onChange={e=>patch(i,{kind:e.target.value as BoardKind})}>{Object.entries(categories).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label></div>
          {r.kind==='played'||r.kind==='women'||r.kind==='unknown'?<div className={styles.two}>{renderPlayers(r,i,'away')}{renderPlayers(r,i,'home')}</div>:null}
          <div className={styles.two}><label>{r.kind==='played'?'Winner / outcome':'Points awarded to'}<select value={r.winner} onChange={e=>patch(i,{winner:e.target.value as BoardWinner})}><option value="Unknown">Choose outcome</option><option value="Away">{match.awayTeamName}</option><option value="Home">{match.homeTeamName}</option>{r.kind==='played'?<option value="Tie">Tie</option>:null}</select></label><label>Starting hole<input value={r.hole} onChange={e=>patch(i,{hole:e.target.value})}/></label></div>
          {r.kind==='played'?<><label>Match result / playoff note<input value={r.result} placeholder="5–4, playoff, etc." onChange={e=>patch(i,{result:e.target.value})}/></label>{r.round==='Doubles'?<div className={styles.two}><label>{match.awayTeamName} strokes<input inputMode="numeric" value={r.awayStrokes} onChange={e=>patch(i,{awayStrokes:e.target.value})}/></label><label>{match.homeTeamName} strokes<input inputMode="numeric" value={r.homeStrokes} onChange={e=>patch(i,{homeStrokes:e.target.value})}/></label></div>:null}</>:<div className={styles.two}><label>Points<input inputMode="decimal" value={r.points} onChange={e=>patch(i,{points:e.target.value})}/></label><label>Explanation<input value={r.note} onChange={e=>patch(i,{note:e.target.value})}/></label></div>}
          <button type="button" onClick={()=>remove(i)}>Remove row</button>
        </div>:null}
      </article>)}
      <div className={styles.upload}>{tab==='Adjustments'?<><button type="button" onClick={()=>add('Singles','penalty')}>+ Singles adjustment</button><button type="button" onClick={()=>add('Doubles','penalty')}>+ Doubles adjustment</button></>:<><button type="button" onClick={()=>add(tab,'played')}>+ Matchup</button><button type="button" onClick={()=>add(tab,'women')}>+ Unopposed women</button></>}</div>
      <details open={result.errors.length>0}><summary>{result.errors.length?result.errors.length+' review item(s)':'Score reconciled'}</summary>{result.errors.length?<ul>{result.errors.map((e,i)=><li key={i}>{e}</li>)}</ul>:<p>Both round totals and the written final agree.</p>}</details>
      <label className={styles.verify}><input type="checkbox" checked={verified} onChange={e=>setVerified(e.target.checked)}/>I verified both team columns, all identities (including outside-roster players), round results and all awarded points against the source.</label>
      <div className={styles.upload}><button type="button" onClick={saveLocal}>Save browser draft</button><button type="button" onClick={restoreLocal}>Restore draft</button><button className={styles.primary} type="button" disabled={!verified||result.errors.length>0} onClick={()=>onApply(result)}>Apply to match review</button></div>
    </fieldset>:<button type="button" disabled={busy} onClick={restoreLocal}>Restore browser draft</button>}
    <small>Applying prepares the existing match review. It does not publish results, modify locked rosters or update CI.</small>
  </section>;
}
