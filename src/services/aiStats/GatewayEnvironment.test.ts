import test from 'node:test';
import assert from 'node:assert/strict';
import {gatewayDatabaseAllowed} from './GatewayEnvironment';
const staging='https://smnhoxujttckdvjsrhsz.supabase.co';
const production='https://iwyssbrekhwkjnlagxzc.supabase.co';
test('preview cannot use production or unknown database',()=>{
  assert.equal(gatewayDatabaseAllowed({VERCEL_ENV:'preview',NEXT_PUBLIC_SUPABASE_URL:production}),false);
  assert.equal(gatewayDatabaseAllowed({VERCEL_ENV:'preview',NEXT_PUBLIC_SUPABASE_URL:staging}),true);
  assert.equal(gatewayDatabaseAllowed({}),false);
});
test('production must use its designated database',()=>{
  assert.equal(gatewayDatabaseAllowed({VERCEL_ENV:'production',NEXT_PUBLIC_SUPABASE_URL:staging}),false);
  assert.equal(gatewayDatabaseAllowed({VERCEL_ENV:'production',NEXT_PUBLIC_SUPABASE_URL:production}),true);
});
