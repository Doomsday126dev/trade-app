const {test,expect}=require('@playwright/test');
const {normalFixture}=require('./helpers/usability-fixture.cjs');
const {signInLocally:login}=require('./helpers/login-transport.cjs');
const editor=require('./helpers/want-editor-application.cjs');

test.use({serviceWorkers:'block'});

const resume=page=>page.locator('[data-draft-action=resume]').click();
const list=page=>page.evaluate(()=>productDeclarations().entries.map(e=>[e.name,e.p,e.note]));
async function launchImport(page){
  await page.locator('#wants-list-tools summary').click();
  await page.locator('[data-i18n="myList.importAction"]').click();
  await expect(page.locator('#import-step1')).toBeVisible();
}
async function enterWant(page){
  await page.locator('#wants-add-name').fill('Squirtle');
  await page.keyboard.press('Escape');
  await page.locator('.wants-add-form [type=submit]').click();
  await page.locator('#combined-priorities label:has(input[value=L])').click();
  await page.locator('#combined-preferences summary').first().click();
  await page.locator('#combined-note').fill('Meet outside the park');
}

test('Back, reload and a pending update keep an unsaved want out of the list until Save',async({page})=>{
  await login(page);
  const before=await list(page);
  await enterWant(page);
  await page.locator('#combined-save').focus();
  await page.route('**/*_v=*',route=>route.fulfill({status:503,headers:{etag:'proxy-error'}}));
  expect(await page.evaluate(()=>getAppVersion())).toBeNull();
  await page.evaluate(()=>{showUpdateBanner();reloadForUpdate();});
  await expect(page.locator('#update-banner')).toHaveCount(0);
  await expect(page.locator('#combined-save')).toBeFocused();
  await page.reload();
  const check=async()=>{
    await resume(page);
    await expect(page.locator('#combined-note')).toHaveValue('Meet outside the park');
    await expect(page.locator('#combined-name')).toHaveValue('Squirtle');
    await expect(page.locator('#combined-priorities input[value=L]')).toBeChecked();
    expect(await list(page)).toEqual(before);
  };
  await check();
  await page.goBack();
  await expect(page.locator('#combined-editor-modal')).toBeHidden();
  expect(page.url()).toContain('apri-review');
  await check();
  await page.locator('#combined-close').click();
  await page.reload();await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#resume-drafts')).toBeHidden();
  expect(await list(page)).toEqual(before);
});

test('recovery is owner bound, clears on session loss and never records PIN fields',async({page})=>{
  await login(page);await enterWant(page);
  await page.goBack();await expect(page.locator('#resume-drafts')).toBeVisible();
  const saved=await page.evaluate(()=>sessionStorage.getItem('apri.drafts.v1'));
  expect(saved).toContain('Meet outside the park');
  expect(saved).not.toMatch(/123456|login-pin|authVersion|pinHashed|password|specialTradeBoard|data:image/i);
  await page.evaluate(()=>resetSessionTransientUi('auth_loss'));
  await expect(page.locator('#resume-drafts')).toBeHidden();
  expect(await page.evaluate(()=>sessionStorage.getItem('apri.drafts.v1'))).toBeNull();
  await page.evaluate(value=>{
    const data=JSON.parse(value);data.owner=JSON.stringify(['different','AuditOwner']);
    sessionStorage.setItem('apri.drafts.v1',JSON.stringify(data));
  },saved);
  await page.reload();await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#resume-drafts')).toBeHidden();
  expect(await page.evaluate(()=>sessionStorage.getItem('apri.drafts.v1'))).toBeNull();
});

