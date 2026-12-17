const {install}=require('./helpers/normal-sync.cjs');
const {test,expect}=require('@playwright/test');const {normalFixture,settled}=require('./helpers/usability-fixture.cjs');
test.use({serviceWorkers:'block'});
const variant=require('../data/reviewed-variant-art-assets.json').records;
const explicitNames=['Pikachu (Detective Hat 2019)','Pikachu (Detective 2023)','Urshifu (Single Strike Style) (Gigantamax)','Urshifu (Rapid Strike Style) (Gigantamax)','Gimmighoul (Roaming Form)'];
for(const shiny of [false,true])test('new exact variants select, persist and render matching picker/list/public/export artwork '+shiny,async({page})=>{
 await normalFixture(page);const names=[...variant.map(r=>r.name),...explicitNames];const requests=names.map(name=>({name,p:'H',shiny,gender:variant.find(r=>r.name===name)?.artAllowedGenders[0]||''}));expect(await page.evaluate(rows=>addManagedIntentEntries('lf',rows),requests)).toBe(true);await settled(page);
 const result=await page.evaluate(async({names,shiny})=>{const entries=productDeclarations().entries.filter(e=>names.includes(e.name));return Promise.all(entries.map(async e=>{const publicUrls=Array.from(publicSpriteUrls(e.name,e.gender,e.no,shiny)),image=new Image;image.src=publicUrls[0];await image.decode();const html=spriteImg(e.no,44,'',e.name,e.gender,e.name,{shiny}),doc=new DOMParser().parseFromString(html,'text/html');return{name:e.name,gender:e.gender,shiny:e.shiny,inline:entrySpriteUrl(e),list:doc.querySelector('img')?.getAttribute('src'),public:publicUrls,export:exportSpriteFallbackUrls(e),width:image.naturalWidth,status:window.PogoDomain.publicPokemonDex.variantStatus(e.name)};}));},{names,shiny});
 expect(result).toHaveLength(names.length);for(const r of result){expect(r.shiny).toBe(shiny);expect(r.public).toHaveLength(1);expect(r.inline).toBe(r.public[0]);expect(r.list).toBe(r.public[0]);expect(r.export).toHaveLength(1);expect(r.export[0]).toContain(r.public[0]);expect(r.width).toBeGreaterThan(32);if(shiny&&['Pikachu (Clone)','Pikachu (Ph_D)','Mewtwo (Armored)','Pikachu (Detective Hat 2019)'].includes(r.name))expect(r.status.shiny).toBe('unverified');}
 const saved=await page.evaluate(()=>structuredClone(__normal.remote));await install(page,saved);await settled(page);expect(await page.evaluate(names=>productDeclarations().entries.filter(e=>names.includes(e.name)).length,names)).toBe(names.length);await page.evaluate(()=>stopAccountSyncRuntime());
});
test('explicit years and styles coexist without reinterpreting saved ambiguous generic identities',async({page})=>{
 await normalFixture(page);const results=await page.evaluate(names=>({pool:_specialAllItems().filter(e=>names.includes(e.name)).map(e=>({name:e.name,id:e.catalogId})),generic:['Pikachu (Detective)','Urshifu (Gigantamax)'].map(name=>({name,shiny:Array.from(publicSpriteUrls(name,'',name.startsWith('Pikachu')?25:892,true))}))}),explicitNames);expect(results.pool).toHaveLength(5);expect(new Set(results.pool.map(r=>r.id)).size).toBe(5);for(const r of results.generic)expect(r.shiny).toEqual([]);await page.evaluate(()=>stopAccountSyncRuntime());
});

