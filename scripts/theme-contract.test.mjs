import {readFileSync, readdirSync, existsSync, statSync} from 'node:fs';
import {resolve, relative, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import test from 'node:test';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = path => readFileSync(resolve(root,path),'utf8');
const manifest = JSON.parse(read('docs/theme-contract.json'));
const {runtime, themes, groups, classicOnlyRoutes} = manifest;
function filesAt(dir) {
  return readdirSync(dir,{withFileTypes:true}).flatMap(entry => {
    const path=resolve(dir,entry.name);
    return entry.isDirectory()?filesAt(path):[path];
  });
}
const relativePath = path => relative(root,path).split(sep).join('/');
const actualRoutes = filesAt(resolve(root,'src/app')).map(relativePath)
  .filter(path=>/\/page\.tsx$/.test(path))
  .map(path=>path.replace(/^src\/app/,'').replace(/\/page\.tsx$/,'')||'/');

test('every App Router page is classified for theme review',()=>{
  const recorded=[...groups.flatMap(g=>g.routes),...classicOnlyRoutes];
  assert.equal(new Set(recorded).size,recorded.length,'Duplicate route classification');
  assert.deepEqual([...recorded].sort(),[...actualRoutes].sort(),'Update docs/theme-contract.json when pages change');
});

test('all required review files and declared theme assets exist',()=>{
  const paths=[...Object.entries(runtime).filter(([key])=>['registry','controller','layout','tokens'].includes(key)).map(([,v])=>v),...groups.flatMap(g=>g.files),...themes.flatMap(t=>[...t.styles,...t.assets])];
  for(const path of new Set(paths)){
    assert.ok(existsSync(resolve(root,path)), 'Missing '+path);
    assert.ok(statSync(resolve(root,path)).isFile(), 'Expected file '+path);
  }
});

test('theme registry and manifest agree, and styles follow shared tokens',()=>{
  const registry=read(runtime.registry);
  const block=registry.match(/THEME_REGISTRY\s*=\s*\[([\s\S]*?)\] as const/)?.[1];
  assert.ok(block,'Registry shape changed: update contract check');
  const registered=[...block.matchAll(/id:\s*['"]([^'"]+)['"]\s*,\s*label:\s*['"]([^'"]+)['"]/g)].map(([,id,label])=>({id,label}));
  assert.deepEqual(registered,themes.map(({id,label})=>({id,label})));
  assert.equal(manifest.runtime.default,'classic');
  assert.equal(themes[0].id,'classic');
  assert.deepEqual(themes[0].styles,[]);
  const layout=read(runtime.layout);
  const tokensAt=layout.indexOf('import "./appearance-tokens.css"');
  assert.ok(tokensAt>=0,'Missing shared tokens import');
  for(const theme of themes.slice(1)){
    assert.ok(theme.styles.length,'No styles declared for '+theme.id);
    for(const path of theme.styles){
      const css=read(path);
      const importAt=layout.indexOf('import "./'+path.replace('src/app/','')+'"');
      assert.ok(importAt>tokensAt,'Missing or misplaced theme import '+path);
      assert.ok(css.includes('data-cc-theme="'+theme.id+'"')||css.includes("data-cc-theme='"+theme.id+"'"),'Missing exact theme scope in '+path);
      for(const match of css.matchAll(/url\(\s*['"]?(\/themes\/[^'")\s]+)['"]?\s*\)/g)){
        const asset='public'+match[1];
        assert.ok(theme.assets.includes(asset),'Undeclared theme asset '+asset);
        assert.ok(existsSync(resolve(root,asset)),'Missing CSS asset '+asset);
      }
    }
    const combined=[read(runtime.tokens),...theme.styles.map(read)].join('\n');
    const legacy=[read('src/app/theme.css'),read('src/app/canonical-theme.css')].join('\n');
    for(const token of manifest.requiredTokenRoles){
      assert.ok(combined.includes(token)||legacy.includes(token),'Unknown token role '+token);
    }
  }
});


test('semantic roles have definitions and the manifest matches the shared layer',()=>{
  const css=read(runtime.semanticLayer);
  const declared=new Set([...css.matchAll(/(--cc-semantic-[\w-]+)\s*:/g)].map(match=>match[1]));
  assert.deepEqual([...manifest.semanticRoles].sort(),[...declared].sort());
  for(const path of new Set(groups.flatMap(group=>group.files).filter(path=>path.endsWith('.css')))){
    const content=read(path).replace(/\/\*[\s\S]*?\*\//g,'');
    for(const match of content.matchAll(/var\((--cc-semantic-[\w-]+)/g)){
      assert.ok(declared.has(match[1]),path+': undefined semantic role '+match[1]);
    }
  }
});

test('new theme style system is explicitly opted in by the registry',()=>{
  const registry=read(runtime.registry);
  const block=registry.match(/THEME_REGISTRY\s*=\s*\[([\s\S]*?)\] as const/)?.[1];
  assert.ok(block);
  const registered=[...block.matchAll(/id:\s*['"]([^'"]+)['"]\s*,\s*label:\s*['"]([^'"]+)['"]\s*,\s*styleSystem:\s*['"]([^'"]+)['"]/g)].map(([,id,label,styleSystem])=>({id,label,styleSystem}));
  assert.deepEqual(registered,themes.map(({id,label,styleSystem})=>({id,label,styleSystem})));
  assert.equal(themes[0].styleSystem,'legacy');
});

test('seasonal default configuration agrees with the runtime policy',()=>{
  const registry=read(runtime.registry);
  const seasonal=runtime.seasonalDefault;
  assert.ok(themes.some(theme=>theme.id===seasonal.theme));
  for(const value of [seasonal.theme,seasonal.startsAt,seasonal.endsAt,seasonal.overrideKey]) assert.ok(registry.includes(value));
  assert.ok(Date.parse(seasonal.startsAt)<Date.parse(seasonal.endsAt));
  assert.equal(seasonal.manualOverrides,true);
  assert.equal(seasonal.temporarilySuspendPreexistingPreferences,true);
  assert.ok(read(runtime.controller).includes('deviceAppearanceSnapshot'));
  assert.ok(read(runtime.controller).includes('value="automatic"'));
});


test('Christmas palette provides readable foreground/background pairs',()=>{
  const css=read('src/app/christmas-theme.css');
  const values=Object.fromEntries([...css.matchAll(/(--cc-[\w-]+):\s*(#[\da-f]{6});/gi)].map(([,role,value])=>[role,value]));
  const luminance=value=>{
    assert.match(value,/^#[\da-f]{6}$/i);
    const rgb=value.slice(1).match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
  };
  for(const [fg,bg] of [['--cc-text','--cc-bg'],['--cc-text','--cc-surface'],['--cc-text-muted','--cc-surface-raised'],['--cc-on-accent','--cc-gold'],['--cc-status-win','--cc-status-win-bg'],['--cc-status-loss','--cc-status-loss-bg'],['--cc-score-value','--cc-score-cell']]){
    const a=luminance(values[fg]),b=luminance(values[bg]);
    assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5,fg+' / '+bg);
  }
});


test('Holiday Edition uses existing brand art and only two slowly animated header lights',()=>{
  const header=read('src/components/SiteHeader.tsx');
  const css=read('src/app/christmas-theme.css');
  assert.ok(header.includes('src={BRAND_LOGO}'));
  assert.ok(header.includes('>Holiday Edition</small>'));
  assert.equal([...header.matchAll(/className="holiday-bulb holiday-bulb-(?:red|blue)"/g)].length,2);
  assert.equal([...css.matchAll(/animation:holiday-photo-bulb-dim /g)].length,2);
  assert.ok(css.includes('prefers-reduced-motion:reduce'));
  assert.ok(css.includes('animation:none;opacity:0'));
  assert.ok(header.includes('<HolidayGarland footer />'));
  assert.equal(themes.find(theme=>theme.id==='christmas').label,'Holiday Edition');
});


test('Holiday Edition keeps the photographic background separate from real controls',()=>{
  const css=read('src/app/christmas-theme.css');
  const header=read('src/components/SiteHeader.tsx');
  assert.ok(existsSync(resolve(root,'public/themes/christmas/holiday-photo-strip.webp')));
  assert.ok(css.includes('url("/themes/christmas/holiday-photo-strip.webp")'));
  assert.ok(header.includes('src={BRAND_LOGO}'));
  assert.ok(header.includes('holiday-bulb-red'));
  assert.ok(header.includes('holiday-bulb-blue'));
  assert.ok(header.includes('<MobileNav />'));
  assert.ok(css.includes('@media (prefers-reduced-motion:reduce)'));
});

test('Holiday Edition footer uses only the photographic garland, not the illustrated sprig',()=>{
  const css=read('src/app/christmas-theme.css');
  const header=read('src/components/SiteHeader.tsx');
  const footerWrapRules=[...css.matchAll(/([^{}]*\.footer-wrap[^{}]*)\{([^{}]*)\}/g)];
  assert.ok(footerWrapRules.length);
  for(const [,selector,body] of footerWrapRules) {
    assert.ok(!/pine-sprig\.svg/.test(body),selector.trim());
  }
  assert.ok(header.includes('<HolidayGarland footer />'));
  assert.ok(header.includes('Happy Holidays from the Clash'));
  assert.ok(css.includes('url("/themes/christmas/holiday-photo-strip.webp")'));
});

test('standalone potluck inherits shared theme roles while its print view opts out',()=>{
  const page=read('src/app/matches/[id]/potluck/page.tsx');
  const game=read('src/app/matches/[id]/potluck/StandalonePotluckGame.tsx');
  const css=read('src/app/matches/[id]/potluck/PotluckGame.module.css');
  const choices=read('src/components/matches/PotluckGameControls.module.css');
  assert.ok(groups.find(group=>group.id==='matchday').routes.includes('/matches/[id]/potluck'));
  assert.ok(!classicOnlyRoutes.includes('/matches/[id]/potluck'));
  assert.doesNotMatch(page,/data-cc-classic-only/);
  assert.equal((game.match(/data-cc-classic-only="true"/g)||[]).length,1);
  assert.match(game,/className=\{styles\.printPage\} data-cc-classic-only="true"/);
  for(const role of ['--cc-surface','--cc-surface-raised','--cc-text','--cc-panel-border','--cc-gold','--cc-font-body','--cc-radius-md'])assert.ok(css.includes(role),role);
  assert.match(choices,/\[aria-pressed=true\].*border-color:var\(--selection\)/);
});
