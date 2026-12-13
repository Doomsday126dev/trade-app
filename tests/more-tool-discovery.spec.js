const {test,expect}=require('@playwright/test');
const {install,settled}=require('./helpers/more-application.cjs');
test.use({serviceWorkers:'block'});
const oneModal=async page=>expect(page.locator('.ov.open')).toHaveCount(1);
const snapshot=page=>page.evaluate(()=>({entities:structuredClone(accountSyncCanonicalEntities),writes:[...__editorFixture.writes],data:structuredClone(allData),seen:[localStorage.getItem('pogoTourSeen'),localStorage.getItem('pogoWhatsNewSeen')]}));
async function closeSettings(page){await page.locator('#settings-modal .settings-modal-close').click();await expect(page.locator('#settings-modal')).toBeHidden();}
async function selectImportBases(page,names){
  // Dex searches intentionally include catalog form/costume variants. Select
  // only the exact base names for this bounded journal mutation.
  await page.locator('#import-preview-list #select-all-chk').uncheck();
  for(const name of names)await page.locator('.import-preview-row').filter({has:page.locator('.import-name',{hasText:new RegExp(`^${name}$`)})}).locator('input').check();
}

test('More actual pointer and keyboard paths reach Share, import and Help with exact return focus and no mutations',async({page})=>{
  await install(page);const before=await snapshot(page),history=await page.evaluate(()=>history.length);
  for(const keyboard of [false,true])for(const [trigger,modal]of [['.wants-list-toolbar [onclick*="openProductShare"]','product-share-modal'],['#wants-list-tools [onclick*=openImport]','import-modal'],['#settings-shortcuts','shortcuts-modal']]){
    const help=modal==='shortcuts-modal',importing=modal==='import-modal';
    await page.locator(help?'#nav-more':'#nav-mylist').click();
    if(help)await page.locator('.more-entry[onclick*=tools]').click();
    if(importing)await page.locator('#wants-list-tools summary').click();
    const button=page.locator(trigger);
    if(keyboard){await button.focus();await page.keyboard.press('Enter');}else await button.click();
    await expect(page.locator('#'+modal)).toBeVisible();await oneModal(page);
    if(modal==='product-share-modal'){await expect(page.locator('#product-share-format')).toHaveValue('link');expect(await page.evaluate(()=>productShareScope)).toBe('full');}
    await page.keyboard.press('Escape');await expect(page.locator('#'+modal)).toBeHidden();
    await expect(page.locator(help?'#account-trigger':importing?'#wants-list-tools summary':trigger)).toBeFocused();
    expect(await page.evaluate(()=>document.getElementById('app').inert)).toBe(false);
    if(help)await page.goBack();
    expect(page.url()).not.toContain('#settings');
  }
  expect(await snapshot(page)).toEqual(before);expect(await page.evaluate(()=>history.length)).toBe(history+1);
  expect(await page.evaluate(()=>__discovery.reads)).toEqual([]);expect(await page.evaluate(()=>__discovery.adminReads)).toEqual([]);
  await page.keyboard.press('n');await expect(page.locator('#wants-add-name')).toBeFocused();
  await page.locator('#nav-more').click();await page.keyboard.press('s');await expect(page.locator('#product-share-format')).toHaveValue('search');
});

