import "server-only";
type Order={id:string;name:string;email:string;qty:number;total_cents:number;method:"venmo"|"cash"};
export async function sendPutterEmails(o:Order):Promise<"sent"|"failed">{
 const key=process.env.LEVELUP_RESEND_API_KEY||process.env.RESEND_API_KEY;
 if(!key)return "failed";
 const ref="LU-"+o.id,amount="$"+(o.total_cents/100).toFixed(2),method=o.method==="venmo"?"Venmo":"Cash in person";
 const lines=["Order: "+ref,"Putters: "+o.qty,"Total: "+amount,"Payment: "+method];
 const payment=o.method==="venmo"?"Send "+amount+" to @johnc0601 at https://venmo.com/u/johnc0601. Confirm the recipient and include "+ref+" in a private payment note. Payment is confirmed manually.":"Please reply to arrange pickup and pay in cash.";
 const send=async(to:string,subject:string,text:string,suffix:string)=>{try{const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":"levelup-putters/"+o.id+"/"+suffix},body:JSON.stringify({from:"John Carroll – Level Up Disc Golf <John@levelupdg.com>",to:[to],reply_to:"johnc0601@gmail.com",subject,text}),cache:"no-store",signal:AbortSignal.timeout(8000)});return response.ok;}catch{return false;}};
 const results=await Promise.all([send("johnc0601@gmail.com","New Level Up putter order "+ref,[...lines,"Parent: "+o.name,"Email: "+o.email,"Status: Awaiting payment","Office: https://levelupdg.com/levelup/office/putters"].join("\n"),"admin"),send(o.email,"Your Level Up putters are reserved!",["Thanks for supporting Level Up Disc Golf!",...lines,payment,"Choose your colors in person at pickup, first come, first served. Reply to arrange pickup.","John Carroll"].join("\n\n"),"customer")]);return results.every(Boolean)?"sent":"failed";
}
