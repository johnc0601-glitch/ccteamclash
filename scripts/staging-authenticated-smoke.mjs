// Explicit, opt-in test accounts only. No registration, roster edits or real-player writes.
import assert from 'node:assert/strict';
import {chromium,webkit,devices} from 'playwright';

const staging='https://smnhoxujttckdvjsrhsz.supabase.co';
const base='http://127.0.0.1:3100';
assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL,staging);
assert.equal(process.env.TEAM_CLASH_APP_LAUNCH,'false');
const fixtures=['PLAYER','CAPTAIN'].map(role=>{
 const email=process.env['QA_'+role+'_EMAIL'];
 const password=process.env['QA_'+role+'_PASSWORD'];
 assert.ok(email&&password,'Dedicated staging QA '+role.toLowerCase()+' credentials required');
 assert.ok(/^ccteamclash-qa[-+.]/i.test(email),'Use a dedicated ccteamclash-qa test email, never a real league account');
 return {role,email,password};
});
assert.notEqual(fixtures[0].email,fixtures[1].email);
const app=process.env.NEXT_PUBLIC_APP_SURFACE==='true';
for(const profile of [{name:'Android Chromium',engine:chromium,device:devices['Pixel 7']},{name:'iPhone WebKit',engine:webkit,device:devices['iPhone 13']}]){
 const browser=await profile.engine.launch();
 try{
  const context=await browser.newContext({...profile.device,serviceWorkers:'block'});
  try{
   await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    return url.origin===base||url.origin===staging?route.continue():route.abort();
   });
   const page=await context.newPage();
   const errors=[];
   page.on('pageerror',()=>errors.push('Uncaught browser error'));
   const open=async path=>{
    const response=await page.goto(base+path,{waitUntil:'domcontentloaded',timeout:60000});
    assert.ok(response?.ok(),'Unable to open '+path);
    await page.locator('main').first().waitFor();
    assert.equal(await page.getByRole('heading',{name:'Page temporarily unavailable'}).count(),0);
   };
   await open('/captain');
   await page.getByText('Sign in to open Captain Home.',{exact:true}).waitFor();
   for(const fixture of fixtures){
    // Do not print credential values, page snapshots, traces or provider errors.
    try{
     await open('/account');
     await page.locator('#signinEmail').fill(fixture.email);
     await page.locator('#signinPassword').fill(fixture.password);
     await page.getByRole('button',{name:'Sign in',exact:true}).click();
     await page.getByRole('button',{name:'Sign out',exact:true}).waitFor({timeout:30000});
     if(app){
      const me=page.locator('[data-pwa-surface="me"]');
      await me.waitFor();
      assert.match(await me.locator('header').first().innerText(),new RegExp(fixture.role,'i'));
      const team=page.getByRole('navigation',{name:'Team Clash app navigation'}).locator('[data-tab="team"]');
      await team.waitFor();
      // Header data arrives asynchronously after sign-in.
      await page.waitForFunction(()=>document.querySelector('[data-tab="team"]')?.getAttribute('href')?.startsWith('/teams/'));
      await team.click();
      await page.waitForURL(/\/teams\/[^/]+/);
      await page.locator('main').first().waitFor();
     }
     await open('/captain');
     if(fixture.role==='PLAYER'){
      await page.getByText('Captain access is required.',{exact:true}).waitFor();
     }else{
      await page.getByRole('heading',{name:'Pending registrations',exact:true,includeHidden:true}).waitFor({state:'attached'});
      assert.equal(await page.getByText('Captain access is required.',{exact:true}).count(),0);
     }
     await open('/account');
     await page.getByRole('button',{name:'Sign out',exact:true}).click();
     await page.locator('#signinEmail').waitFor({timeout:30000});
     await open('/account');
     await page.locator('#signinEmail').waitFor();
     await open('/captain');
     await page.getByText('Sign in to open Captain Home.',{exact:true}).waitFor();
     console.log('PASS',profile.name,app?'app':'website',fixture.role,'login, access and sign-out');
    }catch{
     throw new Error(profile.name+' '+fixture.role+' authenticated workflow failed; verify dedicated account enrollment and role, then inspect locally with test credentials only.');
    }
   }
   assert.equal(errors.length,0,profile.name+' uncaught browser errors');
  }finally{await context.close();}
 }finally{await browser.close();}
}
