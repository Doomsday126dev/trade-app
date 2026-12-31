const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path');
const {install,settled,addDialog,edit,priority,entities}=require('./helpers/want-editor-application.cjs');
const {expectReachable}=require('./helpers/field-focus.cjs');
test.use({serviceWorkers:'block'});
const modal='#combined-editor-modal';
async function save(page){await page.locator('#combined-save').click();await expect(page.locator(modal)).toBeHidden();await settled(page);}
async function size(page,value){await page.locator(`input[name="combined-size"][value="${value}"]`).check();}
async function declarations(page){return page.evaluate(()=>productDeclarations().entries);}
async function openPreferences(page){const box=page.locator('#combined-preferences');if(await box.getAttribute('open')===null)await box.locator('summary').click();}

test('picker selection refreshes the blank preview once and preserves the new draft on Back',async({page})=>{
  await install(page);
  const before=await entities(page);
  await addDialog(page,'Eevee');
  await page.locator('#combined-shiny').check();
  await page.keyboard.press('Escape');
  await expect(page.locator(modal)).toBeHidden();
  await page.evaluate(()=>{
    const refresh=refreshCombinedShinyAvailability;
    window.__lookupRefreshes=[];
    refreshCombinedShinyAvailability=()=>{
      window.__lookupRefreshes.push(document.getElementById('combined-name').value);
      refresh();
    };
  });
  const lookup=page.locator('#wants-add-name');
  await lookup.fill('Squir');
  await page.locator('#wants-add-name-suggestions').getByRole('option',{name:/^Squirtle(?:#|$)/}).click();
  await expect(page.locator('#combined-priorities input:checked')).toBeFocused();
  await expect(page.locator('#combined-identity-name')).toHaveText('Squirtle');
  await expect(page.locator('#combined-shiny')).toBeEnabled();
  await expect(page.locator('#combined-shiny')).not.toBeChecked();
  expect(await page.evaluate(()=>window.__lookupRefreshes)).toEqual(['','Squirtle']);
  await priority(page,'M');
  await openPreferences(page);
  await page.locator('#combined-note').fill('Keep this request');
  await page.goBack();
  await expect(page.locator(modal)).toBeHidden();
  await page.locator('[data-draft-action=resume]').click();
  await expect(page.locator('#combined-close')).toBeFocused();
  await expect(page.locator('#combined-name')).toHaveValue('Squirtle');
  await expect(page.locator('#combined-priorities input:checked')).toHaveValue('M');
  await expect(page.locator('#combined-note')).toHaveValue('Keep this request');
  expect(await entities(page)).toEqual(before);
});

test('ordinary reviewed add and independent special-only wants persist through IndexedDB reopen',async({page,context})=>{
  await install(page);
  await page.locator('#wants-add-name').fill('Charmander');await page.locator('.wants-add-form [type="submit"]').click();
  await expect(page.locator(modal)).toBeVisible();expect((await declarations(page)).some(e=>e.name==='Charmander')).toBe(false);await priority(page,'M');await save(page);await expect(page.locator('#wants-add-name')).toHaveValue('');

  for(const [name,flag]of [['Squirtle','shiny'],['Bulbasaur','lucky'],['Eevee','xxl'],['Meowth','xxs']]){
    await addDialog(page,name);
    await expect(page.locator('#combined-editor-title')).toHaveText(await page.evaluate(()=>i18nCore.t('wantEditor.add')));
    if(flag==='lucky')await openPreferences(page);
    if(['xxl','xxs'].includes(flag))await size(page,flag);
    else await page.locator('#combined-'+flag).check();
    if(flag==='shiny')await expect(page.locator('.combined-priority-field')).toBeHidden();
    else await priority(page,'');
    await save(page);
    expect((await declarations(page)).find(e=>e.name===name)).toMatchObject({p:'',[flag]:true});
  }
  expect((await declarations(page)).find(e=>e.name==='Charmander')).toMatchObject({p:'M'});
  const before=await entities(page),remote=await page.evaluate(()=>structuredClone(__editorFixture.remote));
  expect(remote.wishlist.LocalTrainer).toEqual({Pikachu:'H',Psyduck:'',Rotom:'M'});
  expect(remote.users.LocalTrainer.specialTradeBoard).toEqual(await page.evaluate(()=>__editorFixture.original));
  await page.evaluate(()=>stopAccountSyncRuntime());await page.close();
  const reopened=await context.newPage();await install(reopened,remote);expect(await entities(reopened)).toEqual(before);
});

test('grouped exact entries retain untouched data; saved notes appear in Share output',async({page})=>{
  await install(page);
  // Seed an exact alias through the real canonical mutation pipeline, not a
  // replacement save handler. Extra fields exercise unchanged-field retention.
  await page.evaluate(async()=>{
    const catalog=accountSyncCatalogIdentity('wishlist','Pikachu'),identity={surface:'my-list',lane:'looking-for',catalogId:catalog.catalogId};
    const a=await accountSyncMutationAuthority();
    const result=await applyAccountSyncTradeMutations([{kind:'add',entityType:'tradeEntry',entityId:accountSyncModel.tradeEntryId(identity),identity,values:{...accountSyncProduct.tradeValues({p:'H'}),quantity:3,sortOrder:17}}],a.controller);if(!result.ok)throw Error(JSON.stringify(result));
  });await settled(page);
  const before=await entities(page);await edit(page,'Pikachu');await priority(page,'L');await page.locator('#combined-shiny').check();await openPreferences(page);await page.locator('#combined-lucky').check();
  await openPreferences(page);await page.locator('#combined-mod').fill('Exact public qualifier');await page.locator('#combined-gender').selectOption('f');
  await openPreferences(page);await page.locator('#combined-note').fill('First public line\nSecond exact line');await save(page);
  const after=await entities(page),changed=after.filter(e=>before.some(b=>b.entityId===e.entityId&&JSON.stringify(b)!==JSON.stringify(e)));
  expect(changed.length).toBeGreaterThanOrEqual(2);
  // Moving a pair of aliases to Special trades preserves the stored priority
  // and assigns both the same new position at the end of the section.
  const specialBase=await page.evaluate(()=>priorityValueDomain.SPECIAL_BASE);
  expect(changed[0].values.sortOrder).toBeGreaterThanOrEqual(specialBase);
  for(const entity of changed){
    const old=before.find(e=>e.entityId===entity.entityId);
    expect(entity.values).toMatchObject({shiny:true,lucky:true,note:'First public line\nSecond exact line',sortOrder:changed[0].values.sortOrder});
    for(const key of ['priority','backgroundId','quantity','mirror'])expect(entity.values[key]).toEqual(old.values[key]);
  }
  expect(after.filter(e=>!changed.includes(e))).toEqual(before.filter(e=>!changed.some(x=>x.entityId===e.entityId)));
  await edit(page,'Pikachu');await openPreferences(page);await expect(page.locator('#combined-note')).toHaveValue('First public line\nSecond exact line');
  await save(page);expect(await entities(page)).toEqual(after);
  await page.locator('.wants-list-toolbar').getByRole('button',{name:'Share',exact:true}).click();
  await page.locator('#product-share-format').selectOption('text');await expect(page.locator('#product-share-preview')).toContainText('Second exact line');
  await expect(page.locator('#product-share-modal')).not.toContainText('Changes since confirmation');
});

test('validation, durable-write failure and retry preserve the editable draft; cancel and removal preserve intent',async({page})=>{
  await install(page);const before=await entities(page);
  await addDialog(page,'Squirtle');await expect(page.locator('#combined-priorities input[value=""]')).toBeHidden();
  // Malformed blank priority is rejected even though new ordinary UI defaults High.
  await page.evaluate(()=>setCombinedPriority('',true));await page.locator('#combined-save').click();await expect(page.locator('#combined-error')).toContainText('Choose a priority');
  await size(page,'xxl');await size(page,'xxs');await expect(page.locator('#combined-xxl')).not.toBeChecked();await expect(page.locator('#combined-xxs')).toBeChecked();
  // Defensively reject malformed legacy drafts, even though radio controls cannot create one.
  await page.evaluate(()=>{document.getElementById('combined-xxl').checked=true;});await page.locator('#combined-save').click();await expect(page.locator('#combined-error')).not.toBeEmpty();expect(await entities(page)).toEqual(before);
  await size(page,'xxl');
  await page.evaluate(()=>{const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...args){if(this.name==='operations'){IDBObjectStore.prototype.put=put;throw new DOMException('Synthetic journal full','QuotaExceededError');}return put.apply(this,args);};});
  await page.locator('#combined-save').click();await expect(page.locator('#combined-error')).not.toBeEmpty();await expect(page.locator(modal)).toBeVisible();await expect(page.locator('#combined-save')).toBeEnabled();expect(await entities(page)).toEqual(before);
  // A real journal failure puts the existing runtime into sync-error. Its
  // established recovery boundary is a restarted runtime, not a fake success.
  await page.keyboard.press('Escape');await page.evaluate(async()=>{await stopAccountSyncRuntime();await ensureAccountSyncRuntime();});await settled(page);
  await addDialog(page,'Squirtle');await size(page,'xxl');await save(page);await edit(page,'Squirtle');await page.locator('#wants-remove').click();await page.locator('#confirm-want-remove').click();await expect(page.locator(modal)).toBeHidden();await settled(page);expect((await declarations(page)).some(e=>e.name==='Squirtle')).toBe(false);
  // The edit review exposes removal: cancel preserves the entry,
  // while the explicitly selected Remove action removes it.
  await edit(page,'Rotom');await page.locator('#combined-close').click();expect((await declarations(page)).some(e=>e.name==='Rotom')).toBe(true);
  await edit(page,'Rotom');await page.locator('#wants-remove').click();await page.locator('#confirm-want-remove').click();await settled(page);await expect(page.locator('.wants-row[data-name="Rotom"]')).toHaveCount(0);
});

test('cancel, stale runtime/session and repeated activation cannot commit the wrong draft',async({page})=>{
  await install(page);const before=await entities(page);
  await edit(page,'Rotom');await openPreferences(page);await page.locator('#combined-mod').fill('Discard me');await page.locator('#combined-close').click();expect(await entities(page)).toEqual(before);
  for(const boundary of ['cancel','session']){
    await addDialog(page,'Squirtle');await priority(page,'H');
    await page.evaluate(()=>{__editorFixture.holdReads=true;});
    await page.locator('#combined-save').click();await expect(page.locator('#combined-save')).toBeDisabled();
    await expect.poll(()=>page.evaluate(()=>__editorFixture.readWaiters.length)).toBeGreaterThan(0);
    // Repeated activation reaches the actual handler while its first call waits.
    await page.evaluate(()=>saveCombinedEditor());
    if(boundary==='cancel')await page.keyboard.press('Escape');
    if(boundary==='session')await page.evaluate(()=>{_sessionTransientGeneration++;});
    if(boundary==='runtime')await page.evaluate(()=>stopAccountSyncRuntime());
    await page.evaluate(()=>{__editorFixture.holdReads=false;__editorFixture.readWaiters.splice(0).forEach(resolve=>resolve());});
    if(boundary==='session'){await expect(page.locator('#combined-save')).toBeEnabled();await expect(page.locator('#combined-error')).not.toBeEmpty();await page.keyboard.press('Escape');}else if(boundary==='runtime')await expect(page.locator(modal)).toBeHidden();
    if(boundary!=='runtime')expect(await entities(page)).toEqual(before);
    await page.evaluate(async()=>{await stopAccountSyncRuntime();await ensureAccountSyncRuntime();});await settled(page);expect(await entities(page),`after boundary ${boundary}`).toEqual(before);
  }
  await addDialog(page,'Squirtle');await priority(page,'H');await page.locator('#combined-save').dblclick();await expect(page.locator(modal)).toBeHidden();await settled(page);
  expect((await declarations(page)).filter(e=>e.name==='Squirtle')).toHaveLength(1);
});

test('exact form, background and multiline legacy notes survive no-op and only requested edits',async({page})=>{
  await install(page);await addDialog(page,'Rotom (Frost)');await priority(page,'H');await openPreferences(page);await page.locator('#combined-note').fill('Exact Frost form\nKeep both lines');await save(page);
  await page.evaluate(async()=>{const e=accountSyncCanonicalEntities.find(e=>accountSyncCatalogEntryForId(e.identity.catalogId)?.name==='Rotom (Frost)');const a=await accountSyncMutationAuthority();const result=await applyAccountSyncTradeMutations([{kind:'patch',entityType:'tradeEntry',entityId:e.entityId,patch:{backgroundId:'location-background',note:'Legacy CRLF\r\n'+('Complete older public note. '.repeat(4)),quantity:2,mirror:true}}],a.controller);if(!result.ok)throw Error(JSON.stringify(result));});await settled(page);
  const before=await entities(page);await page.locator('.wants-row[data-name="Rotom (Frost)"] .wants-name').click();await expect(page.locator('#combined-identity')).toContainText('Frost');await openPreferences(page);await save(page);expect(await entities(page)).toEqual(before);
  await page.locator('.wants-row[data-name="Rotom (Frost)"] .wants-name').click();await priority(page,'M');await save(page);
  const after=await entities(page),old=before.find(e=>e.values.backgroundId==='location-background'),updated=after.find(e=>e.entityId===old.entityId);expect(updated.values).toEqual({...old.values,priority:'M'});
  await edit(page,'Psyduck');await save(page);await edit(page,'Psyduck');await openPreferences(page);await page.locator('#combined-mod').fill('Retained legacy details');await save(page);expect((await declarations(page)).find(e=>e.name==='Psyduck')).toMatchObject({p:'',mod:'Retained legacy details'});
});

test('Max edit identity shows its localized category without changing the exact catalog entity',async({page})=>{
  await install(page);
  const rows=[];for(const category of ['dynamax','gmax']){rows.push(await page.evaluate(async category=>{const entry=listSource(category)[0],catalog=accountSyncCatalogIdentity(category,entry.name,entry),identity={surface:'my-list',lane:category,catalogId:catalog.catalogId},entityId=accountSyncModel.tradeEntryId(identity),authority=await accountSyncMutationAuthority();const result=await applyAccountSyncTradeMutations([{kind:'add',entityType:'tradeEntry',entityId,identity,values:accountSyncProduct.tradeValues({p:'H'})}],authority.controller);if(!result.ok)throw Error(JSON.stringify(result));return{category,name:entry.name,entityId};},category));await settled(page);}
  const before=await entities(page);
  for(const locale of ['en','ja','es','de']){
    await page.evaluate(locale=>changeInterfaceLocale(locale),locale);
    for(const row of rows){
      const card=page.locator(`.wants-row[data-name="${row.name}"]`).first();
      const expected=await page.evaluate(category=>i18nCore.t(category==='dynamax'?'list.dynamax':'list.gigantamax'),row.category);
      const symbol=card.locator('.sprite-max-symbol img');
      await expect(symbol).toHaveAttribute('alt',expected);await expect(symbol).toHaveAttribute('title',expected);
      await card.locator('.wants-name').click();
      await expect(page.locator('#combined-identity-form')).toHaveText(expected);
      await expect(page.locator('#combined-name')).toHaveValue(row.name);
      await page.keyboard.press('Escape');
    }
  }
  expect(await entities(page)).toEqual(before);
});

test('account change rejects an in-flight Add; offline save retains the existing durable pending boundary',async({page})=>{
  await install(page);await addDialog(page,'Squirtle');await priority(page,'H');const before=await entities(page);
  await page.evaluate(()=>{__editorFixture.holdReads=true;});await page.locator('#combined-save').click();await expect.poll(()=>page.evaluate(()=>__editorFixture.readWaiters.length)).toBeGreaterThan(0);
  await page.evaluate(()=>{window.__oldIdentity={cur,auth};auth={currentUser:{uid:'second-local-uid'}};cur='SecondLocal';activateOwnedSession('second-local-uid',cur);__editorFixture.holdReads=false;__editorFixture.readWaiters.splice(0).forEach(resolve=>resolve());});
  await expect(page.locator(modal)).toBeHidden();await expect(page.locator('#app')).not.toHaveAttribute('inert','');expect(await page.evaluate(()=>__editorFixture.writes.some(path=>path.includes('second-local-uid')))).toBe(false);
  await page.keyboard.press('Escape');await page.evaluate(async()=>{cur=__oldIdentity.cur;auth=__oldIdentity.auth;await stopAccountSyncRuntime();activateOwnedSession(auth.currentUser.uid,cur);await ensureAccountSyncRuntime();renderMyList();});await settled(page);
  await addDialog(page,'Squirtle');await priority(page,'H');await page.evaluate(()=>{__editorFixture.offline=true;});await page.locator('#combined-save').click();await expect(page.locator(modal)).toBeHidden();
  await expect.poll(()=>page.evaluate(async()=>(await managedAccountSyncRuntime.snapshot()).pendingCount)).toBeGreaterThan(0);expect((await declarations(page)).some(e=>e.name==='Squirtle')).toBe(true);
  await page.evaluate(()=>{__editorFixture.offline=false;});await settled(page);expect((await declarations(page)).filter(e=>e.name==='Squirtle')).toHaveLength(1);
});

test('a completed journal write cannot close or reset a subsequently opened editor',async({page})=>{
  await install(page);await edit(page,'Rotom');await priority(page,'H');
  // Hold only delivery of the real IndexedDB commit-complete callback. The
  // transaction actually commits; cancellation must not pretend to undo it.
  await page.evaluate(()=>{const descriptor=Object.getOwnPropertyDescriptor(IDBTransaction.prototype,'oncomplete');Object.defineProperty(IDBTransaction.prototype,'oncomplete',{...descriptor,set(handler){const transaction=this;descriptor.set.call(this,event=>{if(transaction.mode==='readwrite'&&transaction.objectStoreNames.contains('operations')&&transaction.objectStoreNames.contains('entities')){Object.defineProperty(IDBTransaction.prototype,'oncomplete',descriptor);window.__releaseEditorCommit=()=>handler.call(transaction,event);}else handler.call(transaction,event);});}});});
  await page.locator('#combined-save').click();await expect.poll(()=>page.evaluate(()=>typeof __releaseEditorCommit)).toBe('function');
  await page.keyboard.press('Escape');await addDialog(page,'Eevee');await page.locator('#combined-shiny').check();
  await page.evaluate(()=>__releaseEditorCommit());await settled(page);
  expect((await declarations(page)).find(e=>e.name==='Rotom')).toMatchObject({p:'H'});await expect(page.locator('#combined-editor-title')).toHaveText(await page.evaluate(()=>i18nCore.t('wantEditor.add')));await expect(page.locator('#combined-name')).toHaveValue('Eevee');await expect(page.locator('#combined-shiny')).toBeChecked();await expect(page.locator('#combined-save')).toBeEnabled();await expect(page.locator('#combined-error')).toBeEmpty();expect((await declarations(page)).some(e=>e.name==='Eevee')).toBe(false);
  await page.keyboard.press('Escape');await expect(page.locator('.wants-add-form [type=submit]')).toBeFocused();await expect(page.locator('#app')).not.toHaveAttribute('inert','');
});

test('saved Shiny changes use the current artwork, context and background choices on both transitions',async({page})=>{
  await install(page);
  const before=await entities(page);
  await edit(page,'Pikachu');
  const toggles=await page.evaluate(()=>{
    const box=document.getElementById('combined-shiny'),art=document.getElementById('combined-identity-art');
    const entry=combinedEditor.entries[0],item=wantsPickerItems.find(row=>row.name===entry.name);
    const gender=document.getElementById('combined-gender').value;
    const priority=document.querySelector('.combined-priority-field');
    const context=document.querySelector('.combined-identity-copy .want-context');
    box.focus();
    return [true,false].map(shiny=>{
      const previous=art.firstElementChild;
      box.click();
      const expected=document.createElement('template');
      expected.innerHTML=spriteImg(item.no,60,'combined-identity-sprite',item.name,gender,item.dn,{shiny,catalogId:item.catalogId,category:entry.category});
      const image=art.querySelector('img'),reference=expected.content.querySelector('img');
      const choices=editorBackgroundOptions({name:item.name,gender,shiny}).choices;
      return {
        checked:box.checked,focused:document.activeElement===box,hidden:priority.hidden,
        special:context.textContent.includes(i18nCore.t('order.special')),
        changed:previous!==image&&!previous.isConnected&&image.isConnected,
        exact:image.src===reference.src&&image.dataset.fallbacks===reference.dataset.fallbacks,
        backgrounds:JSON.stringify(combinedEditor.backgroundChoices)===JSON.stringify(choices),
        release:document.getElementById('combined-identity-release').textContent
      };
    });
  });
  for(const [index,state] of toggles.entries()){
    const shiny=index===0;
    expect(state).toEqual({checked:shiny,focused:true,hidden:shiny,special:shiny,changed:true,exact:true,backgrounds:true,release:''});
  }
  expect(await entities(page)).toEqual(before);
});

test('cards and rows keep the exact form, priority color and action targets while editing a note',async({page})=>{
  const data=require('./helpers/special-trades.cjs').original();
  data.costumes.LocalTrainer={Garden:'H',Jungle:'M',Ocean:'L'};
  await page.setViewportSize({width:320,height:568});
  await install(page,data);
  const before=await entities(page);
  for(const [theme,control] of [['dark','.myrow-name'],['light','.myrow-edit']]){
    await page.evaluate(t=>applyTheme(t),theme);
    if(control==='.myrow-edit')await page.locator('#wants-layout').click();
    const row=page.locator('.wants-row[data-name="Garden"]');
    await row.locator(control).click();
    const art=page.locator('#combined-identity-art');
    await expect(art.locator('img')).toHaveAttribute('src','assets/sprites/go/vivillon-garden.png');
    await expect(page.locator('#combined-identity-name')).toHaveText('Vivillon (Garden)');
    await expect(page.locator('#wants-remove')).toHaveAccessibleName('Remove Vivillon (Garden)');
    const tint=el=>getComputedStyle(el).getPropertyValue('--type-color');
    const expected=await row.evaluate(tint);
    expect(expected).toBeTruthy();
    expect(await art.evaluate(tint)).toBe(expected);
    for(const rank of ['M','L','H']){
      await priority(page,rank);
      const label=page.locator('[data-wants-section="'+rank+'"] .wants-section-title').first();
      await expect(page.locator('#combined-priorities input:checked+span')).toHaveCSS('color',await label.evaluate(el=>getComputedStyle(el).color));
    }
    await openPreferences(page);
    const note=page.locator('#combined-note');
    await note.fill('Please hold the Garden form.');
    await expectReachable(note);
    await expect(note).toHaveAccessibleDescription('Notes are visible when you publish your list.');
    for(const id of ['combined-identity-name','combined-note-help','wants-remove','combined-close','combined-save']){
      await expect(page.locator('#'+id)).toBeInViewport({ratio:1});
    }
    await page.locator('#combined-close').click();
    await expect(page.locator(modal)).toBeHidden();
    expect(await entities(page)).toEqual(before);
  }
});

test('changing a Normal type refreshes the tile and session reset clears the last identity',async({page})=>{
  await install(page);
  await addDialog(page,'Eevee');
  const art=page.locator('#combined-identity-art');
  const tint=el=>getComputedStyle(el).getPropertyValue('--tint');
  const normal=await art.evaluate(tint);
  await page.locator('#combined-change').click();
  await expect(page.locator('#combined-identity-name')).toBeHidden();
  await expect(page.locator('#combined-editor-title')).toBeVisible();
  await page.locator('#combined-name').fill('Squirtle');
  await page.locator('#combined-name').press('Enter');
  await expect(page.locator('#combined-identity-name')).toHaveText('Squirtle');
  expect(await art.evaluate(tint)).not.toBe(normal);
  await page.locator('#combined-close').click();
  await edit(page,'Pikachu');
  await expect(page.locator('#wants-remove')).toHaveAccessibleName('Remove Pikachu');
  await page.evaluate(()=>resetSessionTransientUi('editor-test'));
  await expect(art).toBeEmpty();
  await expect(art).not.toHaveAttribute('data-dex');
  await expect(page.locator('#combined-identity-name')).toBeEmpty();
  await expect(page.locator('#wants-remove')).not.toHaveAttribute('aria-label',/Pikachu/);
});

test('saved size and Lucky changes keep the current identity and refresh stale editor controls',async({page})=>{
  // Install after the login fixture's catch-all. The real sprite chain
  // falls back from the blocked Pokémon Database image to this HOME model.
  const home='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/25.png';
  const spriteFixtures=new Map([[home,fs.readFileSync(path.join(__dirname,'fixtures/art/pikachu-normal.png'))]]);
  await install(page,null,{spriteFixtures});
  await edit(page,'Pikachu');
  const radio=page.locator('input[name="combined-size"]:checked');
  const art=page.locator('#combined-identity-art img');
  await expect(art).toBeVisible();
  await expect.poll(()=>art.evaluate(img=>img.naturalWidth>1?img.currentSrc:'')).toBe(home);
  await expect(art).toHaveAttribute('data-src-key',home);
  await expect(art).toHaveAttribute('data-catalog-id','pokemon:25:standard:legacy:Pikachu');
  await page.evaluate(()=>{
    window.__sizePreview=document.querySelector('#combined-identity-art img');
    window.__sizeCatalogReads=0;
    const read=_specialAllItems;
    _specialAllItems=()=>{window.__sizeCatalogReads++;return read();};
  });
  await radio.focus();
  await page.keyboard.press('ArrowRight');
  await expect(radio).toBeFocused();
  await expect(page.locator('#combined-xxl')).toBeChecked();
  await expect(page.locator('#combined-priority')).toHaveValue('H');
  expect(await page.evaluate(()=>window.__sizeCatalogReads)).toBe(0);
  expect(await art.evaluate(img=>img===window.__sizePreview)).toBe(true);
  await openPreferences(page);
  const lucky=page.locator('#combined-lucky');
  const note=page.locator('#combined-note');
  await note.fill('Keep this draft');
  await lucky.focus();
  await page.keyboard.press('Space');
  await expect(lucky).toBeChecked();
  await expect(lucky).toBeFocused();
  await expect(note).toHaveValue('Keep this draft');
  await expect(page.locator('#combined-xxl')).toBeChecked();
  await expect(page.locator('#combined-priority')).toHaveValue('H');
  expect(await page.evaluate(()=>window.__sizeCatalogReads)).toBe(0);
  expect(await art.evaluate(img=>img===window.__sizePreview)).toBe(true);
  await page.keyboard.press('Space');
  await expect(lucky).not.toBeChecked();
  expect(await page.evaluate(()=>window.__sizeCatalogReads)).toBe(0);
  // A stale label must force the full identity refresh on Lucky too.
  const name=page.locator('#combined-identity-name');
  const savedName=await name.textContent();
  await name.evaluate(node=>{node.textContent='Stale identity';});
  await page.keyboard.press('Space');
  await expect(lucky).toBeChecked();
  await expect(lucky).toBeFocused();
  await expect(name).toHaveText(savedName);
  expect(await page.evaluate(()=>window.__sizeCatalogReads)).toBe(1);
  expect(await art.evaluate(img=>img===window.__sizePreview)).toBe(true);
  await page.keyboard.press('Space');
  await expect(lucky).not.toBeChecked();
  await expect(note).toHaveValue('Keep this draft');
  expect(await page.evaluate(()=>window.__sizeCatalogReads)).toBe(1);
  await radio.focus();
  await page.evaluate(()=>{
    document.getElementById('combined-identity-release').textContent='Old release';
    document.getElementById('combined-identity-release').hidden=false;
    document.getElementById('combined-identity-form').hidden=false;
    document.querySelector('.combined-priority-field').hidden=true;
  });
  await page.keyboard.press('ArrowRight');
  await expect(radio).toBeFocused();
  await expect(page.locator('#combined-xxs')).toBeChecked();
  await expect(page.locator('#combined-xxl')).not.toBeChecked();
  await expect(page.locator('#combined-identity-release')).toBeEmpty();
  await expect(page.locator('#combined-identity-release')).toBeHidden();
  await expect(page.locator('#combined-identity-form')).toBeHidden();
  await expect(page.locator('.combined-priority-field')).toBeVisible();
  expect(await page.evaluate(()=>window.__sizeCatalogReads)).toBe(2);
  await page.keyboard.press('Escape');
  await expect(page.locator(modal)).toBeHidden();
});

test('removing the last Lucky flag on a new want restores a visible priority',async({page})=>{
  await install(page);
  await addDialog(page,'Bulbasaur');
  const none=page.locator('#combined-priorities input[value=""]');
  await expect(none).toBeHidden();
  await openPreferences(page);
  const lucky=page.locator('#combined-lucky');
  await lucky.check();
  await expect(none).toBeVisible();
  await priority(page,'');
  await lucky.uncheck();
  await expect(none).toBeHidden();
  await expect(page.locator('#combined-priority')).toHaveValue('H');
  await expect(page.locator('#combined-priorities input[value="H"]')).toBeChecked();
});

test('keyboard stays contained, native radio and checkbox selection work, Escape restores the trigger',async({page})=>{
  await install(page);await page.setViewportSize({width:390,height:520});
  const trigger=page.locator('.wants-row[data-name="Rotom"] .wants-name');await trigger.focus();await page.keyboard.press('Enter');await expect(page.locator('#combined-priorities input:checked')).toBeFocused();
  const visited=[];
  for(let i=0;i<16;i++){visited.push(await page.evaluate(()=>document.activeElement.id||(document.activeElement.name==='combined-size'?'size:'+document.activeElement.value:document.activeElement.tagName)));await page.keyboard.press('Tab');expect(await page.evaluate(()=>document.querySelector('#combined-editor-modal').contains(document.activeElement)),`visited=${visited.join(',')} active=${await page.evaluate(()=>document.activeElement.outerHTML.slice(0,250))}`).toBe(true);}
  expect(visited).toEqual(expect.arrayContaining(['combined-close','combined-shiny','size:','SUMMARY','combined-save','wants-remove']));
  await page.locator('#combined-priorities input:checked').focus();await page.keyboard.press('ArrowRight');await expect(page.locator('#combined-priority')).toHaveValue('L');
  await page.keyboard.press('Tab');
  await expect(page.locator('input[name="combined-size"]:checked')).toBeFocused();
  await page.keyboard.press('ArrowRight');await expect(page.locator('#combined-xxl')).toBeChecked();await expect(page.locator('#combined-xxs')).not.toBeChecked();await page.keyboard.press('ArrowRight');await expect(page.locator('#combined-xxs')).toBeChecked();await expect(page.locator('#combined-xxl')).not.toBeChecked();
  await page.keyboard.press('Tab');await expect(page.locator('#combined-shiny')).toBeFocused();
  await page.keyboard.press('Space');await expect(page.locator('#combined-shiny')).toBeChecked();
  await page.locator('#combined-preferences summary').focus();await page.keyboard.press('Enter');await page.keyboard.press('Tab');await expect(page.locator('#combined-lucky')).toBeFocused();await page.keyboard.press('Space');await expect(page.locator('#combined-lucky')).toBeChecked();await page.keyboard.press('Tab');await expect(page.locator('#combined-mod')).toBeFocused();await page.keyboard.press('Tab');await expect(page.locator('#combined-gender')).toBeFocused();await page.keyboard.press('Tab');await expect(page.locator('#combined-note')).toBeFocused();await page.keyboard.type('Keyboard draft');
  await page.keyboard.press('Escape');await expect(trigger).toBeFocused();await expect(page.locator('#app')).not.toHaveAttribute('inert','');
  await trigger.press('Enter');await expect(page.locator('#combined-note')).toHaveValue('');await expect(page.locator('#combined-shiny')).not.toBeChecked();
});

for(const activation of ['pointer','keyboard','simulated non-focusing pointer'])test(`${activation} editor invocation restores the actual row-name, edit or Add review trigger`,async({page},info)=>{
  await install(page);const before=await entities(page),observations=[];
  const entries=[['row-name','.wants-row[data-name="Rotom"] .myrow-name','cancel'],['edit','.wants-row[data-name="Rotom"] .myrow-edit','close'],['Add review','.wants-add-form [type=submit]','escape']];
  for(const [entry,selector,dismissal]of entries){
    if(entry==='edit')await page.locator('#wants-layout').click();
    const trigger=page.locator(selector);
    await expect(trigger).toBeVisible();
    // Pointer paths never focus the trigger first. Preventing pointerdown's
    // default is a deterministic simulation, not a native Safari/device claim.
    await page.locator('#wants-add-name').focus();
    if(activation==='simulated non-focusing pointer')await trigger.evaluate(el=>el.addEventListener('pointerdown',event=>{event.preventDefault();window.__editorPointerFocus=document.activeElement.id;},{once:true}));
    if(entry==='Add review')await page.locator('#wants-add-name').fill('Eevee');
    if(activation==='keyboard'){await trigger.focus();await page.keyboard.press('Enter');}else await trigger.click();
    await expect(page.locator('#combined-priorities input:checked')).toBeFocused();
    if(dismissal==='escape')await page.keyboard.press('Escape');else await page.locator('#combined-close').click();
    const observation={activation,entry,dismissal,...await page.evaluate(()=>({activeId:document.activeElement.id,activeClass:document.activeElement.className,simulatedPointerFocus:window.__editorPointerFocus||null,inert:document.getElementById('app').inert}))};
    observations.push(observation);fs.writeFileSync(info.outputPath('focus.json'),JSON.stringify(observations,null,2));await info.attach(`focus-${entry}`,{body:JSON.stringify(observation,null,2),contentType:'application/json'});
    await expect(trigger).toBeFocused();expect(observation.inert).toBe(false);
    if(activation==='simulated non-focusing pointer')expect(observation.simulatedPointerFocus).toBe('wants-add-name');
  }
  expect(await entities(page)).toEqual(before);
});

test('saved editor opens with one availability pass and restores stale controls',async({page})=>{
  const home='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/25.png';
  const spriteFixtures=new Map([[home,fs.readFileSync(path.join(__dirname,'fixtures/art/pikachu-normal.png'))]]);
  await install(page,null,{spriteFixtures});
  const trigger=page.locator('.wants-row[data-name="Pikachu"] .wants-name').first();
  const art=page.locator('#combined-identity-art img');
  await page.evaluate(()=>{
    window.__availabilityPasses=0;
    const refresh=refreshCombinedShinyAvailability;
    refreshCombinedShinyAvailability=()=>{window.__availabilityPasses++;refresh();};
    document.getElementById('combined-identity-release').textContent='Old release';
    document.getElementById('combined-identity-release').hidden=false;
    document.getElementById('combined-identity-form').hidden=false;
    document.querySelector('.combined-priority-field').hidden=true;
    document.getElementById('combined-shiny').disabled=true;
    document.getElementById('combined-xxl').checked=true;
  });
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#combined-priorities input:checked')).toBeFocused();
  await expect(page.locator('#combined-priority')).toHaveValue('H');
  await expect(page.locator('#combined-shiny')).toBeEnabled();
  await expect(page.locator('#combined-xxl')).not.toBeChecked();
  await expect(page.locator('#combined-identity-release')).toBeEmpty();
  await expect(page.locator('#combined-identity-form')).toBeHidden();
  await expect.poll(()=>art.evaluate(img=>img.naturalWidth>1?img.currentSrc:'')).toBe(home);
  await expect(art).toHaveAttribute('data-catalog-id','pokemon:25:standard:legacy:Pikachu');
  expect(await page.evaluate(()=>window.__availabilityPasses)).toBe(1);
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await page.evaluate(()=>{
    window.__availabilityPasses=0;
    document.getElementById('combined-shiny').checked=true;
  });
  await page.keyboard.press('Enter');
  await expect(page.locator('#combined-priorities input:checked')).toBeFocused();
  await expect(page.locator('#combined-shiny')).not.toBeChecked();
  expect(await page.evaluate(()=>window.__availabilityPasses)).toBe(2);
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});

test('editor focus survives row replacement/removal and programmatic or keyboard quick-add',async({page})=>{
  await install(page);
  await edit(page,'Rotom');await priority(page,'H');await save(page);await expect(page.locator('#wants-add-name')).toBeFocused();
  await edit(page,'Rotom');await page.locator('#wants-remove').click();await page.locator('#confirm-want-remove').click();await expect(page.locator(modal)).toBeHidden();await settled(page);await expect(page.locator('#wants-add-name')).toBeFocused();await expect(page.locator('#app')).not.toHaveAttribute('inert','');
  await page.locator('#wants-add-name').fill('Squirtle');await page.locator('#wants-add-name').focus();await page.keyboard.press('Enter');
  await expect(page.locator(modal)).toBeVisible();await priority(page,'M');await save(page);await expect(page.locator('.wants-add-form [type=submit]')).toBeFocused();
  await page.locator('#wants-add-name').fill('Eevee');await page.evaluate(()=>submitWantsAdd());await expect(page.locator(modal)).toBeVisible();await priority(page,'M');await save(page);await expect(page.locator('.wants-add-form [type=submit]')).toBeFocused();
  expect((await declarations(page)).filter(e=>['Squirtle','Eevee'].includes(e.name)).map(e=>[e.name,e.p]).sort()).toEqual([['Eevee','M'],['Squirtle','M']]);
  await edit(page,'Pikachu');await page.evaluate(()=>openWantsAddEditor(document.querySelector('.wants-add-form [type=submit]')));await page.keyboard.press('Escape');await expect(page.locator('.wants-add-form [type=submit]')).toBeFocused();await expect(page.locator('#app')).not.toHaveAttribute('inert','');
});

test('localized Add and populated Edit fit desktop, narrow, short and enlarged-text layouts',async({page},info)=>{
  test.setTimeout(120000);await install(page);
  const out=process.env.WANT_EDITOR_OUTPUT_DIR||info.outputPath('review');fs.mkdirSync(out,{recursive:true});const measurements=[];
  for(const locale of ['en','ja','es','de'])for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:900});await page.evaluate(async locale=>{await changeInterfaceLocale(locale);applyTheme('dark');},locale);await expect(page.locator('#toast')).toBeHidden();
    await addDialog(page,'Rotom');
    await page.screenshot({path:path.join(out,`add-${locale}-${width}.png`)});await page.keyboard.press('Escape');
    await page.locator('.wants-row[data-name="Rotom"] .wants-name').click();
    // Unsaved synthetic long draft; real persisted-note opening is covered above.
    await openPreferences(page);await page.locator('#combined-mod').fill('Exact form — langer öffentlicher Zusatz / 長い条件');await openPreferences(page);await page.locator('#combined-note').fill('Public note with exact details\nÖffentliche Notiz mit vollständigen Bedingungen.');
    await page.locator('#combined-shiny').check();await openPreferences(page);await page.locator('#combined-lucky').check();
    const metric=await page.evaluate(()=>{const m=document.querySelector('#combined-editor-modal .modal'),b=m,r=m.getBoundingClientRect(),f=m.querySelector('.mact').getBoundingClientRect();const overflow=[...m.querySelectorAll('label,button,legend,summary')].filter(e=>e.offsetParent).filter(e=>{const rect=e.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(e);const text=range.getBoundingClientRect();return text.right>rect.right+1||text.left<rect.left-1;}).map(e=>e.id||e.textContent);return{width:innerWidth,locale:i18nCore.getLocale(),dialog:{x:r.x,width:r.width,height:r.height},footerBottom:f.bottom,bodyClient:b.clientHeight,bodyScroll:b.scrollHeight,pageOverflow:document.documentElement.scrollWidth>innerWidth,overflow};});
    measurements.push(metric);expect(metric.pageOverflow).toBe(false);expect(metric.overflow).toEqual([]);expect(metric.footerBottom).toBeLessThanOrEqual(900);await page.screenshot({path:path.join(out,`edit-${locale}-${width}.png`)});await page.keyboard.press('Escape');
  }
  fs.writeFileSync(path.join(out,'geometry.json'),JSON.stringify(measurements,null,2));
});

