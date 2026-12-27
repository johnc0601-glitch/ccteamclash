import Link from 'next/link';
import {notFound} from 'next/navigation';
import {readStandalonePotluck} from '@/services/matches/StandalonePotluckStore';
import {StandalonePotluckGame} from './StandalonePotluckGame';
export const dynamic='force-dynamic';
export const metadata={title:'Team Potluck',robots:{index:false,follow:false}};
export default async function PotluckPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 let data:Awaited<ReturnType<typeof readStandalonePotluck>>;
 try{data=await readStandalonePotluck(id);}
 catch{return <main><h1>Team Potluck</h1><p role="alert">The inventory is temporarily unavailable. Please try again.</p><Link href={'/matches/'+encodeURIComponent(id)}>Back to Matchday</Link></main>;}
 if(!data)notFound();
 return <StandalonePotluckGame matchId={id} data={data}/>;
}