test('import backs out without changing list scope or discarding reviewed variants',async({page})=>{
  await login(page);
  const before=await list(page),scope=await page.evaluate(()=>myListType);
  await launchImport(page);
  await page.locator('#import-category').selectOption('dynamax');
  expect(await page.evaluate(()=>myListType)).toBe(scope);
  await page.locator('#import-category').selectOption('wishlist');
  await page.locator('#import-str-input').fill('25,201,874');
  await page.locator('#import-step1 .bpri').click();
  const picked=page.locator('.import-preview-row:has(.import-name:text-is("Unown (Z)")) input');
  await expect(picked).not.toBeChecked();await picked.check();
  await page.locator('#import-step2 .bghost').click();
  await page.locator('#import-step1 .bpri').click();
  await expect(picked).toBeChecked();
  await page.reload();await resume(page);
  await expect(picked).toBeChecked();
  await expect(page.locator('.import-preview-row.skip input:checked')).toHaveCount(0);
  await expect(page.locator('.import-preview-row input:checked')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(page.locator('#import-modal')).toBeHidden();
  await expect(page.locator('#resume-drafts')).toBeHidden();
  expect(await list(page)).toEqual(before);
});

test('name lookup invalidates stale derived numbers but respects a manual search string',async({page})=>{
  await normalFixture(page);await launchImport(page);
  await page.locator('#import-step1 details summary').click();
  const names=page.locator('#import-names'),find=page.locator('#import-find'),numbers=page.locator('#import-str-input');
  await names.fill('Eevee\nPikachu');await find.click();
  await expect(numbers).toHaveValue(/^(133,25|25,133)$/);
  await names.fill('Lapras');await expect(numbers).toHaveValue('');
  await find.click();await expect(numbers).toHaveValue('131');
  await numbers.fill('143');await names.fill('Eevee');await find.click();
  await expect(numbers).toHaveValue('143');
  await expect(page.locator('#import-names-status')).toContainText('133');
  await page.locator('#import-category').selectOption('dynamax');
  await expect(names).toHaveValue('Eevee');await expect(numbers).toHaveValue('143');
});

test('a slow rejected import locks the submitted selection then permits a single real retry',async({page})=>{
  await editor.install(page);
  const before=await list(page);
  await launchImport(page);
  await page.locator('#import-str-input').fill('874');
  await page.locator('#import-step1 .bpri').click();
  await page.evaluate(()=>{
    const write=writeList;
    writeList=()=>new Promise((_,reject)=>{
      window.rejectAttempt=()=>{writeList=write;reject(Error('Simulated connection loss'));};
    });
  });
  const confirm=page.locator('#import-confirm-btn');
  await confirm.click();
  await expect(confirm).toBeDisabled();
  await expect(page.locator('#import-step2 .bghost')).toBeDisabled();
  expect(await page.locator('#import-preview-list').evaluate(node=>node.inert)).toBe(true);
  for(const key of ['Tab','Shift+Tab']){
    await page.keyboard.press(key);
    expect(await page.locator('#import-modal').evaluate(node=>node.contains(document.activeElement))).toBe(true);
    await expect(page.locator('#import-hide')).toBeFocused();
  }
  await page.evaluate(()=>window.rejectAttempt());
  await expect(page.locator('#import-save-error')).toContainText('Try again');
  await expect(confirm).toBeEnabled();
  await expect(confirm).toBeFocused();
  await expect(page.locator('.import-preview-row input:checked')).toHaveCount(1);
  expect(await list(page)).toEqual(before);
  await confirm.click();await editor.settled(page);
  await expect(page.locator('#import-modal')).toBeHidden();
  const saved=await list(page);
  expect(saved).toHaveLength(before.length+1);
  expect(saved).toEqual(expect.arrayContaining([...before,['Stonjourner','M',undefined]]));
  expect(await page.evaluate(()=>JSON.stringify(__editorFixture.remote.users[cur].specialTradeBoard.ft)===JSON.stringify(__editorFixture.original.ft))).toBe(true);
});

test('a suspended edit cannot overwrite a newer note or priority for the same Pokémon',async({page})=>{
  await editor.install(page);
  const change=async(value,note)=>{
    await editor.edit(page,'Pikachu');
    await page.locator('#combined-priorities label:has(input[value='+value+'])').click();
    await page.locator('#combined-preferences summary').first().click();
    await page.locator('#combined-note').fill(note);
  };
  await change('L','My paused edit');
  await page.goBack();await expect(page.locator('#resume-drafts')).toBeVisible();
  // Keep the same rank so this exercises a canonical note change even
  // where the legacy projection has neither a note nor a different key.
  await change('H','New saved note');
  await page.locator('#combined-save').click();await editor.settled(page);
  await expect(page.locator('#combined-editor-modal')).toBeHidden();
  const after=await list(page);
  const stored=()=>page.evaluate(()=>combinedSourceEntity(productDeclarations().entries.find(e=>e.name==='Pikachu')).values);
  expect(await stored()).toMatchObject({priority:'H',note:'New saved note'});
  await resume(page);
  await expect(page.locator('#combined-editor-modal')).toBeHidden();
  await expect(page.locator('#resume-drafts pre')).toContainText('My paused edit');
  await expect(page.locator('#resume-drafts pre')).toBeFocused();
  expect(await list(page)).toEqual(after);
  expect(await stored()).toMatchObject({priority:'H',note:'New saved note'});
});

test('an erased lookup stays erased and an editor replaces only its matching lookup',async({page})=>{
  await login(page);
  const name=page.locator('#wants-add-name');
  await name.fill('Lapras');
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
  await name.clear();await page.reload();
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#resume-drafts')).toBeHidden();
  await name.fill('Squirtle');
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
  await enterWant(page);
  await page.reload();await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('[data-draft-action=resume]')).toHaveCount(1);
  await resume(page);await expect(page.locator('#combined-note')).toHaveValue('Meet outside the park');
});

