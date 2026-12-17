const {test,expect}=require('@playwright/test');
const editor=require('./helpers/want-editor-application.cjs');
const {original}=require('./helpers/special-trades.cjs');

test.use({serviceWorkers:'block',colorScheme:'dark'});

const save='#combined-save',note='#combined-note',error='#combined-error',modal='#combined-editor-modal';
const rows=page=>page.evaluate(()=>productDeclarations().entries);
const attempts=page=>page.evaluate(()=>window.storageAttempts);
const savedList=page=>page.evaluate(()=>structuredClone(__editorFixture.remote.accountSync));
async function refuse(page,failures=1){
  await page.evaluate(remaining=>{
    const put=IDBObjectStore.prototype.put;
    window.storageAttempts={failed:0,queued:0};
    IDBObjectStore.prototype.put=function(...args){
      if(this.name==='operations'){
        if(remaining>0){
          remaining--;storageAttempts.failed++;
          throw new DOMException('Synthetic device full','QuotaExceededError');
        }
        storageAttempts.queued++;
      }
      return put.apply(this,args);
    };
  },failures);
}
async function failed(page,count=1){
  await expect(page.locator(error)).toContainText('Couldn’t save on this device');
  await expect(page.locator(save)).toBeEnabled();
  await expect(page.locator(modal)).toBeVisible();
  await expect(page.locator(note)).toHaveValue('Meet at noon');
  expect(await attempts(page)).toEqual({failed:count,queued:0});
}
async function open(page,edit=false){
  await editor.install(page,edit?original():null);
  if(edit){
    await page.locator('#trade-scope').selectOption('SHINY');
    await page.locator('.wants-row[data-name="Mewtwo"] .myrow-name').click();
    await expect(page.locator('#combined-shiny')).not.toBeChecked();
  }else await editor.addDialog(page,'Charmander');
  const details=page.locator('#combined-preferences');
  if(!await details.evaluate(el=>el.open))await details.locator('summary').click();
  await page.locator(note).fill('Meet at noon');
}
async function closeAndCheck(page){
  await expect(page.locator(modal)).toBeHidden();
  await editor.settled(page);
  expect((await attempts(page)).queued).toBeGreaterThan(0);
}

async function verifyEdit(page,value){
  // A migrated wishlist row only projects the compact priority value.
  // Read the private note on its canonical record, at rest, and by reopening.
  const entity=(await editor.entities(page)).find(e=>e.identity.catalogId.endsWith('Mewtwo'));
  expect(entity.values.note).toBe(value);
  const saved=await savedList(page);
  expect(saved[entity.ownerUid].tradeEntries[entity.entityId].values.note).toBe(value);
  await page.locator('.wants-row[data-name="Mewtwo"] .myrow-name').click();
  await page.locator('#combined-preferences summary').click();
  await expect(page.locator(note)).toHaveValue(value);
}

test('two device failures keep the same draft, then a real Add saves exactly once and survives reload',async({page})=>{
  await open(page);
  const before=await editor.entities(page),saved=await savedList(page);
  await refuse(page,2);
  for(const n of [1,2]){
    await page.locator(save).click();await failed(page,n);
    expect(await editor.entities(page)).toEqual(before);
    expect(await savedList(page)).toEqual(saved);
  }
  await page.locator(note).fill('Meet at two');
  await page.locator(save).click();await closeAndCheck(page);
  const current=await editor.entities(page);
  expect(current).toHaveLength(before.length+1);
  for(const item of before)expect(current.find(e=>e.entityId===item.entityId)).toEqual(item);
  const additions=(await rows(page)).filter(e=>e.name==='Charmander');
  expect(additions).toHaveLength(1);expect(additions[0].note).toBe('Meet at two');
  const server=await page.evaluate(()=>structuredClone(__editorFixture.remote));
  await page.reload();
  await page.waitForFunction(()=>typeof window.__pogoEnsureFullApp==='function');
  await page.evaluate(()=>window.__pogoEnsureFullApp('want-editor-local'));
  await page.waitForFunction(()=>typeof ensureAccountSyncRuntime==='function'&&window.__pogoStartup?.firebaseStartupSettledAt!=null);
  expect((await page.evaluate(editor.seedWantEditor,server)).ok).toBe(true);
  await editor.settled(page);
  expect(await editor.entities(page)).toEqual(current);
  expect((await rows(page)).filter(e=>e.name==='Charmander')).toEqual(additions);
});

