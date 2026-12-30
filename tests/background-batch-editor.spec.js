const {test,expect}=require('@playwright/test');
const {install,addDialog,edit,priority}=require('./helpers/want-editor-application.cjs');
const {enableLocalBackgrounds}=require('./helpers/background-local.cjs');
test.use({serviceWorkers:'block'});
const modal='#combined-editor-modal';
const ids=['lc-go-fest-2026-chicago','lc-go-fest-2026-copenhagen','lc-go-fest-2026-tokyo'];
const choice=(page,id)=>page.locator(`#combined-background-options input[value="${id}"]`);
async function setup(page){await install(page,null,{backgroundRollout:false});await enableLocalBackgrounds(page);}
async function batch(page){await addDialog(page,'Groudon');await expect(page.locator('.combined-priority-field')).toBeHidden();await page.locator('#combined-shiny').check();await page.locator('#combined-preferences summary').click();await page.locator('#combined-background-batch-toggle').click();}
async function rows(page){return page.evaluate(()=>backgroundOwnerRuntime.repository.snapshot().entries);}

test('an empty batch keeps the reviewed identity, draft and priority across keyboard toggles',async({page})=>{
 // A synthetic 16×16 PNG exercises loading and identity, not artwork accuracy.
 // Only this Treecko fallback is served after the fixture blocks remote images.
 const home='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/252.png';
 const image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAGklEQVR4nGNgGAUYQKRiwX98eNSAkWHACAQAjWeKwWFOc3cAAAAASUVORK5CYII=','base64');
 await install(page,null,{backgroundRollout:false,spriteFixtures:new Map([[home,image]])});
 await enableLocalBackgrounds(page);
 await addDialog(page,'Treecko');
 await priority(page,'L');
 await page.locator('#combined-preferences summary').click();
 const note=page.locator('#combined-note');
 await note.fill('Unsaved trade note');
 const toggle=page.locator('#combined-background-batch-toggle');
 const art=page.locator('#combined-identity-art img');
 await expect(art).toHaveCount(1);
 await expect.poll(()=>art.evaluate(img=>img.naturalWidth>1?img.currentSrc:'')).toBe(home);
 await art.evaluate(img=>img.decode());
 await expect(art).toHaveAttribute('data-src-key',home);
 await expect(art).toHaveAttribute('data-catalog-id','pokemon:252:standard:legacy:Treecko');
 await page.evaluate(()=>{
  window.__batchPreview=document.querySelector('#combined-identity-art img');
  window.__batchReads=0;
  const read=_specialAllItems;
  _specialAllItems=(...args)=>{window.__batchReads++;return read(...args);};
 });
 await toggle.focus();
 await page.keyboard.press('Space');
 await expect(toggle).toBeFocused();
 await expect(toggle).toHaveAttribute('aria-expanded','true');
 await expect(page.locator('#combined-background-batch')).toBeVisible();
 await expect(page.locator('.combined-priority-field')).toBeHidden();
 await expect(page.locator('.want-context')).toHaveText(await page.evaluate(()=>i18nCore.t('order.special')));
 await expect(page.locator('#combined-save')).toBeDisabled();
 await page.keyboard.press('Space');
 await expect(toggle).toBeFocused();
 await expect(toggle).toHaveAttribute('aria-expanded','false');
 await expect(page.locator('.combined-priority-field')).toBeVisible();
 await expect(page.locator('.want-context')).toBeHidden();
 await expect(page.locator('#combined-priority')).toHaveValue('L');
 await expect(note).toHaveValue('Unsaved trade note');
 expect(await page.evaluate(()=>window.__batchReads)).toBe(0);
 expect(await art.evaluate(img=>img===window.__batchPreview)).toBe(true);
 expect(await rows(page)).toHaveLength(0);
});

test('adds three shiny backgrounds together, preserving shared preferences with one revision',async({page})=>{
 await setup(page);await batch(page);
 await page.locator('#combined-lucky').check();await page.locator('#combined-mod').fill('Best friend');await page.locator('#combined-note').fill('Trade at event');
 for(const id of ids)await choice(page,id).check();
 await expect(page.locator('#combined-save')).toHaveText('Add 3 backgrounds');
 await page.locator('#combined-save').click();await expect(page.locator(modal)).toBeHidden();
 const saved=await rows(page);expect(saved.map(r=>r.backgroundId)).toEqual(ids);
 for(const row of saved)expect(row).toMatchObject({shiny:true,lucky:true,priority:'',variant:'Best friend',note:'Trade at event',quantity:1});
 expect(await page.evaluate(()=>backgroundOwnerRuntime.repository.snapshot().head)).toBe(1);
 await expect(page.locator('.wants-row[data-name="Groudon"]')).toHaveCount(3);
});