test('editing an import after leaving Preview never restores the old review over the new input',async({page})=>{
  await login(page);await launchImport(page);
  await page.locator('#import-str-input').fill('201,874');
  await page.locator('#import-step1 .bpri').click();
  await page.locator('#import-step2 .bghost').click();
  await page.locator('#import-str-input').fill('133,?');
  await page.reload();await resume(page);
  await expect(page.locator('#import-str-input')).toHaveValue('133,?');
  await expect(page.locator('#import-err')).toBeEmpty();
  await page.locator('#import-step1 .bpri').click();
  await expect(page.locator('#import-err')).not.toBeEmpty();
  await page.locator('#import-str-input').fill('133');
  await page.locator('#import-step1 .bpri').click();
  await expect(page.locator('#import-preview-list')).toContainText('Eevee');
  await expect(page.locator('#import-preview-list')).not.toContainText('Stonjourner');
});

test('a failed save cannot be dismissed mid-write and newer wants are never overwritten by import',async({page})=>{
  await editor.install(page);await launchImport(page);
  await page.locator('#import-str-input').fill('874,131');
  await page.locator('#import-step1 .bpri').click();
  await page.getByRole('checkbox',{name:'#131 Lapras',exact:true}).check();
  await expect(page.locator('.import-preview-row input:checked')).toHaveCount(2);
  await page.evaluate(()=>{
    writeList=()=>new Promise(resolve=>{window.failAttempt=()=>resolve(false);});
  });
  const add=page.locator('#import-confirm-btn');
  await add.click();await expect(add).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.locator('#import-modal')).toBeVisible();
  await page.evaluate(()=>window.failAttempt());
  await expect(page.locator('#import-save-error')).toContainText('Try again');
  await page.evaluate(()=>{
    // The projection can lag behind a list snapshot arriving between Preview and Add.
    allData.wishlist[cur].Stonjourner='H[xxs]';
    writeList=async(type,name,data)=>{window.submitted=data;return true;};
  });
  await add.click();
  await expect(page.locator('#import-modal')).toBeHidden();
  expect(await page.evaluate(()=>window.submitted)).toMatchObject({Stonjourner:'H[xxs]',Lapras:'M'});
});

async function signInWithExistingPin(page){
  await page.addInitScript(()=>{
    if(localStorage.__bootMockRemote)return;
    const username='AuditOwner',uid='audit-owner-uid';
    localStorage.__bootMockRemote=JSON.stringify({
      loginDirectory:{[username]:{authReady:true,authVersion:1}},authIndex:{[uid]:{username}},
      users:{[username]:{authUid:uid,authVersion:1,pinHashed:true,pin:'synthetic-marker'}},
      wishlist:{[username]:{Pikachu:'H'}},dynamax:{[username]:{}},gmax:{[username]:{}},costumes:{[username]:{}}
    });
  });
  await login(page);
}

test('profile drafts are reachable on direct reload and Back, without PIN storage or automatic saving',async({page})=>{
  await signInWithExistingPin(page);
  await page.locator('#nav-more').click();await page.locator('.more-profile').click();
  const bio=page.locator('#prof-bio'),before=await bio.inputValue();
  await bio.fill('Please ask before trading.');
  await page.reload();
  const settings=page.locator('#settings-modal');
  await expect(settings).toBeVisible();
  await expect(bio).toHaveValue(before);
  await settings.locator('[data-draft-action=resume]').click();
  await expect(bio).toHaveValue('Please ask before trading.');
  await page.goBack();
  await expect(settings).toBeHidden();await resume(page);
  await expect(bio).toHaveValue('Please ask before trading.');
  await page.locator('#profile-discard').click();
  await expect(bio).toHaveValue(before);
  await page.locator('.settings-modal-close').click();
  await expect(settings).toBeHidden();
  await page.locator('#nav-more').click();
  await page.locator('.more-entry:has-text("Account & Security")').click();
  await page.locator('#np1').fill('834029');
  await page.reload();
  await expect(page.locator('#np1')).toHaveValue('');
  await expect(page.locator('[data-draft-action]')).toHaveCount(0);
  expect(await page.evaluate(()=>sessionStorage.getItem('apri.drafts.v1'))).toBeNull();
});

