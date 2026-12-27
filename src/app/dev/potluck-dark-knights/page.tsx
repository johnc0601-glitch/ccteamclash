import {notFound} from 'next/navigation';
import {PotluckDemo} from './PotluckDemo';

export const dynamic='force-dynamic';
export const metadata={title:'Dark Knights Potluck · Test Preview',robots:{index:false,follow:false}};

export default function DarkKnightsPotluckTest(){
 if(process.env.NODE_ENV==='production'&&process.env.VERCEL_ENV!=='preview')notFound();
 return <PotluckDemo/>;
}
