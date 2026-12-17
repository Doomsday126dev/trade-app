'use strict';
const {test,expect}=require('@playwright/test');
const {install,edit,addDialog}=require('./helpers/want-editor-application.cjs');
const {enableLocalBackgrounds}=require('./helpers/background-local.cjs');
const {openAppData}=require('./helpers/background-tools.cjs');
test.use({serviceWorkers:'block'});

async function preserveOlderCopies(page){
  await page.evaluate(async()=>{
    for(let i=0;i<10;i++)await managedAccountSyncRuntime.recordRecoveryCandidate({reason:'historical-device-value',entityType:'favorite',entityId:'unresolved:earlier-'+i,identity:{displayName:'Earlier '+i,unresolved:true},values:{displayName:'Earlier '+i},source:'background-review-test'});
    renderMyList();refreshSyncUi();
  });
  await expect.poll(()=>page.evaluate(()=>accountSyncUiState.state)).toBe('review-required');
  return page.evaluate(()=>managedAccountSyncRuntime.listRecoveryCandidates());
}
async function backgroundRows(page){return page.evaluate(()=>backgroundV2PrototypeAdapter.list(auth.currentUser.uid));}
async function selectBackground(page,value){
  await page.locator('#combined-preferences summary').click();
  const id=value??await page.locator('#combined-background option').nth(1).getAttribute('value');
  await page.locator('#combined-background').selectOption(id);
}

test('healthy old-copy reviews do not strand either direction of background conversion',async({page})=>{
  await install(page,null,{backgroundRollout:false});await enableLocalBackgrounds(page);
  const reviews=await preserveOlderCopies(page);
  const source=await page.evaluate(()=>accountSyncCanonicalEntities.find(e=>e.identity.catalogId.endsWith(':Pikachu')&&!e.deleted));
  await edit(page,'Pikachu');await selectBackground(page);
  await expect(page.locator('#combined-save')).toBeEnabled();await page.locator('#combined-save').click();
  await expect(page.locator('#combined-editor-modal')).toBeHidden();
  await expect(page.locator('#background-recovery')).toBeHidden();
  expect(await backgroundRows(page)).toHaveLength(1);
  expect(await page.evaluate(id=>managedAccountSyncRuntime.controller.getEntity('tradeEntry',id).deleted,source.entityId)).toBe(true);
  expect(await page.evaluate(()=>localStorage.getItem('background-transition-v1:'+auth.currentUser.uid))).toBe(null);
  expect(await page.evaluate(()=>managedAccountSyncRuntime.listRecoveryCandidates())).toEqual(reviews);

  await edit(page,'Pikachu');await selectBackground(page,'');await page.locator('#combined-save').click();
  await expect(page.locator('#combined-editor-modal')).toBeHidden();await expect(page.locator('#background-recovery')).toBeHidden();
  expect(await backgroundRows(page)).toHaveLength(0);
  expect(await page.evaluate(id=>managedAccountSyncRuntime.controller.getEntity('tradeEntry',id).deleted,source.entityId)).toBe(false);
  expect(await page.evaluate(()=>managedAccountSyncRuntime.listRecoveryCandidates())).toEqual(reviews);
  await expect.poll(()=>page.evaluate(()=>accountSyncUiState.state)).toBe('review-required');
});

test('overlapping preserved trade still prevents retirement and keeps recoverable copies',async({page})=>{
  await install(page,null,{backgroundRollout:false});await enableLocalBackgrounds(page);
  const source=await page.evaluate(async()=>{
    const source=accountSyncCanonicalEntities.find(e=>e.identity.catalogId.endsWith(':Pikachu')&&!e.deleted);
    await managedAccountSyncRuntime.recordRecoveryCandidate({reason:'historical-device-value',entityType:'tradeEntry',entityId:source.entityId,identity:source.identity,values:{...source.values,note:'Preserved older note'},source:'background-review-test'});
    renderMyList();refreshSyncUi();return source;
  });
  const reviews=await page.evaluate(()=>managedAccountSyncRuntime.listRecoveryCandidates());
  await edit(page,'Pikachu');await selectBackground(page);await page.locator('#combined-save').click();
  await expect(page.locator('#combined-error')).not.toBeEmpty();await expect(page.locator('#combined-save')).toBeEnabled();
  expect(await page.evaluate(id=>managedAccountSyncRuntime.controller.getEntity('tradeEntry',id),source.entityId)).toEqual(source);
  expect(await backgroundRows(page)).toHaveLength(1);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('background-transition-v1:'+auth.currentUser.uid)).error)).toBe('account-sync/entity-review-required');
  await page.locator('#combined-close').click();await page.getByRole('button',{name:'Retry saved draft',exact:true}).click();
  expect(await page.evaluate(id=>managedAccountSyncRuntime.controller.getEntity('tradeEntry',id),source.entityId)).toEqual(source);
  expect(await page.evaluate(()=>managedAccountSyncRuntime.listRecoveryCandidates())).toEqual(reviews);
  await expect(page.locator('#background-recovery')).toBeVisible();
});

