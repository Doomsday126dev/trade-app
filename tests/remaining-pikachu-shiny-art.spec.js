const {install}=require('./helpers/normal-sync.cjs');
const {test,expect}=require('@playwright/test'),{normalFixture,settled}=require('./helpers/usability-fixture.cjs');
// Halloween 2024 was a return of Witch. Resolve the reviewed canonical pair,
// retaining both gender checks and the legacy request name through the picker.
const witch=require('../data/classic-pikachu-shiny-assets.json').records.find(r=>r.name==='Pikachu (Witch)');
const rows=require('../data/reviewed-pikachu-shiny-assets.json').records.map(r=>
  r.name==='Pikachu (Halloween 2024)'?{...r,assets:witch.assets}:r);

test('every reviewed Shiny costume/gender renders its exact local bytes',async({page})=>{
 await normalFixture(page);
 const expected=rows.flatMap(r=>r.sourceGenders.map(g=>({name:r.name,gender:g,url:r.assets[g==='f'?'femaleShiny':'shiny']})));
 await page.evaluate(rows=>{const host=document.createElement('section');host.id='pinned-sprites';host.innerHTML=rows.map(r=>spriteImg(25,48,'',r.name,r.gender,r.name,{shiny:true})).join('');document.body.append(host);},expected);
 expect(expected).toHaveLength(149);
 const imgs=page.locator('#pinned-sprites img');await expect(imgs).toHaveCount(expected.length);
 for(let i=0;i<expected.length;i++){await expect(imgs.nth(i)).toHaveAttribute('src',expected[i].url);expect(await imgs.nth(i).evaluate(async im=>{im.loading='eager';await im.decode();return im.naturalWidth})).toBeGreaterThan(32);}
 await expect(page.locator('#pinned-sprites .known-unavailable')).toHaveCount(0);await page.evaluate(()=>stopAccountSyncRuntime());
});
for(let offset=0;offset<rows.length;offset+=16){
test('all reviewed names add, acknowledge, reload and render publicly with the saved Shiny/gender — group '+(offset/16+1),async({page})=>{
 await normalFixture(page);
 const canonicalRows=await page.evaluate(({rows,offset})=>{const found=new Map();for(const r of rows){const identity=accountSyncCatalogEntryForName('wishlist',r.name),item=_specialAllItems().find(e=>e.catalogId===identity?.catalogId);if(!item)throw Error('Not selectable: '+r.name);const previous=found.get(item.catalogId);if(previous&&previous.assets.shiny!==r.assets.shiny)throw Error('Conflicting alias mapping: '+r.name);found.set(item.catalogId,{...r,name:item.name});}return [...found.values()].slice(offset,offset+16);},{rows,offset});expect(canonicalRows.length).toBeGreaterThan(0);
 for(const r of canonicalRows){await page.locator('#wants-add-name').fill(r.name);await page.locator('.wants-add-form button').filter({hasText:'Options'}).click();await require('./helpers/current-want-controls.cjs').priority(page,'H');await page.locator('#combined-shiny').check();if(!await page.locator('#combined-editor-modal details').evaluate(e=>e.open))await page.locator('#combined-editor-modal details summary').click();await page.locator('#combined-gender').selectOption(r.sourceGenders.at(-1));await page.locator('#combined-save').click();await expect(page.locator('#combined-editor-modal')).toBeHidden();await settled(page);}
 const saved=await page.evaluate(()=>structuredClone(__normal.remote));await page.evaluate(()=>stopAccountSyncRuntime());await install(page,saved);await settled(page);
 for(const r of canonicalRows){const entry=await page.evaluate(name=>productDeclarations().entries.find(e=>e.name===name),r.name);expect(entry).toMatchObject({shiny:true,gender:r.sourceGenders.at(-1)});}
 await page.evaluate(()=>{document.getElementById('app').style.display='none';document.getElementById('share-view').classList.add('active');allData.users[cur].publicDeclarations=__normal.remote.publicShares.NormalProduct.declarations.filter(e=>e.name!=='Pikachu');renderShareView(cur,'wishlist')});
 for(const r of canonicalRows){const img=page.locator('.share-pcard img[title='+JSON.stringify(r.name)+']');await expect(img).toHaveAttribute('src',r.assets[r.sourceGenders.at(-1)==='f'?'femaleShiny':'shiny']);}
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.evaluate(()=>stopAccountSyncRuntime());
});
}
test('an ambiguous Detective year is not offered and exact variants recover the Shiny control',async({page})=>{
  await normalFixture(page);
  const input=page.locator('#wants-add-name');
  await input.fill('Pikachu (Detective)');
  const options=page.locator('#wants-add-name-suggestions');
  await expect(options.getByRole('option',{name:'Pikachu (Detective)',exact:true})).toHaveCount(0);
  expect(await page.evaluate(()=>costumeSpriteCatalogDomain.resolve({name:'Pikachu (Detective)'}).shinyAvailability)).toBe('needs-identification');
  // A reviewed Shiny model is distinct from evidence of a GO release.
  for(const name of ['Pikachu (Clone)','Pikachu (Ph_D)','Pikachu (Detective 2023)']){
    await require('./helpers/want-editor-application.cjs').addDialog(page,name);
    await expect(page.locator('#combined-shiny')).toBeEnabled();
    await expect(page.locator('#combined-shiny-hint')).toBeHidden();
    await page.locator('#combined-shiny').check();
    const reference=require('../data/reviewed-variant-art-assets.json').records.find(r=>r.name===name);
    const expected=reference?reference.variants.shiny.asset:rows.find(r=>r.name===name).assets.shiny;
    await expect(page.locator('#combined-identity-art img')).toHaveAttribute('src',expected);
    await page.keyboard.press('Escape');
    await expect(page.locator('#combined-editor-modal')).toBeHidden();
  }
  await page.evaluate(()=>stopAccountSyncRuntime());
});
test('saved Clone Shiny survives a priority edit and is removed only by an explicit change',async({page})=>{
  await normalFixture(page);
  const name='Pikachu (Clone)',row=page.locator('.wants-row[data-name="Pikachu (Clone)"] .myrow-name');
  expect(await page.evaluate(name=>addManagedIntentEntries('lf',[{name,shiny:true,p:'H'}]),name)).toBe(true);
  await settled(page);
  await row.click();
  await expect(page.locator('#combined-shiny')).toBeEnabled();
  await expect(page.locator('#combined-shiny-hint')).toBeHidden();
  await require('./helpers/current-want-controls.cjs').changeShinyPriority(page,name,'L',settled);
  await page.locator('#combined-save').click();
  await expect(page.locator('#combined-editor-modal')).toBeHidden();
  await settled(page);
  expect(await page.evaluate(name=>productDeclarations().entries.find(e=>e.name===name),name)).toMatchObject({shiny:true,p:'L'});
  await row.click();
  await page.locator('#combined-shiny').uncheck();
  await page.locator('#combined-save').click();
  await expect(page.locator('#combined-editor-modal')).toBeHidden();
  await settled(page);
  expect(await page.evaluate(name=>productDeclarations().entries.find(e=>e.name===name),name)).toMatchObject({shiny:false,p:'L'});
  await page.evaluate(()=>stopAccountSyncRuntime());
});

