import type {Metadata} from 'next';
import {getPublicDirectoryData} from '@/services/public/PublicDirectoryDataService';
import {requireStoryCommissioner,StoryAccessError} from '@/services/stories/StoryEditorAccess';
import {redirect} from 'next/navigation';
import {accountReturnSignInHref} from '@/domain/auth/AccountReturnPath';
import {PreviewDeskEditor} from '@/services/preview-desk/PreviewDeskEditor';
import {availableRounds,importDraft,type Draft} from '@/services/preview-desk/PreviewDesk';
import {loadPreviewDeskFacts} from '@/services/preview-desk/loadPreviewDeskFacts';
import {isDeskEnvironment} from '@/services/preview-desk/DeskEnvironment';
import {saveDraftVersion} from './actions';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Preview Desk | Commissioner Office',robots:{index:false,follow:false}};
export default async function Page(){
 const access=await requireStoryCommissioner().catch(error=>{
  if(error instanceof StoryAccessError)redirect(accountReturnSignInHref(error.status===401?'/office/preview-desk':undefined,error.status===401?'Commissioner sign-in required.':'Approved commissioner access is required.'));
  throw error;
 });
 const {supabase}=access;
 if(!isDeskEnvironment())return <p role="alert">The Preview Desk database is not configured for this deployment.</p>;
 let facts:Awaited<ReturnType<typeof loadPreviewDeskFacts>>;
 try{facts=await loadPreviewDeskFacts(supabase);}catch(error){console.error('Preview Desk data unavailable',error instanceof Error?error.message:'Database read failed');return <section><h1>Preview Desk</h1><p role="alert">Current league data could not be loaded. Reload the page before editing; no stale or sample data will be substituted.</p></section>;}
 if(!availableRounds(facts).length)return <section><h1>Preview Desk</h1><p>Publish the season schedule to create editable round editions.</p></section>;
 const [directory,versions]=await Promise.all([getPublicDirectoryData().catch(()=>null),(supabase as any).from('launch_preview_desk_draft_versions').select('id,created_at,draft,round').eq('season_id',facts.seasonId).order('created_at',{ascending:false}).limit(100)]);
 const revisions:{id:string;createdAt:string;draft:Draft}[]=[];let incompatible=0;
 for(const row of versions.data??[]){try{revisions.push({id:row.id,createdAt:row.created_at,draft:importDraft(row.draft,facts,row.round,{allowLocalPhotos:false,restoreSaved:true})});}catch{incompatible++;}}
 return <>{versions.error&&<p role="alert">Saved versions could not be loaded. Export drafts as a backup.</p>}{incompatible>0&&<p role="alert">{incompatible} older saved version(s) no longer match the current schedule. They remain in the database for manual recovery; no draft was deleted.</p>}<PreviewDeskEditor facts={facts} directory={directory} revisions={revisions} save={saveDraftVersion}/></>;
}
