const {test,expect}=require('@playwright/test');
const {shellOutage}=require('./helpers/shell-outage.cjs');
test.use({serviceWorkers:'allow'});

test('real service worker reloads offline shell and preserves owner-bound pending intent',async({page})=>{
  const outage=await shellOutage(),origin=outage.origin;
  test.info().annotations.push({type:'outage-simulation',description:'Local HTTP sockets are refused; browser offline toggle is not used.'});
  try{
  await page.route(url=>!['localhost','127.0.0.1'].includes(url.hostname),route=>route.abort());
  await page.goto(origin+'/?reliability-pwa');
  await page.evaluate(()=>navigator.serviceWorker.ready);
  await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller),{timeout:30000}).toBe(true);
  const release=await page.evaluate(()=>window.__POGO_RELEASE_ID);
  const cached=await page.evaluate(async release=>{
    const shell=await caches.open(`shell-pogo-trades-${release}`),keys=(await shell.keys()).map(request=>request.url);
    return{index:!!await shell.match(`./index.html?v=${release}`),journal:!!await shell.match(`./js/data/accountSyncJournal.js?v=${release}`),keys};
  },release);
  expect(cached.index).toBe(true);expect(cached.journal).toBe(true);
  expect(cached.keys.every(url=>!/(firebaseio|firebasedatabase|firestore|identitytoolkit)/.test(url))).toBe(true);
  for(const file of ['js/domain/accountSyncModel.js','js/data/accountSyncJournal.js'])await page.addScriptTag({url:`./${file}?v=${release}`});
  const prepared=await page.evaluate(async()=>{
    const model=window.PogoDomain.accountSyncModel,databaseName='pwa-isolated-'+crypto.randomUUID(),ownerUid='pwa-safe-owner',journal=window.PogoData.accountSyncJournal.createAccountSyncJournal({ownerUid,databaseName});
    const identity={surface:'my-list',lane:'wishlist',catalogId:'pokemon:25:base'},entityId=model.tradeEntryId(identity);
    const operation=(await model.createOperation({ownerUid,entityType:'tradeEntry',entityId,identity,kind:'add',patch:{priority:'H'},baseGeneration:0,generation:1,baseFieldRevisions:{priority:0},clientAt:10})).value;
    await journal.enqueueOperation(operation);await journal.close();return{databaseName,ownerUid,operationId:operation.operationId,inputHash:operation.inputHash};
  });
  await page.evaluate(()=>{window.__pwaDocumentNonce=crypto.randomUUID();});
  outage.setOffline(true);await page.reload({waitUntil:'domcontentloaded'});
  expect(outage.refusedRequests).toBeGreaterThan(0);expect(await page.evaluate(()=>window.__pwaDocumentNonce)).toBeUndefined();
  await expect.poll(()=>page.evaluate(()=>window.__POGO_RELEASE_ID)).toBe(release);
  expect(await page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
  const asset=await page.evaluate(async release=>{const response=await fetch(`./js/data/accountSyncRuntime.js?v=${release}`);return{ok:response.ok,body:await response.text()};},release);
  expect(asset.ok).toBe(true);expect(asset.body).toContain('createAccountSyncRuntime');
  for(const file of ['js/domain/accountSyncModel.js','js/data/accountSyncJournal.js'])await page.addScriptTag({url:`./${file}?v=${release}`});
  const recovered=await page.evaluate(async fixture=>{
    const api=window.PogoData.accountSyncJournal,owner=api.createAccountSyncJournal(fixture),other=api.createAccountSyncJournal({...fixture,ownerUid:'pwa-other-owner'});
    const own=await owner.snapshot(),different=await other.snapshot(),operation=(await owner.listOperations())[0];await owner.close();await other.close();
    return{own:own.pendingCount,other:different.pendingCount,operationId:operation.operationId,inputHash:operation.operation.inputHash};
  },prepared);
  expect(recovered).toEqual({own:1,other:0,operationId:prepared.operationId,inputHash:prepared.inputHash});
  // Playwright WebKit's context offline toggle fails navigation before the
  // installed worker gets a chance to respond. Refuse actual sockets instead.
  const beforePublic=outage.refusedRequests;
  await page.goto(origin+'/?view=BootQualification&list=wishlist',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof window.__pogoStartPublicShare==='function');
  expect(outage.refusedRequests).toBeGreaterThan(beforePublic);
  expect(await page.evaluate(()=>[typeof window.PogoDomain?.accountSyncModel,typeof window.renderMyList])).toEqual(['undefined','undefined']);
  await expect(page.locator('#app')).toBeHidden();await expect(page.locator('#share-view')).toBeVisible();
  outage.setOffline(false);await page.goto(origin+'/?reliability-pwa',{waitUntil:'domcontentloaded'});
  expect(await page.evaluate(()=>window.__POGO_RELEASE_ID)).toBe(release);
  }finally{await outage.close();}
});