for(const shiny of [false,true])test('an existing ambiguous Detective want remains intact and cannot add unverified Shiny '+shiny,async({page})=>{
  await normalFixture(page);
  const name='Pikachu (Detective)';
  await page.evaluate(async({name,shiny})=>{
    const catalog=accountSyncCatalogIdentity('wishlist',name);
    const identity={surface:'my-list',lane:'looking-for',catalogId:catalog.catalogId};
    const entityId=accountSyncModel.tradeEntryId(identity);
    const patch=accountSyncProduct.tradeValues({priority:'H',shiny,note:'Saved before clarification'});
    const result=await managedAccountSyncRuntime.controller.mutateBatch([{kind:'add',entityType:'tradeEntry',entityId,identity,patch}]);
    if(!result.ok)throw Error(result.error.code);
  },{name,shiny});
  await settled(page);
  const row=page.locator('.wants-row[data-name='+JSON.stringify(name)+'] .myrow-name');
  await row.click();
  const control=page.locator('#combined-shiny');
  await expect(control).toBeChecked({checked:shiny});
  if(shiny)await expect(control).toBeEnabled();
  else await expect(control).toBeDisabled();
  await expect(page.locator('#combined-shiny-hint')).toBeVisible();
  await expect(page.locator('#combined-shiny-hint')).toContainText('Detective costume year');
  await page.locator('#combined-save').click();
  await expect(page.locator('#combined-editor-modal')).toBeHidden();
  await settled(page);
  expect(await page.evaluate(name=>productDeclarations().entries.find(e=>e.name===name),name)).toMatchObject({shiny,p:'H',note:'Saved before clarification'});
  if(shiny){
    await row.click();
    await control.uncheck();
    await page.locator('#combined-save').click();
    await expect(page.locator('#combined-editor-modal')).toBeHidden();
    await settled(page);
    expect(await page.evaluate(name=>productDeclarations().entries.find(e=>e.name===name),name)).toMatchObject({shiny:false,p:'H',note:'Saved before clarification'});
  }
  await page.evaluate(()=>stopAccountSyncRuntime());
});
