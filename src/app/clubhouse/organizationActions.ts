'use server';
import {revalidatePath} from 'next/cache';
import {redirect} from 'next/navigation';
import {createClient} from '@/lib/supabase/server';
import {getOwnClubhouseContext} from '@/lib/clubhouse';
import {organizationEnabled} from '@/services/clubhouse/OrganizationStore';

const read=(f:FormData,k:string)=>String(f.get(k)??'').trim();
export async function updateClubhouseOrganization(form:FormData){
  const client=await createClient();
  const context=await getOwnClubhouseContext(client);
  if(!context)redirect('/account');
  const back='/clubhouse';
  if(!organizationEnabled(context.teamId))redirect(back+'?error=Team%20updates%20are%20unavailable.');
  const operation=read(form,'operation');
  const id=read(form,'id');
  let payload:Record<string,unknown>;
  if(operation==='announce')payload={title:read(form,'title'),body:read(form,'body')};
  else if(operation==='poll')payload={question:read(form,'question'),options:Array.from({length:6},(_,i)=>read(form,'option'+(i+1))).filter(Boolean),anonymous:read(form,'visibility')==='anonymous',closeDate:read(form,'closeDate')};
  else if(operation==='vote')payload={id,choice:Number(read(form,'choice'))};
  else if(['pin','unpin','archive','close'].includes(operation))payload={id};
  else redirect(back+'?error=Invalid%20team%20update.');
  if(operation!=='vote'&&!context.isCaptain&&!context.isCommissioner)redirect(back+'?error=Captain%20access%20required.');
  if(operation==='poll'&&!['anonymous','named'].includes(read(form,'visibility')))redirect(back+'?error=Choose%20ballot%20visibility.');
  const {error}=await (client as any).rpc('mutate_clubhouse_organization',{sid:context.seasonId,tid:context.teamId,operation,payload});
  if(error){
    const message=error.code==='42501'?'You do not have access to this update.':error.code==='22023'?'Check the required fields, options and voting deadline. The poll may be closed.':'Team update could not be saved. Please try again.';
    redirect(back+'?error='+encodeURIComponent(message)+'#team-updates');
  }
  revalidatePath(back);
  revalidatePath('/teams/[id]','page');
  revalidatePath('/');
  revalidatePath('/office/clubhouses');
  redirect(back+'?notice='+encodeURIComponent(operation==='vote'?'Vote saved.':'Team update saved.')+'#team-updates');
}
