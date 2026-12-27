'use server';
import {requireStoryCommissioner} from '@/services/stories/StoryEditorAccess';
import {importDraft,type Draft,type Snapshot} from '@/services/preview-desk/PreviewDesk';
import facts from '@/services/preview-desk/referenceSnapshot.json';

function stagingOnly(){
 if(process.env.VERCEL_ENV!=='preview'||!process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('smnhoxujttckdvjsrhsz.supabase.co'))throw new Error('Preview Desk writes are limited to the staging database.');
}
export async function saveDraftVersion(draft:Draft){
 try{
  stagingOnly();
  const {supabase}=await requireStoryCommissioner();
  if(draft.round!==4&&draft.round!==5)throw new Error('Invalid round.');
  const verified=importDraft(draft,facts as Snapshot,draft.round,{allowLocalPhotos:false});
  const {data,error}=await supabase.from('launch_preview_desk_versions').insert({season:'2026–27',round:verified.round,draft:verified}).select('id,created_at,draft').single();
  if(error||!data)throw new Error('Could not save this staging draft.');
  return {ok:true,message:'New staging draft version saved. Nothing was published.',revision:{id:data.id,createdAt:data.created_at,draft:importDraft(data.draft,facts as Snapshot,verified.round,{allowLocalPhotos:false})}};
 }catch(e){return {ok:false,message:e instanceof Error?e.message:'Staging save failed.'};}
}
