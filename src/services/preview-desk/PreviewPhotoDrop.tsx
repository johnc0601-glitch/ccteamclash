'use client';
/* eslint-disable @next/next/no-img-element -- Photo drop previews use locally selected data URLs or the league media library. */
import {useRef,useState} from 'react';
import {MAX_LOCAL_PHOTO_LENGTH,type PhotoReference} from './PreviewDesk';
import styles from './PreviewDesk.module.css';

const TYPES=new Set(['image/jpeg','image/png','image/webp']);

// Optimize storage only; always preserve the entire photo and its proportions.
async function preparePhoto(file:File):Promise<string>{
 if(!TYPES.has(file.type))throw new Error('Choose a JPG, PNG or WebP photo.');
 if(!file.size||file.size>15_000_000)throw new Error('Choose a photo under 15 MB.');
 const url=URL.createObjectURL(file);
 try{
   const image=new Image();image.src=url;await image.decode();
   const canvas=document.createElement('canvas');
   for(const maxSide of [1800,1400,1050,800]){
     const scale=Math.min(1,maxSide/Math.max(image.naturalWidth,image.naturalHeight));
     canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
     const context=canvas.getContext('2d');if(!context)throw new Error('Photo processing is unavailable.');
     context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);
     for(const quality of [.86,.70,.56]){
       const src=canvas.toDataURL('image/jpeg',quality);
       if(src.length<=MAX_LOCAL_PHOTO_LENGTH)return src;
     }
   }
   throw new Error('This photo is too large. Choose a smaller file.');
 }finally{URL.revokeObjectURL(url);}
}

export function PreviewPhotoDrop({label,photo,onChange,commissioner}:{label:string;photo:PhotoReference|null;onChange:(photo:PhotoReference|null)=>void;commissioner:boolean}){
 const input=useRef<HTMLInputElement>(null);
 const busyRef=useRef(false);
 const [busy,setBusy]=useState(false),[dragging,setDragging]=useState(false),[message,setMessage]=useState('');
 async function choose(file?:File){
   if(!file||busyRef.current)return;
   busyRef.current=true;setBusy(true);setMessage('');
   try{
     const src=await preparePhoto(file);
     if(!commissioner){onChange({src});return;}
     // Office only: reuse the existing authorized story-photo upload on staging.
     const blob=await (await fetch(src)).blob();
     const data=new FormData();data.append('file',blob,file.name.replace(/\.[^.]+$/, '')+'.jpg');
     const response=await fetch('/api/story-images',{method:'POST',body:data});
     const result=await response.json() as {assetId?:string;url?:string;error?:string};
     if(!response.ok||!result.assetId||!result.url)throw new Error(result.error||'Photo could not upload.');
     onChange({src:result.url,assetId:result.assetId});
   }catch(e){setMessage(e instanceof Error?e.message:'Photo could not be loaded.');}
   finally{busyRef.current=false;setBusy(false);if(input.current)input.current.value='';}
 }
 return <div className={styles.photoSlot}>
   <h3>{label}</h3>
   <button type="button" className={styles.photoDrop} data-dragging={dragging||undefined} disabled={busy} aria-label={(photo?'Replace ':'Add ')+label.toLowerCase()} onClick={()=>input.current?.click()} onDragOver={e=>{e.preventDefault();if(!busy)setDragging(true);}} onDragLeave={()=>setDragging(false)} onDrop={e=>{e.preventDefault();setDragging(false);void choose(e.dataTransfer.files[0]);}}>
     {photo?<img src={photo.src} alt={label}/>:<span className={styles.photoEmpty}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.6"/><path d="m3 17 5-5 4 4 3-3 6 6"/></svg><strong>{busy?'Adding photo…':'Drop photo here'}</strong><small>or tap to choose</small></span>}
     {photo&&<span className={styles.photoReplace}>{busy?'Adding photo…':'Replace photo'}</span>}
   </button>
   <input type="file" ref={input} accept="image/jpeg,image/png,image/webp" hidden aria-label={'Choose '+label.toLowerCase()} onChange={e=>void choose(e.target.files?.[0])}/>
   {photo&&<button type="button" className={styles.photoRemove} disabled={busy} onClick={()=>{onChange(null);setMessage('');}}>Remove photo</button>}
   {message&&<p role="alert" className={styles.warning}>{message}</p>}
 </div>;
}
