import {safePotluckReturnPath} from '@/domain/match-roster/PotluckLink';

// Deliberate internal destinations only. No arbitrary redirect, URL, query or hash.
const PROTECTED_PATHS=new Set(['/office','/office/preview-desk','/captain','/captain/email','/captain/scouting']);
export function safeAccountReturnPath(value:unknown):string|undefined {
  if(typeof value!=='string'||value!==value.trim())return undefined;
  return PROTECTED_PATHS.has(value)?value:safePotluckReturnPath(value);
}
export function accountReturnSignInHref(next?:string,error?:string):string {
  const query=new URLSearchParams();
  const destination=safeAccountReturnPath(next);
  if(destination)query.set('next',destination);
  if(error)query.set('error',error);
  return '/account'+(query.size?'?'+query.toString():'');
}
