const {test,expect}=require('@playwright/test');
const {mkdirSync}=require('node:fs');
const path=require('node:path');

const screenshotDir=process.env.BATCH_B_SCREENSHOT_DIR||'';

async function openFixture(page){
  await page.route(url=>url.hostname.endsWith('.firebaseio.com')||url.hostname.endsWith('.firebasedatabase.app')||url.hostname.endsWith('googleapis.com'),route=>route.abort());
  await page.goto(`./?batch-b=${Date.now()}`,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof window.__pogoEnsureFullApp==='function');
  await page.evaluate(()=>window.__pogoEnsureFullApp('batch-b-fixture'));
  await page.waitForFunction(()=>typeof renderMyList==='function'&&typeof openSettingsPanel==='function'&&_authStateKnown===true&&window.__pogoStartup?.firebaseStartupSettledAt!==null);
  return page.evaluate(()=>{
    managedSubscriptions?.unsubscribeAll?.();
    managedListenerLifecycle?.deactivateSession?.('batch_b_fixture');
    db=null;fbOn=false;managedFirebaseClient=null;
    cur='BatchBTester';auth={currentUser:{uid:'uid-batch-b-tester'}};
    allData=normalizeData({
      users:{BatchBTester:{avatarPokemon:'Pikachu'}},
      wishlist:{BatchBTester:{Pikachu:'H',Bulbasaur:'H[lucky]',Charizard:'M(shiny)',Snorlax:'L'}}
    });
    managedSessionCache.activate({uid:'uid-batch-b-tester',username:'BatchBTester'});
    managedSessionCache.writeData(allData);
    myListType='wishlist';bulkMode=false;reorderMode=false;bulkSelected.clear();
    document.getElementById('login-pg').style.display='none';
    document.getElementById('app').style.display='flex';
    document.querySelectorAll('.page').forEach(node=>node.classList.remove('active'));
    document.getElementById('tab-mylist').classList.add('active');
    updateFcDisplay();renderMyList();
    return avatarOptionEntries().length;
  });
}

async function screenshot(page,name){
  if(!screenshotDir)return;
  mkdirSync(screenshotDir,{recursive:true});
  await page.screenshot({path:path.join(screenshotDir,`${name}.png`),fullPage:true});
}

test('dense My List keeps editing progressive and reorder explicit',async({page},testInfo)=>{
  const {install,priority,settled,entities}=require('./helpers/want-editor-application.cjs');
  const saved=require('./helpers/special-trades.cjs').original();
  const special=['Mewtwo','Rayquaza','Groudon'];
  saved.wishlist.LocalTrainer={Pikachu:'H',Bulbasaur:'H[lucky]',Charizard:'M[shiny]',Snorlax:'L',Dragonite:'M',
    ...Object.fromEntries(special.map(name=>[name,'H']))};
  await install(page,saved);
  await page.locator('#wants-layout').click();
  const rows=page.locator('#combined-list .wants-row');
  await expect(rows).toHaveCount(8);
  await expect(page.locator('#combined-list .drag-handle,#combined-list .myrow-priority-editor')).toHaveCount(0);
  await expect(rows.locator('button.myrow-edit:visible')).toHaveCount(8);
  await expect(page.locator('#combined-list .wants-row:not([data-wants-section=SHINY])')).toHaveCount(4);
  const pikachu=page.locator('#combined-list .wants-row[data-name="Pikachu"]');
  const box=await pikachu.boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(54);expect(box.height).toBeLessThanOrEqual(68);
  await expect(pikachu.locator('input[type=radio]')).toHaveCount(0);
  await expect(pikachu).toHaveAttribute('data-priority','H');
  await pikachu.locator('.myrow-edit').click();
  const options=page.locator('#combined-priorities input');
  for(const value of ['H','M','L'])await expect(options.and(page.locator('[value="'+value+'"]'))).toBeVisible();
  await priority(page,'M');await page.locator('#combined-save').click();
  await expect(page.locator('#combined-editor-modal')).toBeHidden();await settled(page);
  await expect(pikachu).toHaveAttribute('data-priority','M');
  const afterEdit=await entities(page);
  // Only Special trades has a custom order. Check all four controls and
  // ensure opening and cancelling cannot change the other priorities.
  const opener=page.locator('#combined-list .order-open');
  await expect(opener).toHaveCount(1);await expect(page.locator('#special-order')).toBeHidden();
  await opener.click();
  const handles=page.locator('#special-order .rank-grid button');
  await expect(handles).toHaveCount(4);
  expect((await handles.locator('.rank-name').allTextContents()).sort()).toEqual([...special,'✦ Charizard'].sort());
  await page.locator('[data-rank=cancel]').click();
  await expect(page.locator('#special-order')).toBeHidden();
  await expect(opener).toBeFocused();
  expect(await entities(page)).toEqual(afterEdit);
  await screenshot(page,`${testInfo.project.name}-my-list`);
});

