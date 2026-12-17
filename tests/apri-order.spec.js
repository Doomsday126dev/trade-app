const {test,expect}=require('@playwright/test');
const {install,settled,entities}=require('./helpers/want-editor-application.cjs');
const {original}=require('./helpers/special-trades.cjs');

test.use({serviceWorkers:'block'});
const opener='#combined-list .order-open',sheet='#special-order',rows=sheet+' .rank-grid button';
const names=page=>page.locator(rows+' .rank-name').allTextContents();
const saved=page=>page.locator('#combined-list [data-wants-section="SHINY"].wants-row').evaluateAll(nodes=>nodes.map(n=>n.dataset.name));
const focusName=page=>page.evaluate(()=>document.activeElement.querySelector('.rank-name')?.textContent);
const open=async page=>{
  await page.locator('#trade-scope').selectOption('SHINY');
  await page.locator(opener).click();
  await expect(page.getByRole('dialog',{name:'Reorder special trades'})).toBeVisible();
};
const setup=async page=>{await install(page,original());await open(page);};
const resume=page=>page.locator('[data-draft-action=resume]').click();
const noEdit=page=>expect(page.locator('#combined-editor-modal')).toBeHidden();

// The lower-level journal fixture intentionally starts signed out on a
// fresh navigation. Use the real shell and a persistent mock login for reload.
async function signIn(page){
  await require('./helpers/usability-fixture.cjs').installLoginTransport(page);
  await page.addInitScript(wants=>{
    if(localStorage.getItem('__bootMockRemote'))return;
    const uid='audit-owner-uid',username='AuditOwner';
    localStorage.setItem('__bootMockRemote',JSON.stringify({
      loginDirectory:{[username]:{authReady:true,authVersion:1}},authIndex:{[uid]:{username}},
      users:{[username]:{authUid:uid,authVersion:1,pinHashed:true}},
      wishlist:{[username]:wants},dynamax:{[username]:{}},gmax:{[username]:{}},costumes:{[username]:{}}
    }));
  },original().wishlist.LocalTrainer);
  await page.goto('./?special-order-local');
  await page.locator('#login-user').focus();
  await page.waitForFunction(()=>typeof managedLoginDirectory!=='undefined'&&firebaseDataProtectionReady&&managedLoginDirectory.snapshot().status==='loaded');
  await page.locator('#login-user').fill('AuditOwner');
  await page.locator('#login-pin').fill('123456');
  await page.locator('#login-btn').click();
  await expect(page.locator('#app')).toBeVisible();
  await settled(page);await open(page);
}
async function reload(page){
  await page.reload();await expect(page.locator('#app')).toBeVisible();
  expect(await page.evaluate(()=>cur)).toBe('AuditOwner');
  await settled(page);
}

test('Space, arrows, Home and End keep focus and Undo and Cancel leave all lists unchanged',async({page})=>{
  await setup(page);
  await expect(page.locator('html')).toHaveCSS('overflow-y','hidden');
  const before=await entities(page),initial=await names(page);
  const list=page.locator(rows),position=page.locator(sheet+' [role=status]');
  await expect(position).toHaveText(initial.length+' Pokémon · Select to move');
  await list.first().focus();await page.keyboard.press('ArrowDown');
  expect(await focusName(page)).toBe(initial[1]);expect(await names(page)).toEqual(initial);
  await page.keyboard.press('Space');await page.keyboard.press('ArrowDown');
  await expect(list.nth(2)).toBeFocused();await expect(list.nth(2)).toHaveAttribute('aria-pressed','true');
  await expect(position).toContainText('3 of '+initial.length);
  expect(await focusName(page)).toBe(initial[1]);
  await page.keyboard.press('Home');await expect(list.first()).toBeFocused();
  expect(await focusName(page)).toBe(initial[1]);
  await page.keyboard.press('End');await expect(list.last()).toBeFocused();
  expect(await focusName(page)).toBe(initial[1]);
  await page.locator('[data-rank=undo]').click();await expect(list.first()).toBeFocused();
  await expect(page.locator(sheet+' .bsave')).toBeEnabled();
  await page.locator('[data-rank=cancel]').click();
  await expect(page.locator(opener)).toBeFocused();await noEdit(page);
  expect(await entities(page)).toEqual(before);await open(page);expect(await names(page)).toEqual(initial);
  await page.keyboard.press('Escape');await expect(page.locator(opener)).toBeFocused();
  await expect(page.locator('html')).not.toHaveCSS('overflow-y','hidden');
  await expect(page.locator('#resume-drafts')).toBeHidden();
});

