const {test,expect}=require('@playwright/test');test.use({serviceWorkers:'block'});const fs=require('node:fs');const {normalFixture}=require('./helpers/usability-fixture.cjs');
const bases=require('../data/base-species-coverage.json').records,regions=require('../data/regional-species-coverage.json').records.filter(r=>r.eligibleForTradeCatalogue!==false);
test('independent base and regional inventories appear once in actual picker with exact normal/Shiny candidates',async({page},info)=>{
 await normalFixture(page);
 const evidence=await page.evaluate(({bases,regions})=>{const items=_specialAllItems();return{count:items.length,rows:[...bases,...regions].map(r=>({name:r.name,no:r.no,matches:items.filter(i=>i.name===r.name).map(i=>({name:i.name,no:i.no})),normal:Array.from(publicSpriteUrls(r.name,'',r.no,false)),shiny:Array.from(publicSpriteUrls(r.name,'',r.no,true)),inline:entrySpriteUrl({no:r.no,name:r.name}),exportNormal:exportSpriteFallbackUrls({no:r.no,name:r.name}),exportShiny:exportSpriteFallbackUrls({no:r.no,name:r.name,shiny:true})}))};},{bases,regions});
 for(const record of [...bases,...regions]){const row=evidence.rows.find(r=>r.name===record.name);expect(row.matches,record.name).toEqual([{name:record.name,no:record.no}]);const id=record.id||record.no;expect(row.normal[0],record.name).toContain('/home/'+id+'.png');expect(row.shiny[0],record.name).toContain('/home/shiny/'+id+'.png');expect(row.exportNormal[0],record.name).toContain('/home/'+id+'.png');expect(row.exportShiny[0],record.name).toContain('/home/shiny/'+id+'.png');if(record.id)expect(row.inline,record.name).toContain('/home/'+id+'.png');}
 fs.writeFileSync(info.outputPath(`${info.project.name}-actual-picker.json`),JSON.stringify(evidence,null,2));
 await page.evaluate(()=>stopAccountSyncRuntime());
});

const forms=[
 {name:'A-Raticate',no:20,model:10092},
 {name:'A-Raichu',no:26,model:10100},
 {name:'A-Rattata',no:19,model:10091}
];
const home='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/';

test('Alolan Raticate keeps the verified default and only accepts real gender preferences',async({page})=>{
 await normalFixture(page);
 await page.locator('#wants-add-name').fill('A-Raticate');
 await page.getByRole('option',{name:'A-Raticate',exact:true}).click();
 await expect(page.locator('#combined-editor-modal')).toBeVisible();
 const select=page.locator('#combined-gender');
 await expect(select).toBeEnabled();
 await expect(select.locator('option')).toHaveCount(3);
 await expect(select).toHaveValue('');
 await select.evaluate(input=>{
  input.add(new Option('Invalid','x'));input.value='x';refreshCombinedGenderOptions();
 });
 await expect(select).toHaveValue('');
 await expect(select.locator('option[value="x"]')).toHaveCount(0);
 for(const shiny of [false,true])for(const gender of ['','m','f']){
  const urls=await page.evaluate(({gender,shiny})=>Array.from(publicSpriteUrls('A-Raticate',gender,20,shiny)),{gender,shiny});
  expect(urls).toEqual([home+(shiny?'shiny/':'')+'10092.png']);
 }
 await page.evaluate(()=>stopAccountSyncRuntime());
});

