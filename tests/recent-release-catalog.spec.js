const {install}=require('./helpers/normal-sync.cjs');
const {test,expect}=require('@playwright/test');
test.use({serviceWorkers:'block'});
const fs=require('node:fs');
const {fixture,normalFixture,settled}=require('./helpers/usability-fixture.cjs');
const controls=require('./helpers/current-want-controls.cjs');
const recent=require('../data/recent-release-coverage.json'),costume=require('../data/caterpie-release-coverage.json');const evidence={...recent,records:[...recent.records,...costume.records]};

const hanbok='Pikachu (Orange Hanbok)';
const legendaries=['Uxie (Dynamax)','Mesprit (Dynamax)','Azelf (Dynamax)','Dialga (Dynamax)','Palkia (Dynamax)'];
const formReleases=evidence.records.filter(r=>r.exactHomeArtwork);
const specialOnly=[...legendaries,'Inteleon (Gigantamax)','Duraludon (Gigantamax)'];
const targets=evidence.records.map(r=>r.collection==='dynamax'?r.name+' (Dynamax)':r.name);

test('independent release inventory is selectable and public Max identities are allowlisted',async({page})=>{
 await fixture(page);
 const state=await page.evaluate(()=>({names:_specialAllItems().map(e=>e.name),max:DB.dynamax.map(e=>({name:e.name,base:window.PogoDomain.publicPokemonDex.dynamaxBase(e.name+' (Dynamax)',e.no)}))}));
 for(const name of targets)expect(state.names.filter(n=>n===name)).toHaveLength(1);
 for(const r of evidence.records.filter(r=>r.collection==='dynamax'))expect(state.max.find(e=>e.name===r.name)?.base).toBe(r.name);
 const queries={'dmax deino':'Deino (Dynamax)','d-max deino':'Deino (Dynamax)','dmax sizzlepede':'Sizzlipede (Dynamax)','dmax dialga':'Dialga (Dynamax)','dmax palkia':'Palkia (Dynamax)','dmax espurr':'Espurr (Dynamax)','dmax meowstic':'Meowstic (Dynamax)','Korean pika':hanbok,'Orange Hanbok':hanbok,'Korea':hanbok,'Autumn Picnic':hanbok};
 for(const [query,name]of Object.entries(queries)){await page.locator('#wants-add-name').fill(query);await expect(page.locator('#wants-add-name-suggestions').getByRole('option',{name,exact:true})).toBeVisible();}
});

function formUrl(form,shiny){
 return 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/'+(shiny?'shiny/':'')+form.exactHomeArtwork.id+'.png';
}
async function expectFormArtwork(img,form,shiny){
 await expect(img,form.name).toHaveAttribute('src',formUrl(form,shiny));
 await expect.poll(()=>img.evaluate(image=>image.complete&&image.naturalWidth)).toBe(512);
}