function enlargeEditorText(){
  const sizes=[...document.querySelectorAll('#combined-editor-modal :is(h3,label>span,legend,summary,input,select,textarea,button,strong)')]
    .map(el=>[el,parseFloat(getComputedStyle(el).fontSize)]);
  document.documentElement.style.fontSize='200%';
  for(const [el,size] of sizes)el.style.fontSize=`${size*2}px`;
}

for(const locale of ['en','de','es','ja'])test('short phone at double text size keeps the form name, Save and gender choice legible in '+locale,async({page})=>{
  const data=require('./helpers/special-trades.cjs').original();
  data.costumes.LocalTrainer={Garden:'H'};
  await page.setViewportSize({width:320,height:568});
  await install(page,data);
  await page.evaluate(l=>changeInterfaceLocale(l),locale);
  await page.evaluate(enlargeEditorText);
  await edit(page,'Garden');
  await expectReachable(page.locator('#combined-priorities input:checked'));
  await expect(page.locator('#combined-identity-name')).toBeInViewport({ratio:1});
  await expect(page.locator('#combined-editor-title')).toBeInViewport({ratio:1});
  const lines=await page.locator('#combined-save').evaluate(el=>{
    const range=document.createRange();
    range.selectNodeContents(el);
    return new Set([...range.getClientRects()].map(r=>r.top)).size;
  });
  expect(lines).toBeGreaterThan(0);
  expect(lines).toBeLessThanOrEqual(2);
  // Reach the disclosure by keyboard. A click would first scroll it into view.
  for(const selector of ['input[name="combined-size"]:checked','#combined-shiny','#combined-preferences summary']){
    await page.keyboard.press('Tab');
    await expectReachable(page.locator(selector));
  }
  await page.keyboard.press('Enter');
  await expect(page.locator('#combined-preferences')).toHaveAttribute('open','');
  const gender=page.locator('#combined-gender');
  await gender.focus();
  await expectReachable(gender);
  await expect(gender).toHaveValue('');
  const fits=await gender.evaluate(el=>{
    // A native select can hide the end of its text even when scrollWidth fits.
    const st=getComputedStyle(el),ctx=document.createElement('canvas').getContext('2d');
    ctx.font=[st.fontWeight,st.fontSize,st.fontFamily].join(' ');
    const space=el.clientWidth-parseFloat(st.paddingLeft)-parseFloat(st.paddingRight);
    return [el.selectedOptions[0].textContent,i18nCore.t('wantEditor.genderless')].map(s=>ctx.measureText(s).width<=space+1);
  });
  expect(fits).toEqual([true,true]);
  await page.keyboard.press('Escape');
});