test('importing an unrelated want cannot rewrite canonical notes, ranks or other lanes',async({page})=>{
  await editor.install(page);
  await editor.edit(page,'Pikachu');
  await page.locator('#combined-preferences summary').first().click();
  await page.locator('#combined-note').fill('Meet near the café');
  await page.locator('#combined-save').click();
  await expect(page.locator('#combined-editor-modal')).toBeHidden();await editor.settled(page);
  const records=async()=> (await editor.entities(page)).filter(e=>e.entityType==='tradeEntry'&&!e.deleted);
  const before=await records();
  expect(before.some(e=>e.values.note==='Meet near the café')).toBe(true);
  await launchImport(page);
  await page.locator('#import-str-input').fill('874&xxs');
  await page.locator('#import-step1 .bpri').click();
  await expect(page.locator('.import-preview-row input:checked')).toHaveCount(1);
  await page.locator('#import-confirm-btn').click();await editor.settled(page);
  await expect(page.locator('#import-modal')).toBeHidden();
  const after=await records();
  expect(after).toHaveLength(before.length+1);
  expect(after.filter(e=>before.some(b=>b.entityId===e.entityId))).toEqual(before);
  expect(after.find(e=>!before.some(b=>b.entityId===e.entityId)).values).toMatchObject({xxs:true,priority:'M'});
});

test('a second writer adding the same species while import is queued wins without losing any other entry',async({page})=>{
  await editor.install(page);await launchImport(page);
  await page.locator('#import-str-input').fill('874,369');
  await page.locator('#import-step1 .bpri').click();
  await expect(page.locator('.import-preview-row input:checked')).toHaveCount(2);
  await page.evaluate(()=>{writeList.pending=new Promise(resolve=>{window.finishPriorSave=resolve;});});
  await page.locator('#import-confirm-btn').click();
  await expect(page.locator('#import-confirm-btn')).toBeDisabled();
  const result=await page.evaluate(async()=>{
    const catalog=accountSyncCatalogIdentity('wishlist','Stonjourner');
    const identity={surface:'my-list',lane:'wishlist',catalogId:catalog.catalogId};
    return applyAccountSyncTradeMutations([{
      kind:'add',entityType:'tradeEntry',identity,entityId:accountSyncModel.tradeEntryId(identity),
      values:accountSyncProduct.tradeValues({priority:'L',xxl:true,note:'Added elsewhere'})
    }]);
  });
  expect(result.ok).toBe(true);await editor.settled(page);
  const concurrent=await editor.entities(page);
  await page.evaluate(()=>window.finishPriorSave());
  await expect(page.locator('#import-save-error')).toContainText('Try again');
  expect(await editor.entities(page)).toEqual(concurrent);
  await page.locator('#import-confirm-btn').click();await editor.settled(page);
  await expect(page.locator('#import-modal')).toBeHidden();
  const after=await editor.entities(page);
  expect(after).toEqual(expect.arrayContaining(concurrent));
  expect(after.length).toBe(concurrent.length+1);
  expect(await list(page)).toContainEqual(['Relicanth','M',undefined]);
});

test('a large import reviews each form once and cancel leaves the entire account unchanged',async({page})=>{
  await editor.install(page);
  const before=await editor.entities(page);
  await launchImport(page);
  const numbers=Array.from({length:650},(_,i)=>i+1);
  await page.locator('#import-str-input').fill([...numbers,...numbers.slice(0,50)].join(','));
  await page.locator('#import-step1 .bpri').click();
  await expect(page.locator('#import-step2')).toBeVisible();
  const rows=page.locator('.import-preview-row');
  const count=await rows.count();
  expect(count).toBeGreaterThan(650);
  expect(await page.evaluate(()=>new Set(importMatches.map(importRowKey)).size)).toBe(count);
  await rows.last().scrollIntoViewIfNeeded();
  await expect(rows.last()).toBeInViewport();
  await expect(page.locator('#import-confirm-btn')).toBeInViewport();
  await page.locator('#select-all-chk').check();
  await expect(page.locator('.import-preview-row.skip input:checked')).toHaveCount(0);
  expect(await page.locator('.import-preview-row input:checked').count()).toBe(count-await page.locator('.import-preview-row.skip').count());
  await page.locator('#import-step2 .bghost').click();
  await page.locator('#import-step1 .bghost').click();
  await expect(page.locator('#import-modal')).toBeHidden();
  expect(await editor.entities(page)).toEqual(before);
});

test('the expanded note and its focus ring stay in the scrollable editor above Save',async({page})=>{
  await page.setViewportSize({width:320,height:640});
  await editor.install(page);
  await editor.addDialog(page,'Squirtle');
  await page.locator('#combined-preferences summary').first().click();
  const note=page.locator('#combined-note');
  const exposed=()=>note.evaluate(field=>{
    const r=field.getBoundingClientRect(),area=field.closest('.add-flow-layout').getBoundingClientRect();
    return document.activeElement===field&&r.top>=area.top+2&&r.bottom<=area.bottom-2
      &&document.elementFromPoint(r.left+r.width/2,r.bottom-2)===field;
  });
  await note.fill('Weekend meetup');
  await expect.poll(exposed).toBe(true);
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('#combined-gender')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect.poll(exposed).toBe(true);
  await expect(note).toHaveValue('Weekend meetup');
  await expect(page.locator('#combined-save')).toBeInViewport();
});

