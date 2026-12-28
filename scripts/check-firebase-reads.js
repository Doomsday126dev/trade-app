const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const path=require('node:path');
const vm=require('node:vm');

const controlRoot=path.join(__dirname,'..');
const root=path.resolve(process.env.FIREBASE_READ_SOURCE_DIR||controlRoot);
const indexSource=require('./lib/frontend-source.cjs').readFrontendSource(root);
const registrySource=readFileSync(path.join(controlRoot,'js/data/firebaseReadRegistry.js'),'utf8');
const window={};
vm.runInNewContext(registrySource,{window});
const {READ_SURFACES:releaseSurfaces,SOURCE_CALL_CONTRACT:defaultSourceCallContract,SOURCE_CALL_CONTRACTS={}}=window.PogoData.firebaseReadRegistry;
const runtimeSourceSha=String(process.env.PAGES_RUNTIME_SOURCE_SHA||'').trim();
if(runtimeSourceSha)assert.match(runtimeSourceSha,/^[0-9a-f]{40}$/,'PAGES_RUNTIME_SOURCE_SHA must be a full lowercase SHA');
// Known rollback revisions select their reviewed historical contract. A future
// runtime may use the current contract only when its parsed reads, handler
// hashes, paths, gates and call counts still match it exactly.
// Without a Pages runtime SHA, select the reviewed contract for a recognized release marker.
// Pages always supplies the target SHA;
// this local-only selection must not downgrade an explicitly identified target.
const localReleaseSource=runtimeSourceSha?'':readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8');
const localRecoveryContract=!runtimeSourceSha&&/\bconst RELEASE_ID='(?:2026-10-22\.13[01]|2026-10-25\.13[2-8]|2026-10-26\.(?:139|140|141|142|143|144|145|146|147|148|149)|2026-10-27\.(?:150|151|152|153|154|155))';/.test(localReleaseSource)
  ?SOURCE_CALL_CONTRACTS['27c4bdc3b5266c653b7a0f88df65b90bba0bf2a8']:null;
const localControlContract=!runtimeSourceSha&&/\bconst RELEASE_ID='(?:2026-09-23\.123|2026-10-19\.12[5-7]|2026-10-20\.128|2026-10-22\.129)';/.test(localReleaseSource)
  ?SOURCE_CALL_CONTRACTS['62482523588e5f7a3065936c93bfa043d4d31fb5']:null;
const localCatalogueContract=!runtimeSourceSha&&/\bconst RELEASE_ID='(?:2026-10-27\.(?:156|157|158|159|160)|2026-10-28\.(?:161|162|163|164)|2026-10-29\.(?:165|166|167|168))';/.test(localReleaseSource)
  ?SOURCE_CALL_CONTRACTS['ef0d1fcaa26827564fb29c1029ba6e9a77d6923f']:null;