for(const [name,width,height,theme,enlarged]of [['short',390,400,'dark',false],['light',390,900,'light',false],['system',1440,900,'auto',false],['enlarged',320,900,'dark',true]])test(`localized editor ${name} layout remains operable`,async({page},info)=>{
    await install(page);await page.evaluate(()=>changeInterfaceLocale('de'));
    const out=info.outputPath('review');fs.mkdirSync(out,{recursive:true});const measurements=[];
    await page.setViewportSize({width,height});await page.emulateMedia({colorScheme:'light'});
    await page.evaluate(t=>applyTheme(t),theme);
    if(enlarged)await page.evaluate(enlargeEditorText);
    await addDialog(page,'Rotom');
    await expect(page.locator('#combined-save')).toBeInViewport();await expect(page.locator('#combined-close')).toBeInViewport();expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
    await openPreferences(page);
    const controls=await page.evaluate(()=>{const title=document.querySelector('#combined-editor-title'),header=title.parentElement.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(title);const text=range.getBoundingClientRect(),select=document.querySelector('#combined-gender'),s=getComputedStyle(select);return{titleTop:text.top,headerTop:header.top,titleBottom:text.bottom,headerBottom:header.bottom,selectInner:select.clientHeight-parseFloat(s.paddingTop)-parseFloat(s.paddingBottom),selectLine:parseFloat(s.lineHeight),outerScroll:document.querySelector('.combined-editor').scrollTop};});
    expect(controls.titleTop).toBeGreaterThanOrEqual(controls.headerTop);expect(controls.titleBottom).toBeLessThanOrEqual(controls.headerBottom);expect(controls.selectInner+1).toBeGreaterThanOrEqual(controls.selectLine);expect(controls.outerScroll).toBe(0);measurements.push({name,...controls});
    await page.screenshot({path:path.join(out,`${name}.png`)});await page.keyboard.press('Escape');
  fs.writeFileSync(path.join(out,'geometry.json'),JSON.stringify(measurements,null,2));
});