test('marks exact variants already added without hiding other shiny or variant requests',async({page})=>{
 await setup(page);await batch(page);for(const id of ids)await choice(page,id).check();await page.locator('#combined-save').click();await expect(page.locator(modal)).toBeHidden();
 await batch(page);for(const id of ids){await expect(choice(page,id)).toBeDisabled();await expect(choice(page,id).locator('..')).toContainText('Already on your list');}
 await expect(page.locator('#combined-save')).toBeDisabled();
 await page.locator('#combined-shiny').uncheck();for(const id of ids)await expect(choice(page,id)).toBeEnabled();
 await page.locator('#combined-shiny').check();await page.locator('#combined-mod').fill('Mirror');for(const id of ids)await expect(choice(page,id)).toBeEnabled();
 await choice(page,ids[0]).check();await page.locator('#combined-save').click();await expect(page.locator(modal)).toBeHidden();
 expect(await rows(page)).toHaveLength(4);
});

test('batch controls remain reachable on a narrow screen, clear safely, and single edit stays single',async({page})=>{
 await page.setViewportSize({width:320,height:740});await setup(page);await batch(page);
 await page.locator('#combined-background-select-all').click();await expect(page.locator('#combined-save')).toBeEnabled();
 const clear=page.locator('#combined-background-clear');
 const box=await clear.boundingBox();
 expect(box.width).toBeGreaterThanOrEqual(44);expect(box.height).toBeGreaterThanOrEqual(44);
 expect(box.x+box.width).toBeLessThanOrEqual(320);
 await clear.click();await expect(page.locator('#combined-save')).toBeDisabled();
 const target=choice(page,ids[0]);
 const chicago=await target.locator('..').locator('img').evaluate(async image=>{
  await image.decode();
  return {file:image.getAttribute('src'),height:image.naturalHeight};
 });
 expect(chicago.file).toBe(require('../data/background-runtime-catalog.json').records.find(r=>r.id===ids[0]&&r.shiny&&r.catalogId==='pokemon:383:standard:legacy:Groudon').url);
 expect(chicago.height).toBeGreaterThan(0);
 await target.focus();await page.keyboard.press('Space');await expect(target).toBeChecked();await expect(target).toBeFocused();
 await expect(page.locator('#combined-identity-art')).toHaveCSS('background-image','none');
 await page.locator('#combined-background-batch-toggle').click();
 await expect(page.locator('#combined-background')).toHaveValue(ids[0]);
 await expect(page.locator('#combined-identity-art')).toHaveCSS('background-image','url("'+new URL(chicago.file,page.url()).href+'")');
 await page.locator('#combined-background-batch-toggle').click();
 await expect(target).toBeChecked();
 await expect(page.locator('#combined-identity-art')).toHaveCSS('background-image','none');
 const bounds=await page.locator('#combined-background-options').boundingBox();expect(bounds.x).toBeGreaterThanOrEqual(0);expect(bounds.x+bounds.width).toBeLessThanOrEqual(320);
 await page.locator('#combined-save').click();await expect(page.locator(modal)).toBeHidden();
 await edit(page,'Groudon');await page.locator('#combined-preferences summary').click();await expect(page.locator('#combined-background-batch-toggle')).toBeHidden();await expect(page.locator('#combined-background')).toBeVisible();
});

