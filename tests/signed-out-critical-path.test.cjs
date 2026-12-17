const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');

const root=path.join(__dirname,'..');
const html=require('../scripts/lib/frontend-source.cjs').readFrontendSource(root);

function between(start,end){
  const from=html.indexOf(start),to=html.indexOf(end,from);
  assert.notEqual(from,-1,`missing ${start}`);
  assert.notEqual(to,-1,`missing ${end}`);
  return html.slice(from,to);
}

test('accessible pre-auth markup precedes the optional application script graph',()=>{
  const preauth=html.indexOf('id="preauth-pg"');
  const firstAppScript=html.indexOf('<script src="data.js');
  assert.ok(preauth>0&&preauth<firstAppScript);
  assert.match(html,/id="login-pg" data-bootstrap-pending="true" aria-busy="true"/);
  assert.match(html,/id="preauth-pg" class="login-bootstrap-status" aria-labelledby="preauth-title" role="status" aria-live="polite" aria-atomic="true" aria-busy="true"/);
  assert.match(html,/id="preauth-title" data-i18n="app\.preparing">Preparing your trade list/);
  assert.match(html,/id="login-user"[\s\S]+disabled data-bootstrap-disabled="true"/);
  assert.match(html,/id="app" style="display:none"/);
});

test('the first paint uses stable local system fonts without a font-network dependency',()=>{
  assert.doesNotMatch(html,/fonts\.googleapis\.com|fonts\.gstatic\.com/);
  const shell=readFileSync(path.join(root,'css/app.css'),'utf8');
  assert.doesNotMatch(shell,/@font-face|@import|url\([^)]*\.woff2?/i);
  assert.match(shell,/--font:'Apri Inter',system-ui,-apple-system/);
  assert.match(html,/--mono:ui-monospace,SFMono-Regular/);
});

