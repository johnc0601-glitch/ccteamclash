import {createHash} from 'node:crypto';
import {potluckPath} from '@/domain/match-roster/PotluckLink';

export type TeamEmailDraft = {subject:string; message:string; includePotluck:boolean; matchId:string|null};
export type TeamEmailContext = {
  actorProfileId:string; teamId:string; teamName:string; seasonId:string; seasonName:string;
  senderName:string; replyTo:string; rosterCount:number; coveredMembers:number; recipients:string[];
  potluckSlug:string|null; matchDate:string|null; contextHash:string;
};

export function buildTeamEmail(draft: TeamEmailDraft, ctx:TeamEmailContext) {
  if(!draft || typeof draft.subject!=='string' || typeof draft.message!=='string' || typeof draft.includePotluck!=='boolean')
    throw new Error('Enter a subject and message.');
  const subject=draft.subject.trim(), message=draft.message.replace(/\r\n?/g,'\n').trim();
  if(!subject||subject.length>120||/[\u0000-\u001f\u007f]/.test(draft.subject))throw new Error('Enter a single-line subject of up to 120 characters.');
  if(!message||message.length>4000||/[\u0000-\u0008\u000b-\u001f\u007f]/.test(message))throw new Error('Enter a message of up to 4,000 characters.');
  const path=draft.includePotluck&&ctx.potluckSlug?potluckPath(ctx.potluckSlug):undefined;
  if(draft.includePotluck&&!path)throw new Error('This potluck link is no longer available.');
  const text=message+(path?'\n\nTeam potluck: https://ccteamclash.com'+path:'')+'\n\n— '+ctx.senderName+'\n'+ctx.teamName+' captain · Coastal Carolina Team Clash';
  const contentHash=createHash('sha256').update(JSON.stringify({subject,text,replyTo:ctx.replyTo,contextHash:ctx.contextHash})).digest('hex');
  return {subject,text,contentHash};
}

export function validMatchId(value:unknown): value is string|null {
 return value===null||typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,239}$/.test(value);
}
