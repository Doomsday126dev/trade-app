const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const path=require('node:path');
const root=process.env.INCIDENT_SOURCE_ROOT||path.join(__dirname,'..');
const {seed,routeEmulators:installEmulators,login,settled,account,adminData}=require('./support/favoriteBrowserFixtures.cjs');
test.use({serviceWorkers:'block'});
test.skip(process.env.POGO_SAVING_EMULATORS!=='1','Run with the isolated Auth/RTDB incident emulators.');

function routeEmulators(page,fixture,options){
  return installEmulators(page,fixture,{candidate:true,appFlags:true,...options});
}

async function openSharedList(page,fixture){
  await page.locator('#nav-find').click();
  await page.locator('#trainer-mode-trainers').click();
  await page.locator('#find-trainer-input').fill(fixture.other);
  await page.locator('.trainer-suggestion').filter({hasText:fixture.other}).first().click();
  await expect(page.locator('#share-view.active .share-pcard')).toContainText('Eevee');
}
async function privateDataAbsent(page,fixture){
  expect(await page.evaluate(({targetUid,other})=>[
    allData.authIndex[targetUid],allData.users[other]?.privateNote,
    window.__incidentPrivateReads
  ],fixture)).toEqual([undefined,undefined,0]);
}

test('returning ordinary login migrates wants, preserves Favorite evidence and permits acknowledged edit/remove across restored login',async({page,browser})=>{
  const fixture=await seed();await routeEmulators(page,fixture);await login(page,fixture);await settled(page);
  expect(await page.evaluate(()=>allData.users[cur]?.isAdmin===true)).toBe(false);
  const evidence=await page.evaluate(()=>({authority:accountSyncProjectionReady(),state:accountSyncUiState.state,local:allData,history:ensureTrainerHistoryStore().read(),raw:localStorage.getItem(ensureTrainerHistoryStore().retainedKey)}));
  expect(evidence.authority).toBe(true);expect(evidence.state).toBe('review-required');
  expect(evidence.local.users[fixture.other]).toBeUndefined();expect(evidence.local.authIndex[fixture.targetUid]).toBeUndefined();
  expect(evidence.history.favorites).toHaveLength(0);expect(JSON.parse(evidence.raw).snapshots[fixture.other.toLowerCase()]).toEqual(fixture.history.snapshots[fixture.other.toLowerCase()]);
  const initial=await account(fixture),candidate=Object.values(initial.recoveryCandidates)[0];
  expect(candidate.values.displayName).toBe(fixture.other);expect(Object.keys(candidate.values.tagIds)).toHaveLength(1);
  await page.evaluate(()=>{switchTab('trainers');focusTrainerDiscoveryMode('favorites');renderTrainerQuickLists();});
  await expect(page.locator('[data-preserved-favorites]')).toContainText(fixture.other);await expect(page.locator('[data-preserved-favorites]')).toContainText('Nearby');
  await page.evaluate(()=>{switchTab('mylist');openCombinedEditor(combinedGroups().findIndex(group=>group[0].name==='Pikachu'));});
  await require('./helpers/current-want-controls.cjs').priority(page,'M');await page.locator('#combined-save').click();await settled(page);
  await expect(page.locator('#combined-editor-modal')).toBeHidden();
  expect(Object.values((await account(fixture)).tradeEntries).find(e=>!e.deleted).values.priority).toBe('M');
  await page.reload();
  await expect.poll(()=>page.evaluate(()=>typeof managedAccountSyncRuntime!=='undefined'&&managedAccountSyncRuntime?.projectionReady),{timeout:30000}).toBe(true);
  await settled(page);expect(await page.evaluate(()=>auth.currentUser.uid)).toBe(fixture.uid);
  expect(Object.keys((await account(fixture)).migrations)).toEqual(Object.keys(initial.migrations));
  await page.evaluate(()=>{switchTab('mylist');openCombinedEditor(combinedGroups().findIndex(group=>group[0].name==='Pikachu'));});
  await page.locator('#wants-remove').click();await page.locator('#confirm-want-remove').click();await settled(page);
  expect(Object.values((await account(fixture)).tradeEntries).every(e=>e.deleted)).toBe(true);
  const second=await browser.newContext({serviceWorkers:'block'}),otherPage=await second.newPage();
  try{await routeEmulators(otherPage,fixture,{legacy:false});await login(otherPage,fixture);await settled(otherPage);expect(await otherPage.evaluate(()=>productDeclarations().entries.some(e=>e.name==='Pikachu'))).toBe(false);}
  finally{await second.close();}
});