for(const shiny of [false,true])test('released identities add, persist, reload and share with exact costume and Max state '+shiny,async({page},info)=>{
 test.setTimeout(180000);await normalFixture(page);
 // Replay original public PNG bytes, never substitute a generic fixture image.
 const cache=process.env.CATALOG_SPRITE_CACHE||require('node:path').join(require('node:os').tmpdir(),'trade-recent-catalog-sprite-cache');
 if(!process.env.CATALOG_SPRITE_CACHE)require('node:child_process').execFileSync(process.execPath,[require.resolve('../scripts/prepare-recent-catalog-sprite-fixture.cjs')],{stdio:'inherit'});
 const cached=JSON.parse(fs.readFileSync(cache+'/manifest.json','utf8'));const ids=new Set([...evidence.records.filter(r=>r.collection==='dynamax').map(r=>r.no),...formReleases.map(r=>r.exactHomeArtwork.id)]);
 const assets=(cached.records||cached).filter(a=>ids.has(Number(a.url.match(/\/(\d+)\.png$/)?.[1])));
 for(const asset of assets)expect(require('node:crypto').createHash('sha256').update(fs.readFileSync(asset.file)).digest('hex')).toBe(asset.sha256);
 await page.route(/^https:\/\/raw\.githubusercontent\.com\/PokeAPI\/sprites\/master\/sprites\/pokemon\/other\/home\/(?:shiny\/)?(?:female\/)?[0-9]+\.png$/,route=>{const asset=assets.find(a=>a.url===route.request().url());return asset?route.fulfill({path:asset.file,contentType:'image/png'}):route.abort();});
 await page.setViewportSize({width:390,height:844});
 for(const name of targets){
  await page.locator('#wants-add-name').fill(name.slice(0,-1));
  await page.locator('#wants-add-name-suggestions').getByRole('option',{name,exact:true}).click();
  await expect(page.locator('#combined-editor-modal')).toBeVisible();
  const legendary=legendaries.includes(name);
  if(specialOnly.includes(name)){
   await expect(page.locator('.combined-priority-field')).toBeHidden();
   await expect(page.locator('#combined-identity .want-context')).toContainText('Special trades');
  }else{
   // High starts checked. Change it first so this exercises an explicit
   // priority choice, which is retained even when marking the want Shiny.
   await controls.priority(page,'M');await controls.priority(page,'H');
  }
  await page.locator('#combined-shiny').setChecked(shiny);
  const form=formReleases.find(r=>r.name===name);
  if(form)await expectFormArtwork(page.locator('#combined-identity-art img'),form,shiny);
  if(legendary){await controls.genderDetails(page);expect(await page.locator('#combined-gender option').evaluateAll(os=>os.map(o=>o.value))).toEqual(['']);}
  if(['Rhyhorn','Rhydon','Rhyperior','Sneasel','Weavile','Magikarp','Gyarados','Milotic','Combee','Meowstic'].some(base=>name===base+' (Dynamax)')){await controls.genderDetails(page);await page.locator('#combined-gender').selectOption('f');}
  if(name===hanbok){await controls.genderDetails(page);expect(await page.locator('#combined-gender option').evaluateAll(os=>os.map(o=>o.value).sort())).toEqual(['','f']);await page.locator('#combined-gender').selectOption('f');}
  await page.locator('#combined-save').click();await expect(page.locator('#combined-editor-modal')).toBeHidden();await settled(page);
 }
 const saved=await page.evaluate(()=>structuredClone(__normal.remote));await page.evaluate(()=>stopAccountSyncRuntime());await install(page,saved);await settled(page);
 const entries=await page.evaluate(()=>productDeclarations().entries);for(const name of targets){const e=entries.find(e=>e.name===name);expect(e,name).toBeTruthy();expect(!!e.shiny).toBe(shiny);
  expect(e.p,name).toBe(specialOnly.includes(name)?'':'H');
  if(name===hanbok||['Rhyhorn','Rhydon','Rhyperior','Sneasel','Weavile','Magikarp','Gyarados','Milotic','Combee','Meowstic'].some(base=>name===base+' (Dynamax)'))expect(e.gender).toBe('f');}
 for(const form of formReleases){
  const tile=page.locator('.wants-row[data-name='+JSON.stringify(form.name)+']');
  await expect(tile).toHaveCount(1);await tile.scrollIntoViewIfNeeded();
  await expectFormArtwork(tile.locator('.myrow-sprite-wrap img').first(),form,shiny);
 }
 const exportEvidence=await page.evaluate(async names=>{
   const rows=productDeclarations().entries.filter(e=>names.includes(e.name));
   const chains=rows.map(e=>({name:e.name,urls:exportSpriteFallbackUrls(e)}));
   const blob=await renderProductShareImage(rows,'Synthetic catalog QA');
   const image=await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.readAsDataURL(blob)});
   return{chains,image};
 },targets);
 for(const r of evidence.records.filter(r=>r.collection==='dynamax'))expect(exportEvidence.chains.find(e=>e.name===r.name+' (Dynamax)').urls).toEqual(['https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/'+(shiny?'shiny/':'')+([111,112,464,215,461,129,130,350,415,678].includes(r.no)?'female/':'')+r.no+'.png']);
 for(const form of formReleases)
  expect(exportEvidence.chains.find(e=>e.name===form.name).urls[0],form.name).toBe(formUrl(form,shiny));
 fs.writeFileSync(test.info().outputPath()+'/export-'+info.project.name+'-'+shiny+'.png',Buffer.from(exportEvidence.image.split(',')[1],'base64'));
 await page.evaluate(()=>{document.getElementById('app').style.display='none';document.getElementById('share-view').classList.add('active');allData.users[cur].publicDeclarations=__normal.remote.publicShares.NormalProduct.declarations.filter(e=>e.name!=='Pikachu');renderShareView(cur,'wishlist');});

 const image=page.locator('.share-pcard img[title='+JSON.stringify(hanbok)+']');await expect(image).toHaveAttribute('src','assets/sprites/go/serebii-pikachu-orange-hanbok-female'+(shiny?'-shiny':'')+'.png');expect(await image.evaluate(async i=>{i.loading='eager';await Promise.race([i.decode(),new Promise((_,reject)=>setTimeout(()=>reject(Error('Image decode timed out')),8000))]);return i.naturalWidth})).toBe(120);
 await page.screenshot({path:test.info().outputPath()+'/hanbok-'+info.project.name+'-'+shiny+'.png',fullPage:true});
 await page.getByRole('button',{name:`Dynamax (${evidence.records.filter(r=>r.collection==='dynamax').length})`,exact:true}).click();
 const sharedNames=await page.locator('.share-pcard-name').allTextContents();for(const r of evidence.records.filter(r=>r.collection==='dynamax'))expect(sharedNames.filter(n=>n===r.name)).toHaveLength(1);
 for(const r of evidence.records.filter(r=>r.collection==='dynamax')){const im=page.locator('.share-pcard img[title='+JSON.stringify(r.name+' (Dynamax)')+']');await expect(im).toHaveAttribute('src','https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/'+(shiny?'shiny/':'')+([111,112,464,215,461,129,130,350,415,678].includes(r.no)?'female/':'')+r.no+'.png');expect(await im.evaluate(async i=>{i.loading='eager';await Promise.race([i.decode(),new Promise((_,reject)=>setTimeout(()=>reject(Error('Image decode timed out')),8000))]);return i.naturalWidth})).toBeGreaterThan(32);}
 const rendered=await page.evaluate(()=>({cards:document.querySelectorAll('.share-pcard').length,html:[...document.querySelectorAll('.share-pcard')].map(e=>e.innerHTML)}));expect(rendered.cards).toBe(evidence.records.filter(r=>r.collection==='dynamax').length);expect(entries.filter(e=>targets.includes(e.name)&&e.name.endsWith(' (Dynamax)')).every(e=>e.dynamax===true||e.maxType==='dynamax'||e.name.endsWith('(Dynamax)'))).toBe(true);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:test.info().outputPath()+'/shared-'+info.project.name+'-'+shiny+'.png',fullPage:true});await page.evaluate(()=>stopAccountSyncRuntime());
});

