import "server-only";
export async function sendRegistrationReceipt(email:string,reference:string):Promise<"disabled"|"sent"|"failed">{
 const key=process.env.LEVELUP_RESEND_API_KEY;
 if(process.env.LEVELUP_REGISTRATION_EMAIL_READY!=="true"||process.env.LEVELUP_REGISTRATION_READY!=="true"||!key)return "disabled";
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!/^[0-9a-f-]{36}$/i.test(reference))return "failed";
 try{
 const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":"levelup-registration/"+reference},body:JSON.stringify({from:"Level Up Disc Golf <registration@levelupdg.com>",to:[email.trim().toLowerCase()],template:{id:"73445e3c-2fe8-44d7-9f7a-ee24672445aa",variables:{REG_REFERENCE:reference}}}),cache:"no-store",signal:AbortSignal.timeout(8000)});
 return response.ok?"sent":"failed";
 }catch{return "failed";}
}
