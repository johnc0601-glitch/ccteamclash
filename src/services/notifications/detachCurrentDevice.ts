/** Detach only the current browser. No account-wide preference changes. */
export async function detachCurrentDevice(subscription:{endpoint:string;unsubscribe:()=>Promise<boolean>}|null,remove:(endpoint:string)=>Promise<boolean>):Promise<{serverRemoved:boolean;localRemoved:boolean}>{
 if(!subscription)return {serverRemoved:true,localRemoved:true};
 let serverRemoved=false,localRemoved=false;
 try{serverRemoved=await remove(subscription.endpoint);}catch{}
 // Local revocation remains important if the server cannot be reached.
 try{localRemoved=await subscription.unsubscribe();}catch{}
 return {serverRemoved,localRemoved};
}
