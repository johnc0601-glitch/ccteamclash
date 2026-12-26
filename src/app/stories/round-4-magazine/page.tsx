import type {Metadata} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import {Footer,SiteHeader} from '@/components/SiteHeader';
import {getStoryBySlug} from '@/services/stories/StoryService';
import {getPublicDirectoryData} from '@/services/public/PublicDirectoryDataService';
import {ORIGINAL_URL,parseMagazine} from './magazineData';
import {Magazine} from './Magazine';

export const dynamic='force-dynamic';
// Link-only alternate treatment. The existing story remains the indexed canonical edition.
export const metadata:Metadata={title:'Round 4 Preview — Matchday Magazine | CC Team Clash',description:'Four matchups, three courses, one round of Team Clash disc golf.',robots:{index:false,follow:false},alternates:{canonical:ORIGINAL_URL}};

export default async function Page(){
  const [story,directory]=await Promise.all([getStoryBySlug('2026-27-round-4-preview'),getPublicDirectoryData().catch(()=>null)]);
  if(!story) notFound();
  const edition=parseMagazine(story.body);
  return <><SiteHeader/>{edition?<Magazine edition={edition} directory={directory}/>:<main className="shell page-shell"><h1>Round 4 Preview</h1><p>The magazine layout is temporarily unavailable.</p><Link className="button" href={ORIGINAL_URL}>Read the original preview</Link></main>}<Footer/></>;
}
