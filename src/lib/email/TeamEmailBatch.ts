// A separate, idempotent request per reviewed team email. Each envelope has one recipient.
export async function sendTeamEmailBatchRequest(input:{
  requestId:string; recipients:string[]; subject:string; text:string; replyTo:string; teamId:string;
},key:string,from:string,fetcher:typeof fetch=fetch):Promise<'accepted'|'failed'|'unknown'> {
  if(!key||!input.recipients.length||input.recipients.length>100)return 'failed';
  try {
    const response=await fetcher('https://api.resend.com/emails/batch',{
      method:'POST',
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'captain-team-email/'+input.requestId},
      body:JSON.stringify(input.recipients.map(to=>({
        from,to:[to],reply_to:input.replyTo,subject:input.subject,text:input.text,
        tags:[{name:'type',value:'captain_team_email'},{name:'team',value:input.teamId}],
      }))),
      signal:AbortSignal.timeout(15000),
    });
    if(!response.ok)return response.status>=400&&response.status<500&&![408,409,429].includes(response.status)?'failed':'unknown';
    const result=await response.json();
    return Array.isArray(result.data)&&result.data.length===input.recipients.length&&result.data.every((entry:unknown)=>entry&&typeof entry==='object'&&'id' in entry&&typeof entry.id==='string')?'accepted':'unknown';
  } catch{return 'unknown';}
}