test('avatar picker, compact Legal acknowledgement, and sprite fallback run without remote writes',async({page},testInfo)=>{
  const avatarCount=await openFixture(page);expect(avatarCount).toBeGreaterThan(800);
  await page.evaluate(()=>openSettingsPanel('account',{updateHistory:false,captureScroll:false}));
  await page.evaluate(()=>selectSettingsSection('profile',{focus:false,keepList:false,updateHistory:false}));
  await page.locator('#prof-av-open').click();
  await expect(page.locator('#prof-av-results .profile-avatar-option')).toHaveCount(24);
  await page.locator('#prof-av-search').fill('flying pikachu');
  const resultCount=await page.locator('#prof-av-results .profile-avatar-option').count();expect(resultCount).toBeGreaterThan(1);expect(resultCount).toBeLessThanOrEqual(48);
  if(screenshotDir){mkdirSync(screenshotDir,{recursive:true});await page.locator('#prof-av-dialog').screenshot({path:path.join(screenshotDir,`${testInfo.project.name}-avatar-picker.png`)});}
  await page.locator('#prof-av-search').press('End');
  await page.keyboard.press('Enter');
  await expect(page.locator('#prof-av-input')).not.toHaveValue('');
  await page.locator('#prof-av-clear').click();
  await expect(page.locator('#prof-av-input')).toHaveValue('');
  await page.evaluate(()=>closeModal('settings-modal',{route:false}));
  await expect(page.locator('#app-legal-footer button')).toBeVisible();
  await page.locator('#app-legal-footer button').click();
  await expect(page.locator('#legal-dialog')).toBeVisible();
  await expect(page.locator('#legal-dialog')).toContainText('Data & asset acknowledgements');
  await expect(page.locator('#legal-dialog a')).toHaveCount(0);
  await expect(page.locator('#legal-dialog')).not.toContainText(/https?:\/\//);
  const fallback=await page.evaluate(()=>{
    const next='data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="2" height="2"%3E%3C/svg%3E';
    const img=document.createElement('img');img.dataset.fallbacks=next;img.dataset.fallbackIndex='0';img.style.display='block';
    Object.defineProperties(img,{naturalWidth:{value:1},naturalHeight:{value:1}});validateSpriteLoad(img);
    return{src:img.src,next,remaining:img.dataset.fallbacks,display:img.style.display};
  });
  expect(fallback.src).toBe(fallback.next);expect(fallback.remaining).toBe('');expect(fallback.display).toBe('block');
  await screenshot(page,`${testInfo.project.name}-legal`);
});

test('canonical sprite matrix stays contained and catalog operations stay lightweight',async({page},testInfo)=>{
  const avatarCount=await openFixture(page);
  const metrics=await page.evaluate(()=>{
    const entries=avatarOptionEntries();
    const resolverStarted=performance.now();
    let resolverOperations=0;
    for(let pass=0;pass<10;pass++)for(const entry of entries){
      spriteCatalogContext(entry.no,entry.name,entry.displayName,entry.catalogId);
      resolverOperations++;
    }
    const resolverMs=performance.now()-resolverStarted;
    openSettingsPanel('account',{updateHistory:false,captureScroll:false});
    selectSettingsSection('profile',{focus:false,keepList:false,updateHistory:false});
    openAvatarPicker();
    const searchStarted=performance.now();renderAvatarPicker('pikachu');
    const avatarSearchMs=performance.now()-searchStarted;
    const byName=(pattern)=>entries.find(entry=>pattern.test(entry.name)||pattern.test(entry.displayName));
    const byCatalog=(fragment)=>entries.find(entry=>entry.catalogId.includes(fragment));
    const samples=[
      byName(/^Bulbasaur$/i),byName(/^Wailord$/i),byName(/^Rayquaza$/i),byName(/^Exeggutor$/i),
      byName(/^(G-Ponyta|G\.? Ponyta)$/i),byName(/^Nidoran-F$/i),byCatalog('PIKACHU_FLYING_5TH_ANNIV'),
      byCatalog('PIKACHU_FLYING_OKINAWA'),byName(/Pikachu.*Safari/i),byCatalog('PIKACHU_ANNIVERSARY_2026'),
      byCatalog('PIKACHU_WCS_2025'),byName(/Pikachu.*Detective/i),byName(/Unown \(A\)/i)
    ].filter(Boolean);
    for(const entry of entries){if(samples.length>=13)break;if(!samples.some(sample=>sample.catalogId===entry.catalogId))samples.push(entry);}
    const slots=[['autocomplete','sprite-slot-autocomplete',28],['my-list','sprite-slot-list',34],['find-by-pokemon','sprite-slot-card',40],['public-profile','sprite-slot-card',40],['avatar','sprite-slot-avatar',48]];
    const host=document.createElement('section');host.id='batch-b-sprite-matrix';host.setAttribute('aria-label','Batch B sprite matrix');
    host.style.cssText='position:relative;z-index:9999;margin:16px;padding:16px;background:var(--surface-raised);color:var(--text);display:grid;gap:12px';
    host.innerHTML=samples.map((entry,index)=>{const [surface,slot,size]=slots[index%slots.length];return`<div class="sprite-matrix-item" data-surface="${surface}" style="display:grid;grid-template-columns:72px minmax(0,1fr);align-items:center;gap:10px"><span class="${slot}" style="display:inline-flex;align-items:center;justify-content:center">${spriteImg(entry.no,size,'batch-b-matrix-sprite',entry.name,'',entry.displayName,{catalogId:entry.catalogId})}</span><span>${escHtml(entry.displayName)} · ${surface}</span></div>`;}).join('');
    document.body.appendChild(host);
    return{avatarCount:entries.length,resolverOperations,resolverMs,avatarSearchMs,avatarResults:document.querySelectorAll('#prof-av-results .profile-avatar-option').length,sampleCount:samples.length};
  });
  expect(metrics.avatarCount).toBe(avatarCount);expect(metrics.avatarCount).toBeGreaterThan(800);
  expect(metrics.resolverOperations).toBeGreaterThan(8000);expect(metrics.resolverMs).toBeLessThan(1000);
  expect(metrics.avatarSearchMs).toBeLessThan(1000);expect(metrics.avatarResults).toBeGreaterThan(1);expect(metrics.sampleCount).toBeGreaterThanOrEqual(11);
  await expect(page.locator('#batch-b-sprite-matrix .sprite-matrix-item')).toHaveCount(metrics.sampleCount);
  const containment=await page.locator('#batch-b-sprite-matrix .sprite-matrix-item').evaluateAll(items=>items.map(item=>{
    const slot=item.querySelector('span'),img=item.querySelector('img'),slotStyle=getComputedStyle(slot),imgStyle=img&&getComputedStyle(img);
    return{width:slot.getBoundingClientRect().width,height:slot.getBoundingClientRect().height,overflow:slotStyle.overflow,objectFit:imgStyle?.objectFit};
  }));
  for(const item of containment){expect([28,34,40,48]).toContain(Math.round(item.width));expect(Math.round(item.height)).toBe(Math.round(item.width));expect(item.overflow).not.toBe('hidden');expect(item.objectFit).toBe('contain');}
  console.log(`BATCH_B_PERF ${JSON.stringify(metrics)}`);
  if(screenshotDir){mkdirSync(screenshotDir,{recursive:true});await page.locator('#batch-b-sprite-matrix').screenshot({path:path.join(screenshotDir,`${testInfo.project.name}-sprite-matrix.png`)});}
});