for(const failure of ['offline','lost acknowledgement']){
 test(`whole batch survives ${failure}, reload and one retry without partial entries or duplicates`,async({page})=>{
  await setup(page);await batch(page);for(const id of ids)await choice(page,id).check();
  await page.evaluate(failure=>{__localBackgroundTransport[failure==='offline'?'failWrites':'loseAcknowledgement']=true;},failure);
  await page.locator('#combined-save').click();await expect(page.locator('#combined-error')).not.toBeEmpty();
  const before=await page.evaluate(()=>({state:backgroundOwnerRuntime.repository.snapshot(),store:__localBackgroundStore,account:__editorFixture.remote}));
  expect(before.state.entries).toHaveLength(0);expect(before.state.pending.entries).toHaveLength(3);
  expect(before.state.pending.entries.every(e=>e.priority===''&&e.shiny)).toBe(true);
  await expect(page.locator('#combined-background-options input:checked')).toHaveCount(3);
  // Recreate only the synthetic server transport. The browser's real durable
  // journal remains intact across the actual navigation/reload.
  await install(page,before.account,{backgroundRollout:false});await enableLocalBackgrounds(page,before.store);
  expect(await page.evaluate(()=>backgroundOwnerRuntime.repository.snapshot().pending.entries.length)).toBe(3);
  await page.getByRole('button',{name:'Retry saved draft',exact:true}).click();
  await expect.poll(()=>page.evaluate(()=>backgroundOwnerRuntime.repository.snapshot().pending)).toBe(null);
  expect((await rows(page)).map(row=>row.backgroundId)).toEqual(ids);
  expect(await page.evaluate(()=>backgroundOwnerRuntime.repository.snapshot().head)).toBe(1);
  expect(await page.evaluate(()=>__localBackgroundTransport.writes.filter(write=>write.method==='PATCH').length)).toBe(failure==='offline'?1:0);
  await batch(page);for(const id of ids)await expect(choice(page,id)).toBeDisabled();await expect(page.locator('#combined-save')).toBeDisabled();
 });
}

test('successful batch reloads as three exact saved requests and can add the remaining backgrounds',async({page})=>{
 await setup(page);await batch(page);for(const id of ids)await choice(page,id).check();await page.locator('#combined-save').click();await expect(page.locator(modal)).toBeHidden();
 const saved=await page.evaluate(()=>({background:__localBackgroundStore,account:__editorFixture.remote}));
 await install(page,saved.account,{backgroundRollout:false});await enableLocalBackgrounds(page,saved.background);
 expect(await rows(page)).toHaveLength(3);await batch(page);for(const id of ids)await expect(choice(page,id)).toBeDisabled();
 await page.locator('#combined-background-select-all').click();const count=await page.locator('#combined-background-options input:checked').count();expect(count).toBeGreaterThan(0);
 await expect(page.locator('#combined-background-options .background-batch-option.is-selected')).toHaveCount(count);
 await expect(page.locator('#combined-background-options .background-batch-option.is-selected input:disabled')).toHaveCount(0);
 await page.locator('#combined-save').click();await expect(page.locator(modal)).toBeHidden();expect(await rows(page)).toHaveLength(3+count);
 expect(await page.evaluate(()=>backgroundOwnerRuntime.repository.snapshot().head)).toBe(2);
});

test('batch controls cannot resubmit while saving or let late completion close a newer editor',async({page})=>{
 await setup(page);await batch(page);for(const id of ids)await choice(page,id).check();
 await page.evaluate(()=>{__localBackgroundTransport.holdWrites=true;});await page.locator('#combined-save').click();
 await expect.poll(()=>page.evaluate(()=>__localBackgroundTransport.waiters.length)).toBe(1);
 await expect(page.locator('#combined-save')).toBeDisabled();await expect(page.locator('#combined-background-batch-toggle')).toBeDisabled();
 for(const id of ids)await expect(choice(page,id)).toBeDisabled();
 await page.locator('#combined-close').click();await addDialog(page,'Charmander');
 await page.evaluate(()=>{__localBackgroundTransport.holdWrites=false;__localBackgroundTransport.waiters.splice(0).forEach(resolve=>resolve());});
 await expect.poll(async()=>await rows(page)).toHaveLength(3);await expect(page.locator(modal)).toBeVisible();await expect(page.locator('#combined-name')).toHaveValue('Charmander');await expect(page.locator('#combined-save')).toBeEnabled();
});

test('changing Pokémon clears batch selections instead of adding an unintended plain request',async({page})=>{
 await setup(page);await batch(page);await choice(page,ids[0]).check();
 await page.locator('#combined-change').click();await page.locator('#combined-name').fill('Psyduck');await page.locator('#combined-name').press('Escape');
 await expect(page.locator('#combined-background-options input:checked')).toHaveCount(0);await expect(page.locator('#combined-save')).toBeDisabled();
 await page.locator('#combined-background-batch-toggle').click();
 await expect(page.locator('#combined-save')).toHaveText('Add Psyduck');
 expect(await rows(page)).toEqual([]);
});