const localBackgroundContract=!runtimeSourceSha&&/\bconst RELEASE_ID='(?:2026-10-30\.169|2026-10-31\.(?:170|171)|2026-11-10\.(?:172|173)|2026-11-16\.(?:174|175|176))';/.test(localReleaseSource)?SOURCE_CALL_CONTRACTS['8384284d4483a4abcebcc9756e9ecaf92c2893d7']:null;
const localAudit177Contract=!runtimeSourceSha&&/\bconst RELEASE_ID='2026-11-17\.177';/.test(localReleaseSource)?SOURCE_CALL_CONTRACTS['88a7ba3016432fd61a43489caaed99b4063c8fe0']:null;
const localCompact178Contract=!runtimeSourceSha&&/\bconst RELEASE_ID='2026-11-17\.178';/.test(localReleaseSource)?SOURCE_CALL_CONTRACTS['fde027e0cd8d14c651a740930fd42bf45e9aeb10']:null;
const localFavorites179Contract=!runtimeSourceSha&&/\bconst RELEASE_ID='2026-11-18\.179';/.test(localReleaseSource)?SOURCE_CALL_CONTRACTS['e0582c9988b31a9d2f0e4ae535b6544fde8d1d89']:null;
const localDynamax180Contract=!runtimeSourceSha&&/\bconst RELEASE_ID='2026-11-19\.180';/.test(localReleaseSource)?SOURCE_CALL_CONTRACTS['b0fdb2599895370dd6445d49e25ff7885c31b24a']:null;
const localImage181Contract=!runtimeSourceSha&&/\bconst RELEASE_ID='2026-11-28\.181';/.test(localReleaseSource)?SOURCE_CALL_CONTRACTS['f7f3dcd26551918976cca1fa38f7a8cbb25c2615']:null;
const localMaxBackground182Contract=!runtimeSourceSha&&/\bconst RELEASE_ID='2026-11-29\.182';/.test(localReleaseSource)?SOURCE_CALL_CONTRACTS['a905389f87564d94b60879418c9fd90f3dd05521']:null;
const localCalendar183Contract=!runtimeSourceSha&&/\bconst RELEASE_ID='2026-11-29\.183';/.test(localReleaseSource)?SOURCE_CALL_CONTRACTS['8eddeafaa13c8c5af2216c0e0ed6f5f4c4d0a18a']:null;
const localExport184Contract=!runtimeSourceSha&&/\bconst RELEASE_ID='2026-11-29\.184';/.test(localReleaseSource)?SOURCE_CALL_CONTRACTS['df81c5be29930bf2c278d4a2e7ee3cca0630abfb']:null;
const localApri194Contract=!runtimeSourceSha&&/\bconst RELEASE_ID='2026-12-(?:14|17)\.194';/.test(localReleaseSource)?SOURCE_CALL_CONTRACTS['e1581707df94989db895d1f333fde545c4f51e77']:null;
const localApri193Contract=!runtimeSourceSha&&/\bconst RELEASE_ID='2026-12-14\.193';/.test(localReleaseSource)?SOURCE_CALL_CONTRACTS['e1581707df94989db895d1f333fde545c4f51e77']:null;
const localApri192Contract=!runtimeSourceSha&&/\bconst RELEASE_ID='2026-12-14\.192';/.test(localReleaseSource)?SOURCE_CALL_CONTRACTS['e1581707df94989db895d1f333fde545c4f51e77']:null;
const localApri191Contract=!runtimeSourceSha&&/\bconst RELEASE_ID='2026-12-14\.191';/.test(localReleaseSource)?SOURCE_CALL_CONTRACTS['e1581707df94989db895d1f333fde545c4f51e77']:null;
const localApri190Contract=!runtimeSourceSha&&/\bconst RELEASE_ID='2026-12-14\.190';/.test(localReleaseSource)?SOURCE_CALL_CONTRACTS['e1581707df94989db895d1f333fde545c4f51e77']:null;
const localApri189Contract=!runtimeSourceSha&&/\bconst RELEASE_ID='2026-12-13\.189';/.test(localReleaseSource)?SOURCE_CALL_CONTRACTS['e1581707df94989db895d1f333fde545c4f51e77']:null;
const localApri188Contract=!runtimeSourceSha&&/\bconst RELEASE_ID='2026-12-12\.188';/.test(localReleaseSource)?SOURCE_CALL_CONTRACTS['8dd1f10e78dbda81ff8bb55b64e4af2a3791d2d1']:null;
const localCompare186Contract=!runtimeSourceSha&&/\bconst RELEASE_ID='2026-12-12\.(?:186|187)';/.test(localReleaseSource)?SOURCE_CALL_CONTRACTS['94f90d5767d543288ebc3c5ce36be8731d768267']:null;
const localExport185Contract=!runtimeSourceSha&&/\bconst RELEASE_ID='2026-11-29\.185';/.test(localReleaseSource)?SOURCE_CALL_CONTRACTS['ced6be69ea5adc969a67eddba9181e4a7a67a732']:null;
const {createCliReadInventory,reconcileReadSites,expressionKey}=require('./lib/firebase-read-sites.cjs');
const cliReads=createCliReadInventory(root);
const actualReadSites=cliReads.direct();
const releaseMarker=/\bconst RELEASE_ID='([0-9.-]+)';/.exec(readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8'))?.[1];
const linking=require('./lib/apri-195-reads.cjs').releaseContract(runtimeSourceSha,releaseMarker,SOURCE_CALL_CONTRACTS['67974fd07787b14c75223e3a5fb77fabdcd5cbba']);
const SOURCE_CALL_CONTRACT=SOURCE_CALL_CONTRACTS[runtimeSourceSha]||linking||localApri194Contract||localApri193Contract||localApri192Contract||localApri191Contract||localApri190Contract||localApri189Contract||localApri188Contract||localCompare186Contract||localExport185Contract||localExport184Contract||localCalendar183Contract||localMaxBackground182Contract||localImage181Contract||localDynamax180Contract||localFavorites179Contract||localCompact178Contract||localAudit177Contract||localBackgroundContract||localCatalogueContract||localRecoveryContract||localControlContract||defaultSourceCallContract;
const READ_SURFACES=Object.freeze([...releaseSurfaces,...(linking?.localSurfaces||[])]);
const inventory=reconcileReadSites(actualReadSites,SOURCE_CALL_CONTRACT.directReadSites,SOURCE_CALL_CONTRACT.readHandlerHashes);
const repositoryInventory=cliReads.repository();
assert.deepEqual(repositoryInventory.map(site=>[site.file,expressionKey(site.expression)]),
  Array.from(SOURCE_CALL_CONTRACT.repositoryCalls,site=>[site.file,expressionKey(site.expression)]),
  'Repository read sites changed; review exact calls, not just file membership');
assert.equal(inventory.filter(site=>site.operation==='get').length,SOURCE_CALL_CONTRACT.directGetCount);
for(const site of inventory){
  assert.ok(READ_SURFACES.some(surface=>surface.id===site.surfaceId),`Unregistered surface for ${site.handler}`);
  for(const field of ['normalizedPath','executionSurface','featureGate','audience','ownerScope','consumer','status','classification','justification']){
    assert.ok(typeof site[field]==='string'&&site[field].length>0&&!site[field].includes('UNKNOWN'),`Read site lacks ${field}: ${site.handler}`);
  }
}

const requiredFields=['id','path','method','breadth','ownerScope','audience','consumers','status'];
const validScopes=new Set(['public','session','screen','selectedTrainer','legacyAdmin']);
const validBreadths=new Set(['exact','broad','dynamic']);
const validStatuses=new Set(['transitional','retained','planned_retirement','candidate_inactive']);

assert.ok(READ_SURFACES.length>0,'Firebase read registry must not be empty');
assert.equal(new Set(READ_SURFACES.map(entry=>entry.id)).size,READ_SURFACES.length,'Firebase read registry IDs must be unique');
for(const entry of READ_SURFACES){
  for(const field of requiredFields)assert.ok(entry[field]!==undefined,`Read registry entry ${entry.id||'<missing>'} lacks ${field}`);
  assert.ok(validScopes.has(entry.ownerScope),`Read registry entry ${entry.id} has an invalid owner scope`);
  assert.ok(validBreadths.has(entry.breadth),`Read registry entry ${entry.id} has an invalid breadth`);
  assert.ok(validStatuses.has(entry.status),`Read registry entry ${entry.id} has an invalid lifecycle status`);
  assert.ok(Array.isArray(entry.consumers)&&entry.consumers.length>0,`Read registry entry ${entry.id} must name a consumer`);
}

function directCallCount(name){
  // Count parsed calls, not comment or string text such as the reviewed
  // conditional-publication explanation mentioning get().
  return actualReadSites.filter(site=>site.operation===name).length;
}
function occurrenceCount(needle){return indexSource.split(needle).length-1;}
function sourceBetween(start,end){
  const startAt=indexSource.indexOf(start);
  const endAt=indexSource.indexOf(end,startAt);
  assert.notEqual(startAt,-1,`Missing registered source marker: ${start}`);
  assert.notEqual(endAt,-1,`Missing registered source marker: ${end}`);
  return indexSource.slice(startAt,endAt);
}

assert.equal(directCallCount('get'),SOURCE_CALL_CONTRACT.directGetCount,
  'Unregistered direct Firebase get() call detected; update the explicit registry and this contract intentionally');
assert.equal(directCallCount('onValue'),SOURCE_CALL_CONTRACT.directOnValueCount,
  'Unregistered direct Firebase onValue() call detected; update the explicit registry and this contract intentionally');
assert.equal(occurrenceCount('managedFirebaseClient.listen('),SOURCE_CALL_CONTRACT.managedListenCount,
  'Managed Firebase listener entry points changed; register the lifecycle wiring intentionally');
for(const contract of SOURCE_CALL_CONTRACT.needles){
  assert.equal(occurrenceCount(contract.text),contract.count,
    `Firebase read wiring changed for registered source call: ${contract.text}`);
}
for(const handlerContract of SOURCE_CALL_CONTRACT.unchangedHandlerBlocks){
  const handlerHash=createHash('sha256')
    .update(sourceBetween(handlerContract.start,handlerContract.end))
    .digest('hex');
  assert.equal(handlerHash,handlerContract.sha256,
    `Existing Firebase snapshot behavior changed at ${handlerContract.start}`);
}

const repositoryCallFiles=[...new Set(repositoryInventory.map(site=>site.file))].sort();
assert.deepEqual(repositoryCallFiles,Array.from(SOURCE_CALL_CONTRACT.repositoryFiles).sort(),
  'A repository Firebase read/listen call was added outside the registered data-access files');

const expectedBroad=[...SOURCE_CALL_CONTRACT.broadSubscribePaths].sort();
const registeredBroad=READ_SURFACES
  .filter(entry=>entry.method==='onValue'&&entry.breadth==='broad')
  .map(entry=>entry.path).sort();
assert.deepEqual(Array.from(registeredBroad),Array.from(expectedBroad),
  'Broad onValue paths must be fully represented in the read registry');
const requiredOwnedExactPaths=[
  'users/{currentUsername}','wishlist/{currentUsername}','dynamax/{currentUsername}',
  'gmax/{currentUsername}','costumes/{currentUsername}','have/{currentUsername}',
  'authIndex/{currentUid}','userCommunities/{currentUid}','pendingDecrements/{username}'
];
const registeredExact=new Set(READ_SURFACES
  .filter(entry=>entry.method==='onValue'&&entry.breadth==='exact')
  .map(entry=>entry.path));
for(const exactPath of requiredOwnedExactPaths){
  assert.ok(registeredExact.has(exactPath),`Owned exact read is not registered: ${exactPath}`);
}

const literalSubscriptions=[...indexSource.matchAll(/subscribePath\(\s*['"]([^'"]+)['"]\s*\)/g)].map(match=>match[1]);
for(const pathName of literalSubscriptions){
  assert.ok(expectedBroad.includes(pathName),`Literal subscribePath(${pathName}) is not registered`);
}
assert.ok(indexSource.includes("if(!['wishlist','dynamax','gmax','costumes'].includes(type))return;"),
  'Legacy lazy list subscriptions must remain explicitly constrained');
assert.ok(indexSource.includes('subscribePath(`pendingDecrements/${cur}`);'),
  'Current-user pending decrement listener must remain exact');
assert.ok(!indexSource.includes('_activeSubs'),
  'Legacy _activeSubs ownership must not coexist with managed listeners');
assert.ok(!indexSource.includes('_activeShareSubs'),
  'Legacy _activeShareSubs ownership must not coexist with managed listeners');
assert.ok(indexSource.includes("managedListenerLifecycle.subscribePublic({...options,key:'public:loginDirectory'})"),
  'loginDirectory must use the managed public listener scope');
assert.ok(indexSource.includes('managedListenerLifecycle.subscribeSession({...options,key:`session:${path}`})'),
  'Protected subscribePath listeners must use the managed session scope');
assert.ok(indexSource.includes('managedListenerLifecycle.subscribeLegacyAdmin({'),
  'Retained broad admin listeners must use the legacyAdmin scope');
assert.ok(indexSource.includes('managedListenerLifecycle.subscribeSelectedTrainer({'),
  'Share listeners must use selected-trainer ownership');
const shareSubscriptions=sourceBetween('function ensureShareViewSubscriptions(username){','async function openShareViewFromRequest');
assert.ok(shareSubscriptions.includes('publicShares/${username}'),
  'Selected-trainer subscriptions must use the public projection');
assert.ok(!shareSubscriptions.includes('authenticated:true')&&!shareSubscriptions.includes('shareDataPaths('),
  'Selected-trainer subscriptions must not fall back to private trainer records');
assert.ok(indexSource.includes('const NARROW_READ_CLIENT_ENABLED=true;'),
  'Narrow-read client must be enabled after retiring broad private consumers');
assert.ok(indexSource.includes('const LEGACY_BROAD_READS_ENABLED=false;'),
  'Legacy broad startup reads must be disabled');
assert.ok(indexSource.includes('return NARROW_READ_CLIENT_ENABLED&&!LEGACY_BROAD_READS_ENABLED;'),
  'Exact and legacy owned-data listeners must be mutually exclusive');
assert.ok(indexSource.includes("managedOwnedDataCoordinator?.subscribeList(type)"),
  'Lazy owned lists must route through the exact-read coordinator when enabled');
assert.ok(indexSource.includes("managedOwnedDataCoordinator?.subscribeSurface('pendingDecrements')"),
  'Pending decrements must route through the exact-read coordinator when enabled');
const logoutSource=sourceBetween('function logout(){','// ── NAV');
assert.ok(logoutSource.indexOf("managedListenerLifecycle.deactivateSession('logout');")<logoutSource.indexOf('cur=null;'),
  'Logout must invalidate protected listeners before clearing app identity');
assert.ok(logoutSource.indexOf('clearOwnedSession();')<logoutSource.indexOf('cur=null;'),
  'Logout must clear protected cache and queue state before clearing app identity');
assert.ok(logoutSource.indexOf('cur=null;')<logoutSource.indexOf('firebaseSignOut(auth)'),
  'Logout must clear local app identity before Firebase sign-out');
const authObserverSource=sourceBetween('function bindAuthObserver(){','function waitForAuthState');
assert.ok(authObserverSource.indexOf("managedListenerLifecycle.deactivateSession('auth_loss');")<authObserverSource.indexOf("currentAuthUid=user?.uid||'';"),
  'Auth loss must invalidate protected listeners before clearing the authenticated UID');
assert.ok(authObserverSource.indexOf("suspendOwnedSession('auth_loss');")<authObserverSource.indexOf("currentAuthUid=user?.uid||'';"),
  'Auth loss must lock protected cache and queue state before clearing the authenticated UID');
const publicShareHandler=sourceBetween('function onPublicShareSnapshot(username,snap){','function ensureShareViewSubscriptions(username){');
assert.ok(!publicShareHandler.includes('saveLocal('),
  'Selected-trainer snapshots must remain runtime-only and outside the protected persisted cache');
assert.ok(indexSource.includes('managedSessionCache.writeData(normalizeData(s))'),
  'Protected session-cache writes must pass through the session cache boundary');
assert.ok(indexSource.includes('managedSessionCache.writeQueue(syncQueue||{})'),
  'Pending sync writes must pass through the owner-bound queue boundary');
assert.ok(!indexSource.includes("const SYNC_QUEUE_KEY='pogoSyncQueue_v1';"),
  'The unowned legacy sync queue must not remain active');
// These exact contracts use the reviewed bundled adapter, including its byte-for-byte prelude check.
const backgroundBundle=!!linking||!!localBackgroundContract||[SOURCE_CALL_CONTRACTS['8384284d4483a4abcebcc9756e9ecaf92c2893d7'],
  SOURCE_CALL_CONTRACTS['8dd1f10e78dbda81ff8bb55b64e4af2a3791d2d1'],
  SOURCE_CALL_CONTRACTS['88a7ba3016432fd61a43489caaed99b4063c8fe0']].includes(SOURCE_CALL_CONTRACT);
if(backgroundBundle){
  const cacheSource=readFileSync(path.join(root,'js/domain/cacheAdapters.js'),'utf8').replace('})(window);',"})(typeof window!=='undefined'?window:globalThis);");
  assert.ok(readFileSync(path.join(root,'js/domain/backgroundPersistence.js'),'utf8').startsWith('// Owner-data adapter prelude: exact cacheAdapters.js source; checked by build-background-runtime.cjs.\n'+cacheSource+'\n// END OWNER-DATA ADAPTER PRELUDE\n'),'Owner-data bundle must preserve the exact cache adapter');
}
const moduleOrder=[
  'js/domain/publicSharePublication.js','js/i18n/locales/en.js','js/i18n/core.js','js/services/firebaseClient.js',
  'js/data/subscriptionManager.js','js/data/listenerLifecycle.js','js/data/sessionCacheBoundary.js',
  'js/data/currentUserRepository.js','js/data/ownedDataCoordinator.js','js/data/publicShareRepository.js',
  backgroundBundle?'js/domain/backgroundPersistence.js':'js/domain/cacheAdapters.js'
];
let previous=-1;
for(const modulePath of moduleOrder){
  const at=indexSource.indexOf(`<script src="${modulePath}?v=`);
  assert.ok(at>previous,`Read-boundary module load order is invalid at ${modulePath}`);
  previous=at;
}
assert.ok(previous<indexSource.indexOf('<script src="js/app/application.js?v='),
  'Read-boundary modules must load before the signed-in application script');

if(process.argv.includes('--inventory'))console.log(JSON.stringify({schemaVersion:1,directReads:inventory,managedListenerCount:SOURCE_CALL_CONTRACT.managedListenCount,repositoryReads:repositoryInventory,repositoryFiles:SOURCE_CALL_CONTRACT.repositoryFiles},null,2));
else console.log(`Firebase read registry checks passed (${READ_SURFACES.length} surfaces; ${SOURCE_CALL_CONTRACT.directGetCount} get; ${SOURCE_CALL_CONTRACT.directOnValueCount} onValue).`);
