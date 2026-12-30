const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const path=require('node:path');
const {installShareApplication}=require('./helpers/share-application.cjs');
const primary=page=>page.locator('#share-link-action');
const manualLink=page=>page.locator('#share-public-url');
const format=page=>page.locator('#product-share-format');
const scope=page=>page.locator('#product-share-scope');
const status=page=>page.locator('#share-link-status');
const io=page=>page.evaluate(()=>[__shareTest.transactions.length,__shareTest.reads.length,__shareTest.writes.length,__shareTest.copies.length]);

test('the native scope selector retains a keyboard continuation point after pointer use',async({page,browserName,channel,isMobile})=>{
  await installShareApplication(page);
  await page.locator('.wants-list-toolbar button[onclick="openProductShare()"]').click();
  await format(page).selectOption('text');
  const preview=page.locator('#share-preview-name');
  await expect(preview).toHaveText('Included wants · 9');
  await scope(page).click();
  await expect(scope(page)).toBeFocused();
  // Full desktop Chromium opens an independent native menu. If selectOption
  // runs under it, Tab can commit the menu's previous value over the change.
  if(channel==='chromium'&&!isMobile){
    await page.keyboard.press('Enter');
    await expect(page.locator('#product-share-scope:not(:open)')).toBeVisible();
  }
  await scope(page).selectOption('top');
  await expect(scope(page)).toBeFocused();
  await expect(preview).toHaveText('Included wants · 2');
  const tab=browserName==='webkit'?'Alt+Tab':'Tab';
  await page.keyboard.press(tab);await expect(preview).toBeFocused();
  await page.keyboard.press('Shift+'+tab);await expect(scope(page)).toBeFocused();
  await expect(scope(page)).toHaveValue('top');
  await expect(preview).toHaveText('Included wants · 2');
});

async function providerFixture(page){
  await page.addInitScript(()=>{window.__POGO_PROVIDER_CAPABILITIES__={providerPublicWriteSupport:true,providerPublicReadSupport:true};});
  await installShareApplication(page);
  await page.evaluate(()=>{
    activeCanonicalIdentity={uid:auth.currentUser.uid,username:cur,identityKind:'provider_only',legacyAccessConfigured:false};
    allData.users[cur].lastUpdated=1700000000000;
    __shareTest.transactions=[];__shareTest.runtimeState={pendingCount:0,blockedCount:0,conflictCount:0};
    ref=(_db,path)=>{if(path!=='trainerShares/synthetic-share-owner')throw Error('Unexpected provider path '+path);return path;};
    runTransaction=async(path,update)=>{
      const value=update(__shareTest.stored);__shareTest.transactions.push({path,value});
      if(__shareTest.holdWrite)await new Promise(resolve=>__shareTest.resolveWrite=resolve);
      if(value===undefined)return{committed:false};
      __shareTest.stored=structuredClone(value);return{committed:true};
    };
    const uid=auth.currentUser.uid,profile=allData.users[cur];
    const identity={surface:'my-list',lane:'wishlist',catalogId:accountSyncCatalogEntryForName('wishlist','Snom').catalogId};
    const entryId=accountSyncModel.tradeEntryId(identity);
    const rows=[{...identity,entryId,...accountSyncProduct.tradeValues({priority:'L'})}];
    profile.intentDeclarations=[];
    for(const lane of OWNED_MY_LIST_TYPES)allData[lane][cur]=lane==='wishlist'?{Snom:'L'}:{};
    managedAccountSyncRuntime={ownerUid:uid,username:cur,projectionReady:true,profileReady:true,
      providerProfile:{schemaVersion:1,ownerUid:uid,revision:1,createdAt:1600000000000,lastUpdated:profile.lastUpdated,...accountSyncModel.profileValues(profile)},
      snapshot:async()=>structuredClone(__shareTest.runtimeState),
      publishCurrentProjection:()=>publishAccountSyncProjection(rows,{},{})
    };
    renderMyList();
    openProductShare();
  });
}

