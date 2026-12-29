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
  // Do not intercept allowed same-origin requests. WebKit can reject an
  // intercepted request while a document is unloading. Continue to block
  // every third-party or accidental production request.
  await context.route(url=>url.origin!==base&&url.origin!==expected,route=>route.abort());
  // WebKit reports interrupted same-origin RSC prefetch requests as page errors
  // when a test jumps away before hydration has settled. Exercise real user
  // interactions after pending work settles; do not suppress browser errors.
  const settle=async()=>{if(profile.engine===webkit)await page.waitForLoadState('networkidle',{timeout:15000});};
  const navigate=async(path,options={waitUntil:'domcontentloaded'})=>{await settle(); return page.goto(base+path,options);};
  for(const route of routes){
   const response=await navigate(route,{waitUntil:'domcontentloaded',timeout:60000});
   assert.ok(response&&response.ok(),profile.name+' '+route+' returned '+response?.status());
   const nav=page.getByRole('navigation',{name:'Team Clash app navigation'});
   if(app){
    // The guest Matchday shortcut streams a redirect to Schedule. Test the
    // settled destination, rather than count links during the redirect.
    if(route==='/matchday')await page.waitForURL(url=>url.pathname==='/schedule',{timeout:30000});
    await page.locator('html[data-app-surface="true"]').waitFor();
    await nav.waitFor({state:'visible'});
    await nav.getByRole('link').nth(4).waitFor({state:'visible'});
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
  // Both surfaces expose a guest theme preference. Verify the visible account
  // control, the saved value, Classic-only settings and actual themed Home.
  await navigate('/account?manage=1',{waitUntil:'domcontentloaded'});
  const theme=page.locator('main select.cc-appearance-switch:visible');
  await theme.waitFor({state:'visible'});
  await theme.selectOption('clash86');
  await page.waitForFunction(()=>localStorage.getItem('cc-appearance')==='clash86');
  assert.equal(await page.locator('html').getAttribute('data-cc-theme'),null);
  await navigate('/',{waitUntil:'domcontentloaded'});
  await page.locator('html[data-cc-theme="clash86"]').waitFor({state:'attached'});
  await settle();
   await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('html[data-cc-theme="clash86"]').waitFor({state:'attached'});
  for(const route of ['/stats','/players']){
   const response=await navigate(route,{waitUntil:'domcontentloaded'});
   assert.ok(response?.ok(),profile.name+' '+route);
   await page.locator('html[data-cc-theme="clash86"]').waitFor({state:'attached'});
   const search=route==='/stats'?page.getByRole('textbox',{name:'Search players'}):page.getByPlaceholder('Search by player name');
   await search.waitFor({state:'visible'});
   await page.evaluate(()=>document.fonts.ready);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth<=2),profile.name+' '+route+' themed overflow');
   assert.match(await search.evaluate(el=>getComputedStyle(el).fontFamily),/Clash Terminal/);
  }
  await navigate('/account',{waitUntil:'domcontentloaded'});
  await theme.waitFor({state:'visible'});
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('main select.cc-appearance-switch')).some(el=>el.getClientRects().length&&el.value==='clash86'));
  await theme.selectOption('classic');
  await page.waitForFunction(()=>localStorage.getItem('cc-appearance')==='classic');
  await navigate('/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-cc-theme'));
  console.log('PASS',profile.name,'theme selection and persistence');
  // Read the approved public article seeded in staging; verify the cover and chapter navigation.
  const magazine=await navigate('/stories/round-4-magazine',{waitUntil:'domcontentloaded'});
  assert.ok(magazine?.ok(),profile.name+' Round 4 magazine');
  const fixtures=page.getByRole('navigation',{name:'Jump to a Round 4 matchup'});
  await fixtures.waitFor({state:'visible'});
  assert.equal(await fixtures.getByRole('link').count(),4);
  // Suspense can retain a hidden streamed copy while replacing the document.
  // Count only chapters the reader can actually see, and verify their unique IDs.
  const chapters=page.locator('[data-r4-chapter]:visible');
  await chapters.nth(3).waitFor({state:'visible'});
  const chapterIds=await chapters.evaluateAll(elements=>elements.map(el=>el.id));
  assert.equal(chapterIds.length,4);
  assert.equal(new Set(chapterIds).size,4);
  assert.match(await fixtures.innerText(),/January 9|Jan\.? 9/i);
  console.log('PASS',profile.name,'Round 4 magazine and chapter dates');
  // Guest access is denied independently of optional signed-in QA accounts.
  for(const path of ['/office','/office/preview-desk','/account/notifications']){
   const response=await navigate(path,{waitUntil:'domcontentloaded'});
   assert.ok(response?.ok());
   // App Router may stream a redirect after DOMContentLoaded.
   await page.waitForURL(url=>url.pathname==='/account',{timeout:30000});
   await page.locator('#signinEmail:visible').waitFor();
   assert.equal(await page.getByRole('heading',{name:'Alert preferences',exact:true,includeHidden:true}).count(),0);
   assert.equal(await page.locator('.commissioner-office').count(),0);
   console.log('PASS',profile.name,'guest denied',path);
  }
  await navigate('/captain',{waitUntil:'domcontentloaded'});
  await page.locator('main strong:visible').filter({hasText:/^Sign in to open Captain Home\.$/}).waitFor();
  assert.equal(await page.getByRole('heading',{name:'Pending registrations',exact:true,includeHidden:true}).count(),0);
  console.log('PASS',profile.name,'guest denied /captain');
  const returnLink=page.locator('main').getByRole('link',{name:'Open account page'});
  await settle();
   await returnLink.click();
  await page.waitForURL(url=>url.pathname==='/account'&&url.searchParams.get('next')==='/captain');
  await page.locator('#signinEmail:visible').waitFor();
  assert.equal(await page.locator('input[name=next]').getAttribute('value'),'/captain');
  console.log('PASS',profile.name,'captain sign-in return path');
  await settle();
   assert.deepEqual(errors,[],profile.name+' uncaught browser errors');
  await context.close();
 }finally{await browser.close();}
}

