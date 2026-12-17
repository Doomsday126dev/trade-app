const {test,expect}=require('@playwright/test');
const {expectLocalStyles}=require('./helpers/loaded-styles.cjs');
const {expectReachable}=require('./helpers/field-focus.cjs');
const editor=require('./helpers/want-editor-application.cjs');
const {original,hold}=require('./helpers/special-trades.cjs');

test.use({serviceWorkers:'block',colorScheme:'dark'});

const row='.wants-row[data-name="Mewtwo"]';
async function special(page){
  await editor.install(page,original());
  await page.locator('#trade-scope').selectOption('SHINY');
  await expect(page.locator(row)).toHaveCount(1);
}
async function edit(page){
  await page.locator(row+' .myrow-name').click();
  await expect(page.getByRole('dialog',{name:'Edit Pokémon'})).toBeVisible();
  await expect(page.locator('#combined-shiny')).not.toBeChecked();
  await expect(page.locator('.combined-priority-field')).toBeHidden();
  await expect(page.locator('#combined-identity')).toContainText('Special trades');
  await page.locator('#combined-preferences summary').click();
  await page.locator('#combined-note').fill('Bring an extra');
}
const held=page=>page.evaluate(async()=>(await managedAccountSyncRuntime.listRecoveryCandidates()).map(c=>c.identity.catalogId));
async function startReview(page){
  await page.locator('#wants-remove').click();
  await expect(page.locator('#combined-error')).toContainText('earlier change to Mewtwo');
  await expect(page.locator('#confirm-want-remove')).toHaveCount(0);
  await page.locator('#review-earlier-want').click();
  const dialog=page.getByRole('dialog',{name:'Review Mewtwo'});
  await expect(dialog).toContainText('Meet near the fountain on Sunday');
  await expect(dialog).toContainText('Saved now');
  await expect(dialog).not.toContainText('Groudon');
  await expect(page.locator('#want-review-back')).toBeFocused();
}
test('switching between editors in landscape starts at the new Pokémon, with a reachable priority',async({page})=>{
  await page.setViewportSize({width:568,height:320});
  await editor.install(page);
  const lookup=page.locator('#wants-add-name');
  await lookup.fill('Squirtle');
  await lookup.press('Escape');
  await page.locator('.wants-add-form [type=submit]').click();
  await page.locator('#combined-preferences summary').click();
  await page.locator('#combined-note').fill('Weekend meetup');
  const pane=page.locator('#combined-editor-modal .add-flow-layout');
  await expect.poll(()=>pane.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
  await page.locator('#combined-close').click();
  await expect(page.locator('#combined-editor-modal')).toBeHidden();
  await page.locator('.wants-row[data-name="Pikachu"] .myrow-name').click();
  const priority=page.locator('#combined-priorities input:checked');
  await expect(priority).toBeFocused();
  await expect(page.locator('#combined-identity')).toContainText('Pikachu');
  await expect(page.locator('#combined-note')).toHaveValue('');
  await expect.poll(()=>pane.evaluate(el=>el.scrollTop)).toBe(0);
  const [inside,name,control]=await Promise.all([pane.boundingBox(),page.locator('#combined-identity').boundingBox(),
    page.locator('#combined-priorities label:has(input:checked)').boundingBox()]);
  expect(name.y).toBeGreaterThanOrEqual(inside.y);
  expect(control.y+control.height).toBeLessThanOrEqual(inside.y+inside.height);
  await expectLocalStyles(page,'#combined-editor-modal .combined-priorities');
  // Keyboard movement must update the visible segments as well as the radio.
  const selected=()=>page.locator('#combined-priorities input:checked + span');
  const before=await priority.inputValue();
  await priority.press('ArrowRight');
  await expect(priority).toBeFocused();
  await expect(priority).not.toHaveValue(before);
  await expect(selected()).toHaveCSS('outline-style','solid');
  await expect(selected()).not.toHaveCSS('box-shadow','none');
  await expect(page.locator('#combined-priorities input:not(:checked) + span').first()).toHaveCSS('box-shadow','none');
  await priority.press('ArrowLeft');
  await expect(priority).toHaveValue(before);
});

test('the focused earlier-change action stays in view after its comparison finishes in landscape',async({page})=>{
  await page.setViewportSize({width:568,height:320});
  await special(page);await page.evaluate(hold,'Mewtwo');
  await edit(page);await startReview(page);
  const panel=page.locator('#want-decision');
  const bounds=await panel.boundingBox();
  for(const id of ['want-review-back','want-review-saved']){
    const button=page.locator('#'+id);
    const box=await button.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.y).toBeGreaterThanOrEqual(bounds.y);
    expect(box.y+box.height).toBeLessThanOrEqual(bounds.y+bounds.height+1);
    expect(await button.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return [r.top+4,r.bottom-4].every(y=>el.contains(document.elementFromPoint(r.left+r.width/2,y)));
    })).toBe(true);
  }
  // When the available area shrinks, let the keyboard read the complete comparison.
  await page.setViewportSize({width:320,height:360});
  const copy=panel.getByRole('region',{name:'Review Mewtwo'});
  await page.keyboard.press('Shift+Tab');
  await expect(copy).toBeFocused();
  await page.keyboard.press('PageDown');
  await expect.poll(()=>copy.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
  await page.keyboard.press('Tab');
  await expect(page.locator('#want-review-back')).toBeFocused();
  await expect(page.locator('#want-review-back')).toBeInViewport({ratio:1});
  await page.keyboard.press('Enter');
  await expect(page.locator('#review-earlier-want')).toBeFocused();
  await expect(page.locator('#combined-note')).toHaveValue('Bring an extra');
  expect(await held(page)).toHaveLength(1);
});

