/** A browser offline signal is sufficient to prevent a new submission.
 * A browser online signal is NOT proof of server reachability. */
export function preventOfflineSubmission(event:Pick<Event,'preventDefault'|'stopImmediatePropagation'>,online:boolean,notify:()=>void):boolean{
 if(online)return false;
 event.preventDefault();
 event.stopImmediatePropagation();
 notify();
 return true;
}
