'use client';

import {useEffect, useRef, useState} from 'react';
import styles from './rewind.module.css';

export function CountUp({value, decimals=0, suffix=''}: {value:number; decimals?:number; suffix?:string}) {
  const ref=useRef<HTMLSpanElement>(null);
  const [display,setDisplay]=useState(value);
  useEffect(()=>{
    const node=ref.current;
    if(!node || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame=0;
    const observer=new IntersectionObserver(entries=>{
      if(!entries.some(entry=>entry.isIntersecting)) return;
      observer.disconnect();
      let start:number|undefined;
      const animate=(time:number)=>{
        start ??= time;
        const t=Math.min(1,(time-start)/1050);
        setDisplay(value*(1-Math.pow(1-t,3)));
        if(t<1) frame=requestAnimationFrame(animate);
      };
      frame=requestAnimationFrame(animate);
    },{threshold:.25});
    observer.observe(node);
    return ()=>{observer.disconnect();cancelAnimationFrame(frame);};
  },[value]);
  const format=(v:number)=>v.toLocaleString('en-US',{minimumFractionDigits:decimals,maximumFractionDigits:decimals});
  return <span ref={ref} className={styles.counter}><span className={styles.srOnly}>{format(value)}{suffix}</span><span aria-hidden="true" className={styles.counterDigits}>{format(display)}{suffix&&<span className={styles.suffix}>{suffix}</span>}</span></span>;
}

export function RewindMotion() {
  const marker=useRef<HTMLSpanElement>(null);
  useEffect(()=>{
    const root=marker.current?.closest('main');
    if(!root) return;
    const chapters=Array.from(root.querySelectorAll<HTMLElement>('section[data-rewind-chapter]'));
    const progress=root.querySelector<HTMLElement>('[data-rewind-progress]');
    const current=root.querySelector<HTMLElement>('[data-rewind-current]');
    const links=Array.from(root.querySelectorAll<HTMLAnchorElement>('[data-rewind-link]'));
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame=0;
    let active='';
    function update(){
      frame=0;
      const max=Math.max(1,document.documentElement.scrollHeight-window.innerHeight);
      const fraction=Math.max(0,Math.min(1,window.scrollY/max));
      progress?.style.setProperty('--progress',String(fraction));
      const target=[...chapters].reverse().find(chapter=>chapter.getBoundingClientRect().top<=window.innerHeight*.48)??chapters[0];
      if(target && target.id!==active){
        active=target.id;
        const index=chapters.indexOf(target)+1;
        const label=links.find(link=>link.dataset.rewindLink===target.id)?.textContent;
        if(current) current.textContent=String(index).padStart(2,'0')+' / '+String(chapters.length).padStart(2,'0')+' · '+(label??'First half');
        links.forEach(link=>{if(link.dataset.rewindLink===target.id)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');});
        root?.style.setProperty('--active-color',getComputedStyle(target).getPropertyValue('--chapter-bg').trim());
      }
    }
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
    let observer:IntersectionObserver|undefined;
    if('IntersectionObserver' in window && !reduced.matches){
      observer=new IntersectionObserver(entries=>{
        for(const entry of entries) if(entry.isIntersecting){
          entry.target.setAttribute('data-entered','true');
          observer?.unobserve(entry.target);
        }
      },{rootMargin:'0px 0px -12% 0px'});
      root.querySelectorAll<HTMLElement>('[data-rewind-reveal]').forEach(element=>observer?.observe(element));
    }
    root.setAttribute('data-motion-ready','true');
    update();
    window.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',schedule);
    return ()=>{observer?.disconnect();cancelAnimationFrame(frame);window.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule);root.removeAttribute('data-motion-ready');};
  },[]);
  return <span ref={marker} hidden aria-hidden="true"/>;
}

export function ShareRewind() {
  const [message,setMessage]=useState('');
  function download(){
    const canvas=document.createElement('canvas');
    canvas.width=1080;canvas.height=1350;
    const ctx=canvas.getContext('2d');
    if(!ctx){setMessage('Image export is unavailable in this browser.');return;}
    ctx.fillStyle='#101820';ctx.fillRect(0,0,1080,1350);
    ctx.strokeStyle='#C8F35C';ctx.lineWidth=3;ctx.globalAlpha=.36;
    for(let i=0;i<13;i++){ctx.beginPath();ctx.ellipse(1080,720,180+i*48,260+i*48,-.42,0,Math.PI*2);ctx.stroke();}
    ctx.globalAlpha=1;ctx.fillStyle='#C8F35C';ctx.font='bold 34px Arial';ctx.fillText('CCTEAMCLASH / 2026–27',70,105);
    ctx.fillStyle='#FFF6E3';ctx.font='900 138px Arial';ctx.fillText('CLASH',62,280);ctx.fillText('REWIND.',62,410);
    ctx.font='bold 34px Arial';ctx.fillText('THE FIRST HALF',70,480);
    const rows=[['202','PLAYERS'],['287','RECORDED CONTESTS'],['11','TEAM MATCHES']];
    rows.forEach(([number,label],i)=>{
      const y=640+i*165;ctx.fillStyle='#C8F35C';ctx.font='900 92px Arial';ctx.fillText(number,70,y);
      ctx.fillStyle='#FFF6E3';ctx.font='bold 30px Arial';ctx.fillText(label,350,y-8);
    });
    ctx.fillStyle='#C8F35C';ctx.font='bold 32px Arial';ctx.fillText('FUN. FELLOWSHIP. DISC GOLF.',70,1220);
    ctx.fillStyle='#FFF6E3';ctx.font='25px Arial';ctx.fillText('CCTEAMCLASH.COM • DEC 14, 2026 SNAPSHOT',70,1280);
    canvas.toBlob(blob=>{
      if(!blob){setMessage('Image export was unsuccessful.');return;}
      const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='clash-rewind-first-half.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);setMessage('Share card prepared.');
    },'image/png');
  }
  return <div className={styles.share}><button type="button" className={styles.cta} onClick={download}>Download first-half share card ↓</button><span role="status">{message}</span></div>;
}

type Achievement = {name:string;team:string;value:string;description:string;bg:string;fg:string;slug:string};

export function AchievementShare({name,team,value,description,bg,fg,slug}:Achievement){
 const [message,setMessage]=useState('');
 function download(){
  const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1350;
  const ctx=canvas.getContext('2d');if(!ctx){setMessage('Image export is unavailable.');return;}
  ctx.fillStyle=bg;ctx.fillRect(0,0,1080,1350);
  ctx.strokeStyle=fg;ctx.globalAlpha=.2;ctx.lineWidth=4;
  for(let i=0;i<14;i++){ctx.beginPath();ctx.ellipse(1050,760,100+i*50,160+i*52,-.4,0,Math.PI*2);ctx.stroke();}
  ctx.globalAlpha=1;ctx.fillStyle=fg;
  ctx.font='bold 31px Arial';ctx.fillText('CCTEAMCLASH / FIRST HALF',70,105,940);
  ctx.font='900 84px Arial';ctx.fillText('CLASH REWIND.',64,225,950);
  ctx.font='bold 34px Arial';ctx.fillText(description.toUpperCase(),70,340,940);
  ctx.font='900 216px Arial';ctx.fillText(value,56,670,960);
  ctx.fillRect(70,735,940,4);
  ctx.font='900 90px Arial';ctx.fillText(name,65,880,950);
  ctx.font='bold 48px Arial';ctx.fillText(team,70,965,940);
  ctx.font='bold 32px Arial';ctx.fillText('FUN. FELLOWSHIP. DISC GOLF.',70,1220,940);
  ctx.font='25px Arial';ctx.fillText('2026–27 · CCTEAMCLASH.COM',70,1280,940);
  canvas.toBlob(blob=>{if(!blob){setMessage('Image export failed.');return;}const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='clash-rewind-'+slug+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);setMessage('Share card prepared.');},'image/png');
 }
 return <div className={styles.awardShare}><button type="button" onClick={download} aria-label={'Download achievement card for '+name}>Share card ↓</button><span role="status">{message}</span></div>;
}
