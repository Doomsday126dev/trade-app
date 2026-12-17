'use strict';
const {test,expect}=require('@playwright/test');
const {backgroundTools,chooseBackup,backToList}=require('./helpers/background-tools.cjs');
const fs=require('node:fs');
const {install,addDialog,edit}=require('./helpers/want-editor-application.cjs');
const {enableLocalBackgrounds}=require('./helpers/background-local.cjs');
const champion='sb-champions-2026',community='sb-community-days-2026';
const target=['Regieleki','Regidrago','Cobalion','Terrakion','Virizion'];
const snapshots=page=>page.evaluate(()=>backgroundOwnerRuntime.repository.snapshot().entries);
const modal='#combined-editor-modal';
test.use({serviceWorkers:'block'});


test('Champions and Community Day remain distinct in the picker, saved owner records, transfer and full-list image',async({page,browser,baseURL},info)=>{
  test.setTimeout(120000);
  const out=process.env.APRI_BACKGROUND_EVIDENCE;
  await install(page,null,{backgroundRollout:false});
  await enableLocalBackgrounds(page);
  const chosen=[...target.flatMap(n=>[[n,false,champion],[n,true,champion]]),['Frigibax',true,champion],['Frigibax',true,community]];
  for(const [name,shiny,bg] of chosen){
    await addDialog(page,name);
    await page.locator('#combined-shiny').setChecked(shiny);
    // Every entry here is legendary or explicitly Shiny and uses Special trades order.
    await expect(page.locator('.combined-priority-field')).toBeHidden();
    await page.locator('#combined-preferences summary').click();
    const field=page.locator('#combined-background');
    await field.selectOption(bg);
    await expect(field).toHaveValue(bg);
    if(name==='Frigibax'&&bg===champion){
      for(const value of [champion,community])await expect(field.locator('option[value="'+value+'"]')).toHaveCount(1);
      for(const width of [320,390,1440])for(const theme of ['light','dark']){
        await page.setViewportSize({width,height:width===320?720:900});
        await page.evaluate(t=>applyTheme(t),theme);
        await field.scrollIntoViewIfNeeded();
        await expect(field).toBeInViewport();
        const b=await field.boundingBox();
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x+b.width).toBeLessThanOrEqual(width+1);
        if(out)await page.screenshot({path:out+'/'+info.project.name+'-'+width+'-'+theme+'.png'});
      }
    }
    await page.locator('#combined-save').click();
    await expect(page.locator(modal)).toBeHidden();
  }
  await edit(page,'Regieleki');
  await page.locator('#combined-preferences summary').click();
  await expect(page.locator('#combined-background')).toHaveValue(champion);
  await page.locator('#combined-note').fill('Exact event');
  await page.locator('#combined-save').click();
  await expect(page.locator(modal)).toBeHidden();
  const saved=await page.evaluate(()=>({bg:__localBackgroundStore,account:__editorFixture.remote,rows:backgroundOwnerRuntime.repository.snapshot().entries}));
  expect(saved.rows.filter(r=>r.note==='Exact event')).toHaveLength(1);
  expect(saved.rows.map(r=>[decodeURIComponent(r.catalogId.split(':').pop()),r.shiny,r.backgroundId])).toEqual(chosen);
  await install(page,saved.account,{backgroundRollout:false});await enableLocalBackgrounds(page,saved.bg);
  expect(await snapshots(page)).toEqual(saved.rows);
  await page.evaluate(()=>setWantsFindOpen(true));
  const find=page.locator('#combined-filter');
  await find.fill('Frigibax');
  await expect(page.locator('.wants-row[data-name="Frigibax"]')).toHaveCount(2);
  await expect(page.locator('.wants-row[data-name="Regieleki"]')).toHaveCount(0);
  await find.press('Escape');
  await expect(page.locator('.wants-row[data-name="Regieleki"]')).toHaveCount(2);
  for(const bg of [champion,community]){
    const text=await page.evaluate(id=>backgroundExportCatalog.records.find(r=>r.id===id).label,bg);
    const row=page.locator('.wants-row[data-name="Frigibax"]').filter({hasText:text});
    await row.locator('.wants-name').click();
    await page.locator('#combined-preferences summary').click();
    await expect(page.locator('#combined-background')).toHaveValue(bg);
    await page.locator('#combined-close').click();
  }
  const backup=await backgroundTools(page);
  const [download]=await Promise.all([page.waitForEvent('download'),backup.getByRole('button',{name:'Export requests'}).click()]);
  const bytes=fs.readFileSync(await download.path(),'utf8');
  expect(JSON.parse(bytes).backgroundRequests).toEqual(saved.rows);
  // A separate empty synthetic store: the importer must restore every ID, not
  // merely read back the already saved requests from the first store.
  const restored=await browser.newPage({baseURL,serviceWorkers:"block"});
  page=restored;
  await install(page,null,{backgroundRollout:false});
  await enableLocalBackgrounds(page,{});
  expect(await snapshots(page)).toHaveLength(0);
  const restore=await backgroundTools(page);
  await chooseBackup(page,restore,bytes);
  const add=restore.getByRole('button',{name:'Add requests',exact:true});
  await expect(add).toBeVisible();
  await expect(restore.getByRole('status')).toContainText('12');
  expect(await snapshots(page)).toHaveLength(0);
  await restore.getByRole('button',{name:'Cancel'}).click();
  await expect(add).toHaveCount(0);
  expect(await snapshots(page)).toHaveLength(0);
  await chooseBackup(page,restore,bytes);
  await add.click();await expect(restore.getByRole('status')).toHaveText('Background requests saved.');
  await chooseBackup(page,restore,bytes);
  await expect(restore.getByRole('status')).toContainText('duplicate');
  await expect(add).toHaveCount(0);
  await backToList(page);
  expect(await snapshots(page)).toEqual(saved.rows);
  const choices=await page.evaluate(()=>{
    const rows=productDeclarations().entries.filter(e=>e.isBackgroundV2);
    const draw=drawImageContain;window.__drawn=[];
    drawImageContain=function(ctx,img,...args){
      if(img?.src?.includes('/assets/backgrounds/'))__drawn.push(img.src.split('/').pop());
      return draw.call(this,ctx,img,...args);
    };
    return rows.map(e=>({
      id:e.backgroundId,shiny:e.shiny,name:e.name,
      sprite:exportSpriteFallbackUrls(e),
      file:productShareBackgroundChoices(e).find(r=>r.id===e.backgroundId).url.split('/').pop()
    }));
  });
  expect(choices).toHaveLength(12);
  expect(choices.filter(c=>c.id===champion)).toHaveLength(11);
  expect(new Set(choices.map(c=>c.file)).size).toBe(2);
  for(const n of target){
    const [normal,shiny]=[false,true].map(v=>choices.find(c=>c.name===n&&c.shiny===v).sprite);
    expect(normal.length).toBeGreaterThan(0);
    expect(shiny.length).toBeGreaterThan(0);
    expect(normal[0]).not.toBe(shiny[0]);
  }
  if(out)fs.writeFileSync(out+'/'+info.project.name+'-choices.json',JSON.stringify(choices,null,2));
  await page.locator('#tab-mylist button[onclick="openProductShare()"]').click();
  await page.locator('#product-share-format').selectOption('image');
  const {bytes:png}=await require('./helpers/capture-image-export.cjs').captureImageExport(
    page,page.locator('#product-share-image').getByRole('button',{name:'Export as image'}));
  expect(png.subarray(1,4).toString()).toBe('PNG');
  expect(await page.evaluate(()=>__drawn.sort())).toEqual(choices.map(c=>c.file).sort());
  expect(await snapshots(page)).toEqual(saved.rows);
  await restored.close();
});

