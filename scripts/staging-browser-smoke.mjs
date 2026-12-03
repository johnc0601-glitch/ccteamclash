// Read-only browser smoke. No signups, saves, real accounts, or push delivery.
import assert from 'node:assert/strict';
import {chromium,webkit,devices} from 'playwright';

const expected='https://smnhoxujttckdvjsrhsz.supabase.co';
assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL,expected,'Staging URL must match exactly');
assert.ok(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,'Staging publishable key is required');
const base='http://127.0.0.1:3100';
const app=process.env.NEXT_PUBLIC_APP_SURFACE==='true';
const routes=app?['/','/teams','/matchday','/league','/account','/account/create']:['/','/teams','/schedule','/standings','/account','/account/create'];
const profiles=[
 {name:'Android Chromium',engine:chromium,device:devices['Pixel 7']},
 {name:'iPhone WebKit',engine:webkit,device:devices['iPhone 13']},
];
for(const profile of profiles){
 const browser=await profile.engine.launch();
 try{
  const context=await browser.newContext({...profile.device,serviceWorkers:'block'});
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await context.route('**/*',route=>{
   const url=new URL(route.request().url());
   // Permit localhost and the exact staging API only; block third-party analytics,
   // external links and any accidental production requests.
   if(url.origin===base||url.origin===expected)return route.continue();
   return route.abort();
  });
  for(const route of routes){
   const response=await page.goto(base+route,{waitUntil:'domcontentloaded',timeout:60000});
   assert.ok(response&&response.ok(),profile.name+' '+route+' returned '+response?.status());
   const nav=page.getByRole('navigation',{name:'Team Clash app navigation'});
   if(app){
    await page.locator('html[data-app-surface="true"]').waitFor();
    await nav.waitFor({state:'visible'});
    assert.equal(await nav.getByRole('link').count(),5);
   }else{
    assert.notEqual(await page.locator('html').getAttribute('data-app-surface'),'true');
    assert.equal(await nav.count(),0);
   }
   assert.equal(await page.getByRole('heading',{name:'Page temporarily unavailable'}).count(),0);
   await page.locator('main').first().waitFor({state:'visible'});
   await page.evaluate(()=>document.fonts.ready);
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
   assert.ok(overflow<=2,profile.name+' '+route+' horizontal page overflow: '+overflow);
   if(app){
    const hits=await nav.getByRole('link').evaluateAll(links=>links.map(link=>link.getBoundingClientRect().height));
    assert.ok(hits.every(h=>h>=44),profile.name+' '+route+' bottom nav touch targets');
   }
   console.log('PASS',profile.name,route);
  }
  assert.deepEqual(errors,[],profile.name+' uncaught browser errors');
  await context.close();
 }finally{await browser.close();}
}