test('third shiny Groudon background remains addable with ten unrelated older copies',async({page})=>{
  await install(page,null,{backgroundRollout:false});await enableLocalBackgrounds(page);
  const reviews=await preserveOlderCopies(page);
  for(const id of ['lc-go-fest-2026-chicago','lc-go-fest-2026-copenhagen','lc-go-fest-2026-tokyo']){
    await addDialog(page,'Groudon');await expect(page.locator('.combined-priority-field')).toBeHidden();await page.locator('#combined-shiny').check();await selectBackground(page,id);
    await expect(page.locator('#combined-save')).toBeEnabled();await page.locator('#combined-save').click();
    await expect(page.locator('#combined-editor-modal')).toBeHidden();
  }
  expect(await backgroundRows(page)).toHaveLength(3);
  expect(await page.evaluate(()=>managedAccountSyncRuntime.listRecoveryCandidates())).toEqual(reviews);
  await expect(page.locator('#background-recovery')).toBeHidden();
});

async function unsentBackground(page){
  await install(page,null,{backgroundRollout:false});
  await enableLocalBackgrounds(page);
  await addDialog(page,'Groudon');
  await page.locator('#combined-background').selectOption('lc-go-fest-2026-chicago');
  await page.evaluate(()=>{__localBackgroundTransport.failWrites=true;});
  await page.locator('#combined-save').click();
  await expect(page.locator('#combined-error')).not.toBeEmpty();
  const {account,store,draft}=await page.evaluate(()=>({account:__editorFixture.remote,store:__localBackgroundStore,draft:backgroundOwnerRuntime.repository.snapshot().pending}));
  expect(draft.entries).toHaveLength(1);
  await install(page,account,{backgroundRollout:false});await enableLocalBackgrounds(page,store);
  const panel=page.locator('#background-recovery');
  await expect(panel).toBeVisible();
  return {panel,draft,button:name=>panel.getByRole('button',{name,exact:true})};
}

test('cloud recovery previews the loss, cancels by keyboard and preserves the exact background draft on retry',async({page})=>{
  const {panel,draft,button}=await unsentBackground(page);
  const snapshot=()=>page.evaluate(()=>backgroundOwnerRuntime.repository.snapshot());
  await expect(button('Import requests')).toHaveCount(0);
  const [download]=await Promise.all([page.waitForEvent('download'),button('Export requests').click()]);
  const exported=JSON.parse(require('node:fs').readFileSync(await download.path(),'utf8'));
  expect(exported.backgroundRequests).toEqual(draft.entries);
  for(const method of ['escape','button']){
    await button('Use cloud requests').click();
    await expect(button('Keep draft')).toBeFocused();
    await expect(panel).toContainText('Discard the local draft?');
    expect((await snapshot()).pending).toEqual(draft);
    if(method==='escape')await page.keyboard.press('Escape');
    else await button('Keep draft').click();
    await expect(button('Use cloud requests')).toBeFocused();
    expect((await snapshot()).pending).toEqual(draft);
  }
  await page.evaluate(()=>{__localBackgroundTransport.failWrites=true;});
  await button('Retry saved draft').click();
  await expect(button('Retry saved draft')).toBeEnabled();
  await expect(page.locator('.toast').filter({hasText:'Save still unconfirmed'}).first()).toBeVisible();
  expect((await snapshot()).pending).toEqual(draft);
  await page.evaluate(()=>{__localBackgroundTransport.failWrites=false;});
  await button('Retry saved draft').click();
  await expect(panel).toBeHidden();
  expect((await snapshot()).pending).toBeNull();
  expect((await snapshot()).entries).toEqual(draft.entries);
  await expect(page.locator('.toast').filter({hasText:'Background requests saved'}).first()).toBeVisible();
  expect(await page.evaluate(()=>__localBackgroundTransport.writes.filter(w=>w.method==='PATCH').length)).toBe(1);
  await openAppData(page);
  await expect(page.locator('#toast')).toBeHidden({timeout:1000});
});

test('choosing the cloud copy requires explicit confirmation and never overwrites the server',async({page})=>{
  const {panel,button,draft}=await unsentBackground(page);
  await button('Use cloud requests').click();
  expect(await page.evaluate(()=>backgroundOwnerRuntime.repository.snapshot().pending)).toEqual(draft);
  await button('Discard draft').click();
  await expect(panel).toBeHidden();
  await expect(page.locator('.toast').filter({hasText:'Cloud requests restored'}).first()).toBeVisible();
  expect(await page.evaluate(()=>backgroundOwnerRuntime.repository.snapshot())).toEqual({head:0,entries:[],pending:null});
  expect(await page.evaluate(()=>__localBackgroundTransport.writes)).toEqual([]);
});

test('paused background tools warn before a list could be unpublished or editing ended',async({page})=>{
  await install(page,null,{backgroundRollout:false});await enableLocalBackgrounds(page);
  await page.evaluate(()=>{backgroundOwnerRuntime.paused=true;renderMyList();});
  const panel=page.locator('#background-recovery');
  await panel.locator('summary').click();
  const dialogs=[];
  page.on('dialog',async d=>{dialogs.push(d.message());await d.dismiss();});
  for(const name of ['Unpublish shared list','Exit backgrounds']){
    await panel.getByRole('button',{name,exact:true}).click();
  }
  expect(dialogs).toHaveLength(2);expect(dialogs[0]).toContain('whole shared list');expect(dialogs[1]).toContain('share link');
  await expect(panel.getByRole('button',{name:'Import requests'})).toHaveCount(0);
  expect(await page.evaluate(()=>__localBackgroundTransport.writes)).toEqual([]);
});