test('a shorter viewport keeps the editor note exposed before typing and preserves its selection',async({page})=>{
  const size=height=>page.setViewportSize({width:320,height});
  await size(568);
  await editor.install(page);
  await editor.addDialog(page,'Squirtle');
  await page.locator('#combined-preferences summary').first().click();
  const note=page.locator('#combined-note');
  await note.click();
  const exposed=()=>note.evaluate(field=>{
    const r=field.getBoundingClientRect(),x=r.left+r.width/2;
    return document.activeElement===field&&[r.top+2,r.bottom-2].every(y=>document.elementFromPoint(x,y)===field);
  });
  await expect.poll(exposed).toBe(true);
  await size(308);
  await expect.poll(exposed).toBe(true);
  await page.keyboard.type('Meet at eight');
  await page.keyboard.press('Shift+ArrowLeft');
  await size(568);
  await expect.poll(exposed).toBe(true);
  await expect(note).toHaveValue('Meet at eight');
  expect(await note.evaluate(el=>[el.selectionStart,el.selectionEnd])).toEqual([12,13]);
  await expect(page.locator('#combined-save')).toBeInViewport();
});

test('an account boundary clears local editor and import surfaces, including a suspended preview',async({page})=>{
  await login(page);
  await enterWant(page);
  await page.goBack();await expect(page.locator('#resume-drafts')).toBeVisible();
  await launchImport(page);
  await page.locator('#import-str-input').fill('25,201,874');
  await page.locator('#import-step1 .bpri').click();
  await expect(page.locator('#import-preview-list')).toContainText('Unown');
  await page.evaluate(()=>resetSessionTransientUi('identity_switch'));
  expect(await page.evaluate(()=>sessionStorage.getItem('apri.drafts.v1'))).toBeNull();
  for(const id of ['combined-note','combined-name','import-str-input','import-names'])await expect(page.locator('#'+id)).toHaveValue('');
  await expect(page.locator('#import-preview-list')).toBeEmpty();
  await expect(page.locator('#import-summary')).toBeEmpty();
  expect(await page.evaluate(()=>[importOwner,importMatches.length,importReview])).toEqual(['',0,null]);
});

for(const success of [true,false])test(`${success?'Back':'Hide'} during import isolates a second draft from the earlier ${success?'save':'failure'}`,async({page})=>{
  await editor.install(page);
  const before=await list(page);
  await launchImport(page);
  const raw=page.locator('#import-str-input'),modal=page.locator('#import-modal');
  await raw.fill('874');await page.locator('#import-step1 .bpri').click();
  await expect(page.locator('.import-preview-row input:checked')).toHaveCount(1);
  await page.evaluate(()=>{
    const write=writeList;
    writeList=(...args)=>new Promise((resolve,reject)=>{
      writeList=write;
      window.finishFirst=ok=>ok?resolve(write(...args)):reject(Error('Interrupted'));
    });
  });
  await page.locator('#import-confirm-btn').click();
  await expect(page.locator('#import-step2')).toHaveAttribute('aria-busy','true');
  const hide=page.locator('#import-hide');
  await expect(hide).toBeVisible();
  await expect(page.locator('#import-confirm-btn')).toHaveText('Saving import…');
  if(success)await page.goBack();
  else{
    await page.keyboard.press('Escape');await expect(hide).toBeFocused();
    await hide.click();
  }
  await expect(modal).toBeHidden();
  await expect(page.locator('#resume-drafts [role=status]')).toHaveText('Saving import…');
  await expect(page.locator('#resume-drafts button')).toHaveCount(0);
  await page.evaluate(()=>{showUpdateBanner();reloadForUpdate();});
  await expect(page.locator('#update-banner')).not.toBeVisible();
  await launchImport(page);
  await raw.fill('369');await raw.focus();
  await page.evaluate(ok=>window.finishFirst(ok),success);
  await editor.settled(page);
  const draft=page.locator('#resume-drafts');
  if(success){
    await expect(draft).toBeHidden();
    expect(await list(page)).toEqual(expect.arrayContaining([...before,['Stonjourner','M',undefined]]));
  }else{
    await expect(draft).toContainText('Couldn’t save');
    expect(await list(page)).toEqual(before);
  }
  await expect(modal).toBeVisible();await expect(raw).toHaveValue('369');await expect(raw).toBeFocused();
  await page.keyboard.press('Escape');await expect(modal).toBeHidden();
  if(!success){
    await resume(page);
    await expect(page.locator('.import-preview-row:has-text("Stonjourner") input')).toBeChecked();
    await expect(raw).toHaveValue('874');
    await page.locator('#import-confirm-btn').click();await editor.settled(page);
    await expect(modal).toBeHidden();await expect(draft).toBeHidden();
  }
  const after=await list(page);
  expect(after).toHaveLength(before.length+1);
  expect(after).toEqual(expect.arrayContaining([...before,['Stonjourner','M',undefined]]));
  expect(after.some(([name])=>name==='Relicanth')).toBe(false);
});