function requestBackup(count=1,note='Local note'){
  const records=require('../data/background-runtime-catalog.json').records;
  const rows=records.filter(r=>r.catalogId.includes(':standard:legacy:')&&!r.gender).slice(0,count);
  expect(rows).toHaveLength(count);
  return JSON.stringify({schemaVersion:1,backgroundRequests:rows.map(r=>({
    catalogId:r.catalogId,backgroundId:r.id,shiny:r.shiny,quantity:1,priority:'H',
    gender:'',variant:'',lucky:false,xxl:false,xxs:false,note
  }))});
}

test('backups count UTF-8 bytes separately from saved text, preview without writing and keep invalid files recoverable',async({page})=>{
  await install(page,null,{backgroundRollout:false});await enableLocalBackgrounds(page);
  const tools=await backgroundTools(page),status=tools.getByRole('status');
  for(const [data,reason] of [['{}','valid Apri'],[requestBackup(330,'x'.repeat(500)),'limit'],[' '.repeat(600065),'limit']]){
    await chooseBackup(page,tools,data);
    await expect(status).toContainText(reason);
    await expect(tools.getByRole('button',{name:'Add requests'})).toHaveCount(0);
  }
  const file=requestBackup(160,'旅'.repeat(440));
  expect(Buffer.byteLength(file)).toBeGreaterThan(200000);
  expect(JSON.stringify(JSON.parse(file).backgroundRequests).length).toBeLessThan(200000);
  await chooseBackup(page,tools,file);
  await expect(status).toContainText('160');
  await expect(tools.getByRole('button',{name:'Cancel'})).toBeFocused();
  await tools.getByRole('button',{name:'Cancel'}).click();
  await backToList(page);
  expect(await snapshots(page)).toEqual([]);
  expect(await page.evaluate(()=>__localBackgroundTransport.writes)).toEqual([]);
});