test('touch or pointer controls move a special want and persist only order on reload',async({page},info)=>{
  await signIn(page);
  const before=await entities(page),initial=await saved(page);
  const activate=async target=>info.project.use.hasTouch?target.tap():target.click();
  await activate(page.locator(rows).last());
  await activate(page.getByRole('button',{name:'Move up',exact:true}));
  await expect(page.locator(rows).nth(initial.length-2)).toBeFocused();
  await activate(page.getByRole('button',{name:'Move down',exact:true}));
  await expect(page.locator(sheet+' .bsave')).toBeDisabled();
  await activate(page.getByRole('button',{name:'Move to top'}));
  await expect(page.locator(rows).first()).toBeFocused();
  await activate(page.locator(sheet+' .bsave'));
  await expect(page.locator(sheet)).toHaveCount(0);await settled(page);await noEdit(page);
  await expect(page.locator(opener)).toBeFocused();
  const expected=[initial.at(-1),...initial.slice(0,-1)];
  expect(await saved(page)).toEqual(expected);
  const after=await entities(page);
  expect(after.length).toBe(before.length);
  for(const originalEntry of before){
    const current=after.find(e=>e.entityId===originalEntry.entityId);
    if(/:(Pikachu|Squirtle|Dragonite)$/.test(originalEntry.identity.catalogId))expect(current).toEqual(originalEntry);
    else expect({...current.values,sortOrder:originalEntry.values.sortOrder}).toEqual(originalEntry.values);
  }
  await reload(page);await page.locator('#trade-scope').selectOption('SHINY');
  expect(await saved(page)).toEqual(expected);await expect(page.locator('#resume-drafts')).toBeHidden();
});

test('Back and reload restore an unsubmitted order only on request, with the update held',async({page})=>{
  await signIn(page);const initial=await names(page),before=await entities(page);
  await page.locator(rows).nth(2).click();await page.locator('[data-rank=first]').click();
  const proposed=await names(page);expect(proposed).not.toEqual(initial);
  await page.evaluate(()=>{showUpdateBanner();reloadForUpdate();});
  await expect(page.locator('#update-banner')).toHaveCount(0);
  await page.goBack();await expect(page.locator(sheet)).toHaveCount(0);
  await expect(page.locator('#resume-drafts')).toContainText('special trade order');
  expect(await entities(page)).toEqual(before);
  await resume(page);expect(await names(page)).toEqual(proposed);
  await reload(page);
  await expect(page.locator('#resume-drafts')).toBeVisible();
  await resume(page);expect(await names(page)).toEqual(proposed);
  await page.locator('[data-rank=cancel]').click();
  await expect(page.locator('#resume-drafts')).toBeHidden();await open(page);expect(await names(page)).toEqual(initial);
});

test('pointer dragging a handle moves just the targeted row and cancel restores the original order',async({page})=>{
  await setup(page);const initial=await names(page),list=page.locator(rows);
  await list.first().locator('.rank-grip').dragTo(list.nth(2));
  expect(await names(page)).toEqual([initial[1],initial[2],initial[0],...initial.slice(3)]);
  await expect(list.nth(2)).toBeFocused();await noEdit(page);
  await page.keyboard.press('Escape');await open(page);expect(await names(page)).toEqual(initial);
});

test('a drag or two touch targets place the exact row, with no click leaking through to edit',async({page,browserName},info)=>{
  await setup(page);
  const list=page.locator(rows),before=await names(page);
  if(browserName==='chromium'&&info.project.use.hasTouch){
    const input=await page.context().newCDPSession(page);
    const grip=await list.first().locator('.rank-grip').boundingBox(),next=await list.nth(2).boundingBox();
    const x=grip.x+grip.width/2,start=grip.y+grip.height/2,end=next.y+next.height/2;
    const finger=(type,y)=>input.send('Input.dispatchTouchEvent',{type,touchPoints:y==null?[]:[{x,y}]});
    await finger('touchStart',start);
    for(let i=1;i<=8;i++)await finger('touchMove',start+(end-start)*i/8);
    await finger('touchEnd');await input.detach();
  }else if(info.project.use.hasTouch){
    await list.first().tap();await list.nth(2).tap();
  }else{
    await list.first().click();await list.nth(2).click();
  }
  await expect(list.nth(2)).toBeFocused();
  expect(await names(page)).toEqual([before[1],before[2],before[0],...before.slice(3)]);
  await expect(list.nth(2)).toHaveAttribute('aria-pressed','false');
  await expect(page.locator(sheet+' .bsave')).toBeEnabled();
  await noEdit(page);
});

