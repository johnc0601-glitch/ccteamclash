'use client';

import {useEffect, useRef} from 'react';

// Keep native anchor navigation clear of the site header; chapters scroll normally.
export function RoundFourMotion(){
  const marker=useRef<HTMLSpanElement>(null);
  useEffect(()=>{
    const root=marker.current?.closest('main');
    if(!root) return;
    const siteHeader=document.querySelector<HTMLElement>('.site-header');
    function measure(){
      if(!root) return;
      const position=siteHeader ? getComputedStyle(siteHeader).position : '';
      const top=siteHeader&&(position==='sticky'||position==='fixed') ? siteHeader.getBoundingClientRect().height:0;
      root.style.setProperty('--r4-sticky-top',top+'px');
    }
    measure();
    const resizeObserver=typeof ResizeObserver!=='undefined'?new ResizeObserver(measure):undefined;
    if(siteHeader)resizeObserver?.observe(siteHeader);
    window.addEventListener('resize',measure);
    // Align direct links after the header size becomes available.
    const anchor=window.location.hash.slice(1);
    if(anchor){
      const chapter=Array.from(root.querySelectorAll<HTMLElement>('[data-r4-chapter]')).find(el=>el.id===anchor);
      chapter?.scrollIntoView({block:'start',behavior:'auto'});
    }
    return ()=>{resizeObserver?.disconnect();window.removeEventListener('resize',measure);};
  },[]);
  return <span ref={marker} hidden aria-hidden="true"/>;
}
