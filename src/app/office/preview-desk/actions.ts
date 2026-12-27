'use server';
import {requireStoryCommissioner} from '@/services/stories/StoryEditorAccess';
import {importDraft,type Draft} from '@/services/preview-desk/PreviewDesk';
import {loadPreviewDeskFacts} from '@/services/preview-desk/loadPreviewDeskFacts';
import {isDeskEnvironment} from '@/services/preview-desk/DeskEnvironment';
export async function saveDraftVersion(draft:Draft){
 try{
  if(!isDeskEnvironment())throw new Error('The Preview Desk database is not configured for this deployment.');
  const {supabase}=await requireStoryCommissioner();
  const facts=await loadPreviewDeskFacts(supabase);
  if(draft.seasonId!==facts.seasonId)throw new Error('The active season changed. Export your draft and reload the desk.');
  // Preserve the author's written copy and saved CI; validate the current fixture and membership.
  const validated=importDraft(draft,facts,draft.round,{allowLocalPhotos:false});
  const savedCI=(value:unknown)=>{if(typeof value!=='string'||!/^([0-9]{1,4})?$/.test(value))throw new Error('Invalid saved CI. Reload the verified player data.');return value;};
  const verified={...validated,chapters:validated.chapters.map((c,i)=>({...c,players:c.players.map((g,side)=>g.map((p,j)=>({...p,ci:savedCI(draft.chapters[i].players[side][j].ci)})) ) as typeof c.players}))};
  const db=supabase as any;
  const host=new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).origin;
  for(const photo of Object.values(verified.photos)){
   if(!photo||!photo.src.startsWith('https://'))continue;
   if(!photo.assetId)throw new Error('Choose the photo again to attach its media asset.');
   const {data,error}=await db.from('media_assets').select('bucket,storage_path').eq('id',photo.assetId).maybeSingle();
   if(error||!data||data.bucket!=='league-media'||photo.src!==host+'/storage/v1/object/public/'+data.bucket+'/'+data.storage_path)throw new Error('The selected photo is not a valid story asset in this environment.');
  }
  if(JSON.stringify(verified).length>200000)throw new Error('Draft too large. Shorten editorial copy.');
  const {data,error}=await db.from('launch_preview_desk_draft_versions').insert({season_id:facts.seasonId,round:verified.round,draft:verified}).select('id,created_at,draft').single();
  if(error||!data)throw new Error('Could not save this draft version. Export a copy before leaving.');
  return {ok:true,message:'Draft version saved. Nothing was published.',revision:{id:data.id as string,createdAt:data.created_at as string,draft:importDraft(data.draft,facts,verified.round,{allowLocalPhotos:false,restoreSaved:true})}};
 }catch(e){return {ok:false,message:e instanceof Error?e.message:'Draft save failed.'};}
}