for(const outcome of ['remove','edit'])test('failed Mewtwo removal requires a new confirmation, then '+outcome,async({page})=>{
  await open(page,true);const before=await editor.entities(page);
  await refuse(page);
  const remove=page.locator('#wants-remove'),confirm=page.locator('#confirm-want-remove');
  await remove.click();await confirm.click();await failed(page);
  await expect(confirm).toHaveCount(0);await expect(page.locator('#wants-removal-status')).toBeHidden();
  await remove.click();await page.locator('#want-remove-back').click();
  expect(await attempts(page)).toEqual({failed:1,queued:0});
  expect(await editor.entities(page)).toEqual(before);
  if(outcome==='remove'){await remove.click();await confirm.click();}
  else await page.locator(save).click();
  await closeAndCheck(page);
  const after=await editor.entities(page),remaining=(await rows(page)).filter(e=>e.name==='Mewtwo');
  expect(remaining).toHaveLength(outcome==='remove'?0:1);
  if(outcome==='edit')await verifyEdit(page,'Meet at noon');
  expect(after).toHaveLength(before.length);
  const target=before.find(e=>e.identity.catalogId.endsWith('Mewtwo'));
  for(const item of before)if(item!==target)expect(after.find(e=>e.entityId===item.entityId)).toEqual(item);
  const changed=after.find(e=>e.entityId===target.entityId);
  expect(changed.revision).toBe(target.revision+1);
  expect(!!changed.deleted).toBe(outcome==='remove');
});

for(const boundary of ['edit while waiting','cancel','replace session','switch trainer','newer saved entry'])test('no stale retry after '+boundary,async({page})=>{
  await open(page,true);await refuse(page);
  await page.locator(save).click();await failed(page);
  await page.evaluate(()=>{__editorFixture.holdReads=true;});
  await page.locator(save).click();
  await expect(page.locator(save)).toBeDisabled();
  await expect.poll(()=>page.evaluate(()=>__editorFixture.readWaiters.length)).toBeGreaterThan(0);
  if(boundary==='cancel')await page.keyboard.press('Escape');
  if(boundary==='edit while waiting')await page.locator(note).fill('Newer draft');
  if(boundary==='replace session')await page.evaluate(()=>{_sessionTransientGeneration++;});
  if(boundary==='switch trainer')await page.evaluate(()=>{
    auth={currentUser:{uid:'second-local-uid'}};cur='SecondLocal';activateOwnedSession('second-local-uid',cur);
  });
  if(boundary==='newer saved entry')await page.evaluate(()=>{
    const copy=structuredClone(combinedEditor.sourceEntities[0]);copy.revision++;copy.values.note='Another device';
    __editorFixture.receive({['accountSync/'+copy.ownerUid+'/tradeEntries/'+copy.entityId]:copy});
  });
  const before=await savedList(page);
  await page.evaluate(()=>{__editorFixture.holdReads=false;__editorFixture.readWaiters.splice(0).forEach(resolve=>resolve());});
  await page.waitForFunction(()=>editorWrites===0);
  if(boundary==='cancel'||boundary==='switch trainer')await expect(page.locator(modal)).toBeHidden();
  else{
    await expect(page.locator(save)).toBeEnabled();
    await expect(page.locator(error)).not.toBeEmpty();
    if(boundary==='edit while waiting')await expect(page.locator(error)).toContainText('Your draft changed while sync was restarting');
    if(boundary==='newer saved entry')await expect(page.locator(error)).toContainText('Your list changed');
    await expect(page.locator(note)).toHaveValue(boundary==='edit while waiting'?'Newer draft':'Meet at noon');
  }
  expect(await savedList(page)).toEqual(before);
  expect(await attempts(page)).toEqual({failed:1,queued:0});
  if(boundary==='edit while waiting'){
    await page.locator(save).click();await closeAndCheck(page);
    await verifyEdit(page,'Newer draft');
  }
});

test('a transaction aborted after its first successful put leaves no queued copy and needs a fresh Add',async({page})=>{
  await open(page);
  const before=await editor.entities(page),saved=await savedList(page);
  await page.evaluate(()=>{
    const put=IDBObjectStore.prototype.put;
    window.storageAttempts={failed:0,queued:0};
    IDBObjectStore.prototype.put=function(...args){
      const request=put.apply(this,args);
      if(this.name==='operations'){
        if(storageAttempts.failed)storageAttempts.queued++;
        else request.addEventListener('success',()=>{
          this.transaction.abort();
          storageAttempts.failed++;
        },{once:true});
      }
      return request;
    };
  });
  await page.locator(save).click();await failed(page);
  const refused=await page.evaluate(async()=>managedAccountSyncRuntime.snapshot());
  expect(refused).toMatchObject({lastError:'account-sync/journal-write-failed',pendingCount:0,blockedCount:0,conflictCount:0});
  expect(await editor.entities(page)).toEqual(before);expect(await savedList(page)).toEqual(saved);
  await page.locator(save).click();await closeAndCheck(page);
  const after=await editor.entities(page);
  expect(after).toHaveLength(before.length+1);
  for(const entry of before)expect(after.find(e=>e.entityId===entry.entityId)).toEqual(entry);
  const added=after.find(e=>e.identity.catalogId.endsWith('Charmander'));
  expect(added.values.note).toBe('Meet at noon');expect(added.revision).toBe(1);
  expect((await savedList(page))[added.ownerUid].tradeEntries[added.entityId]).toEqual(added);
});
