export function isAppleMobile(platform:string,userAgent:string,touches:number){
 return /iPhone|iPad|iPod/.test(userAgent)||(platform==='MacIntel'&&touches>1);
}
export function resolveInstallMode(input:{appSurface:boolean;standalone:boolean;prompt:boolean;appleMobile:boolean}){
 if(!input.appSurface)return 'external' as const;
 if(input.standalone)return 'installed' as const;
 if(input.prompt)return 'prompt' as const;
 return input.appleMobile?'ios' as const:'manual' as const;
}
export async function withDeadline<T>(promise:Promise<T>,ms=8000):Promise<T>{
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{return await Promise.race([promise,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error('Device setup timed out')),ms);})]);}
 finally{if(timer!==undefined)clearTimeout(timer);}
}