test('localized batch picker fits narrow touch and enlarged-text layouts',async({page},info)=>{
 test.setTimeout(120000);await page.setViewportSize({width:320,height:740});await setup(page);
 const fs=require('node:fs'),path=require('node:path'),out=process.env.BACKGROUND_BATCH_OUTPUT_DIR||info.outputPath('review');fs.mkdirSync(out,{recursive:true});
 for(const locale of ['en','ja','es','de']){
  await page.evaluate(async locale=>{await changeInterfaceLocale(locale);applyTheme('dark');},locale);await expect(page.locator('#toast')).toBeHidden();await batch(page);for(const id of ids)await choice(page,id).check();
  const change=page.locator('#combined-change');
  await expect(change).toBeVisible();
  const hit=await change.boundingBox();
  expect(Math.min(hit.width,hit.height),locale+' change target').toBeGreaterThanOrEqual(44);
  await page.locator('#combined-background-options').scrollIntoViewIfNeeded();
  const metric=await page.evaluate(()=>{const m=document.querySelector('#combined-editor-modal .modal');const overflow=[...m.querySelectorAll('label,button')].filter(e=>e.offsetParent).filter(e=>{const rect=e.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(e);const text=range.getBoundingClientRect();return text.right>rect.right+1||text.left<rect.left-1;}).map(e=>e.id||e.textContent);return{pageOverflow:document.documentElement.scrollWidth>innerWidth,overflow};});
  expect(metric.pageOverflow).toBe(false);expect(metric.overflow).toEqual([]);
  await expect(page.locator('#combined-save')).toBeInViewport();await page.screenshot({path:path.join(out,`batch-${locale}-320.png`)});await page.locator('#combined-close').click();
 }
 await page.evaluate(async()=>{await changeInterfaceLocale('en');applyTheme('light');});await expect(page.locator('#toast')).toBeHidden();await batch(page);for(const id of ids)await choice(page,id).check();
 await page.screenshot({path:path.join(out,'batch-en-light-320.png')});
 await page.evaluate(()=>{for(const el of document.querySelectorAll('#combined-editor-modal :is(button,label,small,p)'))el.style.fontSize=`${parseFloat(getComputedStyle(el).fontSize)*2}px`;});
 await page.locator('#combined-background-options').scrollIntoViewIfNeeded();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);await expect(page.locator('#combined-save')).toBeInViewport();await page.screenshot({path:path.join(out,'batch-en-enlarged-320.png')});
});

test('non-shiny Groudon backgrounds add alongside shiny copies and existing non-shiny backgrounds',async({page})=>{
 await setup(page);await batch(page);await page.locator('#combined-background-select-all').click();const shinyCount=await page.locator('#combined-background-options input:checked').count();await page.locator('#combined-save').click();await expect(page.locator(modal)).toBeHidden();
 // Legendary wants always use Special trades order, including ordinary colors.
 await batch(page);await page.locator('#combined-shiny').uncheck();await expect(page.locator('.combined-priority-field')).toBeHidden();for(const id of ids)await choice(page,id).check();await page.locator('#combined-save').click();await expect(page.locator(modal)).toBeHidden();
 expect((await rows(page)).filter(row=>row.shiny)).toHaveLength(shinyCount);expect((await rows(page)).filter(row=>!row.shiny)).toHaveLength(3);
 await batch(page);await page.locator('#combined-shiny').uncheck();await expect(page.locator('.combined-priority-field')).toBeHidden();for(const id of ids)await expect(choice(page,id)).toBeDisabled();
 await page.locator('#combined-background-select-all').click();const remaining=await page.locator('#combined-background-options input:checked').count();expect(remaining).toBeGreaterThan(0);await page.locator('#combined-save').click();await expect(page.locator(modal)).toBeHidden();
 const all=await rows(page);expect(all.filter(row=>row.shiny)).toHaveLength(shinyCount);expect(all.filter(row=>!row.shiny)).toHaveLength(3+remaining);expect(all.every(row=>row.priority==='')).toBe(true);
});