test('provider frontend verifies UID-rooted readback and recovery retries copy only',async({page})=>{
  await providerFixture(page);
  expect(await io(page)).toEqual([0,0,0,0]);
  await page.evaluate(()=>{__shareTest.clipboardFails=true;__shareTest.holdWrite=true;void copyShareLink();void copyShareLink();});
  await expect.poll(()=>io(page)).toEqual([1,0,0,0]);
  await page.evaluate(()=>__shareTest.resolveWrite());
  await expect(status(page)).toHaveAttribute('data-state','product.publishedCopyFailed');
  const manual=manualLink(page);
  await expect(manual).toBeVisible();
  await expect(manual).toHaveValue(/view=LocalTrainer&list=wishlist$/);
  expect(await manual.evaluate(el=>el.readOnly&&el.selectionEnd===el.value.length)).toBe(true);
  expect(await page.evaluate(()=>__shareTest.transactions[0].path)).toBe('trainerShares/synthetic-share-owner');
  expect(await page.evaluate(()=>__shareTest.stored.lists.wishlist)).toEqual({Snom:'L'});
  await page.evaluate(()=>{__shareTest.clipboardFails=false;__shareTest.holdWrite=false;});
  await primary(page).click();
  await expect(status(page)).toHaveAttribute('data-state','product.publishedCopied');
  expect(await io(page)).toEqual([1,1,0,2]);
  expect(await page.evaluate(()=>__shareTest.copies.at(-1))).toEqual(await manual.inputValue());
  // A fresh verification after losing the in-memory receipt must reconcile
  // the equivalent record without a version bump.
  await page.evaluate(()=>{publicLinkConfirmation=null;refreshPublicLinkAction();});
  await primary(page).click();
  await expect(status(page)).toHaveAttribute('data-state','product.publishedCopied');
  expect(await io(page)).toEqual([2,2,0,3]);
  expect(await page.evaluate(()=>__shareTest.transactions.at(-1).value)).toBeUndefined();
  await page.evaluate(()=>{__shareTest.readbackMismatch=true;publicLinkConfirmation=null;refreshPublicLinkAction();});
  await primary(page).click();
  await expect(status(page)).toHaveAttribute('data-state','product.publishFailed');
  await expect(manual).toHaveValue('');
  expect(await io(page)).toEqual([3,3,0,3]);
  expect(await page.evaluate(()=>JSON.stringify(__shareTest.stored))).not.toContain('PRIVATE_');
});

test('provider runtime replacement during a requested publication rejects the old continuation',async({page})=>{
  await providerFixture(page);
  await page.evaluate(()=>{
    const old=managedAccountSyncRuntime;
    old.publishCurrentProjection=()=>new Promise(resolve=>__shareTest.finishOldRuntime=resolve);
    void copyShareLink();
  });
  await expect.poll(()=>page.evaluate(()=>!!__shareTest.finishOldRuntime)).toBe(true);
  await page.evaluate(()=>{
    managedAccountSyncRuntime={...managedAccountSyncRuntime,snapshot:async()=>({pendingCount:1})};
    accountSyncRuntimeGeneration++;
    __shareTest.finishOldRuntime({ok:true,status:'published'});
  });
  await expect(primary(page)).toBeEnabled();
  expect(await page.evaluate(()=>__shareTest.copies.length)).toBe(0);
  await expect(page.locator('#share-public-url')).toHaveValue('');
});

test('recovery is invalidated by locale, options, runtime loss and hydration failure',async({page})=>{
  await providerFixture(page);
  await page.evaluate(()=>__shareTest.clipboardFails=true);await primary(page).click();
  await expect(manualLink(page)).toBeVisible();
  await page.evaluate(()=>changeInterfaceLocale('de'));
  await expect(manualLink(page)).toBeHidden();await expect(status(page)).toBeEmpty();
  await primary(page).click();await expect(manualLink(page)).toBeVisible();
  await format(page).selectOption('text');await scope(page).selectOption('top');await format(page).selectOption('link');
  await expect(manualLink(page)).toBeHidden();await expect(primary(page)).toBeDisabled();
  await scope(page).selectOption('full');
  await primary(page).click();await expect(manualLink(page)).toBeVisible();
  // The verified public record survived a locale change. No repeat writes.
  expect(await io(page)).toEqual([1,1,0,3]);
  await page.evaluate(()=>{managedAccountSyncRuntime=null;accountSyncRuntimeGeneration++;refreshPublicLinkAction();});
  await expect(primary(page)).toBeDisabled();await expect(manualLink(page)).toHaveValue('');
  await page.evaluate(()=>copyShareLink());
  expect(await io(page)).toEqual([1,1,0,3]);

  await providerFixture(page);
  await page.evaluate(()=>{managedPublicSharePublication.markFailed(activePublicShareHydrationToken,'wishlist');refreshPublicLinkAction();});
  await expect(primary(page)).toBeDisabled();
  await page.evaluate(()=>copyShareLink());
  await expect(status(page)).toHaveAttribute('data-state','share.publicationPending');
  expect(await io(page)).toEqual([0,0,0,0]);
});

