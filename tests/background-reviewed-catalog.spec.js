const{test,expect}=require('@playwright/test');
test.use({serviceWorkers:'block'});
const{install}=require('./helpers/want-editor-application.cjs');
test('disabled startup makes no background request; reviewed records resolve against actual app IDs without enabling choices',async({page})=>{
 let loads=0;page.on('request',r=>{if(r.url().includes('/data/background-runtime-catalog.json'))loads++;});
 await install(page,null,{backgroundRollout:false});expect(await page.evaluate(async()=>{await loadReviewedBackgroundCatalogue();return{enabled:BACKGROUND_ROLLOUT.enabled,complete:backgroundExportCatalog.coverageComplete,reads:__editorFixture.reads.filter(p=>p.startsWith('background')).length};})).toEqual({enabled:false,complete:false,reads:0});expect(loads).toBe(0);
 const result=await page.evaluate(async()=>{const response=await fetch('data/background-runtime-catalog.json'),payload=await response.json();backgroundExportCatalog=BackgroundEditorAdapter.readCatalogue(payload,{resolveEntry:accountSyncCatalogEntryForId});return{records:backgroundExportCatalog.records.length,complete:backgroundExportCatalog.coverageComplete,choices:productShareBackgroundChoices({name:'Pikachu',catalogId:'pokemon:25:standard:legacy:Pikachu',category:'wishlist',shiny:false}).length};});
 expect(result.records).toBeGreaterThan(2000);expect(result.complete).toBe(false);expect(result.choices).toBe(0);
});
test('all packaged approved static artwork decodes in the browser without synthetic image substitution',async({page})=>{
 await page.goto('/?reviewed-art-decode');
 const decoded=await page.evaluate(async()=>{const manifest=await(await fetch('data/background-art-manifest.json')).json(),pending=manifest.assets.slice(),results=[];await Promise.all(Array.from({length:4},async()=>{while(pending.length){const a=pending.shift(),img=new Image();try{img.src=a.url;await img.decode();results.push({url:a.url,width:img.naturalWidth,height:img.naturalHeight});}catch{results.push({url:a.url,error:'decode-failed'});}finally{img.src='';}}}));return{expected:manifest.assetCount,results};});
 expect(decoded.results).toHaveLength(decoded.expected);expect(decoded.results.filter(r=>r.error)).toEqual([]);expect(decoded.results.every(r=>r.width>=128&&r.height>=128)).toBe(true);
});
test('verified subset is usable only after explicit rollout while completeness remains false',async({page})=>{
 await install(page,null,{backgroundRollout:false});
 const result=await page.evaluate(async()=>{const response=await fetch('data/background-runtime-catalog.json');backgroundExportCatalog=BackgroundEditorAdapter.readCatalogue(await response.json(),{resolveEntry:accountSyncCatalogEntryForId});const before=backgroundCatalogueReady();BACKGROUND_ROLLOUT.enabled=true;try{const after=backgroundCatalogueReady(),choices=productShareBackgroundChoices({name:'Pikachu',catalogId:'pokemon:25:standard:legacy:Pikachu',category:'wishlist',shiny:false}).length;backgroundExportCatalog={...backgroundExportCatalog,releaseScope:null};return{before,after,choices,complete:backgroundExportCatalog.coverageComplete,missingScope:backgroundCatalogueReady()};}finally{BACKGROUND_ROLLOUT.enabled=true;}});
 expect(result.before).toBe(false);expect(result.after).toBe(true);expect(result.choices).toBeGreaterThan(0);expect(result.complete).toBe(false);expect(result.missingScope).toBe(false);
});