async function confirmRemove(page){
  await page.locator('#wants-remove').click();
  await expect(page.getByRole('dialog',{name:'Remove Mewtwo?'})).toBeVisible();
  await expect(page.locator('#want-remove-back')).toBeFocused();
  await page.locator('#confirm-want-remove').click();
}

test('a Special trades removal in landscape returns to the adjacent surviving card, including at the end',async({page})=>{
  await page.setViewportSize({width:568,height:320});
  await special(page);
  const cards=page.locator('.wants-row[data-wants-section="SHINY"]');
  const names=()=>cards.evaluateAll(items=>items.map(c=>c.dataset.name));
  const before=await names();
  const index=before.indexOf('Mewtwo');
  expect(index).toBeGreaterThan(0);
  expect(index).toBeLessThan(before.length-2);
  await edit(page);await confirmRemove(page);await editor.settled(page);
  await expectReachable(cards.nth(index).locator('.wants-name'));
  expect(await names()).toEqual(before.filter(name=>name!=='Mewtwo'));
  const last=cards.last().locator('.wants-name');
  await last.press('Enter');
  await page.locator('#wants-remove').click();
  await page.locator('#confirm-want-remove').click();
  await editor.settled(page);
  await expectReachable(cards.last().locator('.wants-name'));
  expect(await names()).toEqual(before.slice(0,-1).filter(name=>name!=='Mewtwo'));
});

for(const [width,height] of [[568,320],[844,390]]){
  test('after removing Mewtwo the receipt and the focused card stay readable at '+width,async({page})=>{
    await page.setViewportSize({width,height});
    await special(page);await edit(page);
    await confirmRemove(page);await editor.settled(page);
    await expect(page.locator('#wants-removal-status')).toHaveText('Removed Mewtwo from My List.');
    const result=await page.evaluate(()=>{
      const receipt=document.querySelector('#wants-removal-status');
      const message=document.querySelector('#toast');
      const inside=el=>{
        const r=el.getBoundingClientRect();
        return r.height>0&&[r.top+2,r.bottom-2].every(y=>el.contains(document.elementFromPoint(r.left+r.width/2,y)));
      };
      const card=document.activeElement.closest('.wants-row');
      const toast=message.getBoundingClientRect(),next=card.getBoundingClientRect();
      const visible=message.classList.contains('show')&&!message.hidden&&toast.top>=0&&toast.bottom<=innerHeight;
      return {
        confirmation:inside(receipt)||(visible&&message.textContent.includes('Removed Mewtwo')),
        card:inside(card),
        covered:visible&&toast.bottom>next.top&&toast.top<next.bottom&&toast.right>next.left&&toast.left<next.right,
      };
    });
    expect(result).toEqual({confirmation:true,card:true,covered:false});
  });
}