test('pending provider saves block a fresh action and a clipboard-only retry',async({page})=>{
  await providerFixture(page);
  await page.evaluate(()=>__shareTest.runtimeState.pendingCount=1);await primary(page).click();
  await expect(status(page)).toHaveAttribute('data-state','share.publicationPending');
  expect(await io(page)).toEqual([0,0,0,0]);
  await page.evaluate(()=>{__shareTest.runtimeState.pendingCount=0;__shareTest.clipboardFails=true;});await primary(page).click();
  await expect(manualLink(page)).toBeVisible();
  for(const field of ['conflictCount','pendingCount','blockedCount']){
    await page.evaluate(field=>{__shareTest.runtimeState={[field]:1};__shareTest.clipboardFails=false;},field);
    await primary(page).click();
    await expect(status(page)).toHaveAttribute('data-state','share.publicationPending');
    await expect(manualLink(page)).toHaveValue('');
    expect(await io(page)).toEqual([1,1,0,1]);
  }
  await page.evaluate(()=>__shareTest.runtimeState={});
  await primary(page).click();
  await expect(status(page)).toHaveAttribute('data-state','product.publishedCopied');
  expect(await io(page)).toEqual([1,1,0,2]);
});

test('late provider transactions cannot finish a changed format, reopened dialog or account',async({page})=>{
  for(const change of ['format','reopen','account']){
    await providerFixture(page);
    await page.evaluate(()=>{__shareTest.holdWrite=true;__shareTest.operation=copyShareLink();});
    await expect.poll(()=>io(page)).toEqual([1,0,0,0]);
    if(change==='format')await format(page).selectOption('text');
    if(change==='reopen'){
      await page.keyboard.press('Escape');
      await page.locator('.wants-list-toolbar button[onclick="openProductShare()"]').click();
    }
    if(change==='account'){
      await page.evaluate(()=>{resetSessionTransientUi();auth.currentUser={uid:'different-synthetic-owner'};});
      await expect(page.locator('#product-share-modal')).toBeHidden();
    }
    await page.evaluate(async()=>{__shareTest.resolveWrite();await __shareTest.operation;});
    expect(await page.evaluate(()=>__shareTest.stored.shareVersion)).toBe(1);
    await expect(status(page)).toBeEmpty();await expect(manualLink(page)).toHaveValue('');
    expect(await io(page)).toEqual([1,change==='account'?0:1,0,0]);
  }
});

test('list activity is independent of profile time and a different accepted record still blocks copy',async({page})=>{
  await providerFixture(page);
  await page.evaluate(()=>{allData.users[cur].lastUpdated+=1000;});
  await primary(page).click();
  await expect(status(page)).toHaveAttribute('data-state','product.publishedCopied');
  await page.evaluate(()=>{allData.wishlist[cur].Snom='H';refreshPublicLinkAction();});
  await expect(primary(page)).toHaveText('Update and copy link');
  await expect(manualLink(page)).toHaveValue('');
  await primary(page).click();
  await expect(status(page)).toHaveAttribute('data-state','share.publicationPending');
  expect(await io(page)).toEqual([2,2,0,1]);
});

test('current selection command clears after deselection while row focus remains stable',async({page})=>{
  await installShareApplication(page);
  const result=await page.evaluate(()=>{
    const row=document.querySelector('#combined-list .wants-row'),button=row.querySelector('button');button.focus();renderMyList();
    const stable=document.querySelector('#combined-list .wants-row')===row&&document.activeElement===button;
    const index=combinedGroups().findIndex(group=>group[0].name==='Pikachu');selectCombinedGroup(index,true);
    const command=document.querySelector('#combined-search [data-wants-copy]')?.dataset.wantsCopy;
    selectCombinedGroup(index,false);
    return{stable,command,after:document.querySelector('#combined-search [data-wants-copy]')?.dataset.wantsCopy,hidden:document.getElementById('combined-search').hidden};
  });
  expect(result.stable).toBe(true);expect(result.command).toBe('!4*&!traded&CP-2500&!shadow&!purified&!background&xxl&xxs&25');
  expect(result.after).toBeUndefined();expect(result.hidden).toBe(true);
});