test('a suspended order cannot overwrite newer changes when resumed',async({page})=>{
  await setup(page);
  await page.locator(rows).nth(2).click();await page.locator('[data-rank=first]').click();
  await page.goBack();await expect(page.locator('#resume-drafts')).toBeVisible();
  const before=await saved(page);
  await page.evaluate(async()=>{
    const source=combinedSourceEntity(productDeclarations().entries.find(e=>e.name==='Mewtwo'));
    const result=await managedAccountSyncRuntime.controller.patchEntity({entityType:'tradeEntry',entityId:source.entityId,patch:{note:'Sunday instead'}});
    if(!result.ok)throw Error('Could not seed changed entry');
  });
  await settled(page);await resume(page);
  await expect(page.locator('#resume-drafts pre')).toContainText('The saved version changed');
  await expect(page.locator(sheet)).toHaveCount(0);
  expect(await saved(page)).toEqual(before);
  await page.locator('[data-draft-action=discard]').click();await expect(page.locator('#resume-drafts')).toBeHidden();
});

test('Special trades keeps localized Reorder and Copy on a separate, usable line at narrow widths',async({page})=>{
  await page.setViewportSize({width:320,height:760});
  await install(page,original());
  const section=page.locator('#combined-list > [data-wants-section=SHINY]');
  const grip=section.locator('.order-open'),copy=section.locator('[data-contextual-copy]');
  for(const locale of ['es','de','ja','en']){
    await page.locator('#nav-more').click();
    await page.locator(`.more-entry[onclick*="section:'language'"]`).click();
    await page.locator('#settings-language').selectOption(locale);
    await page.locator('.settings-modal-close').click();
    await page.locator('#nav-mylist').click();
    await page.locator('[data-wants-priority-filter=SHINY]').click();
    await expect(grip).toHaveAccessibleName(await page.evaluate(()=>i18nCore.t('order.order')));
    for(const width of [320,360,390,430]){
      await page.setViewportSize({width,height:800});
      // Read both controls in the same rendered frame. Separate protocol
      // queries can span a resize while the translated labels are reflowing.
      await expect(grip).toBeVisible();
      await expect(copy).toBeVisible();
      const [viewport,a,b]=await section.evaluate(async root=>{
        await document.fonts.ready;
        await new Promise(resolve=>requestAnimationFrame(resolve));
        return [innerWidth,...['.order-open','[data-contextual-copy]'].map(selector=>{
          const {x,y,width,height}=root.querySelector(selector).getBoundingClientRect();
          return {x,y,width,height};
        })];
      });
      expect(viewport).toBe(width);
      expect(a.width).toBeGreaterThanOrEqual(44);
      expect(b.width).toBeGreaterThanOrEqual(44);
      expect(a.height).toBeGreaterThanOrEqual(44);
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect(a.x+a.width).toBeLessThanOrEqual(b.x+1);
      expect(Math.abs(a.y+a.height/2-b.y-b.height/2)).toBeLessThan(3);
      expect(await grip.evaluate(el=>{
        const text=document.createRange();
        text.selectNodeContents(el.lastChild);
        return new Set(Array.from(text.getClientRects(),box=>Math.round(box.top))).size;
      })).toBe(1);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    }
    await grip.click();await expect(page.locator(sheet)).toBeVisible();
    await page.keyboard.press('Escape');await expect(grip).toBeFocused();
  }
});

test('an interrupted session restores only the proposed order and still permits Cancel',async({page})=>{
  await signIn(page);
  const initial=await names(page),before=await entities(page);
  await page.locator(rows).nth(2).click();await page.locator('[data-rank=first]').click();
  const proposed=await names(page);
  expect(proposed).toEqual([initial[2],initial[0],initial[1],...initial.slice(3)]);
  await page.evaluate(()=>firebaseSignOut(auth));
  await expect(page.locator('#login-pg')).toBeVisible();
  await expect(page.locator(sheet)).toHaveCount(0);
  await expect(page.locator('#join-existing-help')).toHaveAttribute('data-i18n','join.returnDraft');
  expect(await page.evaluate(()=>sessionStorage.getItem('apri.drafts.v1'))).toBeNull();
  await page.locator('#login-user').fill('AuditOwner');
  await page.locator('#login-pin').fill('123456');
  await page.locator('#login-btn').click();
  await expect(page.locator('#app')).toBeVisible();
  await settled(page);
  await expect(page.locator('#resume-drafts')).toContainText('special trade order');
  await resume(page);
  expect(await names(page)).toEqual(proposed);
  await page.locator('[data-rank=cancel]').click();
  await expect(page.locator('#resume-drafts')).toBeHidden();
  await open(page);
  expect(await names(page)).toEqual(initial);
  expect(await entities(page)).toEqual(before);
});