test('pending journal survives a page restart and ordinary listener recovery while an unrelated Favorite needs review',async({page})=>{
  const fixture=await seed();await routeEmulators(page,fixture);await login(page,fixture);await settled(page);
  const migrations=Object.keys((await account(fixture)).migrations);
  await page.evaluate(()=>{window.__incidentRejectWrites=true;switchTab('mylist');openCombinedEditor(combinedGroups().findIndex(group=>group[0].name==='Pikachu'));});
  await require('./helpers/current-want-controls.cjs').priority(page,'L');await page.locator('#combined-save').click();
  await expect(page.locator('#combined-editor-modal')).toBeHidden();
  await expect.poll(()=>page.evaluate(async()=>(await managedAccountSyncRuntime.snapshot()).pendingCount)).toBe(1);
  expect(Object.values((await account(fixture)).tradeEntries)[0].values.priority).toBe('H');
  await page.reload();await expect.poll(()=>page.evaluate(()=>typeof managedAccountSyncRuntime!=='undefined'&&managedAccountSyncRuntime?.projectionReady),{timeout:30000}).toBe(true);await settled(page);
  expect(Object.values((await account(fixture)).tradeEntries)[0].values.priority).toBe('L');
  expect(Object.keys((await account(fixture)).migrations)).toEqual(migrations);
  await page.evaluate(()=>window.__incidentListenerFailure(Object.assign(new Error('transient transport loss'),{code:'account-sync/network-failed'})));
  await expect.poll(()=>page.evaluate(()=>accountSyncUiState.listenerHealthy)).toBe(false);
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await expect.poll(()=>page.evaluate(()=>accountSyncProjectionReady()),{timeout:30000}).toBe(true);await settled(page);
  expect(Object.keys((await account(fixture)).migrations)).toEqual(migrations);
});

test('an unavailable resolver cannot turn public list data into a saved Favorite',async({page})=>{
  const fixture=await seed();await routeEmulators(page,fixture,{legacy:false});
  let attempts=0;
  await page.route('http://127.0.0.1:4198/',route=>{attempts++;return route.abort();});
  // Local App Check boundary only. No third party service is contacted.
  await page.route('http://127.0.0.1:4198/__test/token',route=>route.fulfill({json:{token:'local-only'},headers:{'access-control-allow-origin':'*'}}));
  await login(page,fixture);await settled(page);await openSharedList(page,fixture);
  await page.locator('#share-view [data-share-action=favorite]').click();
  await expect(page.locator('#toast')).toContainText('Favorite not saved');
  expect(attempts).toBeGreaterThan(0);
  expect((await account(fixture)).favorites||{}).toEqual({});
  expect(await page.evaluate(other=>ensureTrainerHistoryStore().isFavorite(other),fixture.other)).toBe(false);
  await expect(page.locator('#share-view [data-share-action=favorite-remove]')).toHaveCount(0);
  await privateDataAbsent(page,fixture);
});