test('keyboard focus on one Special trade looks distinct from a pointer over another',async({page,browserName})=>{
  await page.setViewportSize({width:844,height:590});
  await special(page);
  const mewtwo=page.locator(row);
  const other=page.locator('.wants-row[data-name="Articuno"]');
  await mewtwo.locator('.wants-name').focus();
  const tab=browserName==='webkit'?'Alt+Tab':'Tab';
  await page.keyboard.press('Shift+'+tab);
  await expect(other.locator('.wants-name')).toBeFocused();
  await page.keyboard.press(tab);
  await other.hover();
  await expectReachable(mewtwo.locator('.wants-name'));
  await expect(mewtwo).toHaveCSS('outline-style','solid');
  await expect(mewtwo).toHaveCSS('outline-width','2px');
  await expect.poll(()=>other.evaluate(el=>el.matches(':hover'))).toBe(true);
  // Read the final borders. Mid-transition they can momentarily look different.
  await page.locator('.wants-row').evaluateAll(rows=>Promise.allSettled(
    rows.flatMap(el=>el.getAnimations().map(a=>a.finished.then(()=>null)))
  ));
  await expect(other).toHaveCSS('outline-style','none');
  // One focus outline. A colored border and shadow would make a second ring.
  await expect(mewtwo).toHaveCSS('box-shadow','none');
  const border=await mewtwo.evaluate(el=>getComputedStyle(el).borderColor);
  await expect(mewtwo).not.toHaveCSS('outline-color',border);
  expect(await other.evaluate(el=>getComputedStyle(el).borderColor)).not.toBe(border);
});

test('the standard Mewtwo removal is deliberate, cancellable, and limited to its saved version',async({page})=>{
  await special(page);
  const before=await editor.entities(page);
  await edit(page);
  for(const cancel of ['Escape','Keep editing']){
    await page.locator('#wants-remove').click();
    await expect(page.locator('#want-remove-back')).toBeFocused();
    if(cancel==='Escape')await page.keyboard.press('Escape');
    else await page.locator('#want-remove-back').click();
    await expect(page.locator('#wants-remove')).toBeFocused();
    await expect(page.locator('#combined-error')).toContainText('Kept on your list');
    await expect(page.locator('#combined-note')).toHaveValue('Bring an extra');
    expect(await editor.entities(page)).toEqual(before);
  }
  await confirmRemove(page);await editor.settled(page);
  await expect(page.locator(row)).toHaveCount(0);
  await expect(page.locator('#wants-removal-status')).toHaveText('Removed Mewtwo from My List.');
  const after=await editor.entities(page);
  const other=items=>items.filter(item=>!item.identity.catalogId.endsWith('Mewtwo'));
  expect(other(after)).toEqual(other(before));
  expect(after.find(item=>item.identity.catalogId.endsWith('Mewtwo'))?.deleted).toBe(true);
});

test('an earlier Mewtwo edit can be reviewed and dismissed without resolving Groudon or submitting the draft',async({page})=>{
  await special(page);
  await page.evaluate(hold,'Groudon');await page.evaluate(hold,'Mewtwo');
  const before=await editor.entities(page),ids=await held(page);
  expect(ids).toHaveLength(2);
  await edit(page);await startReview(page);
  await page.locator('#want-review-back').click();
  await expect(page.locator('#review-earlier-want')).toBeFocused();
  await expect(page.locator('#combined-note')).toHaveValue('Bring an extra');
  expect(await held(page)).toEqual(ids);
  await page.locator('#combined-save').click();
  await expect(page.locator('#combined-error')).toContainText('earlier change to Mewtwo');
  await page.locator('#review-earlier-want').click();
  await page.locator('#want-review-saved').click();
  expect(await held(page)).toEqual(ids);
  await page.locator('#want-review-confirm').click();
  await expect(page.locator('#combined-error')).toContainText('Earlier change dismissed');
  await expect(page.locator('#combined-note')).toHaveValue('Bring an extra');
  expect(await editor.entities(page)).toEqual(before);
  expect(await held(page)).toEqual(ids.filter(id=>id.endsWith('Groudon')));
  await confirmRemove(page);
  await expect(page.locator(row)).toHaveCount(0);
  expect(await held(page)).toEqual(ids.filter(id=>id.endsWith('Groudon')));
  await expect(page.locator('.wants-row[data-name="Groudon"]')).toHaveCount(1);
});

test('the last earlier edit is resolved through its receipt and the draft still needs Save',async({page})=>{
  await special(page);await page.evaluate(hold,'Mewtwo');await edit(page);
  await startReview(page);await page.locator('#want-review-saved').click();
  await page.locator('#want-review-confirm').click();
  await expect(page.locator('#combined-error')).toContainText('Earlier change dismissed');
  await editor.settled(page);
  expect(await held(page)).toEqual([]);
  expect(await page.evaluate(()=>__editorFixture.writes.filter(path=>path.includes('/accountSyncRecoveryReviews/')))).toHaveLength(1);
  await expect(page.locator('#combined-note')).toHaveValue('Bring an extra');
  await page.locator('#combined-save').click();await editor.settled(page);
  await expect(page.locator('#combined-editor-modal')).toBeHidden();
  expect((await editor.entities(page)).find(e=>e.identity.catalogId.endsWith('Mewtwo')).values.note).toBe('Bring an extra');
});