test('a suspended import completion cannot restore a draft after an account reset',async({page})=>{
  await login(page);
  await launchImport(page);
  await page.locator('#import-str-input').fill('874');
  await page.locator('#import-step1 .bpri').click();
  await page.evaluate(()=>{writeList=()=>new Promise(resolve=>{window.resumeEarlierImport=resolve;});});
  await page.locator('#import-confirm-btn').click();
  await page.locator('#import-hide').click();
  await expect(page.locator('#resume-drafts [role=status]')).toBeVisible();
  await page.evaluate(async()=>{
    resetSessionTransientUi('identity_switch');
    window.resumeEarlierImport(false);
    await new Promise(resolve=>queueMicrotask(resolve));
  });
  await expect(page.locator('#resume-drafts')).toBeHidden();
  await expect(page.locator('#import-modal')).toBeHidden();
  expect(await page.evaluate(()=>[draftRecovery.importPending,sessionStorage.getItem('apri.drafts.v1'),importMatches.length])).toEqual([false,null,0]);
});

test('App & Data cannot reload from sign-in diagnostics while a hidden import is saving',async({page})=>{
  await editor.install(page);
  await launchImport(page);
  await page.locator('#import-str-input').fill('874');await page.locator('#import-step1 .bpri').click();
  await page.evaluate(()=>{
    const write=writeList;
    writeList=(...args)=>new Promise(resolve=>{
      writeList=write;
      window.releaseReview=()=>resolve(write(...args));
    });
  });
  await page.locator('#import-confirm-btn').click();
  await page.locator('#import-hide').click();
  await expect(page.locator('#resume-drafts')).toContainText('Saving import…');
  await page.locator('#nav-more').click();
  await page.locator('.more-entry[onclick*="section:\'tools\'"]').click();
  await page.locator('#settings-health').click();
  const repair=page.locator('[data-i18n="health.clearCache"]');
  let prompts=0;
  page.on('dialog',async dialog=>{prompts++;await dialog.dismiss();});
  await repair.click();
  expect(prompts).toBe(0);
  await expect(page.locator('#login-health-copy-status')).toHaveText('Finish saving before reloading.');
  await page.evaluate(()=>window.releaseReview());await editor.settled(page);
  await repair.click();
  expect(prompts).toBe(1);
  await page.keyboard.press('Escape');await page.locator('#nav-mylist').click();
  expect(await list(page)).toContainEqual(['Stonjourner','M',undefined]);
});

test('when tab storage fills, Back keeps the draft visible and Update waits for a successful retry',async({page})=>{
  await login(page);
  const before=await list(page);
  await enterWant(page);
  await page.evaluate(()=>{
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(this===sessionStorage&&key==='apri.drafts.v1')throw new DOMException('Storage full','QuotaExceededError');
      return write.call(this,key,value);
    };
    window.enableDraftStorage=()=>{Storage.prototype.setItem=write;};
    showUpdateBanner();
  });
  await page.goBack();
  await expect(page.locator('#combined-editor-modal')).toBeHidden();
  await expect(page.locator('[data-draft-action=resume]')).toBeVisible();
  expect(await page.locator('#update-banner').count(),'Refresh must not offer to discard the only copy').toBe(0);
  const retry=page.locator('[data-draft-action=retry]');
  await expect(retry).toBeVisible();
  await expect(page.locator('#resume-drafts')).toContainText('Reloading could lose');
  expect(await page.evaluate(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true})))).toBe(false);
  await retry.click();
  await expect(retry).toBeFocused();
  expect(await page.evaluate(()=>sessionStorage.getItem('apri.drafts.v1'))).toBeNull();
  await page.evaluate(()=>window.enableDraftStorage());
  await retry.click();
  await expect(retry).toHaveCount(0);
  await expect(page.locator('[data-draft-action=resume]')).toBeFocused();
  const refresh=page.locator('#update-banner .update-banner-btn');
  await expect(refresh).toBeVisible();
  await Promise.all([page.waitForEvent('load'),refresh.click()]);
  await resume(page);
  await expect(page.locator('#combined-note')).toHaveValue('Meet outside the park');
  await expect(page.locator('#combined-priorities input[value=L]')).toBeChecked();
  expect(await list(page)).toEqual(before);
});