test('with the resolver disabled, the legacy fallback still requires a verified identity',async({page})=>{
  const fixture=await seed();await routeEmulators(page,fixture,{candidate:false});
  await page.route('**/js/domain/favoriteCapabilities.js*',route=>route.fulfill({contentType:'text/javascript',body:'window.PogoDomain.favoriteCapabilities=Object.freeze({resolverEnabled:false,pickerEnabled:false});'}));
  await login(page,fixture);await settled(page);
  await page.evaluate(other=>toggleTrainerFavorite(other),fixture.other);
  await expect(page.locator('#toast')).toContainText('account identity is unavailable');
  expect((await account(fixture)).favorites||{}).toEqual({});
  expect(await page.evaluate(other=>ensureTrainerHistoryStore().isFavorite(other),fixture.other)).toBe(false);
  await openSharedList(page,fixture);
  await page.locator('#share-view [data-share-action=favorite]').click();
  await expect(page.locator('#toast')).toContainText('account identity is unavailable');
  expect((await account(fixture)).favorites||{}).toEqual({});
  await privateDataAbsent(page,fixture);
});

test('retryable admission and App Check failures retain the open draft until an acknowledged retry',async({page})=>{
  const fixture=await seed();await routeEmulators(page,fixture);await login(page,fixture);await settled(page);
  await page.evaluate(()=>{switchTab('mylist');openCombinedEditor(combinedGroups().findIndex(group=>group[0].name==='Pikachu'));window.__incidentGet=get;get=async()=>{throw Object.assign(new Error('transport unavailable'),{code:'account-sync/network-failed'});};});
  await require('./helpers/current-want-controls.cjs').priority(page,'L');await page.locator('#combined-save').click();
  await expect(page.locator('#combined-error')).toContainText('draft is still here');await expect(page.locator('#combined-priority')).toHaveValue('L');
  expect(Object.values((await account(fixture)).tradeEntries)[0].values.priority).toBe('H');
  await page.evaluate(()=>{get=window.__incidentGet;});await page.locator('#combined-save').click();await settled(page);
  expect(Object.values((await account(fixture)).tradeEntries)[0].values.priority).toBe('L');
  await page.evaluate(()=>{window.__incidentAppCheckFailed=true;firebaseDataProtectionReady=false;firebaseDataProtectionPromise=null;});
  expect(await page.evaluate(()=>recoverAccountSyncAfterReconnect().then(()=>false,()=>true))).toBe(true);
  await page.evaluate(()=>{window.__incidentAppCheckFailed=false;});await page.evaluate(()=>recoverAccountSyncAfterReconnect());await settled(page);
  expect(await page.evaluate(()=>auth.currentUser.uid)).toBe(fixture.uid);
});

for(const entryPoint of ['Trainers','shared list'])test(`existing canonical Favorite removal from ${entryPoint} is acknowledged under own-account reads`,async({page})=>{
  const fixture=await seed();
  const vm=require('node:vm'),{webcrypto}=require('node:crypto'),window={crypto:webcrypto,btoa:value=>Buffer.from(value,'binary').toString('base64')};
  const context=vm.createContext({window,Uint8Array,unescape,encodeURIComponent});
  for(const name of ['accountSyncModel','accountSyncMerge'])vm.runInContext(fs.readFileSync(path.join(root,'js/domain',name+'.js'),'utf8'),context);
  const operation=await window.PogoDomain.accountSyncModel.createOperation({ownerUid:fixture.uid,entityType:'favorite',entityId:fixture.targetUid,identity:{targetUid:fixture.targetUid},kind:'add',patch:{displayName:fixture.other},baseGeneration:0,generation:1,baseFieldRevisions:{displayName:0},clientAt:1},{crypto:webcrypto});
  expect(operation.ok).toBe(true);
  const entity=window.PogoDomain.accountSyncMerge.mergeOperation(null,operation.value,{acceptedAt:1}).value;
  expect((await adminData('PUT',`accountSync/${fixture.uid}/favorites/${fixture.targetUid}`,entity)).status).toBe(200);
  await routeEmulators(page,fixture,{legacy:false});await login(page,fixture);await settled(page);
  expect(await page.evaluate(other=>ensureTrainerHistoryStore().isFavorite(other),fixture.other)).toBe(true);
  let confirmed=0;
  page.on('dialog',async dialog=>{expect(dialog.type()).toBe('confirm');confirmed++;await dialog.accept();});
  if(entryPoint==='shared list'){
    await openSharedList(page,fixture);
    await page.locator('#share-view [data-share-action=favorite-remove]').click();
  }else{
    await page.locator('#nav-find').click();
    await page.locator('#trainer-mode-favorites').click();
    const card=page.locator('.favorite-card-shell').filter({hasText:fixture.other});
    await card.locator('.favorite-card-more').click();
    await card.locator('[data-trainer-action=remove]').click();
  }
  expect(confirmed).toBe(1);
  await expect.poll(()=>page.evaluate(other=>ensureTrainerHistoryStore().isFavorite(other),fixture.other)).toBe(false);
  await settled(page);expect((await account(fixture)).favorites[fixture.targetUid].deleted).toBe(true);
  await privateDataAbsent(page,fixture);
  await page.reload();await expect.poll(()=>page.evaluate(()=>typeof managedAccountSyncRuntime!=='undefined'&&managedAccountSyncRuntime?.projectionReady),{timeout:30000}).toBe(true);
  expect(await page.evaluate(other=>ensureTrainerHistoryStore().isFavorite(other),fixture.other)).toBe(false);
});