test('Share background choices preserve form eligibility, original row indexes and catalogue order',async({page})=>{
 await install(page,null,{backgroundRollout:false});
 const result=await page.evaluate(async()=>{
  const payload=await(await fetch('data/background-runtime-catalog.json')).json();
  backgroundExportCatalog=BackgroundEditorAdapter.readCatalogue(payload,{resolveEntry:accountSyncCatalogEntryForId});
  const base='pokemon:916:standard:legacy:Oinkologne',exact='pokemon:916:standard:background:female';
  const entries=[
   {name:'Pikachu',category:'wishlist'},
   {name:'Pikachu',category:'wishlist',isBackgroundV2:true},
   {name:'Oinkologne',category:'wishlist',catalogId:base,gender:'m'},
   {name:'Oinkologne',category:'wishlist',catalogId:base,gender:'f'},
   {name:'Oinkologne (Female Form)',category:'wishlist',ref:{catalogId:exact},gender:'f'},
   {name:'Pikachu',category:'wishlist',shiny:true},
   {name:'Unknown',category:'wishlist'}
  ];
  productShareSnapshot=entries;
  const host=document.getElementById('share-background-choices');
  renderProductShareBackgroundChoices();
  const hiddenBefore=host.hidden;
  BACKGROUND_ROLLOUT.enabled=true;
  const expected=entries.flatMap((entry,index)=>{
   const choices=productShareBackgroundChoices(entry);
   return entry.isBackgroundV2||!choices.length?[]:[{index,ids:choices.map(choice=>choice.id)}];
  });
  renderProductShareBackgroundChoices();
  const actual=[...host.querySelectorAll('select')].map(select=>({
   index:Number(select.getAttribute('onchange').match(/\((\d+),/)[1]),
   ids:[...select.options].slice(1).map(option=>option.value)
  }));
  backgroundExportCatalog={...backgroundExportCatalog,releaseScope:null};
  renderProductShareBackgroundChoices();
  return {expected,actual,hiddenBefore,hiddenAfter:host.hidden,cleared:host.innerHTML===''};
 });
 expect(result.expected.length).toBeGreaterThan(0);
 expect(result.actual).toEqual(result.expected);
 expect(result.hiddenBefore&&result.hiddenAfter&&result.cleared).toBe(true);
});

const {addDialog}=require('./helpers/want-editor-application.cjs');
const {enableLocalBackgrounds}=require('./helpers/background-local.cjs');
const dark='sb-go-fest-2025-dark-skies',mega='sb-go-tour-2026-mega';
test('exact saved shiny Dark Skies Dynamax Latias and Latios survive reload and image export',async({page})=>{
 await install(page,null,{backgroundRollout:false});await enableLocalBackgrounds(page);
 for(const [name,bg] of [['Latias',mega],['Latias (Dynamax)',dark],['Latios (Dynamax)',dark]]){
  await addDialog(page,name);await page.locator('#combined-shiny').check();
  await expect(page.locator('.combined-priority-field')).toBeHidden();
  await expect(page.locator('#combined-shiny')).toBeChecked();
  await page.locator('#combined-preferences summary').click();await page.locator('#combined-background').selectOption(bg);
  await page.locator('#combined-save').click();await expect(page.locator('#combined-editor-modal')).toBeHidden();
 }
 const saved=await page.evaluate(()=>({background:__localBackgroundStore,account:__editorFixture.remote,rows:backgroundOwnerRuntime.repository.snapshot().entries}));
 expect(saved.rows.map(e=>[e.backgroundId,e.shiny])).toEqual([[mega,true],[dark,true],[dark,true]]);
 await install(page,saved.account,{backgroundRollout:false});await enableLocalBackgrounds(page,saved.background);
 const result=await page.evaluate(()=>{
  const rows=productDeclarations().entries.filter(e=>e.isBackgroundV2);
  return rows.map(e=>({name:e.name,category:e.category,id:e.catalogId,bg:e.backgroundId,choice:productShareBackgroundChoices(e).find(i=>i.id===e.backgroundId)?.label,shiny:e.shiny}));
 });
 expect(result).toHaveLength(3);
 expect(result[0]).toMatchObject({category:'wishlist',bg:mega,shiny:true,choice:'GO Tour 2026 Mega'});
 for(const e of result.slice(1))expect(e).toMatchObject({category:'dynamax',bg:dark,shiny:true,choice:'GO Fest 2025 Dark Skies'});
 await expect(page.locator('.wants-row').filter({hasText:'GO Fest 2025 Dark Skies'})).toHaveCount(2);
 await expect(page.getByText('Background unavailable',{exact:true})).toHaveCount(0);
 const out=await page.evaluate(async()=>{
  const rows=productDeclarations().entries.filter(e=>e.isBackgroundV2),read=backgroundOwnerRuntime.repository.snapshot();const orig=drawImageContain,calls=[];
  loadCanvasImageWithFallback=async()=>null;
  drawImageContain=function(ctx,img,...args){if(img.src.includes('/assets/backgrounds/'))calls.push(img.src.split('/').at(-1));return orig.call(this,ctx,img,...args);};
  const blob=await renderProductShareImage(rows,'Fixture');
  return {type:blob.type,size:blob.size,calls,rows:read.entries,writes:__localBackgroundTransport.writes.length};
 });
 expect(out).toMatchObject({type:'image/png',rows:saved.rows,writes:0});
 expect(out.size).toBeGreaterThan(0);
 expect(out.calls.filter(x=>x==='4b7d3e7af923db28eac17e304c54b27e9b1a63f96498377824cd5997dc800168.png')).toHaveLength(2);
 expect(out.calls.filter(x=>x==='3886e5b6a16c08772305dc718f37d53296630f917ddf5b070acdc969daefd476.webp')).toHaveLength(1);
});