test('recipient commands retain exact protection through collapse, special grouping and paging',async({page})=>{
  await require('./helpers/ui-review-fixture.cjs').installReviewFixture(page);
  const before=await page.evaluate(()=>{
    managedSessionCache.activate({uid:auth.currentUser.uid,username:cur});saveLocal(allData);
    const declarations=publicSharePublicationDomain.publicDeclarations([
      {name:'Pikachu',p:'H'},{name:'Gengar',p:'H',shiny:true},{name:'Snorlax',p:'',xxl:true},{name:'Mewtwo',p:'H'},
      ...Array.from({length:998},(_,i)=>({name:'Synthetic '+i,p:'H'}))
    ].map(row=>({intent:'lf',category:'wishlist',...row})));
    loadPublicShareData=async username=>{
      const snapshot={version:2,username,profile:{},publishedListTypes:[...PUBLIC_SHARE_TYPES],
        lists:{wishlist:{},gmax:{},dynamax:{},costumes:{}},declarations,declarationCount:declarations.length};
      if(!applyPublicShareSnapshot(selectedTrainerData(username),snapshot))throw Error('Invalid fixture');
      allData=runtimeDataWithSelectedTrainer(allData);
      return{ok:true,username,snapshot};
    };
    return JSON.stringify(productDeclarations().entries);
  });
  await page.locator('#nav-find').click();
  const input=page.locator('#find-trainer-input');await input.fill('Blair');await input.press('Enter');
  const high=page.locator('#share-list-out [data-want-section=H]');
  const special=page.locator('#share-list-out [data-want-section=SHINY]');
  const command='!4*&!traded&!shiny&CP-2500&!shadow&!purified&!background&25';
  await expect(high.locator('.share-pcard')).toHaveCount(80);
  await expect(special.locator('.share-pcard-flag.shiny')).toHaveCount(1);
  await special.locator('[data-contextual-copy]').click();
  expect(await page.evaluate(()=>__reviewCopy)).toBe('!4*&!traded&CP-2500&!shadow&!purified&!background&94,150');
  for(const expected of [0,80]){
    await high.locator('[data-recipient-section-action=toggle]').click();
    await expect(high.locator('.share-pcard')).toHaveCount(expected);
    await page.evaluate(()=>window.__reviewCopy='');
    await high.locator('[data-contextual-copy]').click();expect(await page.evaluate(()=>__reviewCopy)).toBe(command);
  }
  await high.locator('[data-recipient-section-action=more]').click();
  await expect(high.locator('.share-pcard')).toHaveCount(160);
  await expect(high.locator('[data-contextual-copy]')).toHaveAttribute('data-contextual-copy',command);
  expect(await page.evaluate(()=>JSON.stringify(productDeclarations().entries))).toEqual(before);
});

test('signed Fold All redraws once and focuses the last current section',async({page})=>{
  await require('./helpers/ui-review-fixture.cjs').installReviewFixture(page);
  await page.evaluate(()=>{
    managedSessionCache.activate({uid:auth.currentUser.uid,username:cur});saveLocal(allData);
    const declarations=publicSharePublicationDomain.publicDeclarations([
      {name:'Pikachu',p:'H'},{name:'Eevee',p:'M'},{name:'Bulbasaur',p:'L'}
    ].map(row=>({intent:'lf',category:'wishlist',note:'batch',...row})));
    loadPublicShareData=async username=>{
      const snapshot={version:2,username,profile:{},publishedListTypes:[...PUBLIC_SHARE_TYPES],
        lists:{wishlist:{},gmax:{},dynamax:{},costumes:{}},declarations,declarationCount:declarations.length};
      if(!applyPublicShareSnapshot(selectedTrainerData(username),snapshot))throw Error('Invalid fixture');
      allData=runtimeDataWithSelectedTrainer(allData);
      return{ok:true,username,snapshot};
    };
  });
  await page.locator('#nav-find').click();
  const input=page.locator('#find-trainer-input');await input.fill('Blair');await input.press('Enter');
  const search=page.locator('#aw-find'),filter=page.locator('#aw-browse .aw-filter');
  const fold=page.locator('#aw-browse .order-open'),out=page.locator('#share-list-out');
  const toggles=out.locator('.share-section-toggle');
  await search.fill('batch');
  await filter.selectOption('EVERYDAY');
  await expect(toggles).toHaveCount(3);
  await toggles.first().click();
  await expect(toggles.first()).toHaveAttribute('aria-expanded','false');
  await out.evaluate(host=>{
    window.__signedFoldDraws=0;
    window.__previousFold=document.querySelector('#aw-browse .order-open');
    new MutationObserver(changes=>{
      for(const change of changes){
        if([...change.addedNodes].some(node=>node.matches?.('.share-section')))window.__signedFoldDraws++;
      }
    }).observe(host,{childList:true});
  });
  await fold.press('Enter');
  await expect(out.locator('.share-section-toggle[aria-expanded="false"]')).toHaveCount(3);
  await expect(toggles.last()).toBeFocused();
  await page.evaluate(()=>window.__previousFold.click());
  expect(await page.evaluate(()=>window.__signedFoldDraws)).toBe(1);
  await fold.press('Space');
  await expect(out.locator('.share-section-toggle[aria-expanded="true"]')).toHaveCount(3);
  await expect(toggles.last()).toBeFocused();
  await expect(search).toHaveValue('batch');
  await expect(filter).toHaveValue('EVERYDAY');
  expect(await page.evaluate(()=>window.__signedFoldDraws)).toBe(2);
});