for(const change of ['set','account','saved entry'])test('stale review never dismisses evidence after a change to the '+change,async({page})=>{
  await special(page);await page.evaluate(hold,'Mewtwo');await edit(page);await startReview(page);
  const initial=await held(page);
  await page.locator('#want-review-saved').click();
  if(change==='set')await page.evaluate(hold,'Groudon');
  if(change==='account'){
    const remaining=await page.evaluate(async()=>{
      const ownerUid=auth.currentUser.uid;
      const pending=document.getElementById('want-review-confirm');
      resetSessionTransientUi('identity_switch');_sessionTransientGeneration++;auth.currentUser={uid:'other-fixture'};
      // A stale pointer targeting the detached panel must have no authority.
      pending.click();
      const journal=accountSyncJournalData.createAccountSyncJournal({ownerUid});
      try{return (await journal.listRecoveryCandidates()).map(c=>c.identity.catalogId);}
      finally{await journal.close();}
    });
    expect(remaining).toEqual(initial);
    await expect(page.locator('#want-decision')).toHaveCount(0);
    await expect(page.locator('#combined-note')).toHaveValue('');
    expect(await page.locator('body').textContent()).not.toContain('Meet near the fountain on Sunday');
    expect(await page.evaluate(()=>__editorFixture.writes.filter(path=>path.includes('/accountSyncRecoveryReviews/')))).toHaveLength(0);
    return;
  }
  if(change==='saved entry')await page.evaluate(()=>{
    // Simulate the listener receiving a newer revision while the sheet is open.
    const saved=combinedEditor.sourceEntities[0];
    const copy=structuredClone(saved);copy.revision++;copy.values.note='Different device';
    __editorFixture.receive({['accountSync/'+saved.ownerUid+'/tradeEntries/'+saved.entityId]:copy});
  });
  await page.locator('#want-review-confirm').click();
  await expect(page.locator('#combined-error')).toContainText(await page.evaluate(()=>i18nCore.t('accountSync.preservedReviewUnavailable')));
  expect(await held(page)).toContain(initial[0]);
  expect(await page.evaluate(()=>__editorFixture.writes.filter(path=>path.includes('/accountSyncRecoveryReviews/')))).toHaveLength(0);
});

test('quota failure preserves the saved entry and the draft, without a removal receipt',async({page})=>{
  await special(page);await edit(page);const before=await editor.entities(page);
  await page.evaluate(()=>{
    const put=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(...args){
      if(this.name==='operations'){IDBObjectStore.prototype.put=put;throw new DOMException('Test storage full','QuotaExceededError');}
      return put.apply(this,args);
    };
  });
  await confirmRemove(page);
  await expect(page.locator('#combined-error')).toContainText('Couldn’t save on this device');
  await expect(page.locator('#combined-save')).toBeEnabled();
  await expect(page.locator('#combined-note')).toHaveValue('Bring an extra');
  await expect(page.locator('#wants-removal-status')).toBeHidden();
  expect(await editor.entities(page)).toEqual(before);
});

test('a network interruption after local removal is pending until the journal drains',async({page})=>{
  await special(page);await edit(page);
  const writes=await page.evaluate(()=>{__editorFixture.offline=true;return __editorFixture.writes.slice();});
  await confirmRemove(page);
  await expect(page.locator('#wants-removal-status')).toContainText('Saved on this device');
  await expect.poll(()=>page.evaluate(async()=>(await managedAccountSyncRuntime.snapshot()).pendingCount)).toBe(1);
  expect(await page.evaluate(()=>__editorFixture.writes)).toEqual(writes);
  await expect(page.locator('#wants-removal-status')).toContainText('Removed Mewtwo from My List. Saved on this device.');
  await page.evaluate(async()=>{__editorFixture.offline=false;await managedAccountSyncRuntime.controller.retry();});
  await editor.settled(page);
  await expect(page.locator(row)).toHaveCount(0);
  expect(await page.evaluate(n=>__editorFixture.writes.slice(n).filter(path=>path.includes('/tradeEntries/')),writes.length)).toHaveLength(1);
  await expect(page.locator('#wants-removal-status')).toHaveText('Removed Mewtwo from My List.');
});