test('non-shiny legendary background saves with no priority and keeps its normal-color identity',async({page})=>{
 await setup(page);await addDialog(page,'Groudon');await page.locator('#combined-preferences summary').click();await page.locator('#combined-background').selectOption(ids[0]);await page.locator('#combined-save').click();
 await expect(page.locator(modal)).toBeHidden();expect(await rows(page)).toHaveLength(1);expect((await rows(page))[0]).toMatchObject({shiny:false,priority:''});
});

test('batch controls and styles stay out of the startup shell and initialize only once',async({page})=>{
 await setup(page);await expect(page.locator('#combined-background-batch-toggle')).toHaveCount(0);await expect(page.locator('#combined-background-batch-style')).toHaveCount(0);
 await batch(page);await expect(page.locator('#combined-background-batch-style')).toHaveCount(1);await page.locator('#combined-close').click();await batch(page);
 await expect(page.locator('#combined-background-batch-toggle')).toHaveCount(1);await expect(page.locator('#combined-background-batch-style')).toHaveCount(1);await choice(page,ids[0]).check();await page.locator('#combined-save').click();await expect(page.locator(modal)).toBeHidden();
});

test('regular backgrounds save without a priority beside shiny copies, retain exact identity after reload, and keep the user’s Special trades order',async({page})=>{
 await setup(page);await batch(page);await choice(page,ids[0]).check();await page.locator('#combined-save').click();await expect(page.locator(modal)).toBeHidden();
 await addDialog(page,'Groudon');await page.locator('#combined-preferences summary').click();await page.locator('#combined-background-batch-toggle').click();
 for(const id of ids)await choice(page,id).check();await page.locator('#combined-save').click();await expect(page.locator(modal)).toBeHidden();
 let saved=await rows(page);expect(saved).toHaveLength(4);expect(saved.filter(r=>r.shiny)).toHaveLength(1);expect(saved.filter(r=>!r.shiny).map(r=>r.backgroundId)).toEqual(ids);
 await expect(page.locator('[data-wants-section="SHINY"] .wants-section-title')).toHaveText('Special trades');
 await addDialog(page,'Charmander');await page.locator('#combined-shiny').check();await page.locator('#combined-save').click();await expect(page.locator(modal)).toBeHidden();
 const order=()=>page.locator('.wants-row[data-wants-section="SHINY"]').evaluateAll(rows=>rows.map(row=>row.dataset.name));
 const expectedOrder=['Groudon','Groudon','Groudon','Groudon','Charmander'];
 await expect.poll(order).toEqual(expectedOrder);
 const snapshot=await page.evaluate(()=>({background:__localBackgroundStore,account:__editorFixture.remote}));
 await install(page,snapshot.account,{backgroundRollout:false});await enableLocalBackgrounds(page,snapshot.background);
 await expect.poll(order).toEqual(expectedOrder);
 saved=await rows(page);expect(saved).toHaveLength(4);expect(saved.filter(r=>!r.shiny)).toHaveLength(3);
 await addDialog(page,'Groudon');await page.locator('#combined-preferences summary').click();await page.locator('#combined-background-batch-toggle').click();
 for(const id of ids)await expect(choice(page,id)).toBeDisabled();await page.locator('#combined-shiny').check();await expect(choice(page,ids[0])).toBeDisabled();await expect(choice(page,ids[1])).toBeEnabled();
 await page.locator('#combined-close').click();
 await page.locator('.wants-row[data-name="Groudon"]').filter({hasNot:page.locator('.myrow-trait.shiny')}).first().locator('.wants-name').click();
 await expect(page.locator('#combined-shiny')).not.toBeChecked();await page.locator('#combined-preferences summary').click();await page.locator('#combined-note').fill('Regular background request');await page.locator('#combined-save').click();await expect(page.locator(modal)).toBeHidden();
 saved=await rows(page);expect(saved).toHaveLength(4);expect(saved.filter(r=>r.note==='Regular background request')).toHaveLength(1);expect(saved.filter(r=>r.shiny)).toHaveLength(1);
});

