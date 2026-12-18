const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {readFrontendSource}=require('../scripts/lib/frontend-source.cjs');

const root=path.join(__dirname,'..');
const documentHtml=readFileSync(path.join(root,'index.html'),'utf8');
const html=readFrontendSource(root);
const worker=readFileSync(path.join(root,'sw.js'),'utf8');
const locale=readFileSync(path.join(root,'js/i18n/locales/en.js'),'utf8');
const inventory=JSON.parse(readFileSync(path.join(root,'scripts/pages/frontend-files.json'),'utf8'));
const release=documentHtml.match(/window\.__POGO_RELEASE_ID='([^']+)'/)?.[1];
const firstPartyScripts=[...documentHtml.matchAll(/<script\s+src="([^"]+)"/g)]
  .map(match=>match[1])
  .filter(src=>!/^https?:\/\//.test(src));

function workerArray(name){
  const body=worker.match(new RegExp(`const ${name}=\\[([\\s\\S]*?)\\n\\];`))?.[1]||'';
  return[...body.matchAll(/'([^']+)'/g)].map(match=>match[1]);
}

function loadDomain(files){
  const window={};
  const context=vm.createContext({window,URL});
  files.forEach(file=>vm.runInContext(readFileSync(path.join(root,file),'utf8'),context,{filename:file}));
  return window.PogoDomain;
}

test('update checks only trust a complete release identity in a Pages v2 manifest',()=>{
  const {deploymentRelease}=loadDomain(['js/domain/clientRelease.js']).clientRelease;
  const valid={schema_version:2,release_id:release,release_tag:'release-'+release,source_sha:'a'.repeat(40),artifact_digest:'b'.repeat(64)};
  assert.equal(deploymentRelease(valid),release);
  for(const value of [null,{},'error',[],{...valid,schema_version:1},{...valid,release_tag:'unrelated'},
    {...valid,release_id:'latest',release_tag:'release-latest'},{...valid,artifact_digest:['b'.repeat(64)]},
    {...valid,source_sha:'a'.repeat(39)},{...valid,artifact_digest:'not-a-digest'}]){
    assert.equal(deploymentRelease(value),null);
  }
});

test('every first-party JavaScript URL uses the current release identifier',()=>{
  assert.ok(release);
  assert.ok(firstPartyScripts.length>30);
  firstPartyScripts.forEach(src=>assert.equal(new URL(src,'https://example.test/').searchParams.get('v'),release,src));
  assert.equal(loadDomain(['js/domain/clientRelease.js']).clientRelease.RELEASE_ID,release);
  assert.ok(html.includes("serviceWorker.register(`./sw.js?v=${window.__POGO_RELEASE_ID}`)"));
  assert.match(worker,new RegExp(`const RELEASE='${release.replaceAll('.','\\.')}';`));
  const developmentOnly=new Set(inventory.developmentOnlyScriptFiles);
  const requested=firstPartyScripts.map(src=>new URL(src,'https://example.test/').pathname.slice(1)).filter(file=>!developmentOnly.has(file));
  assert.deepEqual(workerArray('RELEASE_ASSETS').filter(path=>path.endsWith('.js')),requested);
  assert.deepEqual(workerArray('LAZY_RELEASE_ASSETS'),['js/domain/specialTradeBoardExport.js','js/app/publicShareApp.js']);
  assert.equal(requested.includes('js/domain/specialTradeBoardExport.js'),false);
  assert.match(html,/specialTradeBoardExport\.js\?v=\$\{encodeURIComponent\(window\.__POGO_RELEASE_ID\|\|''\)\}/);
});

test('release changes produce different critical module and cache keys',()=>{
  const current=`js/domain/trainerDiscovery.js?v=${release}`;
  const next=`js/domain/trainerDiscovery.js?v=${release}.next`;
  assert.notEqual(current,next);
  assert.match(worker,/const VERSION=`pogo-trades-\$\{RELEASE\}`/);
  assert.match(worker,/SHELL_CACHE=`shell-\$\{VERSION\}`/);
});

test('new HTML never requests an unversioned trainer-discovery module',()=>{
  assert.doesNotMatch(html,/<script src="js\/domain\/trainerDiscovery\.js"><\/script>/);
  assert.match(html,new RegExp(`<script src="js/domain/trainerDiscovery\\.js\\?v=${release.replaceAll('.','\\.')}"><\\/script>`));
});

test('service worker keeps exact release keys and retires old app-shell caches',()=>{
  assert.doesNotMatch(worker,/ignoreSearch\s*:\s*true/);
  assert.match(worker,/url\.searchParams\.get\('v'\)===RELEASE\?releaseAsset\(req,ev\):networkFirst\(req,ev\)/);
  assert.match(worker,/await cacheRequiredShell\(\);\s*if\(matchesRegistration\)await self\.skipWaiting\(\)/);
  assert.match(worker,/self\.clients\.claim\(\)/);
  assert.match(worker,/names\.filter\(isObsoleteTradeAppCache\)\.map\(n=>caches\.delete\(n\)\)/);
  assert.match(worker,/CURRENT_CACHE_NAMES=new Set\(\[SHELL_CACHE,SPRITE_CACHE\]\)/);
  assert.match(worker,/isTradeAppCacheName\(name\)&&!CURRENT_CACHE_NAMES\.has\(name\)/);
});

test('service worker separates required release assets from optional runtime shell assets',()=>{
  assert.match(worker,/const REQUIRED_SHELL_URLS=\[/);
  assert.match(worker,/const LAZY_RELEASE_ASSETS=\[/);
  assert.match(worker,/const OPTIONAL_SHELL_URLS=\[/);
  assert.match(worker,/\.\.\.LAZY_RELEASE_ASSETS\.map\(path=>`\.\/\$\{path\}\?v=\$\{RELEASE\}`\)/);
  assert.match(worker,/const INSTALL_FETCH_CONCURRENCY=8/);
  assert.match(worker,/runBounded\(REQUIRED_SHELL_URLS,INSTALL_FETCH_CONCURRENCY/);
  assert.doesNotMatch(worker,/INSTALL_CACHE|Required shell staging cache|staging\.put/);
  assert.match(worker,/if\(!response\?\.ok\)throw new Error/);
  assert.match(worker,/if\(complete\.some\(response=>!response\)\).*Refusing to activate/s);
  assert.doesNotMatch(worker,/catch\(e\)\{\/\* offline at install time; ok \*\//);
});

test('viewport permits user zoom and does not impose a maximum scale',()=>{
  const viewport=documentHtml.match(/<meta name="viewport" content="([^"]+)"/)?.[1]||'';
  assert.match(viewport,/width=device-width/);
  assert.match(viewport,/initial-scale=1/);
  assert.doesNotMatch(viewport,/user-scalable\s*=\s*no/i);
  assert.doesNotMatch(viewport,/maximum-scale/i);
});

test('a cached old discovery API produces a controlled reload-required state',()=>{
  const releaseDomain=loadDomain(['js/domain/clientRelease.js']).clientRelease;
  const oldDiscovery={fold(){},trainerSuggestions(){return[];}};
  const state=releaseDomain.trainerSearchControlState(oldDiscovery);
  assert.deepEqual(JSON.parse(JSON.stringify(state)),{
    compatible:false,searchDisabled:true,reloadRequired:true,statusKey:'app.updateRequired',
    code:'client/reload-required',missing:['bestTrainerSuggestion']
  });
  assert.match(html,/if\(!requireCompatibleTrainerSearch\(\)\)\{event\.preventDefault\(\);return;\}/);
  assert.match(html,/if\(input\)input\.disabled=true/);
  assert.match(html,/if\(button\)button\.disabled=true/);
  assert.match(html,/find-trainer-reload/);
  assert.match(html,/onclick="reloadCompatibleClient\(\)"/);
  assert.match(html,/name\.startsWith\('shell-pogo-trades-'\)/);
  assert.match(html,/registration\?\.update\?\.\(\)/);
  assert.match(locale,/'app\.updateRequired':'A new version is available\. Refresh to continue\.'/);
});

test('coherent reload restores exact, partial, and interactive trainer search',()=>{
  const domain=loadDomain(['js/domain/priorityValues.js','js/domain/clientRelease.js','js/domain/trainerDiscovery.js']);
  const state=domain.clientRelease.trainerSearchControlState(domain.trainerDiscovery);
  assert.equal(state.compatible,true);
  assert.equal(domain.trainerDiscovery.bestTrainerSuggestion(['ScoopskiPotat0'],'scoo').name,'ScoopskiPotat0');
  assert.equal(domain.trainerDiscovery.bestTrainerSuggestion(['ScoopskiPotat0'],'SCOOPSKIPOTAT0').name,'ScoopskiPotat0');
  assert.match(html,/onkeydown="trainerSearchKeydown\(event\)"/);
  assert.match(html,/onclick="selectTrainerSuggestion\(\$\{index\}\)"/);
  assert.match(html,/event\.key==='ArrowDown'\|\|event\.key==='ArrowUp'/);
  assert.match(html,/event\.key==='Enter'/);
});

test('asset versioning does not change public-share or Firebase behavior',()=>{
  const repository=readFileSync(path.join(root,'js/data/publicShareRepository.js'),'utf8');
  const favoriteCache=readFileSync(path.join(root,'js/data/favoriteShareSessionCache.js'),'utf8');
  assert.match(repository,/client\.read\(`publicShares\/\$\{shareUsername\(username\)\}`\)/);
  assert.match(favoriteCache,/repository\.read\(favorite\.displayName,\{targetUid:favorite\.targetUid\|\|''\}\)/);
  assert.match(html,/publicShares\/\$\{username\}/);
  assert.doesNotMatch(worker,/firebaseio.*cache\.put|firebasedatabase.*cache\.put/);
  assert.match(worker,/if\(isFirebase\(url\)\)return/);
});


// Run the shipped registration code on a Pages-style route. Controlling the
// clock here keeps the replacement policy independent of browser scheduling.
function workerPage(t,{previous=release,observer=true}={}){
  const script=documentHtml.slice(documentHtml.indexOf("if('serviceWorker'in navigator")).split('</script>')[0];
  const window=new EventTarget(),location=new URL('https://apri.invalid/trade-app/?legal=privacy');
  const requests=[],document={readyState:'loading'},registration=new EventTarget();
  window.__POGO_RELEASE_ID=release;
  const serviceWorker={
    controller:previous?{scriptURL:new URL('sw.js?v='+previous,location).href}:null,
    register:url=>{requests.push(url);return Promise.resolve(registration);}
  };
  let notify=null;
  class Observer{
    constructor(listener){this.listener=listener;}
    observe({entryTypes}){
      if(observer==='throws')throw Error('Resource timing unavailable');
      if(entryTypes.includes('resource'))notify=this.listener;
    }
    disconnect(){notify=null;}
  }
  t.mock.timers.enable({apis:['setTimeout']});
  const page={window,document,navigator:{serviceWorker},URL,location,setTimeout,clearTimeout,
    PerformanceObserver:observer?Observer:undefined};
  vm.runInNewContext(script,page);
  return {page,requests,registration,
    resource:()=>notify?.(),observing:()=>!!notify,
    loaded:()=>{document.readyState='complete';window.dispatchEvent(new Event('load'));},
    tick:async ms=>{t.mock.timers.tick(ms);await Promise.resolve();await Promise.resolve();}
  };
}

for(const previous of [null,release]){
  test('worker registration starts immediately on '+(previous?'an unchanged release':'a first visit'),async t=>{
    const {page,requests,registration,observing}=workerPage(t,{previous});
    assert.deepEqual(requests,['./sw.js?v='+release]);
    assert.equal(await page.window.__pogoServiceWorkerRegistration,registration);
    assert(!observing());
  });
}

test('replacement waits for load and a break in the startup requests, then registers once',async t=>{
  const p=workerPage(t,{previous:'older'});
  p.resource();
  await p.tick(1000);
  assert.deepEqual(p.requests,[]);
  p.loaded();
  for(let i=0;i<3;i++){
    await p.tick(400);
    p.resource();
    assert.deepEqual(p.requests,[]);
  }
  await p.tick(499);
  assert.deepEqual(p.requests,[]);
  await p.tick(1);
  assert.deepEqual(p.requests,['./sw.js?v='+release]);
  assert.equal(await p.page.window.__pogoServiceWorkerRegistration,p.registration);
  assert(!p.observing());
  p.loaded();p.resource();
  await p.tick(5000);
  assert.equal(p.requests.length,1);
});

for(const stalled of [false,true]){
  test('worker replacement has a deadline during '+(stalled?'a stalled load':'continuous traffic'),async t=>{
    const p=workerPage(t,{previous:'older'});
    if(!stalled)p.loaded();
    for(let i=0;i<9;i++){await p.tick(400);p.resource();}
    await p.tick(399);
    assert.equal(p.requests.length,0);
    await p.tick(1);
    assert.deepEqual(p.requests,['./sw.js?v='+release]);
    assert(!p.observing());
    p.loaded();await p.tick(1000);
    assert.equal(p.requests.length,1);
  });
}

for(const observer of [false,'throws']){
  test('worker replacement still runs when resource timing '+(observer?'throws':'is absent'),async t=>{
    const p=workerPage(t,{previous:'older',observer});
    await p.tick(1000);
    assert.deepEqual(p.requests,[]);
    p.loaded();
    await p.tick(500);
    assert.deepEqual(p.requests,['./sw.js?v='+release]);
  });
}

test('check the version only once the replacement is active',async t=>{
  const {page,registration}=workerPage(t);
  let polls=0;
  page.initUpdateCheck=()=>{};
  page.checkForUpdate=()=>polls++;
  const source=html.slice(html.indexOf('function startBackgroundStartup()'),html.indexOf('async function startFirebaseStartup('));
  vm.runInNewContext(source+'\nstartBackgroundStartup();',page);
  await Promise.resolve();
  const worker=new EventTarget();
  registration.installing=worker;
  registration.dispatchEvent(new Event('updatefound'));
  for(const state of ['installing','installed','activating','activated','redundant']){
    worker.state=state;
    worker.dispatchEvent(new Event('statechange'));
    assert.equal(polls,['activated','redundant'].includes(state)?1:0,state);
  }
});
