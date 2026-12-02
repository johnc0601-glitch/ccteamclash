import test from 'node:test';
import assert from 'node:assert/strict';
import {leagueReleaseEnabled} from './LeagueReleasePolicy';
const target='https://staging.example.test';
test('release requires opt-in and exact explicit database target',()=>{
 assert.equal(leagueReleaseEnabled({NEXT_PUBLIC_SUPABASE_URL:target}),false);
 assert.equal(leagueReleaseEnabled({TEAM_CLASH_APP_LAUNCH:'true',NEXT_PUBLIC_SUPABASE_URL:target}),false);
 assert.equal(leagueReleaseEnabled({TEAM_CLASH_APP_LAUNCH:'true',NEXT_PUBLIC_SUPABASE_URL:'https://other.example.test',TEAM_CLASH_APP_LAUNCH_SUPABASE_URL:target}),false);
 assert.equal(leagueReleaseEnabled({TEAM_CLASH_APP_LAUNCH:'true',NEXT_PUBLIC_SUPABASE_URL:target+'/',TEAM_CLASH_APP_LAUNCH_SUPABASE_URL:target}),true);
});