for(const shiny of [false,true])test(`Edit can add multiple ${shiny?'shiny':'regular'} backgrounds without replacing the original`,async({page})=>{
 await page.setViewportSize({width:320,height:740});await setup(page);await addDialog(page,'Groudon');
 if(shiny)await page.locator('#combined-shiny').check();
 await expect(page.locator('#combined-preferences')).not.toHaveAttribute('open','');
 await expect(page.locator('#combined-background-batch-toggle')).toBeVisible();
 await page.locator('#combined-background').selectOption(ids[0]);await page.locator('#combined-save').click();await expect(page.locator(modal)).toBeHidden();
 const original=(await rows(page))[0];await edit(page,'Groudon');
 await expect(page.locator('#combined-background-add-more')).toBeVisible();
 await page.locator('#combined-preferences summary').click();await page.locator('#combined-note').fill('Unsaved edit');
 await page.locator('#combined-background-add-more').click();
 await expect(page.locator('#combined-background-help')).toContainText('Existing requests stay unchanged');
 await expect(choice(page,ids[0])).toBeDisabled();await expect(page.locator('#wants-remove')).toBeHidden();
 await page.locator('#combined-note').fill('New backgrounds only');await choice(page,ids[1]).check();
 await page.locator('#combined-close').click();await expect(page.locator('#combined-note')).toHaveValue('Unsaved edit');
 await expect(page.locator('#combined-background')).toHaveValue(ids[0]);await expect(page.locator('#combined-save')).toHaveText('Save changes');
 expect(await rows(page)).toEqual([original]);
 await page.locator('#combined-background-add-more').click();await choice(page,ids[1]).check();await choice(page,ids[2]).check();
 await expect(page.locator('#combined-save')).toHaveText('Add 2 backgrounds');
 const bounds=await page.locator('#combined-background-options').boundingBox();expect(bounds.x+bounds.width).toBeLessThanOrEqual(320);
 await page.locator('#combined-save').click();await expect(page.locator(modal)).toBeHidden();
 const saved=await rows(page);expect(saved).toHaveLength(3);expect(saved.find(row=>row.backgroundId===ids[0])).toEqual(original);
 expect(saved.filter(row=>row.backgroundId!==ids[0]).every(row=>row.shiny===shiny&&row.note==='Unsaved edit')).toBe(true);
 const snapshot=await page.evaluate(()=>({background:__localBackgroundStore,account:__editorFixture.remote}));
 await install(page,snapshot.account,{backgroundRollout:false});await enableLocalBackgrounds(page,snapshot.background);
 expect(await rows(page)).toEqual(saved);await edit(page,'Groudon');await page.locator('#combined-background-add-more').click();
 for(const id of ids)await expect(choice(page,id)).toBeDisabled();
 await page.locator('#combined-shiny').setChecked(!shiny);for(const id of ids)await expect(choice(page,id)).toBeEnabled();
});

test('keyboard return restores the saved background and closed note context offline',async({page})=>{
 await setup(page);
 await page.route('**/assets/backgrounds/**',route=>route.abort('connectionreset'));
 await addDialog(page,'Groudon');
 await page.locator('#combined-background').selectOption(ids[0]);
 await page.locator('#combined-save').click();
 await expect(page.locator(modal)).toBeHidden();
 const saved=await rows(page);
 await edit(page,'Groudon');
 const preferences=page.locator('#combined-preferences');
 const addMore=page.locator('#combined-background-add-more');
 const art=page.locator('#combined-identity-art');
 const background=await art.evaluate(node=>node.style.backgroundImage);
 expect(background).toContain('assets/backgrounds/');
 await preferences.locator('summary').click();
 await page.locator('#combined-note').fill('Original unsaved note');
 await preferences.locator('summary').click();
 await addMore.press('Enter');
 await choice(page,ids[1]).check();
 await preferences.locator('summary').click();
 await page.locator('#combined-note').fill('Discarded batch note');
 await page.locator('input[name=combined-size][value=xxl]').check();
 await page.evaluate(()=>{
   __localBackgroundTransport.failWrites=true;
   window.__returnPasses=0;
   const render=renderCombinedBackgroundHelp;
   renderCombinedBackgroundHelp=()=>{window.__returnPasses++;render();};
 });
 await page.locator('#combined-close').press('Enter');
 await expect(addMore).toBeFocused();
 await expect(preferences).not.toHaveAttribute('open','');
 await expect(page.locator('#combined-note')).toHaveValue('Original unsaved note');
 await expect(page.locator('.combined-identity-copy .want-context')).toContainText(await page.evaluate(()=>i18nCore.t('want.hasNote')));
 await expect(page.locator('#combined-background')).toHaveValue(ids[0]);
 await expect(page.locator('#combined-background-batch')).toBeHidden();
 await expect(page.locator('#combined-xxl')).not.toBeChecked();
 await expect(page.locator('#combined-save')).toHaveText('Save changes');
 expect(await art.evaluate(node=>node.style.backgroundImage)).toBe(background);
 expect(await page.evaluate(()=>window.__returnPasses)).toBe(2);
 expect(await rows(page)).toEqual(saved);
});