test('canceling a browser reload on a full tab store leaves the current edit intact',async({page})=>{
  await login(page);
  const before=await list(page);
  await enterWant(page);
  await page.evaluate(()=>{
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(this===sessionStorage&&key==='apri.drafts.v1')throw new DOMException('Storage full','QuotaExceededError');
      return write.call(this,key,value);
    };
  });
  await page.locator('#combined-note').click();
  let prompt='';
  page.once('dialog',async dialog=>{prompt=dialog.type();await dialog.dismiss();});
  // Playwright reports a canceled navigation differently in each browser.
  await page.reload({waitUntil:'commit',timeout:5000}).catch(error=>{if(!prompt)throw error;});
  expect(prompt).toBe('beforeunload');
  await expect(page.locator('#combined-editor-modal')).toBeVisible();
  await expect(page.locator('#combined-note')).toHaveValue('Meet outside the park');
  expect(await list(page)).toEqual(before);
  await page.locator('#combined-close').click();
  await expect(page.locator('#resume-drafts')).toBeHidden();
});

for(const kind of ['want','import'])test('a backdrop tap preserves the '+kind+' draft, an explicit Cancel removes only that draft',async({page},info)=>{
  await login(page);
  const before=await list(page);
  const modal=page.locator(kind==='want'?'#combined-editor-modal':'#import-modal');
  const picked=page.locator('.import-preview-row:has(.import-name:text-is("Unown (Z)")) input');
  if(kind==='want')await enterWant(page);
  else{
    await launchImport(page);
    await page.locator('#import-str-input').fill('25,201,874');
    await page.locator('#import-step1 .bpri').click();
    await picked.check();
  }
  expect(await modal.evaluate(el=>document.elementFromPoint(2,2)===el)).toBe(true);
  if(info.project.use.hasTouch)await page.touchscreen.tap(2,2);
  else await page.mouse.click(2,2);
  await expect(modal).toBeHidden();
  await expect(page.locator('[data-draft-action=resume]')).toHaveCount(1);
  await expect.poll(()=>page.evaluate(()=>!!history.state?.apriEditor)).toBe(false);
  expect(await list(page)).toEqual(before);
  await page.reload();await resume(page);
  if(kind==='want'){
    await expect(page.locator('#combined-note')).toHaveValue('Meet outside the park');
    await expect(page.locator('#combined-priorities input[value=L]')).toBeChecked();
    await page.locator('#combined-close').click();
  }else{
    await expect(picked).toBeChecked();
    await expect(page.locator('.import-preview-row input:checked')).toHaveCount(2);
    await expect(page.locator('.import-preview-row.skip input:checked')).toHaveCount(0);
    await page.locator('#import-step2 .bghost').click();
    await expect(page.locator('#import-str-input')).toHaveValue('25,201,874');
    await page.locator('#import-step1 .bghost').click();
  }
  await expect(modal).toBeHidden();
  await expect(page.locator('#resume-drafts')).toBeHidden();
  await page.reload();await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#resume-drafts')).toBeHidden();
  expect(await list(page)).toEqual(before);
});
async function interruptSession(page){
  await page.evaluate(async()=>{await firebaseSignOut(auth)});
  await expect(page.locator('#login-pg')).toBeVisible();
  await expect(page.locator('#app')).toBeHidden();
  await expect(page.locator('#login-user')).toHaveValue('');
  await expect(page.locator('#login-pin')).toHaveValue('');
  expect(await page.evaluate(()=>[cur,currentAuthUid,sessionStorage.getItem('apri.drafts.v1'),
    document.getElementById('combined-note').value,document.getElementById('import-str-input').value])).toEqual([null,'',null,'','']);
}
async function signInAgain(page){
  await page.locator('#login-user').fill('AuditOwner');
  await page.locator('#login-pin').fill('123456');
  await page.locator('#login-btn').click();
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#login-pin')).toHaveValue('');
  expect(await page.evaluate(()=>[cur,window.__bootSignIns])).toEqual(['AuditOwner',2]);
}