// Desktop overflow regression: mock only the navigation access response on
// localhost. This tests the longest menu, not authorization or real accounts.
if(!app){
 const browser=await chromium.launch();
 try{
  const context=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'});
  try{
   await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin===base&&url.pathname==='/api/header-access')return route.fulfill({json:{isSignedIn:true,role:'commissioner',canCaptainManage:true,canReadClashPulse:true,canManageClashCast:true,hasClubhouse:true,clubhouseHasUnread:true}});
    return url.origin===base||url.origin===expected?route.continue():route.abort();
   });
   const page=await context.newPage();
   await page.goto(base+'/',{waitUntil:'domcontentloaded'});
   const tools=page.locator('.desktop-tools>summary');
   await tools.waitFor({state:'visible'});
   for(const preference of ['classic','clash86']){
    await page.evaluate(value=>{localStorage.setItem('cc-appearance',value);localStorage.setItem('cc-appearance-holiday-2026-override','true');window.dispatchEvent(new Event('cc-appearance-change'));},preference);
    if(preference==='clash86')await page.locator('html[data-cc-theme="clash86"]').waitFor({state:'attached'});
    else await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-cc-theme'));
    await page.evaluate(()=>document.fonts.ready);
    for(const width of [1081,1280,1440,1920]){
     await page.setViewportSize({width,height:900});
     const result=await page.evaluate(()=>{
      const profile=document.querySelector('.desktop-nav .desktop-account');
      const theme=document.querySelector('.desktop-theme>summary');
      const visible=el=>{const r=el?.getBoundingClientRect();return Boolean(r&&r.width&&r.height&&r.left>=0&&r.right<=document.documentElement.clientWidth+1)};
      return {profile:visible(profile),theme:visible(theme),overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth};
     });
     assert.ok(result.profile&&result.theme&&result.overflow<=2,preference+' '+width+' desktop header '+JSON.stringify(result));
    }
   }
   await tools.click();
   assert.ok(await page.locator('.desktop-tools a[href="/office"]').isVisible());
   await page.locator('.desktop-theme>summary').click();
   const picker=page.locator('.desktop-theme select');
   await picker.selectOption('classic');
   await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-cc-theme'));
   assert.equal(await page.evaluate(()=>localStorage.getItem('cc-appearance')),'classic');
   console.log('PASS desktop header, commissioner tools and theme switching');
  }finally{await context.close();}
 }finally{await browser.close();}
}

 // Actual service-worker registration and offline response, separate from guest
 // layout tests. This is browser-level Chromium verification, not OS installation.
if(app){
 const browser=await chromium.launch();
 try{
  const context=await browser.newContext({...devices['Pixel 7'],serviceWorkers:'allow'});
  try{
   await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    return url.origin===base||url.origin===expected?route.continue():route.abort();
   });
   const page=await context.newPage();
   await page.goto(base+'/account',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>Boolean(navigator.serviceWorker?.controller),null,{timeout:30000});
   const manifest=await context.request.get(base+'/manifest.webmanifest');
   assert.ok(manifest.ok(),'App manifest must be available');
   const config=await manifest.json();
   assert.equal(config.display,'standalone');
   assert.equal(config.start_url,'/');
   assert.ok(config.icons.some(icon=>icon.sizes==='192x192'));
   assert.ok(config.icons.some(icon=>icon.sizes==='512x512'));
   await context.setOffline(true);
   await page.getByText('Live data may be out of date. Reconnect before submitting changes.',{exact:true}).waitFor();
   // No real account or action is used; test offline event on a local synthetic
   // form. Default action is inert even if the application listener is absent.
   const blocked=await page.evaluate(()=>{
    const form=document.createElement('form');
    form.addEventListener('submit',event=>{ /* Observe capture-phase cancellation. */ });
    document.body.appendChild(form);
    const event=new Event('submit',{bubbles:true,cancelable:true});
    form.dispatchEvent(event);
    form.remove();
    return event.defaultPrevented;
   });
   assert.equal(blocked,true,'Offline submission must be cancelled');
   await page.getByText('Not submitted. Reconnect before submitting your entries again.',{exact:true}).waitFor();
   await context.setOffline(false);
   await page.getByText('Your blocked submission was not sent. Return to your form and submit again.',{exact:true}).waitFor();
   await page.getByRole('button',{name:'Dismiss reconnection notice'}).click();
   await context.setOffline(true);
   const fallback=await page.goto(base+'/account',{waitUntil:'domcontentloaded'});
   assert.equal(fallback?.status(),503);
   await page.getByRole('heading',{name:"You're offline",exact:true}).waitFor();
   assert.equal(await page.locator('#signinEmail').count(),0);
   await context.setOffline(false);
   await page.getByRole('link',{name:'Retry this page'}).click();
   await page.locator('#signinEmail:visible').waitFor();
   console.log('PASS Android Chromium actual service worker, manifest, offline form block, fallback and reconnect');
  }finally{await context.close();}
 }finally{await browser.close();}
}