test('native clipboard availability and actual local text and verified-link copying',async({page,context,browserName,browser},testInfo)=>{
  await installShareApplication(page);
  if(browserName==='chromium')await context.grantPermissions(['clipboard-read','clipboard-write']);
  await page.evaluate(browserName=>{delete navigator.clipboard;delete document.execCommand;allData.users[cur].intentDeclarations[0].note='Native clipboard proof '+browserName+' '+crypto.randomUUID();openProductShare('text');},browserName);
  const available=await page.evaluate(()=>typeof navigator.clipboard?.readText==='function');
  // An engine's permission/user-activation limitations are reported, not mocked
  // into a successful native result. The app's ordinary copy handler is real.
  const results=[];
  for(const mode of ['text','link']){
    await format(page).selectOption(mode);
    const button=mode==='link'?primary(page):page.locator('#product-share-text button');
    await button.click();await expect(button).toBeEnabled();
    const feedback=page.locator(mode==='link'?'#share-link-status':'#toast');
    if(browserName==='chromium')await expect(feedback).toContainText(mode==='link'?'Link copied.':'Text copied.');
    const result=await page.evaluate(async mode=>{
      let value='',error='';try{value=await Promise.race([navigator.clipboard.readText(),new Promise((_,reject)=>setTimeout(()=>reject(Error('Native paste permission not granted within 1500ms')),1500))]);}catch(e){error=e.name+': '+e.message;}
      const expected=mode==='text'?productShareTextFor('text'):location.origin+location.pathname+'?view=LocalTrainer&list=wishlist';
      return{mode,matches:value===expected,error,writes:__shareTest.writes.length,reads:__shareTest.reads.length};
    },mode);
    results.push(result);
    if(mode==='link'){expect(result.writes).toBe(1);expect(result.reads).toBe(1);}
    if(browserName==='chromium'){expect(result.error).toBe('');expect(result.matches).toBe(true);}
    else{testInfo.annotations.push({type:'native-clipboard',description:mode+': '+(result.error||'Native readback matched')});if(!result.error)expect(result.matches).toBe(true);}
  }
  const dir=process.env.SHARE_HARDENING_OUTPUT;
  if(dir){fs.mkdirSync(path.join(dir,testInfo.project.name),{recursive:true});fs.writeFileSync(path.join(dir,testInfo.project.name,'native-clipboard.json'),JSON.stringify({browser:browser.version(),available,results},null,2));}
});

for(const mode of ['link','text','markdown']){
  test('a late '+mode+' clipboard rejection cannot start a fallback after account exit',async({page})=>{
    await installShareApplication(page,{allowRemoteArtwork:false});
    await page.locator('.wants-list-toolbar button[onclick="openProductShare()"]').click();
    await format(page).selectOption(mode);
    await page.evaluate(()=>{
      const copy=copyText;
      __shareTest.holdClipboard=true;
      copyText=(...args)=>(__shareTest.clipboardOperation=copy(...args));
    });
    await page.locator('#product-share-'+mode+' > button').click();
    await page.waitForFunction(()=>!!__shareTest.rejectClipboard);
    await page.evaluate(async()=>{
      resetSessionTransientUi('fixture-signout');auth.currentUser=null;cur=null;
      __shareTest.rejectClipboard(Error('Synthetic cancellation'));
      await __shareTest.clipboardOperation.catch(()=>{});
    });
    await expect(page.locator('#product-share-modal')).toBeHidden();
    await expect(manualLink(page)).toHaveValue('');
    await expect(status(page)).toBeEmpty();
    await expect(page.locator('#product-share-preview')).toBeEmpty();
    expect(await page.evaluate(()=>__shareTest.fallbacks)).toBe(0);
  });
}
