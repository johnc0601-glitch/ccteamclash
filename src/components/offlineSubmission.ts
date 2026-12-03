/** A browser offline signal is sufficient to prevent a new submission.
 * A browser online signal is NOT proof of server reachability. */
export function preventOfflineSubmission(event:Pick<Event,'preventDefault'|'stopImmediatePropagation'>,online:boolean,notify:()=>void):boolean{
 if(online)return false;
 event.preventDefault();
 event.stopImmediatePropagation();
 notify();
 return true;
}

export type ConnectivityNotice={online:boolean;blocked:boolean};
export function updateConnectivityNotice(state:ConnectivityNotice,event:'online'|'offline'|'blocked'|'dismiss'):ConnectivityNotice{
 switch(event){
  case 'online':return {...state,online:true};
  case 'offline':return {...state,online:false};
  case 'blocked':return {online:false,blocked:true};
  case 'dismiss':return {...state,blocked:false};
 }
}
