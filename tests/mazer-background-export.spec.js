const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const {install,addDialog}=require('./helpers/want-editor-application.cjs');
const {enableLocalBackgrounds}=require('./helpers/background-local.cjs');
test.use({serviceWorkers:'block'});
const exportButton=page=>page.locator('#product-share-image').getByRole('button',{name:'Export as image'});
async function watchPNG(page){
 await page.evaluate(()=>{
  window.__imageText=[];window.__backgroundDraws=[];
  const original=CanvasRenderingContext2D.prototype.fillText,draw=drawImageContain;
  CanvasRenderingContext2D.prototype.fillText=function(text,...args){window.__imageText.push(String(text));return original.call(this,text,...args);};
  drawImageContain=function(ctx,img,...args){if(img?.src?.includes('assets/backgrounds/'))window.__backgroundDraws.push(img.src.split('/').at(-1));return draw.call(this,ctx,img,...args);};
  loadCanvasImageWithFallback=async()=>null;
  Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false});
 });
}
async function add(page,name,background,shiny){
 await addDialog(page,name);if(shiny)await page.locator('#combined-shiny').check();await expect(page.locator('.combined-priority-field')).toBeHidden();
 await page.locator('#combined-background').selectOption(background);
 await expect(page.locator('#combined-background')).toHaveValue(background);
 await expect(page.locator('#combined-identity-art')).toHaveCSS('background-image',/assets\/backgrounds\//);
 await page.locator('#combined-save').click();await expect(page.locator('#combined-editor-modal')).toBeHidden();
}
async function verifyDownload(download){
 const bytes=fs.readFileSync(await download.path());expect(bytes.subarray(1,4).toString()).toBe('PNG');expect(bytes.length).toBeGreaterThan(1000);
}
test('full image waits for background rows already being restored, then draws the exact artwork',async({page})=>{
 await install(page,null,{backgroundRollout:false});await enableLocalBackgrounds(page);
 await add(page,'Latias (Dynamax)','sb-go-fest-2025-dark-skies',true);
 await watchPNG(page);
 await page.evaluate(()=>{
  const adapter=backgroundV2PrototypeAdapter; backgroundV2PrototypeAdapter=null;
  allData.wishlist[cur]={Pikachu:'H'};
  backgroundRuntimeLoading=new Promise(resolve=>{window.__finishOwnerLoad=()=>{backgroundV2PrototypeAdapter=adapter;const runtime=backgroundOwnerRuntime;backgroundRuntimeLoading=null;resolve(runtime);};});
  openProductShare('image');
 });
 const pendingDownload=page.waitForEvent('download');
 await exportButton(page).click();
 await page.evaluate(async()=>{await new Promise(r=>setTimeout(r,150));__finishOwnerLoad();});
 await verifyDownload(await pendingDownload);
 const result=await page.evaluate(()=>({text:__imageText.join(' '),draws:__backgroundDraws}));
 expect(result.text).toContain('Latias');
 expect(result.text).toContain('Dark Skies');
 expect(result.draws).toContain('4b7d3e7af923db28eac17e304c54b27e9b1a63f96498377824cd5997dc800168.png');
});

test('reported verified variants survive save/reload and the actual Full list Image export',async({page})=>{
 const cases=[
  ['Mewtwo','sb-gofest2026-mewtwo','GO Fest 2026 Mewtwo'],
  ['Dialga (Origin)','sb-gowildarea-2024-global','GO Wild Area 2024 Global'],
  ['Tapu Fini','sb-gowildarea-2025-global','GO Wild Area 2025 Global'],
  ['Kyurem','sb-wild-area-global-2026','Wild Area Global 2026'],
  ['Mewtwo','sb-go-tour-2026-mega','GO Tour 2026 Mega'],
  ['Starmie','sb-go-tour-2026-mega','GO Tour 2026 Mega'],
  ['Lugia','sb-go-tour-2026-silver','GO Tour 2026 Silver (Purified only)'],
  ['Ho-Oh','sb-go-tour-2026-gold','GO Tour 2026 Gold (Purified only)']
 ];
 await install(page,null,{backgroundRollout:false});await enableLocalBackgrounds(page);
 for(const [name,bg] of cases)await add(page,name,bg,true);
 const saved=await page.evaluate(()=>({background:__localBackgroundStore,account:__editorFixture.remote,rows:backgroundOwnerRuntime.repository.snapshot().entries}));
 expect(saved.rows.map(e=>e.backgroundId)).toEqual(cases.map(x=>x[1]));
 await install(page,saved.account,{backgroundRollout:false});await enableLocalBackgrounds(page,saved.background);
 const choices=await page.evaluate(()=>{
  return productDeclarations().entries.filter(e=>e.isBackgroundV2).map(e=>productShareBackgroundChoices(e).find(b=>b.id===e.backgroundId));
 });
 expect(choices.map(x=>x?.label)).toEqual(cases.map(x=>x[2]));
 await watchPNG(page);
 await page.locator('#tab-mylist button[onclick="openProductShare()"]').click();
 await page.locator('#product-share-format').selectOption('image');
 const [download]=await Promise.all([page.waitForEvent('download'),exportButton(page).click()]);
 await verifyDownload(download);
 const result=await page.evaluate(()=>({text:__imageText.join(' '),draws:__backgroundDraws,remaining:backgroundOwnerRuntime.repository.snapshot().entries,writes:__localBackgroundTransport.writes.length}));
 for(const [name,,label] of cases){expect(result.text).toContain(name.split(' (')[0]);expect(result.text).toContain(label);}
 expect(result.draws.sort()).toEqual(choices.map(x=>x.url.split('/').at(-1)).sort());
 expect(result.remaining).toEqual(saved.rows);expect(result.writes).toBe(0);
});

test('closing the export during restoration does not download a stale image',async({page})=>{
 await install(page,null,{backgroundRollout:false});await enableLocalBackgrounds(page);
 let downloaded=false;page.on('download',()=>{downloaded=true;});
 await watchPNG(page);
 await page.evaluate(()=>{
  allData.wishlist[cur]={Pikachu:'H'};
  backgroundRuntimeLoading=new Promise(resolve=>{window.__finishOwnerLoad=()=>{backgroundRuntimeLoading=null;resolve(backgroundOwnerRuntime);};});
  openProductShare('image');
 });
 await exportButton(page).click();
 await page.locator('#product-share-modal').getByRole('button',{name:'Close'}).click();
 await page.evaluate(()=>__finishOwnerLoad());
 await expect(page.locator('#product-share-modal')).toBeHidden();
 expect(downloaded).toBe(false);
 expect(await page.evaluate(()=>__imageText)).toEqual([]);
});
