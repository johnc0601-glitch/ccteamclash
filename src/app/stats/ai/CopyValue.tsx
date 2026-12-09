'use client';

import {useState} from 'react';
import styles from './AiStats.module.css';

export function CopyValue({value,label}:{value:string;label:string}){
  const [message,setMessage]=useState('');
  async function copy(){
    try{await navigator.clipboard.writeText(value);setMessage('Copied');}
    catch{setMessage('Copy unavailable. Select the text manually.');}
  }
  return <div className={styles.copyBlock}>
    <code>{value}</code>
    <button type="button" className={styles.button} onClick={copy}>{label}</button>
    <span className={styles.copyStatus} role="status">{message}</span>
  </div>;
}