test('a late file read cannot submit or display a preview after leaving App & Data or changing owner',async({page})=>{
  await install(page,null,{backgroundRollout:false});await enableLocalBackgrounds(page);
  const tools=await backgroundTools(page);
  await page.evaluate(()=>{
    const text=File.prototype.text;
    File.prototype.text=async function(){
      await new Promise(resolve=>{window.releaseBackgroundBackup=resolve;});
      return text.call(this);
    };
  });
  await chooseBackup(page,tools,requestBackup());
  await expect(tools.getByRole('status')).toContainText('Checking');
  await backToList(page);
  const reopened=await backgroundTools(page);
  await page.evaluate(async()=>{releaseBackgroundBackup();await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
  await expect(reopened.getByRole('button',{name:'Add requests'})).toHaveCount(0);
  await page.evaluate(()=>{window.releaseBackgroundBackup=null;});
  await chooseBackup(page,reopened,requestBackup());
  await expect(reopened.getByRole('status')).toContainText('Checking');
  await page.evaluate(async()=>{
    resetSessionTransientUi('test-owner-switch');
    releaseBackgroundBackup();await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  });
  await expect(page.locator('#background-transfer')).toHaveCount(0);
  expect(await page.evaluate(()=>__localBackgroundTransport.writes)).toEqual([]);
});

test('an interrupted background import keeps a single recoverable batch and the retry preserves each ID',async({page})=>{
  await install(page,null,{backgroundRollout:false});await enableLocalBackgrounds(page);
  const tools=await backgroundTools(page),data=requestBackup(6);
  await chooseBackup(page,tools,data);
  await page.evaluate(()=>{__localBackgroundTransport.failWrites=true;});
  await tools.getByRole('button',{name:'Add requests'}).click();
  await expect(tools.getByRole('status')).toContainText('Finish saving in My List');
  await expect(tools.getByRole('button',{name:'Import requests'})).toHaveCount(0);
  const draft=await page.evaluate(()=>backgroundOwnerRuntime.repository.snapshot());
  expect(draft.entries).toEqual([]);
  expect(draft.pending.entries).toEqual(JSON.parse(data).backgroundRequests);
  await backToList(page);
  await page.evaluate(()=>{__localBackgroundTransport.failWrites=false;});
  await page.getByRole('button',{name:'Retry saved draft'}).click();
  await expect(page.locator('#background-recovery')).toBeHidden();
  expect(await snapshots(page)).toEqual(JSON.parse(data).backgroundRequests);
  expect(await page.evaluate(()=>__localBackgroundTransport.writes.filter(w=>w.method==='PATCH').length)).toBe(1);
});
