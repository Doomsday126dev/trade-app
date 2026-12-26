const {test,expect}=require('@playwright/test');
const {installShareApplication}=require('./helpers/share-application.cjs');
test.use({serviceWorkers:'block'});

const format=page=>page.locator('#product-share-format');
const scope=page=>page.locator('#product-share-scope');
const action=page=>page.locator('#share-link-action');
const trigger=page=>page.locator('.wants-list-toolbar button[onclick="openProductShare()"]');
const close=page=>page.locator('#product-share-modal .mact button');
const delivered=page=>page.evaluate(()=>[__shareTest.writes.length,__shareTest.copies.length]);
const preview=page=>page.locator('#product-share-preview');

test('native format and scope controls trap focus, skip empty exports and leave the account alone',async({page})=>{
  await installShareApplication(page);
  await trigger(page).click();
  await expect(format(page)).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(close(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(format(page)).toBeFocused();
  await expect(format(page).locator('option')).toHaveCount(6);
  await expect(scope(page)).toHaveValue('full');
  await expect(preview(page).locator('li')).toHaveCount(9);
  await expect(preview(page)).not.toContainText('PRIVATE_');
  await expect(action(page)).toBeEnabled();
  await scope(page).selectOption('selected');
  await expect(action(page)).toBeDisabled();
  await expect(page.locator('#share-link-scope-help')).toBeVisible();
  for(const choice of ['text','image','markdown','csv']){
    await format(page).selectOption(choice);
    await expect(scope(page)).toHaveValue('selected');
    await expect(page.locator('#product-share-'+choice+' > button')).toBeDisabled();
    await expect(page.locator('#product-share-modal')).toContainText('No entries in this scope.');
  }
  // The handler must also reject an empty snapshot if already queued.
  await page.evaluate(()=>copyProductShareText());
  await format(page).selectOption('search');
  await expect(page.locator('#share-search-output [data-contextual-copy]')).toHaveCount(0);
  expect(await delivered(page)).toEqual([0,0]);
  await page.keyboard.press('Escape');
  await expect(trigger(page)).toBeFocused();
  expect(await page.evaluate(()=>JSON.stringify(allData)===__shareTest.before)).toBe(true);
});

test('toolbar Share and Share selected honor even a hidden selection and restore their own opener',async({page})=>{
  await installShareApplication(page,{allowRemoteArtwork:false});
  await page.locator('#wants-select-toggle').click();
  const selected=page.locator('#wants-selection-share');
  const wants=page.locator('.wants-row[data-name="Relicanth"] .wants-select');
  await wants.check();
  await page.locator('#wants-list-tools > summary').click();
  await page.locator('[data-i18n="workflow.findInList"]').click();
  await page.locator('#combined-filter').fill('Snom');
  await expect(wants).toHaveCount(0);
  await expect(page.locator('#wants-selection-filter-note')).toContainText('1 selected outside this search');
  for(const opener of [trigger(page),selected]){
    await opener.click();
    await expect(scope(page)).toHaveValue('selected');
    await expect(format(page)).toHaveValue('image');
    await expect(preview(page).locator('li')).toHaveCount(1);
    await expect(preview(page)).toContainText('Relicanth');
    await expect(preview(page)).not.toContainText('Snom');
    await format(page).selectOption('link');
    await expect(action(page)).toBeDisabled();
    await scope(page).selectOption('full');
    await expect(action(page)).toBeEnabled();
    await expect(preview(page).locator('li')).toHaveCount(9);
    await page.keyboard.press('Escape');
    await expect(opener).toBeFocused();
  }
  await page.locator('#combined-filter').clear();
  await expect(wants).toBeChecked();
  await wants.uncheck();
  await expect(selected).toBeHidden();
  await trigger(page).click();
  await expect(scope(page)).toHaveValue('selected');
  await expect(page.locator('#product-share-image > button')).toBeDisabled();
  await expect(page.locator('#product-share-modal')).toContainText('No entries in this scope.');
  await close(page).click();
  await page.locator('#wants-selection-tools [data-i18n="workflow.clear"]').click();
  await trigger(page).click();
  await expect(scope(page)).toHaveValue('full');
  await expect(format(page)).toHaveValue('link');
  await expect(preview(page).locator('li')).toHaveCount(9);
  await expect(action(page)).toBeEnabled();
  await close(page).click();
  expect(await delivered(page)).toEqual([0,0]);
  expect(await page.evaluate(()=>JSON.stringify(allData)===__shareTest.before)).toBe(true);
});

test('filtered-out selections are counted, retrievable and never expand into a full export',async({page})=>{
  await installShareApplication(page);
  await page.locator('#wants-select-toggle').click();
  const pick=page.locator('.wants-row[data-name="Relicanth"] .wants-select');
  await pick.check();
  await page.locator('#wants-list-tools > summary').click();
  await page.locator('[data-i18n="workflow.findInList"]').click();
  await page.locator('#combined-filter').fill('Snom');
  await expect(page.locator('#combined-list .wants-row')).toHaveCount(1);
  await expect(page.locator('#wants-selection-filter-note')).toContainText('1 selected outside this search');
  await page.locator('#wants-selection-share').click();
  await expect(format(page)).toHaveValue('image');
  await expect(scope(page)).toHaveValue('selected');
  await expect(preview(page).locator('li')).toHaveCount(1);
  await expect(preview(page)).toContainText('Relicanth');
  await format(page).selectOption('text');
  await page.locator('#product-share-text button').click();
  const copied=await page.evaluate(()=>__shareTest.copies.at(-1));
  expect(copied).toContain('Relicanth');
  expect(copied).not.toMatch(/Snom|Pikachu|PRIVATE_/);
  for(const choice of ['link','csv','markdown']){
    await format(page).selectOption(choice);
    await expect(page.locator('#product-share-'+choice+' > button')).toBeDisabled();
  }
  await close(page).click();
  await page.locator('#combined-filter').fill('');
  await expect(pick).toBeChecked();
  await expect(page.locator('#wants-selection-filter-note')).toBeHidden();
  await page.locator('#wants-selection-tools [data-i18n="workflow.clear"]').click();
  await expect(page.locator('#wants-select-toggle')).toBeFocused();
  expect(await delivered(page)).toEqual([0,1]);
  expect(await page.evaluate(()=>JSON.stringify(allData)===__shareTest.before)).toBe(true);
});

test('a slow publication cannot overwrite the clipboard after switching formats',async({page})=>{
  await installShareApplication(page);
  await page.evaluate(()=>{__shareTest.holdWrite=true;});
  await trigger(page).click();
  await action(page).click();
  await expect(action(page)).toBeDisabled();
  await page.waitForFunction(()=>typeof __shareTest.resolveWrite==='function');
  await format(page).selectOption('text');
  await page.locator('#product-share-text button').click();
  expect(await delivered(page)).toEqual([1,1]);
  await page.evaluate(()=>__shareTest.resolveWrite());
  await page.waitForFunction(()=>!publicLinkBusy);
  // A verified publication can finish. The later, explicit text copy wins.
  expect(await page.evaluate(()=>__shareTest.copies.at(-1))).toContain('Snom');
  expect(await delivered(page)).toEqual([1,1]);
  await format(page).selectOption('link');
  await expect(page.locator('#share-public-url')).toBeHidden();
  await expect(action(page)).toHaveText('Copy link');
  await action(page).click();
  await expect(page.locator('#share-link-status')).toHaveAttribute('data-state','product.publishedCopied');
  expect(await delivered(page)).toEqual([1,2]);
  expect(await page.evaluate(()=>__shareTest.copies.at(-1))).toMatch(/\?view=LocalTrainer&list=wishlist$/);
});

test('full Markdown and a real CSV download retain variants, flags and multiline notes without private fields',async({page})=>{
  await installShareApplication(page);
  await trigger(page).click();
  await format(page).selectOption('markdown');
  await page.locator('#share-preview-name').click();
  const raw=preview(page).locator('pre');
  await expect(raw).toBeVisible();
  await expect(raw).toContainText('1234 5678 9012');
  await page.locator('#product-share-markdown button').click();
  const markdown=await page.evaluate(()=>__shareTest.copies.at(-1));
  expect(markdown).toEqual(await raw.textContent());
  expect(markdown.match(/^- /gm)).toHaveLength(9);
  expect(markdown).toContain('Saturday after 3 pm\nPlease keep the exact form.');
  expect(markdown).toMatch(/Pikachu.*✨.*♀.*XXL.*XXS.*Independent requirements/);
  expect(markdown).toContain('Charizard');
  expect(markdown).not.toContain('PRIVATE_');
  await format(page).selectOption('csv');
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#product-share-csv button').click()]);
  expect(download.suggestedFilename()).toBe('pogo-localtrainer-wants.csv');
  const csv=await require('node:fs/promises').readFile(await download.path(),'utf8');
  expect(csv.split('\n')[0]).toBe('"intent","name","category","no","priority","shiny","lucky","xxl","xxs","gender","variant","note"');
  expect(csv.match(/^"[^"]+","[^"]+","(?:wishlist|dynamax|gmax|costumes)"/gm)).toHaveLength(9);
  expect(csv).toContain('"true","true","true","true","f","","Independent requirements"');
  expect(csv).toContain('"Exact form","Saturday after 3 pm\nPlease keep the exact form. Public note with details for our trade."');
  expect(csv).toEqual(await raw.textContent());
  expect(csv).not.toMatch(/PRIVATE_|1111|1234 5678 9012|local-trainer/);
  expect(await delivered(page)).toEqual([0,1]);
  expect(await page.evaluate(()=>JSON.stringify(allData)===__shareTest.before)).toBe(true);
});

test('a signed-in thousand-entry shared list copies every eligible number and keeps the next card in view',async({page})=>{
  await require('./helpers/ui-review-fixture.cjs').installReviewFixture(page);
  const numbers=await page.evaluate(()=>{
    managedSessionCache.activate({uid:auth.currentUser.uid,username:cur});saveLocal(allData);
    const byNumber=new Map();
    for(const {no,name} of listSource('wishlist')){
      if(no>0&&no<144&&!byNumber.has(no)&&accountSyncCatalogEntryForName('wishlist',name)?.no===no)byNumber.set(no,name);
    }
    const names=[...byNumber].sort(([a],[b])=>a-b).slice(0,120);
    const declarations=publicSharePublicationDomain.publicDeclarations([
      ...names.map(([,name])=>name),
      ...Array.from({length:879},(_,index)=>'Synthetic '+String(index).padStart(4,'0')),
      'Mewtwo'
    ].map(name=>({intent:'lf',category:'wishlist',name,p:'H'})));
    loadPublicShareData=async username=>{
      const snapshot={version:2,username,profile:{},publishedListTypes:['wishlist'],
        lists:{wishlist:{},gmax:{},dynamax:{},costumes:{}},declarations,declarationCount:declarations.length};
      if(!applyPublicShareSnapshot(selectedTrainerData(username),snapshot))throw Error('Invalid fixture');
      allData=runtimeDataWithSelectedTrainer(allData);
      return {ok:true,username,snapshot};
    };
    return names.map(([no])=>no);
  });
  expect(numbers).toHaveLength(120);
  await page.locator('#nav-find').click();
  const input=page.locator('#find-trainer-input');
  await input.fill('Blair');await input.press('Enter');
  const high=page.locator('#share-list-out [data-want-section=H]');
  const cards=high.locator('.share-pcard');
  const special=page.locator('#share-list-out [data-want-section=SHINY]');
  await expect(cards).toHaveCount(80);
  await expect(high.locator('.share-section-toggle')).toContainText('999 entries');
  await expect(special.locator('.share-pcard')).toHaveCount(1);
  await expect(special).toContainText('Mewtwo');
  const parts=await page.evaluate(numbers=>PogoDomain.searchStrings.contextualSearchPlan(numbers.map(no=>({no})),{locale:'en'}).parts,numbers);
  const search=()=>high.locator('[data-contextual-copy]').evaluateAll(buttons=>buttons.map(button=>button.dataset.contextualCopy));
  expect(await search()).toEqual(parts);
  await high.locator('[data-recipient-section-action=more]').click();
  await expect(cards).toHaveCount(160);
  expect(await search()).toEqual(parts);
  await expect(cards.nth(80)).toBeInViewport({ratio:0.8});
  await expect(cards.nth(80)).toBeFocused();
  await expect(cards.nth(80)).toContainText(/\S/);
  expect(await page.evaluate(()=>productDeclarations().entries.length)).toBe(99);
});

test('plain copy matches its preview and changed Markdown contacts need a fresh review',async({page})=>{
  await installShareApplication(page);
  await trigger(page).click();
  await format(page).selectOption('text');
  await page.locator('#share-preview-name').click();
  const raw=preview(page).locator('pre');
  await expect(raw).toContainText('Saturday after 3 pm');
  await expect(raw).not.toContainText('1234 5678 9012');
  await page.locator('#product-share-text button').click();
  expect(await page.evaluate(()=>__shareTest.copies.at(-1))).toBe(await raw.textContent());
  await format(page).selectOption('markdown');
  await expect(raw).toContainText('local-trainer');
  await page.evaluate(()=>{allData.users[cur].discord='updated-local-contact';});
  const copy=page.locator('#product-share-markdown button');
  await copy.click();
  await expect(raw).toContainText('updated-local-contact');
  expect(await delivered(page)).toEqual([0,1]);
  await copy.click();
  expect(await page.evaluate(()=>__shareTest.copies.at(-1))).toBe(await raw.textContent());
  expect(await delivered(page)).toEqual([0,2]);
  await close(page).click();
  await expect(preview(page)).toBeEmpty();
});