test('discarding a pending background choice removes the original plain entry only after confirmation',async({page})=>{
  await special(page);
  await require('./helpers/background-local.cjs').enableLocalBackgrounds(page);
  await edit(page);
  const select=page.locator('#combined-background');
  await expect(select).toBeVisible();
  await select.selectOption({index:1});await expect(select).not.toHaveValue('');
  await confirmRemove(page);await editor.settled(page);
  await expect(page.locator(row)).toHaveCount(0);
  expect(await page.evaluate(()=>backgroundOwnerRuntime.repository.snapshot().entries)).toEqual([]);
});

test('a failed final review receipt keeps both the earlier change and the open draft',async({page})=>{
  await special(page);await page.evaluate(hold,'Mewtwo');await edit(page);
  const initial=await held(page);await startReview(page);
  await page.locator('#want-review-saved').click();
  await page.evaluate(()=>{__editorFixture.offline=true;});
  await page.locator('#want-review-confirm').click();
  await expect(page.locator('#combined-error')).toContainText(await page.evaluate(()=>i18nCore.t('accountSync.preservedReviewUnavailable')));
  expect(await held(page)).toEqual(initial);
  await expect(page.locator('#combined-note')).toHaveValue('Bring an extra');
  await page.evaluate(()=>{__editorFixture.offline=false;});
  await page.locator('#review-earlier-want').click();
  await page.locator('#want-review-saved').click();
  await page.locator('#want-review-confirm').click();
  await expect(page.locator('#combined-error')).toContainText('Earlier change dismissed');
  await expect(page.locator('#combined-note')).toHaveValue('Bring an extra');
  expect(await held(page)).toEqual([]);
});

test('an incoming same-entry change during confirmation prevents removal of the newer version',async({page})=>{
  await special(page);await edit(page);
  await page.locator('#wants-remove').click();
  await page.evaluate(async()=>{
    const entity=combinedEditor.sourceEntities[0],controller=managedAccountSyncRuntime.controller;
    const result=await controller.patchEntity({entityType:'tradeEntry',entityId:entity.entityId,patch:{note:'Keep this version'}});
    if(!result.ok)throw Error('Fixture failed to save its revision');
    await controller.drain();
  });
  await page.locator('#confirm-want-remove').click();
  await expect(page.locator('#combined-error')).toContainText('Your list changed');
  await expect(page.locator('#combined-note')).toHaveValue('Bring an extra');
  expect((await editor.entities(page)).find(e=>e.identity.catalogId.endsWith('Mewtwo'))).toMatchObject({deleted:false,values:{note:'Keep this version'}});
});

test('light-mode primary actions stay legible when the pointer rests on the review decision',async({page})=>{
  const {contrast}=require('./helpers/contrast.cjs');
  await page.addInitScript(()=>localStorage.setItem('pogoTheme',JSON.stringify('light')));
  await page.emulateMedia({colorScheme:'light',reducedMotion:'reduce'});
  await special(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme','light');
  await page.evaluate(hold,'Mewtwo');
  await edit(page);
  await startReview(page);
  for(const id of ['want-review-saved','want-review-confirm']){
    const button=page.locator('#'+id);
    await button.hover();
    const [fg,bg]=await button.evaluate(async el=>{
      await Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{})));
      const s=getComputedStyle(el);
      return [s.color,s.backgroundColor];
    });
    expect(contrast(fg,bg),id+' '+fg+' on '+bg).toBeGreaterThanOrEqual(4.5);
    if(id==='want-review-saved')await button.click();
  }
  await page.locator('#want-review-back').click();
  await expect(page.locator('#combined-note')).toHaveValue('Bring an extra');
  expect(await held(page)).toHaveLength(1);
});