async function exercisePicker(page,rows,shiny,installArtwork){
 const {install}=require('./helpers/normal-sync.cjs');
 const controls=require('./helpers/current-want-controls.cjs');
 const {settled}=require('./helpers/usability-fixture.cjs');
 const cache=process.env.CATALOG_SPRITE_CACHE||require('node:path').join(require('node:os').tmpdir(),'trade-recent-catalog-sprite-cache');
 if(!process.env.CATALOG_SPRITE_CACHE)require('node:child_process').execFileSync(process.execPath,[require.resolve('../scripts/prepare-recent-catalog-sprite-fixture.cjs')]);
 const imageUrl=model=>home+(shiny?'shiny/':'')+model+'.png';
 const decoded=async (image,expected)=>{
  await expect(image).toHaveAttribute('src',expected);
  await expect.poll(()=>image.evaluate(img=>img.complete&&img.naturalWidth)).toBe(512);
 };
 await normalFixture(page,{installArtwork});
 for(const row of rows){
  for(const color of ['', 'shiny/']){
   const variant=color+row.model+'.png',url=home+variant;
   const file=require('node:path').join(cache,variant.replaceAll('/','-'));
   const proof=require('../data/catalogue-art-checks.json').records.find(record=>record.url===url);
   expect(require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex')).toBe(proof.sha256);
   await page.route(url,route=>route.fulfill({path:file,contentType:'image/png'}));
  }
  await page.locator('#wants-add-name').fill(row.name);
  const pick=page.locator('#wants-add-name-suggestions').getByRole('option',{name:row.name,exact:true});
  await expect(pick).toHaveCount(1);await pick.click();
  await controls.priority(page,'M');
  await page.locator('#combined-shiny').setChecked(shiny);
  await controls.genderDetails(page);
  const select=page.locator('#combined-gender');
  await expect(select).toBeEnabled();
  await select.selectOption(row.gender);
  await decoded(page.locator('#combined-identity-art img'),imageUrl(row.model));
  await page.locator('#combined-save').click();
  await expect(page.locator('#combined-editor-modal')).toBeHidden();await settled(page);
 }
 const saved=await page.evaluate(()=>structuredClone(__normal.remote));
 await page.evaluate(()=>stopAccountSyncRuntime());await install(page,saved);await settled(page);
 for(const row of rows){
  const actual=await page.evaluate(name=>productDeclarations().entries.filter(e=>e.name===name).map(e=>({
   id:spriteCatalogContext(e.no,e.name,e.dn,e.catalogId).catalogId,
   no:e.no,gender:e.gender||'',shiny:!!e.shiny,p:e.p,export:exportSpriteFallbackUrls(e)[0],
   public:publicSpriteUrls(e.name,e.gender,e.no,e.shiny)[0]
  })),row.name);
  const expected=imageUrl(row.model);
  expect(actual,row.name).toEqual([{id:'pokemon:'+row.no+':standard:legacy:'+row.name,no:row.no,gender:row.gender,shiny,p:'M',export:expected,public:expected}]);
  const card=page.locator('.wants-row[data-name="'+row.name+'"]');
  await expect(card).toHaveCount(1);await card.scrollIntoViewIfNeeded();
  await decoded(card.locator('.myrow-sprite-wrap img').first(),expected);
 }
 await page.locator('.wants-list-toolbar button[onclick="openProductShare()"]').click();
 await page.locator('#product-share-format').selectOption('csv');
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#product-share-csv button').click()]);
 const lines=fs.readFileSync(await download.path(),'utf8').split(/\r?\n/);
 const cells=line=>line.slice(1,-1).split('","'),columns=cells(lines[0]);
 for(const row of rows){
  const matching=lines.filter(line=>line.includes(row.name));
  expect(matching,row.name).toHaveLength(1);
  const values=cells(matching[0]);
  expect(Object.fromEntries(columns.map((key,i)=>[key,values[i]]))).toMatchObject({
   no:String(row.no),gender:row.gender,shiny:String(shiny)
  });
 }
 await page.evaluate(()=>stopAccountSyncRuntime());
}

for(const gender of ['m','f'])for(const shiny of [false,true])
test('Alolan exact art and saved preferences survive reload and CSV '+gender+' '+shiny,async({page})=>{
 await exercisePicker(page,forms.map(row=>({...row,gender})),shiny);
});

for(const shiny of [false,true])
test('Greavard still loads the exact model when the preferred provider fails '+shiny,async({page})=>{
 const preferred='https://img.pokemondb.net/sprites/home/normal/greavard.png';
 let failed=0;
 const installFailedProvider=()=>page.route(preferred,route=>{failed++;return route.fulfill({status:503});});
 await exercisePicker(page,[{name:'Greavard',no:971,model:971,gender:''}],shiny,installFailedProvider);
 // The normal preview precedes the user's Shiny choice.
 expect(failed).toBeGreaterThan(0);
});