test('full browser process restart restores Auth and acknowledges retained pending work',async({browserName})=>{
  const {chromium,webkit}=require('@playwright/test');
  const os=require('node:os');
  const fixture=await seed(),profile=fs.mkdtempSync(path.join(os.tmpdir(),'incident-profile-'));
  const type=browserName==='webkit'?webkit:chromium,use=test.info().project.use;
  const options={baseURL:String(use.baseURL||'http://localhost:4187'),headless:true,serviceWorkers:'block',viewport:use.viewport,userAgent:use.userAgent,isMobile:use.isMobile,hasTouch:use.hasTouch,deviceScaleFactor:use.deviceScaleFactor};
  let context=await type.launchPersistentContext(profile,options);
  try{
    let page=context.pages()[0]||await context.newPage();await routeEmulators(page,fixture);await login(page,fixture);await settled(page);
    const migrations=Object.keys((await account(fixture)).migrations);
    await page.evaluate(()=>{window.__incidentRejectWrites=true;switchTab('mylist');openCombinedEditor(combinedGroups().findIndex(group=>group[0].name==='Pikachu'));});
    await require('./helpers/current-want-controls.cjs').priority(page,'L');await page.locator('#combined-save').click();
    await expect.poll(()=>page.evaluate(async()=>(await managedAccountSyncRuntime.snapshot()).pendingCount)).toBe(1);
    expect(Object.values((await account(fixture)).tradeEntries)[0].values.priority).toBe('H');
    await context.close();
    context=await type.launchPersistentContext(profile,options);page=context.pages()[0]||await context.newPage();
    await routeEmulators(page,fixture,{legacy:false});await page.goto('./?saving-incident-restarted');
    await expect.poll(()=>page.evaluate(()=>typeof managedAccountSyncRuntime!=='undefined'&&managedAccountSyncRuntime?.projectionReady),{timeout:30000}).toBe(true);
    expect(await page.evaluate(()=>auth.currentUser.uid)).toBe(fixture.uid);await settled(page);
    expect(Object.values((await account(fixture)).tradeEntries)[0].values.priority).toBe('L');
    expect(Object.keys((await account(fixture)).migrations)).toEqual(migrations);
    expect(await page.evaluate(()=>JSON.parse(localStorage.getItem(ensureTrainerHistoryStore().retainedKey)).legacyExtension.preserve)).toBe(true);
  }finally{await context.close();fs.rmSync(profile,{recursive:true,force:true});}
});