for(const shiny of [false,true])test('Espurr-only Max picker, exact art and synthetic save/reload '+shiny,async({page})=>{
 const name='Espurr (Dynamax)';
 const url='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/'+(shiny?'shiny/':'')+'677.png';
 const artDir=process.env.ESPURR_ART_FIXTURE||process.env.CATALOG_SPRITE_CACHE;
 await normalFixture(page);
 if(artDir){
  const file=require('node:path').join(artDir,shiny?(process.env.ESPURR_ART_FIXTURE?'shiny_677.png':'shiny-677.png'):'677.png');
  const proof=require('../data/catalogue-art-checks.json').records.find(x=>x.no===677&&x.shiny===shiny&&x.url===url);
  expect(require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex')).toBe(proof.sha256);
  await page.route(url,route=>route.fulfill({path:file,contentType:'image/png'}));
 }
 await page.locator('#wants-add-name').fill('dmax espurr');
 await page.locator('#wants-add-name-suggestions').getByRole('option',{name,exact:true}).click();
 await expect(page.locator('#combined-editor-modal')).toBeVisible();
 await controls.priority(page,'H');await page.locator('#combined-shiny').setChecked(shiny);
 await page.locator('#combined-save').click();
 await expect(page.locator('#combined-editor-modal')).toBeHidden();await settled(page);
 const saved=await page.evaluate(()=>structuredClone(__normal.remote));
 await page.evaluate(()=>stopAccountSyncRuntime());await install(page,saved);await settled(page);
 const actual=await page.evaluate(async({name,url,hasArt})=>{
  const entry=productDeclarations().entries.find(x=>x.name===name);
  const image=new Image();
  if(hasArt){image.src=url;await image.decode();}
  return {entry,chain:exportSpriteFallbackUrls(entry),decoded:hasArt?image.naturalWidth:null,maxSize:_specialAllItems().filter(x=>x.name===name).length,meowstic:productDeclarations().entries.some(x=>x.name==='Meowstic (Dynamax)')};
 },{name,url,hasArt:!!artDir});
 expect(actual.entry?.name).toBe(name);
 expect(!!actual.entry?.shiny).toBe(shiny);
 expect(actual.chain).toEqual([url]);
 expect(actual.decoded).toBe(artDir?512:null);
 expect(actual.maxSize).toBe(1);expect(actual.meowstic).toBe(false);
 await page.evaluate(()=>stopAccountSyncRuntime());
});

for(const gender of ['m','f'])for(const shiny of [false,true])
test('Dynamax Meowstic stays distinct in the editor, saved card, share route and CSV '+gender+' '+shiny,async({page})=>{
 const name='Meowstic (Dynamax)';
 const expected='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/'+
   (shiny?'shiny/':'')+(gender==='f'?'female/':'')+'678.png';
 await normalFixture(page);
 const cache=process.env.CATALOG_SPRITE_CACHE||require('node:path').join(require('node:os').tmpdir(),'trade-recent-catalog-sprite-cache');
 if(!process.env.CATALOG_SPRITE_CACHE)require('node:child_process').execFileSync(process.execPath,[require.resolve('../scripts/prepare-recent-catalog-sprite-fixture.cjs')]);
 const records=require('../data/catalogue-art-checks.json').records.filter(r=>r.no===678&&r.variant);
 expect(records).toHaveLength(4);
 for(const record of records){
   const file=require('node:path').join(cache,record.variant.replaceAll('/','-'));
   expect(require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex')).toBe(record.sha256);
   await page.route(record.url,route=>route.fulfill({path:file,contentType:'image/png'}));
 }
 const exactImage=async image=>{
   await expect(image).toHaveAttribute('src',expected);
   await expect.poll(()=>image.evaluate(im=>im.complete&&im.naturalWidth)).toBe(512);
 };
 await page.locator('#wants-add-name').fill('dmax meowstic');
 const pick=page.locator('#wants-add-name-suggestions').getByRole('option',{name,exact:true});
 await expect(pick).toHaveCount(1);
 await pick.click();
 await controls.priority(page,'M');
 await page.locator('#combined-shiny').setChecked(shiny);
 await controls.genderDetails(page);
 await page.locator('#combined-gender').selectOption(gender);
 await exactImage(page.locator('#combined-identity-art img'));
 await page.locator('#combined-save').click();
 await expect(page.locator('#combined-editor-modal')).toBeHidden();await settled(page);
 const saved=await page.evaluate(()=>structuredClone(__normal.remote));
 await page.evaluate(()=>stopAccountSyncRuntime());await install(page,saved);await settled(page);
 const actual=await page.evaluate(name=>{
   const all=productDeclarations().entries;
   return all.filter(e=>e.name===name||e.name==='Espurr (Dynamax)').map(e=>({
     name:e.name,gender:e.gender,shiny:!!e.shiny,p:e.p,chain:exportSpriteFallbackUrls(e)
   }));
 },name);
 expect(actual).toEqual([{name,gender,shiny,p:'M',chain:[expected]}]);
 const card=page.locator('.wants-row[data-name="Meowstic (Dynamax)"]');
 await expect(card).toHaveCount(1);
 await card.scrollIntoViewIfNeeded();
 await exactImage(card.locator('.myrow-sprite-wrap img').first());
 await page.locator('.wants-list-toolbar button[onclick="openProductShare()"]').click();
 await page.locator('#product-share-format').selectOption('csv');
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#product-share-csv button').click()]);
 const csv=fs.readFileSync(await download.path(),'utf8');
 const rows=csv.split(/\r?\n/).filter(line=>line.includes('Meowstic'));
 expect(rows).toHaveLength(1);
 const cells=line=>line.slice(1,-1).split('","');
 const columns=cells(csv.split(/\r?\n/)[0]),values=cells(rows[0]);
 expect(Object.fromEntries(columns.map((key,i)=>[key,values[i]]))).toMatchObject({
   category:'dynamax',no:'678',gender,shiny:String(shiny)
 });
 await page.evaluate(()=>stopAccountSyncRuntime());
});