test('Profile is deterministic after Language/Security; Settings keeps drafts, native Back and its actual invoker',async({page})=>{
  await install(page);const before=await snapshot(page);
  for(const section of ['language','security']){
    const entry=page.locator(`.more-entry[onclick*="section:'${section}'"]`);
    await entry.click();await closeSettings(page);await expect(entry).toBeFocused();
    await page.locator('.more-profile').click();await expect(page.locator('[data-settings-section="profile"]')).toBeVisible();
    await expect(page).toHaveURL(/#settings\/profile$/);await page.locator('#prof-bio').fill('Unsaved synthetic draft');
    await page.goBack();await expect(page.locator('#settings-modal')).toBeHidden();await expect(page.locator('.more-profile')).toBeFocused();
  }
  await page.locator('.more-profile').click();await expect(page.locator('#prof-bio')).toHaveValue('Unsaved synthetic draft');await closeSettings(page);
  expect(await snapshot(page)).toEqual(before);
});

test('Settings compatibility tools use one dialog and restore the originating tool without extra history',async({page})=>{
  await install(page);const before=await snapshot(page),returnRoute=page.url().split('#')[0];
  for(const [tool,modal,origin]of [
    ['import','import-modal','.more-entry[onclick*=tools]'],
    ['export','product-share-modal','.wants-list-toolbar [onclick*=openProductShare]'],
    ['safe-transfer','safe-transfer-modal','.more-entry[onclick*=tools]'],
    ['shortcuts','shortcuts-modal','#account-trigger']
  ]){
    await page.locator('#nav-more').click();await page.locator('.more-entry[onclick*=tools]').click();
    await expect(page).toHaveURL(/#settings\/tools$/);
    const length=await page.evaluate(()=>history.length);
    await page.locator('.settings-tool[onclick*="'+tool+'"]').press('Enter');
    await expect(page.locator('#'+modal)).toBeVisible();await oneModal(page);await expect(page).toHaveURL(returnRoute);
    if(tool==='export'){await expect(page.locator('#product-share-format')).toHaveValue('link');expect(await page.evaluate(()=>productShareScope)).toBe('full');}
    await page.keyboard.press('Escape');await expect(page.locator('.ov.open')).toHaveCount(0);await expect(page.locator(origin)).toBeFocused();
    expect(await page.evaluate(()=>history.length)).toBe(length);
    await page.goBack();await expect(page).toHaveURL(returnRoute);
  }
  expect(await snapshot(page)).toEqual(before);
  await page.locator('#nav-more').click();await page.goto(returnRoute+'#settings/tools');
  await expect(page.locator('[data-settings-section="tools"]')).toBeVisible();
  await page.goBack();await expect(page).toHaveURL(returnRoute);await expect(page.locator('.ov.open')).toHaveCount(0);
  expect(await page.evaluate(()=>document.getElementById('app').inert)).toBe(false);
  await page.goForward();await expect(page.locator('[data-settings-section="tools"]')).toBeVisible();
  await closeSettings(page);expect(await page.evaluate(()=>document.getElementById('app').inert)).toBe(false);
  await page.locator('.more-entry[onclick*=tools]').click();await page.locator('.settings-tool[onclick*=import]').click();
  await expect(page.locator('#import-modal')).toBeVisible();await page.goBack();
  await expect(page).toHaveURL(returnRoute);await expect(page.locator('#import-modal')).toBeHidden();
  expect(await page.evaluate(()=>document.getElementById('app').inert)).toBe(false);
});

test('actual import preview/cancel is inert and bounded confirmed import uses the real journal',async({page})=>{
  await install(page);await page.locator('#nav-mylist').click();await page.locator('#wants-list-tools summary').click();
  const before=await snapshot(page);await page.locator('#wants-list-tools [onclick*=openImport]').click();await page.locator('#import-str-input').fill('1,7');
  await page.locator('#import-step1 .bpri').click();await expect(page.locator('#import-step2')).toBeVisible();await expect(page.locator('.import-preview-row')).toHaveCount(11);
  expect(await snapshot(page)).toEqual(before);await page.keyboard.press('Escape');await expect(page.locator('#wants-list-tools summary')).toBeFocused();
  await page.locator('#wants-list-tools summary').click();await page.locator('#wants-list-tools [onclick*=openImport]').click();await page.locator('#import-str-input').fill('1,7');await page.locator('#import-step1 .bpri').click();
  await selectImportBases(page,['Bulbasaur','Squirtle']);
  await page.locator('#import-confirm-btn').click();await expect(page.locator('#import-modal')).toBeHidden();await settled(page);
  const added=await page.evaluate(()=>productDeclarations().entries.filter(e=>['Bulbasaur','Squirtle'].includes(e.name)).map(e=>({name:e.name,p:e.p})));
  expect(added).toEqual([{name:'Bulbasaur',p:'M'},{name:'Squirtle',p:'M'}]);await expect(page.locator('#wants-list-tools summary')).toBeFocused();
});

test('empty import entry needs complete owned data, not an empty filter or pending hydration',async({page})=>{
  await install(page,{empty:true});await page.locator('#nav-mylist').click();await expect(page.locator('#combined-list > .empty')).toBeVisible();await expect.poll(()=>page.evaluate(()=>accountSyncProjectionReady())).toBe(true);
  await page.locator('#wants-list-tools summary').click();await page.locator('#wants-list-tools [onclick*=openImport]').click();await page.keyboard.press('Escape');await expect(page.locator('#wants-list-tools summary')).toBeFocused();
  await page.evaluate(async()=>{await stopAccountSyncRuntime();_firstSyncDone=false;__editorFixture.holdReads=true;window.__pendingDiscoveryHydration=ensureAccountSyncRuntime();renderMyList();});
  await expect.poll(()=>page.evaluate(()=>__editorFixture.readWaiters.length)).toBeGreaterThan(0);await expect(page.locator('#wants-empty-import')).toHaveCount(0);expect(await page.evaluate(()=>accountSyncProjectionReady())).toBe(false);
  await page.evaluate(async()=>{__editorFixture.holdReads=false;__editorFixture.readWaiters.splice(0).forEach(resolve=>resolve());await __pendingDiscoveryHydration;renderMyList();});await settled(page);await expect(page.locator('#combined-list > .empty')).toBeVisible();await expect.poll(()=>page.evaluate(()=>accountSyncProjectionReady())).toBe(true);
  await page.locator('#wants-list-tools summary').click();await page.locator('#wants-list-tools [onclick*=openImport]').click();await page.locator('#import-str-input').fill('1');await page.locator('#import-step1 .bpri').click();await selectImportBases(page,['Bulbasaur']);await page.locator('#import-confirm-btn').click();await settled(page);
  await expect(page.locator('#wants-list-tools summary')).toBeFocused();
  await page.evaluate(()=>{setWantsFindOpen(true);});await page.locator('#combined-filter').fill('NoMatchingSpecies');
  await expect(page.locator('#combined-list .wants-row')).toHaveCount(0);await expect(page.locator('#wants-result')).toContainText('No matches');await expect(page.locator('#combined-list > .empty')).toHaveCount(0);
});

test('More native Tab order, focus ring and repeated Help dismissal stay on the active surface',async({page})=>{
  await install(page);await page.locator('.more-profile').focus();
  for(const selector of ['[onclick*=security]','[onclick*=appearance]','[onclick*=language]','[onclick*=tools]','[onclick*=data]','#more-updates','[onclick*=openSyncDetail]','[onclick*=openLegalAcknowledgements]','[href="?legal=privacy"]']){
    const entry=page.locator('.more-entry'+selector);
    await page.keyboard.press('Tab');await expect(entry).toBeFocused();
    expect(await entry.evaluate(el=>getComputedStyle(el).outlineStyle)).toBe('solid');
  }
  for(let i=0;i<3;i++){
    await page.locator('.more-entry[onclick*=tools]').press('Enter');await page.locator('#settings-shortcuts').press('Enter');
    await expect(page.locator('#shortcuts-modal')).toBeVisible();
    await expect(page.locator('#shortcuts-modal .bpri')).toBeFocused();
    await page.keyboard.press('Tab');expect(await page.evaluate(()=>!!document.activeElement.closest('#shortcuts-modal'))).toBe(true);
    await page.keyboard.press('Escape');await expect(page.locator('#account-trigger')).toBeFocused();
    await page.goBack();
  }
  expect(await page.evaluate(()=>managedSubscriptions.snapshot().filter(s=>s.scope==='legacyAdmin'))).toEqual([]);
});

async function openTransfer(page){
  await page.locator('.more-entry[onclick*=tools]').click();
  await page.locator('.settings-tool[onclick*=safe-transfer]').click();await oneModal(page);
}
async function transferFixture(page){
  await install(page);await page.evaluate(()=>{
    const user=auth.currentUser,generation=_sessionTransientGeneration,username=cur;
    const current=()=>auth.currentUser===user&&cur===username&&generation===_sessionTransientGeneration;
    const resolve=async handles=>handles.map(handle=>({handle,status:'resolved',canonicalHandle:handle,targetUid:'synthetic-'+handle}));
    favoriteIdentityResolverSession={current,queue:PogoServices.favoriteResolverClient.createSessionIdentityQueue({resolve,sessionCurrent:current})};
    managedProviderPublicShareClient={read:async()=>({ok:false,status:'not_found'})};
    lsSet(safeTransferPreferenceKey(SAFE_TRANSFER_DEFAULT_KEY),['ada','retired']);
  });
}
test('transfer entry restores only active saved trainers; exact zero, one and multiple selections and origin are retained',async({page})=>{
  await transferFixture(page);await openTransfer(page);await expect(page.locator('.stb-trainer-chip')).toHaveCount(2);
  await expect(page.locator('#stb-candidate')).toHaveAttribute('data-phase','ready');
  await expect(page.locator('.stb-trainer-chip.on')).toHaveText(['Ada']);
  expect(await page.evaluate(()=>__discovery.reads)).toEqual(['publicShares/Ada']);
  await page.locator('.stb-link-btn[onclick*=false]').click();
  await expect(page.locator('.stb-trainer-chip.on')).toHaveCount(0);
  expect(await page.evaluate(()=>_safeTransferController.snapshot().manualCommand)).toBe('');
  expect(await page.evaluate(()=>__discovery.reads)).toEqual(['publicShares/Ada']);
  await page.locator('[data-safe-transfer-trainer="ada"]').click();await expect(page.locator('#stb-candidate')).toHaveAttribute('data-phase','ready');
  expect(await page.evaluate(()=>_safeTransferController.snapshot().plan.scope.selected.map(x=>x.label))).toEqual(['Ada']);
  expect(await page.evaluate(()=>__discovery.reads)).toEqual(['publicShares/Ada','publicShares/Ada']);
  await page.locator('[data-safe-transfer-trainer="bert"]').click();await expect(page.locator('#stb-candidate')).toHaveAttribute('data-phase','ready');
  expect(await page.evaluate(()=>_safeTransferController.snapshot().plan.scope.selected.map(x=>x.label))).toEqual(['Ada','Bert']);
  await page.keyboard.press('Escape');await expect(page.locator('.more-entry[onclick*=tools]')).toBeFocused();
  await page.locator('#nav-find').click();await page.locator('#trainer-mode-favorites').click();await page.locator('#nav-more').click();await openTransfer(page);
  await expect(page.locator('#stb-candidate')).toHaveAttribute('data-phase','ready');await page.locator('[data-safe-transfer-trainer="ada"]').click();
  await expect(page.locator('#stb-candidate')).toHaveAttribute('data-phase','ready');expect(await page.evaluate(()=>_safeTransferController.snapshot().plan.scope.selected.map(x=>x.label))).toEqual(['Bert']);
  await page.keyboard.press('Escape');await expect(page.locator('.more-entry[onclick*=tools]')).toBeFocused();
});

test('changed selection, unavailable/stale source and account boundary remain fail-closed in the real controller',async({page})=>{
  await transferFixture(page);await page.evaluate(()=>{__discovery.defer=true;});await openTransfer(page);
  await page.waitForFunction(()=>__discovery.waiters.length===1);
  await expect(page.locator('#stb-candidate')).toHaveAttribute('data-phase','loading');
  await page.locator('[data-safe-transfer-trainer="bert"]').click();await page.locator('[data-safe-transfer-trainer="ada"]').click();
  await page.evaluate(()=>{__discovery.defer=false;__discovery.waiters.splice(0).forEach(resolve=>resolve());});await expect(page.locator('#stb-candidate')).toHaveAttribute('data-phase','ready');
  expect(await page.evaluate(()=>_safeTransferController.snapshot().plan.scope.selected.map(x=>x.label))).toEqual(['Bert']);
  for(const code of ['permission-denied','cache-obsolete']){
    await page.locator('[data-safe-transfer-trainer="bert"]').click();await page.evaluate(code=>{__discovery.results.Bert={ok:false,error:{code}};},code);
    await page.locator('[data-safe-transfer-trainer="bert"]').click();await expect(page.locator('#stb-candidate')).toHaveAttribute('data-phase','blocked');
    expect(await page.evaluate(()=>_safeTransferController.snapshot().manualCommand)).toBe('');
  }
  await page.evaluate(()=>{__discovery.defer=true;});await page.locator('[data-safe-transfer-trainer="bert"]').click();await page.locator('[data-safe-transfer-trainer="bert"]').click();
  await page.waitForFunction(()=>__discovery.waiters.length>0);
  await page.evaluate(()=>{resetSessionTransientUi('discovery-account-change');auth.currentUser.uid='another-uid';cur='Other';__discovery.waiters.splice(0).forEach(resolve=>resolve());});
  await expect(page.locator('.ov.open')).toHaveCount(0);expect(await page.evaluate(()=>document.getElementById('app').inert)).toBe(false);
  expect(await page.evaluate(()=>_safeTransferController.snapshot().manualCommand)).toBe('');
});

test('ordinary/signed-out identities cannot run Admin or backup; protected owner navigation alone starts only existing admin reads',async({page})=>{
  await install(page);await expect(page.locator('#more-admin-link')).toBeHidden();
  const before=await snapshot(page);
  await page.evaluate(()=>switchTab('admin'));await expect(page.locator('#tab-admin')).toBeHidden();await expect(page.locator('#tab-mylist')).toBeVisible();
  expect(await page.evaluate(()=>exportData())).toBe(false);expect(await page.evaluate(()=>__discovery.adminReads)).toEqual([]);
  expect(await snapshot(page)).toEqual(before);
  await page.evaluate(()=>{auth.currentUser=null;cur=null;currentAuthUid=null;});
  await page.evaluate(async()=>{
    for(const tool of ['export','import','safe-transfer','shortcuts','backup'])openSettingsTool(tool);
    openAccountSettingsSection('profile');await new Promise(resolve=>setTimeout(resolve,0));
  });
  await expect(page.locator('.ov.open')).toHaveCount(0);expect(await page.evaluate(()=>__discovery.adminReads)).toEqual([]);
  await page.evaluate(async()=>{await stopAccountSyncRuntime();cur=OWNER;auth.currentUser={uid:'synthetic-protected-owner'};currentAuthUid=auth.currentUser.uid;allData.users[OWNER]={authUid:auth.currentUser.uid,isOwner:true};managedListenerLifecycle.activateSession({uid:auth.currentUser.uid,username:cur});switchTab('more');});
  await expect(page.locator('#more-admin-link')).toBeVisible();expect(await page.evaluate(()=>__discovery.adminReads)).toEqual([]);
  await page.locator('#more-admin-link').click();await expect(page.locator('#tab-admin')).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>__discovery.adminReads.length)).toBeGreaterThan(0);
  await page.locator('#nav-more').click();expect(await page.evaluate(()=>managedSubscriptions.snapshot().filter(s=>s.scope==='legacyAdmin'))).toEqual([]);
  expect(await page.evaluate(()=>__discovery.adminStops)).toEqual(await page.evaluate(()=>__discovery.adminReads));
  await page.evaluate(()=>{firebaseSignOut=async()=>{auth.currentUser=null;};});
  await page.locator('#tab-more .signout').click();
  await expect(page.locator('#login-pg')).toBeVisible();await expect(page.locator('#more-admin-link')).toBeHidden();
  expect(await page.evaluate(()=>protectedOwnerSession())).toBe(false);
  expect(await page.evaluate(()=>managedSubscriptions.snapshot().filter(s=>s.scope==='legacyAdmin'))).toEqual([]);
});

test('mobile Events remains reachable and More scope/destination labels localize through actual Settings',async({page})=>{
  await install(page);await page.setViewportSize({width:390,height:900});await expect(page.locator('#nav-events')).toBeVisible();
  await page.locator('#nav-events').click();await expect(page.locator('#tab-schedule')).toBeVisible();await expect(page.locator('#nav-events')).toHaveAttribute('aria-selected','true');await expect(page.locator('#more-events')).toHaveCount(0);
  await page.locator('#nav-more').click();
  for(const locale of ['de','ja','es','en']){
    await page.locator('.more-entry[onclick*=language]').click();await page.locator('#settings-language').selectOption(locale);await closeSettings(page);
    await page.locator('.more-entry[onclick*=tools]').click();
    await expect(page.locator('.settings-tool [data-i18n="safeTransfer.title"]')).toHaveText(await page.evaluate(()=>i18nCore.t('safeTransfer.title')));
    await closeSettings(page);
    await page.locator('.more-profile').click();await expect(page.locator('[data-settings-section="profile"]')).toBeVisible();await closeSettings(page);
  }
});
