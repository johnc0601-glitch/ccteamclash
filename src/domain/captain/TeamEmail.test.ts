import assert from 'node:assert/strict';
import test from 'node:test';
import {buildTeamEmail,validMatchId,type TeamEmailContext,type TeamEmailDraft} from './TeamEmail';

const ctx:TeamEmailContext={actorProfileId:'captain',teamId:'dark-knights',teamName:'Dark Knights',seasonId:'current',seasonName:'Current season',senderName:'Test Captain',replyTo:'captain@example.test',rosterCount:3,coveredMembers:2,recipients:['a@example.test','b@example.test'],potluckSlug:'riptide-at-dark-knights-2026-r4',matchDate:'2027-01-03',contextHash:'c'.repeat(32)};
const draft:TeamEmailDraft={subject:' Potluck ',message:'Please RSVP.\r\nThanks!',includePotluck:true,matchId:'match-id'};
test('reviewed content includes only the allowed canonical potluck URL and a captain signature',()=>{
 const m=buildTeamEmail(draft,ctx);
 assert.equal(m.subject,'Potluck');
 assert.match(m.text,/https:\/\/ccteamclash\.com\/matches\/riptide-at-dark-knights-2026-r4\/potluck/);
 assert.match(m.text,/Test Captain\nDark Knights captain/);
 assert.ok(!m.text.includes('a@example.test'));
 assert.equal(m.contentHash,buildTeamEmail(draft,ctx).contentHash);
 assert.notEqual(m.contentHash,buildTeamEmail({...draft,message:'Changed'},ctx).contentHash);
 assert.notEqual(m.contentHash,buildTeamEmail(draft,{...ctx,contextHash:'d'.repeat(32)}).contentHash);
 assert.ok(!buildTeamEmail({...draft,includePotluck:false},ctx).text.includes('https://'));
});
test('rejects blank or multiline subjects, oversized messages, and invalid potluck links',()=>{
 for(const subject of ['', 'x'.repeat(121),'Hi\nBCC: other@example.test'])assert.throws(()=>buildTeamEmail({...draft,subject},ctx));
 for(const message of ['', 'x'.repeat(4001),'Hi\u0000'])assert.throws(()=>buildTeamEmail({...draft,message},ctx));
 assert.throws(()=>buildTeamEmail(draft,{...ctx,potluckSlug:'../other'}));
 for(const id of ['', '../other', 'https://evil.test',[],undefined])assert.equal(validMatchId(id),false);
 assert.equal(validMatchId(null),true);
 assert.equal(validMatchId('match-id'),true);
});