test('a blocked removal focuses the review next to the exact identity, then restores the standard editor',async({page})=>{
  // An open notes panel used to obscure the identity on small phones.
  await page.setViewportSize({width:320,height:640});
  await special(page);await page.evaluate(hold,'Mewtwo');
  await edit(page);
  const modal=page.locator('#combined-editor-modal');
  const action=page.locator('#review-earlier-want');
  const visible=async()=>{
    await expect(action).toBeFocused();
    await expect(action).toHaveAccessibleDescription(/earlier change to Mewtwo/);
    const [name,button,viewport,footer]=await Promise.all([
      page.locator('#combined-identity').boundingBox(),action.boundingBox(),
      modal.locator('.add-flow-layout').boundingBox(),modal.locator('.mact').boundingBox()
    ]);
    expect(name.y).toBeGreaterThanOrEqual(viewport.y-1);
    expect(button.y).toBeGreaterThanOrEqual(name.y+name.height);
    expect(button.height).toBeGreaterThanOrEqual(44);
    expect(button.y+button.height).toBeLessThanOrEqual(Math.min(footer.y,viewport.y+viewport.height)+1);
    expect(await action.evaluate(button=>document.elementFromPoint(button.getBoundingClientRect().x+10,button.getBoundingClientRect().y+12)===button)).toBe(true);
  };
  await page.locator('#wants-remove').click();
  await visible();
  await expect(page.locator('#combined-save')).toBeHidden();
  await expect(page.locator('#wants-remove')).toBeHidden();
  await expect(page.locator('#want-resume-draft')).toBeVisible();
  await page.keyboard.press('Escape');
  await visible();
  await expect(page.locator('#combined-note')).toBeVisible();
  await expect(page.locator('#combined-note')).toHaveValue('Bring an extra');
  await action.press('Enter');
  await expect(page.locator('#want-review-back')).toBeFocused();
  await page.keyboard.press('Escape');
  await visible();
  await expect(page.locator('#combined-note')).toHaveValue('Bring an extra');
  await page.locator('#combined-save').click();
  await visible();
  await page.locator('#want-resume-draft').click();
  await visible();
  await expect(page.locator('#combined-note')).toHaveValue('Bring an extra');
  await page.locator('#combined-close').click();
  await expect(modal).toBeHidden();
  await page.locator('.wants-row[data-name="Groudon"] .myrow-name').click();
  await expect(page.locator('#combined-identity')).toContainText('Groudon');
  await expect(action).toHaveCount(0);
  await expect(modal.locator('form > #combined-error')).toBeEmpty();
  await expect(page.locator('#combined-note')).not.toHaveValue('Bring an extra');
});

for(const earlier of [false,true])test('tapping outside the '+(earlier?'held':'remove')+' decision returns to the intact editor',async({page},info)=>{
  await special(page);
  if(earlier)await page.evaluate(hold,'Mewtwo');
  const before=await editor.entities(page),pending=await held(page);
  await edit(page);
  const modal=page.locator('#combined-editor-modal');
  const outside=async()=>{
    expect(await modal.evaluate(el=>document.elementFromPoint(2,2)===el)).toBe(true);
    if(info.project.use.hasTouch)await page.touchscreen.tap(2,2);
    else await page.mouse.click(2,2);
    await expect(modal).toBeVisible();
    await expect(page.locator('#combined-note')).toHaveValue('Bring an extra');
    await expect(page.locator('#combined-save')).toBeVisible();
    expect(await editor.entities(page)).toEqual(before);
    expect(await held(page)).toEqual(pending);
  };
  await page.locator('#wants-remove').click();
  await expect(page.locator(earlier?'#want-resume-draft':'#confirm-want-remove')).toBeVisible();
  await outside();
  if(earlier){
    await page.locator('#review-earlier-want').click();
    await expect(page.locator('#want-review-saved')).toBeVisible();
    await outside();
    await page.locator('#combined-save').click();
    await expect(page.locator('#want-resume-draft')).toBeVisible();
    await page.goBack();
    await expect(modal).toBeHidden();
    await page.locator('[data-draft-action=resume]').click();
    await expect(page.locator('#combined-identity')).toContainText('Mewtwo');
    await expect(page.locator('#combined-note')).toHaveValue('Bring an extra');
    expect(await held(page)).toEqual(pending);
    expect(await editor.entities(page)).toEqual(before);
  }
});

test('tapping outside an unchanged entry creates no draft, while an edited note survives once',async({page})=>{
  await special(page);
  const draft=page.locator('[data-draft-action=resume]'),modal=page.locator('#combined-editor-modal');
  await page.locator(row+' .myrow-name').click();
  await page.mouse.click(2,2);await expect(modal).toBeHidden();
  await expect(draft).toHaveCount(0);
  await expect.poll(()=>page.evaluate(()=>!!history.state?.apriEditor)).toBe(false);
  await edit(page);
  await page.mouse.click(2,2);await expect(modal).toBeHidden();
  await expect(draft).toHaveCount(1);
  await draft.click();
  await expect(page.locator('#combined-note')).toHaveValue('Bring an extra');
  await page.locator('#combined-close').click();
  await expect(draft).toHaveCount(0);
});