test('interrupted session keeps an active want private until a verified return',async({page})=>{
  await login(page);const before=await list(page);
  await enterWant(page);await interruptSession(page);
  await expect(page.locator('#join-existing-help')).toHaveAttribute('data-i18n','join.returnDraft');
  expect(await page.evaluate(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true})))).toBe(false);
  await page.locator('#login-user').fill('AuditOwner');
  await page.locator('#login-pin').fill('098765');
  await page.locator('#login-btn').click();
  await expect(page.locator('#login-err:not(:empty)')).toBeVisible();
  await expect(page.locator('#app')).toBeHidden();
  expect(await page.evaluate(()=>sessionStorage.getItem('apri.drafts.v1'))).toBeNull();
  await signInAgain(page);
  await resume(page);
  await expect(page.locator('#combined-note')).toHaveValue('Meet outside the park');
  await expect(page.locator('#combined-name')).toHaveValue('Squirtle');
  await expect(page.locator('#combined-priorities input[value=L]')).toBeChecked();
  expect(await list(page)).toEqual(before);
  const stored=await page.evaluate(()=>sessionStorage.getItem('apri.drafts.v1'));
  expect(stored).not.toMatch(/098765|123456|password|pinHashed|data:image/i);
});
test('interrupted session recovers a reviewed import without submitting it',async({page})=>{
  await login(page);const before=await list(page);
  await launchImport(page);
  await page.locator('#import-category').selectOption('wishlist');
  await page.locator('#import-str-input').fill('25,201,874');
  await page.locator('#import-step1 .bpri').click();
  const picked=page.locator('.import-preview-row:has(.import-name:text-is("Unown (Z)")) input');
  await picked.check();
  await interruptSession(page);await signInAgain(page);await resume(page);
  await expect(picked).toBeChecked();
  await expect(page.locator('.import-preview-row.skip input:checked')).toHaveCount(0);
  await expect(page.locator('.import-preview-row input:checked')).toHaveCount(2);
  expect(await list(page)).toEqual(before);
  await page.keyboard.press('Escape');
  await expect(page.locator('#import-modal')).toBeHidden();
  expect(await page.evaluate(()=>sessionStorage.getItem('apri.drafts.v1'))).toBeNull();
});
test('a removed shared session marker prevents restoring a draft on reauthentication',async({page})=>{
  await login(page);const before=await list(page);
  await enterWant(page);
  await page.goBack();await expect(page.locator('#resume-drafts')).toBeVisible();
  // A deliberate logout clears the shared session before Auth emits null.
  await page.evaluate(()=>{localStorage.removeItem('pgu');localStorage.removeItem('pguts')});
  await interruptSession(page);
  await expect(page.locator('#join-existing-help')).toHaveAttribute('data-i18n','join.existing');
  expect(await page.evaluate(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true})))).toBe(true);
  await signInAgain(page);
  await expect(page.locator('#resume-drafts')).toBeHidden();
  expect(await page.evaluate(()=>sessionStorage.getItem('apri.drafts.v1'))).toBeNull();
  expect(await list(page)).toEqual(before);
});


test('interruption keeps a profile edit for its owner and never a new PIN',async({page})=>{
  await signInWithExistingPin(page);
  await page.locator('#nav-more').click();await page.locator('.more-profile').click();
  const bio=page.locator('#prof-bio'),before=await bio.inputValue();
  await bio.fill('Trade by the west steps');
  await interruptSession(page);
  await expect(page.locator('#settings-modal')).toBeHidden();
  expect(new URL(page.url()).hash).not.toMatch(/^#settings/);
  await expect(bio).toHaveValue('');
  await expect(page.locator('#join-existing-help')).toHaveAttribute('data-i18n','join.returnDraft');
  await signInAgain(page);
  await resume(page);await expect(bio).toHaveValue('Trade by the west steps');
  await page.locator('#profile-discard').click();
  await expect(bio).toHaveValue(before);
  await page.locator('.settings-modal-close').click();
  await expect(page.locator('#settings-modal')).toBeHidden();
  await page.locator('#nav-more').click();
  await page.locator('.more-entry:has-text("Account & Security")').click();
  await page.locator('#np1').fill('834029');
  await interruptSession(page);
  await expect(page.locator('#settings-modal')).toBeHidden();
  expect(new URL(page.url()).hash).not.toMatch(/^#settings/);
  await expect(page.locator('#np1')).toHaveValue('');
  await expect(page.locator('#join-existing-help')).toHaveAttribute('data-i18n','join.existing');
  expect(await page.evaluate(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true})))).toBe(true);
});

test('an interrupted draft expires when the in-tab recovery period ends',async({page})=>{
  await page.clock.install();
  await login(page);const before=await list(page);
  await enterWant(page);await interruptSession(page);
  const help=page.locator('#join-existing-help');
  await expect(help).toHaveAttribute('data-i18n','join.returnDraft');
  await page.clock.fastForward(11*60*60*1000);
  await expect(help).toHaveAttribute('data-i18n','join.returnDraft');
  await page.clock.fastForward(61*60*1000);
  await expect(help).toHaveAttribute('data-i18n','join.existing');
  expect(await page.evaluate(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true})))).toBe(true);
  await signInAgain(page);
  await expect(page.locator('#resume-drafts')).toBeHidden();
  expect(await list(page)).toEqual(before);
});
