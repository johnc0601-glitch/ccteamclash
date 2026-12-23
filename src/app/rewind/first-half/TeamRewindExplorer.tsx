'use client';

import {useRef, useState} from 'react';
import Image from 'next/image';
import type {CSSProperties} from 'react';
import {TeamRewindProfile} from './TeamRewindProfile';
import type {TeamRewindSnapshot} from './teamRewindSnapshot';
import styles from './teamRewind.module.css';

export function TeamRewindExplorer({profiles}: {profiles: ReadonlyArray<TeamRewindSnapshot>}) {
  const [selected, setSelected] = useState(0);
  const chooser = useRef<HTMLDivElement>(null);
  function moveTo(index: number) {
    setSelected(index);
    const nextButton = chooser.current?.querySelector<HTMLButtonElement>('[data-team-index="' + index + '"]');
    nextButton?.focus({preventScroll:true});
    chooser.current?.scrollIntoView({block:'start',behavior:'instant'});
  }
  return <div className={styles.explorer}>
    <p className={styles.explorerIntro}>Select a team to explore its first-half story.</p>
    <div className={styles.chooser} ref={chooser} role="group" aria-label="Choose a team">
      {profiles.map((p,i) => <button type="button" key={p.slug} data-team-index={i}
        aria-pressed={selected === i} aria-controls={'rewind-team-' + p.slug}
        onClick={() => setSelected(i)}
        style={{'--picker-accent':p.primaryColor} as CSSProperties}>
        <Image src={p.logo} alt="" width={40} height={40} unoptimized/>
        <span>{p.name}</span>
      </button>)}
    </div>
    {profiles.map((p,i) => <div key={p.slug} id={'rewind-team-' + p.slug} hidden={selected !== i}>
      <TeamRewindProfile profile={p}/>
    </div>)}
    <div className={styles.pager} aria-label="Browse team profiles">
      <button type="button" onClick={()=>moveTo((selected+profiles.length-1)%profiles.length)}>← Previous team</button>
      <span>{selected+1} of {profiles.length}</span>
      <button type="button" onClick={()=>moveTo((selected+1)%profiles.length)}>Next team →</button>
    </div>
  </div>;
}