test('startup keeps App Check and background work behind the protected feature request',()=>{
  assert.match(html,/function afterFirstPaint\(task\)[\s\S]+requestAnimationFrame\(\(\)=>requestAnimationFrame/);
  const boot=between('function bootPogoApp(){','window.__pogoAppReadyPromise=');
  assert.match(boot,/if\(!window\.__pogoShellReady\)showPreAuth\(\)[\s\S]+afterFirstPaint\(\(\)=>\{\s*startBackgroundStartup\(\);\s*startFirebaseStartup\(shareReq\)/);
  assert.doesNotMatch(boot,/\bbuildAcItems\(\);/);
  assert.doesNotMatch(boot,/\bloadTypeCache\(\);/);
  assert.doesNotMatch(boot,/if\(s&&allData\.users\?\.\[s\]\)\{cur=s;showApp\(\);\}/);
  assert.match(html,/function ensureFullApp\(reason='feature-request'\)[\s\S]+protectedRequestedAt[\s\S]+loadFeatureScripts/);
  assert.match(html,/<template id="pogo-feature-assets">[\s\S]+data\.js[\s\S]+<\/template>/);
});

test('Auth-only bootstrap starts in the head and reuses one Firebase app without exposing data',()=>{
  const early=between('window.__pogoEarlyAuth=','startPogoEarlyAuth().catch');
  assert.match(early,/firebase-app\.js[\s\S]+firebase-auth\.js/);
  assert.doesNotMatch(early,/firebase-database\.js|firebase-app-check\.js|ReCaptcha/);
  assert.match(early,/state\.user=user\|\|null;state\.stateKnown=true/);
  assert.doesNotMatch(early,/bootstrapDisabled|login-user|login-pg/);
  assert.doesNotMatch(early,/document\.getElementById\('app'\)[\s\S]+style\.display='flex'/);
  assert.match(html,/startPogoEarlyAuth\(\)[\s\S]+firebaseDatabaseHandle=getDatabase\(fbApp,url\)/);
  assert.match(html,/fbApp=early\?\.app\|\|initializeApp/);
  assert.match(html,/auth=early\?\.auth\|\|getAuth/);
});

test('signed-out shell loads only fallback plus active locale and defers catalogs',()=>{
  const loader=between('(function(){\n  const RELEASE_ID=window.__POGO_RELEASE_ID;','\n})();\n</script>');
  const early=between('window.__pogoEarlyAuth=','startPogoEarlyAuth().catch');
  assert.match(loader,/loadScript\(`js\/i18n\/locales\/en\.js/);
  assert.match(loader,/if\(normalized!==\'en\'\)await loadScript/);
  assert.match(loader,/match\(\/js\\\/i18n\\\/locales/);
  assert.match(loader,/ensureFullApp\('restored-session'\)/);
  assert.doesNotMatch(early,/data\.js|pokemonNames|backgroundCatalog|accountSync|eventPresentation/);
});

test('cached private UI cannot replace pre-auth before Firebase Auth restoration',()=>{
  const startup=between('async function startFirebaseStartup(shareReq){','// ── BOOT');
  assert.match(startup,/setupFirebase\(FIREBASE_URL\);\s*const restoredUser=await waitForAuthState\(\)/);
  assert.match(startup,/restoredUser&&auth\?\.currentUser\?\.uid===restoredUser\.uid&&currentAuthUid===restoredUser\.uid&&cur/);
  assert.doesNotMatch(startup,/showApp\(\)[\s\S]+waitForAuthState/);
  const observer=between('function bindAuthObserver(){','function waitForAuthState(');
  assert.match(observer,/firebaseDataProtectionReady&&auth\?\.currentUser\?\.uid===user\.uid[\s\S]+showApp\(\)/);
  for(const fn of ['showConfig','showLogin'])assert.match(between(`function ${fn}(`,'\n}'),/hidePreAuth\(\)/);
  assert.match(between('function showApp(){','const renderFrame='),/hidePreAuth\(\)/);
});

test('restored startup failures expose a recoverable login state instead of a permanent preparing shell',()=>{
  const startup=between('async function startFirebaseStartup(shareReq){','// ── BOOT');
  assert.match(startup,/catch\(error\)[\s\S]+if\(shareReq\)renderUnavailableShareView[\s\S]+else showBootError\(error\)/);
  assert.match(between('function showBootError(','function showConfig('),/hidePreAuth\(\)[\s\S]+completeLoginBootstrap\(\)/);
});

test('RTDB handles and listeners fail closed until App Check initialization succeeds',()=>{
  const setup=between('function setupFirebase(url=FIREBASE_URL){','async function ensureFirebaseIdentity');
  assert.match(setup,/firebaseDatabaseHandle=getDatabase\(fbApp,url\)/);
  assert.doesNotMatch(setup,/\bdb=getDatabase\(fbApp\)/);
  assert.doesNotMatch(setup,/\bfbOn=true/);
  const protection=between('function ensureFirebaseDataProtection(){','const DB=');
  assert.match(protection,/if\(!status\?\.ok\)throw/);
  assert.match(protection,/activateFirebaseDataClient\(\)/);
  assert.match(protection,/catch\(error=>\{\s*db=null;fbOn=false;firebaseDataProtectionReady=false/);
  assert.match(html,/function startListener\(\)\{\s*if\(!firebaseDataProtectionReady\|\|!db\)return false/);
  assert.match(html,/function ensureProtectedSubscriptions\(\)\{\s*if\(!firebaseDataProtectionReady\|\|!db/);
});

test('Request Access cannot persist locally or remotely before App Check readiness',()=>{
  const submit=between('async function submitRequest(){','async function decideMemberRequest');
  const guard=submit.indexOf('await ensureFirebaseDataProtection()');
  const remoteWrite=submit.indexOf("set(ref(db,`googleAdmission/requests/${identity.uid}`)");
  assert.ok(guard>0&&guard<remoteWrite);
  assert.doesNotMatch(submit,/getLocal\(|saveLocal\(|localStorage|sessionStorage/);
  assert.ok(submit.indexOf('if(!built.ok)')>0&&submit.indexOf('if(!built.ok)')<remoteWrite);
  assert.match(submit,/if\(!current\(\)\)return;[\s\S]*request\.unconfirmed[\s\S]*request\.sendFailed/);
});

test('signed-in catalog and preference caches initialize only inside showApp',()=>{
  const showApp=between('function showApp(){','const renderFrame=');
  assert.match(showApp,/syncSpeedAddMode\(\)/);
  assert.match(showApp,/buildAcItems\(\)/);
  assert.match(showApp,/pogo:signed-in-ready/);
});