test('eleven nonnumeric legacy form filenames never precede their verified exact sources',async({page})=>{
 await normalFixture(page);const rows=require('../data/catalogue-variant-route-review.json').otherForms;const actual=await page.evaluate(rows=>rows.map(r=>{const e={no:r.no,name:r.name};return{name:r.name,inline:entrySpriteUrl(e),public:Array.from(publicSpriteUrls(r.name,'',r.no)),export:exportSpriteFallbackUrls(e),list:new DOMParser().parseFromString(spriteImg(r.no,44,'',r.name),'text/html').querySelector('img')?.getAttribute('src')};}),rows);
 for(const r of rows){const got=actual.find(x=>x.name===r.name);expect(got.inline).toBe(r.normal);expect(got.list).toBe(r.normal);expect(got.public[0]).toBe(r.normal);expect(got.export[0]).toContain(encodeURIComponent(r.normal.replace(/^https?:\/\//,'')));expect(got.export.some(u=>/other\/home\/(?:412-|421-|422-|585-|669-)/.test(u))).toBe(false);}
 await page.evaluate(()=>stopAccountSyncRuntime());
});

test('every reviewed normal preferred/list route matches its qualified identity source',async({page})=>{
 // These regional preferences moved from the small front sprite to its
 // previously inspected HOME partner. Check the old and new IDs and digest.
 const partners=new Map([['A-Rattata',10091],['A-Raichu',10100],['H-Sliggoo',10241]]);
 const art=require('../data/catalogue-art-checks.json').records;
 const rows=require('../data/catalogue-normal-preferred-review.json').rows
  .filter(r=>r.state!=='owner-attention-required')
  .map(r=>{
   const id=partners.get(r.name);
   if(id){
    const prefix='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';
    expect(r.url).toBe(prefix+id+'.png');
    expect(r.partnerURL).toBe(prefix+'other/home/'+id+'.png');
    expect(art.find(row=>row.url===r.partnerURL)).toMatchObject({no:id,decoded:true,shiny:false,sha256:r.partnerSha256});
   }
   const partner=id||r.state==='shared-front-art-replaced-by-exact-HOME'||r.no===710&&r.name==='Pumpkaboo - Average';
   return {name:r.name,no:r.no,catalogId:r.catalogId,url:partner?r.partnerURL:r.url};
  });
 expect(rows.filter(row=>partners.has(row.name))).toHaveLength(3);
 await normalFixture(page);
 const actual=await page.evaluate(rows=>rows.map(r=>({
  name:r.name,preferred:entrySpriteUrl(r),
  list:new DOMParser().parseFromString(spriteImg(r.no,32,'',r.name,'',r.name),'text/html').querySelector('img')?.getAttribute('src')
 })),rows);
 expect(actual).toHaveLength(983);
 for(let i=0;i<rows.length;i++){
  expect(actual[i].preferred,rows[i].name).toBe(rows[i].url);
  expect(actual[i].list,rows[i].name).toBe(rows[i].url);
 }
 await page.evaluate(()=>stopAccountSyncRuntime());
});

for(const shiny of [false,true])test('generic Spinda keeps its want and saved identity while unqualified spot artwork is withheld '+shiny,async({page})=>{
 await normalFixture(page);expect(await page.evaluate(()=>_specialAllItems().some(e=>e.name==='Spinda'))).toBe(true);expect(await page.evaluate(shiny=>addManagedIntentEntries('lf',[{name:'Spinda',p:'H',shiny}]),shiny)).toBe(true);await settled(page);const rows=await page.evaluate(()=>productDeclarations().entries.filter(e=>e.name==='Spinda').map(e=>({id:e.catalogId,shiny:e.shiny,preferred:entrySpriteUrl(e),public:Array.from(publicSpriteUrls(e.name,e.gender,e.no,e.shiny)),export:exportSpriteFallbackUrls(e),html:spriteImg(e.no,32,'',e.name,e.gender,e.name,{shiny:e.shiny})})));expect(rows).toHaveLength(1);expect(rows[0].id).toContain('pokemon:327:');expect(rows[0].shiny).toBe(shiny);expect(rows[0].preferred).toBeNull();expect(rows[0].public).toEqual([]);expect(rows[0].export).toEqual([]);expect(rows[0].html).not.toContain('<img');await page.evaluate(()=>stopAccountSyncRuntime());
});

test('saved gender conflicts show no substitute artwork, survive a priority edit and allow an explicit correction',async({page},info)=>{
 const {priority}=require('./helpers/current-want-controls.cjs');
 await normalFixture(page);
 const entries=[{name:'Mewtwo (Armored)',gender:'m',p:'H'},{name:'Minior (Green Core)',gender:'f',p:'M'}];
 const rows=()=>page.evaluate(names=>productDeclarations().entries.filter(e=>names.includes(e.name))
   .map(({name,gender,p})=>({name,gender:gender||'',p})).sort((a,b)=>a.name.localeCompare(b.name)),entries.map(e=>e.name));
 const card=i=>page.locator('.wants-row[data-name="'+entries[i].name+'"]');
 const edit=async i=>{
   await card(i).locator('.wants-name').click();
   await expect(page.locator('#combined-gender')).toHaveValue(entries[i].gender);
   await expect(page.locator('#combined-gender-hint')).toBeVisible();
   await expect(page.locator('.want-context')).toContainText('Saved gender');
 };
 const save=async()=>{
   await page.locator('#combined-save').click();
   await expect(page.locator('#combined-editor-modal')).toBeHidden();
   await settled(page);
   const saved=await page.evaluate(()=>structuredClone(__normal.remote));
   await install(page,saved);
   await settled(page);
 };
 expect(await page.evaluate(entries=>addManagedIntentEntries('lf',entries),entries)).toBe(true);
 await settled(page);
 expect(await rows()).toEqual(entries);
 await edit(0);
 await page.screenshot({path:info.outputPath('saved-gender.png')});
 await expect(page.locator('.combined-identity-sprite')).toHaveClass(/pc-sprite-placeholder/);
 // The preview is decorative. The field itself must announce the conflict.
 await expect(page.locator('.combined-identity-sprite')).toHaveAttribute('title',/saved gender/i);
 await expect(page.locator('#combined-gender')).toHaveAccessibleDescription(/saved gender.*unchanged/i);
 await expect(page.locator('#combined-gender-hint')).toContainText('unchanged');
 await page.locator('#combined-note').fill('Keep the original form');
 await save();
 expect(await rows()).toEqual(entries);
 await edit(1);
 await priority(page,'L');
 await save();
 entries[1].p='L';
 expect(await rows()).toEqual(entries);
 for(const i of [0,1])await expect(card(i).locator('.pc-sprite-placeholder')).toHaveAccessibleName(/saved gender/i);
 const conflicts=await page.evaluate(items=>items.flatMap(({name})=>['m','f'].flatMap(gender=>[false,true].map(shiny=>{
   const e={...productDeclarations().entries.find(e=>e.name===name),gender,shiny};
   return [entrySpriteUrl(e)||null,spriteFallbackChain(e.no,name,gender,'',e.catalogId,shiny),publicSpriteUrls(name,gender,e.no,shiny),exportSpriteFallbackUrls(e)];
 }))),entries);
 expect(conflicts).toEqual(Array.from({length:8},()=>[null,[],[],[]]));
 await edit(0);
 await expect(page.locator('#combined-note')).toHaveValue('Keep the original form');
 await page.locator('#combined-gender').selectOption('');
 await expect(page.locator('.want-context')).not.toContainText('Saved gender');
 await expect(page.locator('#combined-gender-hint')).toBeHidden();
 const exact=variant.find(v=>v.name===entries[0].name).originalRecord.assets.default;
 await expect(page.locator('.combined-identity-sprite')).toHaveAttribute('src',exact);
 await save();
 entries[0].gender='';
 expect(await rows()).toEqual(entries);
 await expect(card(0).locator('img')).toHaveAttribute('src',exact);
 await expect(card(1).locator('.pc-sprite-placeholder')).toHaveAccessibleName(/saved gender/i);
 await page.evaluate(()=>stopAccountSyncRuntime());
});
