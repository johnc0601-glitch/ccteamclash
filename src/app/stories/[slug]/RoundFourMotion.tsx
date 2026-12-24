'use client';

import {useEffect, useRef} from 'react';

export function RoundFourMotion(){
  const marker=useRef<HTMLSpanElement>(null);
  useEffect(()=>{
    const root=marker.current?.closest('main');
    if(!root) return;
    const chapters=Array.from(root.querySelectorAll<HTMLElement>('[data-r4-chapter]'));
    const nav=root.querySelector<HTMLElement>('[data-r4-nav]');
    const current=root.querySelector<HTMLElement>('[data-r4-current]');
    const progress=root.querySelector<HTMLElement>('[data-r4-progress]');
    const links=Array.from(root.querySelectorAll<HTMLAnchorElement>('[data-r4-link]'));
    if(!chapters.length||!nav) return;
    let frame=0, active='';
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    const siteHeader=document.querySelector<HTMLElement>('.site-header');
    function measure(){
      if(!root||!nav) return;
      const position=siteHeader ? getComputedStyle(siteHeader).position : '';
      const top=siteHeader&&(position==='sticky'||position==='fixed') ? siteHeader.getBoundingClientRect().height:0;
      root.style.setProperty('--r4-sticky-top',top+'px');
      root.style.setProperty('--r4-nav-height',nav.getBoundingClientRect().height+'px');
    }
    function update(){
      frame=0;
      const y=Math.max(window.innerHeight*.40,nav!.getBoundingClientRect().bottom+25);
      let index=0;
      for(let n=chapters.length-1;n>=0;n--){if(chapters[n].getBoundingClientRect().top<=y){index=n;break;}}
      const chapter=chapters[index];
      if(chapter.id!==active){
        active=chapter.id;
        if(current) current.textContent=(index+1)+' / '+chapters.length+' · '+(chapter.dataset.r4Name??'Round 4');
        for(const link of links){
          if(link.dataset.r4Link===active)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');
        }
      }
      const first=chapters[0].getBoundingClientRect();
      const last=chapters[chapters.length-1].getBoundingClientRect();
      const span=Math.max(1,last.bottom-first.top);
      const fraction=Math.max(0,Math.min(1,(y-first.top)/span));
      progress?.style.setProperty('--r4-progress',String(fraction));
    }
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
    const resize=()=>{measure();schedule();};
    const resizeObserver=typeof ResizeObserver!=='undefined'?new ResizeObserver(resize):undefined;
    if(siteHeader)resizeObserver?.observe(siteHeader);
    resizeObserver?.observe(nav);
    let observer: IntersectionObserver|undefined;
    if('IntersectionObserver' in window && !reduced.matches){
      observer=new IntersectionObserver(entries=>{
        for(const entry of entries)if(entry.isIntersecting){
          entry.target.setAttribute('data-r4-entered','true');
          observer?.unobserve(entry.target);
        }
      },{rootMargin:'0px 0px -9% 0px',threshold:0.04});
      root.querySelectorAll<HTMLElement>('[data-r4-reveal]').forEach(el=>observer?.observe(el));
    }
    measure();update();
    window.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',resize);
    return ()=>{cancelAnimationFrame(frame);resizeObserver?.disconnect();observer?.disconnect();window.removeEventListener('scroll',schedule);window.removeEventListener('resize',resize);};
  },[]);
  return <span ref={marker} hidden aria-hidden="true"/>;
}