// Exercise priorities through an ordinary species, where the controls are
// available before selecting backgrounds. Keep earlier batches immutable.
test('a new background batch cannot replace previously chosen High, Medium or Low',async({page})=>{
  await setup(page);
  const groups=[
    ['H',['lc-nationaltrust-angleseyabbey','lc-nationaltrust-attinghampark']],
    ['M',['lc-nationaltrust-beltonestate']],
    ['L',['lc-nationaltrust-calkeabbey','lc-nationaltrust-chirk']]
  ];
  const expected=[];
  for(const [rank,locations] of groups){
    await addDialog(page,'Treecko');
    await expect(page.locator('.combined-priority-field')).toBeVisible();
    if(rank==='H')await priority(page,'L');
    await priority(page,rank);
    await page.locator('#combined-preferences summary').click();
    await page.locator('#combined-background-batch-toggle').click();
    for(const {backgroundId} of expected)await expect(choice(page,backgroundId)).toBeDisabled();
    for(const backgroundId of locations){
      await choice(page,backgroundId).check();
      expected.push({backgroundId,priority:rank});
    }
    await page.locator('#combined-save').click();
    await expect(page.locator(modal)).toBeHidden();
    expect((await rows(page)).map(({backgroundId,priority})=>({backgroundId,priority}))).toEqual(expected);
  }
});

for(const action of ['Back','reload'])test('Add more keeps both the edit and batch after '+action,async({page})=>{
 // Go through PIN sign-in to retain the same synthetic UID after reload.
 await require('./helpers/login-transport.cjs').signInLocally(page);
 await enableLocalBackgrounds(page);
 await addDialog(page,'Groudon');
 await page.locator('#combined-background').selectOption(ids[0]);
 await page.locator('#combined-save').click();
 await expect(page.locator(modal)).toBeHidden();
 const saved=await rows(page);
 expect(saved).toHaveLength(1);
 await page.locator('.wants-row[data-name="Groudon"] .myrow-name').click();
 await page.locator('#combined-preferences summary').click();
 await page.locator('#combined-note').fill('My original paused edit');
 await page.locator('input[name=combined-size][value=xxs]').check();
 await page.locator('#combined-background-add-more').click();
 await choice(page,ids[1]).check();
 await choice(page,ids[2]).check();
 await page.locator('#combined-note').fill('Different notes for new backgrounds');
 await page.locator('input[name=combined-size][value=xxl]').check();
 if(action==='Back')await page.goBack();
 else{
  const snapshot=await page.evaluate(()=>__localBackgroundStore);
  await page.reload();
  await expect(page.locator('#app')).toBeVisible();
  await enableLocalBackgrounds(page,snapshot);
 }
 await expect(page.locator('#resume-drafts [data-draft-action=resume]')).toHaveCount(1);
 await page.locator('#resume-drafts [data-draft-action=resume]').click();
 await expect(page.locator('#combined-close')).toHaveText('Back to editing');
 await expect(page.locator('#combined-change')).toBeHidden();
 await expect(page.locator('#combined-note')).toHaveValue('Different notes for new backgrounds');
 await expect(page.locator('input[name=combined-size][value=xxl]')).toBeChecked();
 await expect(page.locator('#combined-save')).toHaveText('Add 2 backgrounds');
 await expect(choice(page,ids[1])).toBeChecked();
 await expect(choice(page,ids[2])).toBeChecked();
 await page.locator('#combined-close').click();
 await expect(page.locator('#combined-note')).toHaveValue('My original paused edit');
 await expect(page.locator('input[name=combined-size][value=xxs]')).toBeChecked();
 await expect(page.locator('#combined-xxs')).toBeChecked();
 await expect(page.locator('#combined-xxl')).not.toBeChecked();
 await expect(page.locator('#combined-background')).toHaveValue(ids[0]);
 await expect(page.locator('#combined-save')).toHaveText('Save changes');
 await expect(page.locator('#wants-remove')).toBeVisible();
 expect(await rows(page)).toEqual(saved);
 await page.locator('#combined-close').click();
 await expect(page.locator('#resume-drafts')).toBeHidden();
});

