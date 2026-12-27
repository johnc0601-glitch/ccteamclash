import {notFound} from 'next/navigation';
import {getPublicDirectoryData} from '@/services/public/PublicDirectoryDataService';
import {requireStoryCommissioner} from '@/services/stories/StoryEditorAccess';
import {PreviewDeskEditor} from '@/services/preview-desk/PreviewDeskEditor';
import facts from '@/services/preview-desk/referenceSnapshot.json';
import {importDraft,type Snapshot,type Draft} from '@/services/preview-desk/PreviewDesk';
import {saveDraftVersion} from './actions';
export const dynamic='force-dynamic';
export default async function Page(){
 if(process.env.VERCEL_ENV!=='preview'||!process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('smnhoxujttckdvjsrhsz.supabase.co'))notFound();
 const {supabase}=await requireStoryCommissioner();
 const [directory,versions]=await Promise.all([getPublicDirectoryData().catch(()=>null),supabase.from('launch_preview_desk_versions').select('id,created_at,draft,round').eq('season','2026–27').order('created_at',{ascending:false}).limit(50)]);
 const revisions:{id:string;createdAt:string;draft:Draft}[]=[];
 for(const row of versions.data??[]){if(row.round!==4&&row.round!==5)continue;try{revisions.push({id:row.id,createdAt:row.created_at,draft:importDraft(row.draft,facts as Snapshot,row.round,{allowLocalPhotos:false})});}catch{/* Invalid historic revisions cannot replace the reference. */}}
 return <>{versions.error&&<p role="alert">Staging saved versions could not be loaded. Export drafts as a backup.</p>}<PreviewDeskEditor facts={facts as Snapshot} directory={directory} revisions={revisions} save={saveDraftVersion}/></>;
}
