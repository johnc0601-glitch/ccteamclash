import assert from 'node:assert/strict';
import test from 'node:test';
import {sendTeamEmailBatchRequest} from './TeamEmailBatch';
const input={requestId:'review-123',recipients:['one@example.test','two@example.test'],subject:'Potluck',text:'Hi team',replyTo:'captain@example.test',teamId:'dark-knights'};
test('batch sends private envelopes with fixed sender, captain reply and idempotency key',async()=>{
 const mockFetch:typeof fetch=async(url,options)=>{
  assert.equal(url,'https://api.resend.com/emails/batch');
  assert.equal(new Headers(options?.headers).get('Idempotency-Key'),'captain-team-email/review-123');
  const body=JSON.parse(String(options?.body));
  assert.equal(body.length,2);
  assert.deepEqual(body.map((m:{to:string[]})=>m.to),[['one@example.test'],['two@example.test']]);
  for(const m of body){assert.equal(m.from,'League <commish@example.test>');assert.equal(m.reply_to,'captain@example.test');assert.equal(m.html,undefined);}
  return Response.json({data:[{id:'1'},{id:'2'}]});
 };
 assert.equal(await sendTeamEmailBatchRequest(input,'fake-test-key','League <commish@example.test>',mockFetch),'accepted');
});
test('uncertain provider results are never reported as accepted',async()=>{
 for(const status of [408,409,429,500,503])assert.equal(await sendTeamEmailBatchRequest(input,'fake-key','league@example.test',async()=>new Response(null,{status})),'unknown');
 assert.equal(await sendTeamEmailBatchRequest(input,'fake-key','league@example.test',async()=>new Response(null,{status:422})),'failed');
 assert.equal(await sendTeamEmailBatchRequest(input,'fake-key','league@example.test',async()=>{throw new Error('network');}),'unknown');
 assert.equal(await sendTeamEmailBatchRequest(input,'fake-key','league@example.test',async()=>Response.json({data:[{id:'1'}]})),'unknown');
});