test('a newer edit blocks both layers of a paused batch and retains their text',async({page})=>{
 await setup(page);
 await addDialog(page,'Groudon');
 await page.locator('#combined-background').selectOption(ids[0]);
 await page.locator('#combined-save').click();
 await expect(page.locator(modal)).toBeHidden();
 await edit(page,'Groudon');
 await page.locator('#combined-preferences summary').click();
 await page.locator('#combined-note').fill('First paused note');
 await page.locator('#combined-background-add-more').click();
 await choice(page,ids[2]).check();
 await page.locator('#combined-note').fill('Different new note');
 await page.goBack();
 const action=page.locator('#resume-drafts [data-draft-action=resume]');
 await expect(action).toBeVisible();
 await edit(page,'Groudon');
 await page.locator('#combined-preferences summary').click();
 await page.locator('#combined-note').fill('Later revision');
 await page.locator('#combined-save').click();
 await expect(page.locator(modal)).toBeHidden();
 const saved=await rows(page);
 expect(saved).toHaveLength(1);
 expect(saved[0].note).toBe('Later revision');
 await action.click();
 const note=page.locator('#resume-drafts pre');
 await expect(note).toBeFocused();
 for(const text of ['First paused note','Different new note',ids[2]])await expect(note).toContainText(text);
 await expect(note).not.toContainText('[object Object]');
 await expect(page.locator(modal)).toBeHidden();
 expect(await rows(page)).toEqual(saved);
});

test('saving new backgrounds retains a paused original only when its fields changed',async({page})=>{
 await setup(page);
 await addDialog(page,'Groudon');
 await page.locator('#combined-background').selectOption(ids[0]);
 await page.locator('#combined-save').click();
 await expect(page.locator(modal)).toBeHidden();
 const first=(await rows(page))[0];
 const resume=page.locator('#resume-drafts [data-draft-action=resume]');
 for(const dirty of [false,true]){
  await edit(page,'Groudon');
  await page.locator('#combined-preferences summary').click();
  if(dirty)await page.locator('#combined-note').fill('Only for the original');
  await page.locator('#combined-background-add-more').click();
  await choice(page,ids[dirty?2:1]).check();
  await page.locator('#combined-note').fill('Added separately');
  await page.locator('#combined-save').click();
  await expect(page.locator(modal)).toBeHidden();
  await expect(resume).toHaveCount(dirty?1:0);
  expect((await rows(page))[0]).toEqual(first);
 }
 await resume.click();
 await expect(page.locator('#combined-background')).toHaveValue(ids[0]);
 await expect(page.locator('#combined-note')).toHaveValue('Only for the original');
 await page.locator('#combined-save').click();
 await expect(page.locator(modal)).toBeHidden();
 expect((await rows(page)).map(row=>row.note)).toEqual(['Only for the original','Added separately','Added separately']);
 await expect(resume).toHaveCount(0);
});

test('a failed catalog on reload cannot turn a saved background selection into a plain request',async({page})=>{
 await require('./helpers/login-transport.cjs').signInLocally(page);
 await enableLocalBackgrounds(page);
 await addDialog(page,'Groudon');
 await page.locator('#combined-background').selectOption(ids[1]);
 await page.locator('#combined-preferences summary').click();
 await page.locator('#combined-note').fill('Only for Copenhagen');
 const catalog='**/data/background-runtime-catalog.json*';
 let requests=0;
 await page.route(catalog,route=>{requests++;return route.fulfill({status:503});});
 await page.reload();
 await expect(page.locator('#app')).toBeVisible();
 const resume=page.locator('#resume-drafts [data-draft-action=resume]');
 await resume.click();
 await expect(page.locator(modal)).toBeHidden();
 await expect(page.locator('#resume-drafts pre')).toContainText('Only for Copenhagen');
 await expect(page.locator('#resume-drafts pre')).toContainText('Resume');
 expect(requests).toBeGreaterThan(0);
 await page.unroute(catalog);
 await resume.click();
 await expect(page.locator('#combined-background')).toHaveValue(ids[1]);
 await expect(page.locator('#combined-note')).toHaveValue('Only for Copenhagen');
 await page.locator('#combined-close').click();
 await expect(page.locator('.wants-row[data-name="Groudon"]')).toHaveCount(0);
});
