'use server';

import {randomUUID} from 'node:crypto';
import {buildTeamEmail,type TeamEmailDraft} from '@/domain/captain/TeamEmail';
import {sendCaptainTeamEmailBatch} from '@/lib/email/resend';
import {emailRpc,readTeamEmailContext,teamEmailSendingEnabled} from './store';

const messages:Record<string,string>={
 changed:'The message or team roster changed. Preview it again before sending.',
 denied:'Team email is available only to an approved captain of this team with a verified email.',
 expired:'The preview expired. Preview your message again.',
 duplicate:'This message has already been sent or attempted in the last 24 hours.',
 already_started:'This send was already attempted. Do not retry until its status is verified.',
 send_limit:'Team email is limited to three sends per 24 hours, with ten minutes between attempts.',
 preview_limit:'Too many previews. Please wait a few minutes before trying again.',
 no_recipients:'There are no eligible recipients, or this team exceeds the supported recipient limit.',
};
type Failure={ok:false;message:string;uncertain?:boolean};

export async function previewTeamEmail(draft:TeamEmailDraft):Promise<Failure|{ok:true;requestId:string;subject:string;text:string;recipientCount:number;coveredMembers:number;rosterCount:number;replyTo:string}> {
 try{
  const auth=await readTeamEmailContext(draft?.matchId);
  if(!auth)return {ok:false,message:messages.denied};
  const {actor,ctx}=auth;
  let built:ReturnType<typeof buildTeamEmail>;
  try{built=buildTeamEmail(draft,ctx);}catch(error){return {ok:false,message:error instanceof Error?error.message:'Invalid message.'};}
  const requestId=randomUUID();
  const status=await emailRpc('transition_captain_team_email',{actor,target:draft.matchId,req:requestId,content:built.contentHash,context:ctx.contextHash,operation:'preview'});
  if(status!=='prepared')return {ok:false,message:messages[String(status)]||'Unable to prepare your message.'};
  return {ok:true,requestId,subject:built.subject,text:built.text,recipientCount:ctx.recipients.length,coveredMembers:ctx.coveredMembers,rosterCount:ctx.rosterCount,replyTo:ctx.replyTo};
 }catch{return {ok:false,message:'Team email is temporarily unavailable.'};}
}

export async function confirmTeamEmail(draft:TeamEmailDraft,requestId:string):Promise<Failure|{ok:true;recipientCount:number}> {
 if(!teamEmailSendingEnabled())return {ok:false,message:'Email sending is not enabled in this environment.'};
 if(typeof requestId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(requestId))return {ok:false,message:messages.changed};
 let claimAttempted=false;
 try{
  const auth=await readTeamEmailContext(draft?.matchId);
  if(!auth)return {ok:false,message:messages.denied};
  const {actor,ctx}=auth;
  let built:ReturnType<typeof buildTeamEmail>;
  try{built=buildTeamEmail(draft,ctx);}catch{return {ok:false,message:messages.changed};}
  claimAttempted=true;
  const status=await emailRpc('transition_captain_team_email',{actor,target:draft.matchId,req:requestId,content:built.contentHash,context:ctx.contextHash,operation:'claim'});
  if(status==='accepted')return {ok:true,recipientCount:ctx.recipients.length};
  if(status!=='claimed')return {ok:false,message:messages[String(status)]||'Unable to send your message.',uncertain:status==='already_started'||status==='duplicate'};
  const outcome=await sendCaptainTeamEmailBatch({requestId,recipients:ctx.recipients,replyTo:ctx.replyTo,teamId:ctx.teamId,subject:built.subject,text:built.text});
  const recorded=await emailRpc('finish_captain_team_email',{actor,req:requestId,outcome});
  if(recorded!==true||outcome==='unknown')return {ok:false,uncertain:true,message:'The send status could not be confirmed. Contact the commissioner before sending again.'};
  if(outcome==='failed')return {ok:false,message:'The email service rejected the batch. Contact the commissioner if this continues.'};
  return {ok:true,recipientCount:ctx.recipients.length};
 }catch{return {ok:false,uncertain:claimAttempted,message:claimAttempted?'The send status could not be confirmed. Contact the commissioner before sending again.':'Team email is temporarily unavailable.'};}
}
