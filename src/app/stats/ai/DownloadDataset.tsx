'use client';

import {useState} from 'react';
import {downloadDataset} from '@/services/aiStats/StatsDownload';
import styles from './AiStats.module.css';

export function DownloadDataset(){
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  async function download(){
    setBusy(true);setMessage('Checking dataset…');
    try{
      const dataset=await downloadDataset(async path=>{
        const response=await fetch(path,{credentials:'omit',cache:'no-store'});
        if(response.status===429)throw new Error('Shared gateway budget reached. Try again later.');
        if(response.status===409)throw new Error('The dataset changed. Restart the download.');
        if(!response.ok)throw new Error('The statistics gateway is currently unavailable.');
        return response.json();
      },(completed,total)=>setMessage('Retrieved '+completed.toLocaleString()+' of '+total.toLocaleString()+' records.'));
      const url=URL.createObjectURL(new Blob([JSON.stringify(dataset)],{type:'application/json'}));
      const link=document.createElement('a');link.href=url;link.download='ccteamclash-dataset-'+dataset.revision.slice(0,12)+'.json';
      document.body.appendChild(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      setMessage('Complete dataset prepared for download.');
    }catch(error){setMessage(error instanceof Error?error.message:'Download failed.');}
    finally{setBusy(false);}
  }
  return <div><button type="button" className={styles.button} disabled={busy} onClick={download}>{busy?'Preparing dataset…':'Download complete dataset (JSON)'}</button><p role="status">{message}</p></div>;
}
