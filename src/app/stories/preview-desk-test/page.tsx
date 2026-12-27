import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {SiteHeader,Footer} from '@/components/SiteHeader';
import {getPublicDirectoryData} from '@/services/public/PublicDirectoryDataService';
import {PreviewDeskEditor} from '@/services/preview-desk/PreviewDeskEditor';
import snapshot from '@/services/preview-desk/referenceSnapshot.json';
import type {Snapshot} from '@/services/preview-desk/PreviewDesk';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Preview Desk · Round 4 and 5 test',robots:{index:false,follow:false}};
export default async function Page(){
 if(process.env.VERCEL_ENV==='production'||(process.env.NODE_ENV==='production'&&process.env.VERCEL_ENV!=='preview'))notFound();
 const directory=await getPublicDirectoryData().catch(()=>null);
 return <><SiteHeader/><PreviewDeskEditor facts={snapshot as Snapshot} directory={directory}/><Footer/></>;
}
