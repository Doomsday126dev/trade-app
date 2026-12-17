const {test,expect}=require('@playwright/test');
const {install}=require('./helpers/normal-sync.cjs');
const {addDialog}=require('./helpers/want-editor-application.cjs');
const {installPublicFirebase,assertPublicPrivacy}=require('./helpers/anonymous-reader.cjs');
const {fixture,normalFixture,settled}=require('./helpers/usability-fixture.cjs');

// Keep the original six identities and include the later reviewed additions.
// Cosmog's corrected female-only model supersedes the original provider row.
const cosmog=require('../data/serebii-reviewed-costume-assets.json').records.find(r=>r.names[0]==='Pikachu (Cosmog Spacesuit)');
const records=require('../data/dittobase-reviewed-costume-assets.json').records.map(r=>r.names[0]===cosmog.names[0]?cosmog:r);
const variants=records.flatMap(({no,names,assets,availableGenders})=>{
  const requests=availableGenders?.length===0?['m','f','']:['m','f'];
  return requests.flatMap(gender=>[false,true].map(shiny=>{
    const key=gender==='f'?(shiny?'femaleShiny':'female'):(shiny?'shiny':'default');
    const url=gender&&availableGenders&&!availableGenders.includes(gender)?null:assets[key];
    return {no,name:names[0],gender,shiny,url};
  }));
});
test.use({serviceWorkers:'block'});

test('all reviewed costume variants decode and unsupported gender requests never substitute another model',async({page})=>{
  await fixture(page);
  expect(records.map(r=>r.names[0])).toEqual(expect.arrayContaining([
    'Pikachu (Astronaut)','Pikachu (Cosmog Spacesuit)','Pikachu (Worlds 2026)',
    "Pikachu (Professor Willow's Assistant)",'Pikachu (PokeXciting Turquoise)','Pikachu (PokeXciting Blue)'
  ]));
  expect(variants).toHaveLength(50);
  expect(variants.filter(r=>r.url)).toHaveLength(40);
  expect(new Set(variants.map(r=>r.url).filter(Boolean)).size).toBe(38);
  const report=await page.evaluate(async variants=>Promise.all(variants.map(async ({name,no,gender,shiny})=>{
    const result=costumeSpriteCatalogDomain.resolution({name,gender,shiny}),urls=Array.from(result.urls);
    if(urls.length){
      const img=new Image();img.src=urls[0];await img.decode();
      if(img.naturalWidth<32||img.naturalHeight<32)throw Error('Invalid art '+name);
    }
    return {urls,chain:spriteFallbackChain(no,name,gender,'','',shiny),canvas:exportSpriteFallbackUrls({name,no,gender,shiny})};
  })),variants);
  for(const [i,r] of report.entries()){
    const v=variants[i],urls=v.url?[v.url]:[];
    expect(r,JSON.stringify(v)).toEqual({urls,chain:urls,canvas:urls});
  }
});

test('twelve exact identities save, reopen and retain exact Shiny art with synthetic transport',async({page,context})=>{
  await normalFixture(page);
  for(const r of records){
    await addDialog(page,r.names[0]);
    await page.locator('#combined-shiny').check();
    await page.locator('#combined-save').click();
    await expect(page.locator('#combined-editor-modal')).toBeHidden();
    await settled(page);
  }
  const remote=await page.evaluate(()=>structuredClone(__normal.remote));
  for(const r of records)expect(remote.publicShares.NormalProduct.declarations.some(d=>d.name===r.names[0]&&d.shiny)).toBe(true);
  await page.evaluate(()=>stopAccountSyncRuntime());
  await page.close();
  const next=await context.newPage();
  await install(next,remote);await settled(next);
  const rows=await next.evaluate(()=>productDeclarations().entries);
  for(const r of records){
    const name=r.names[0];
    expect(rows.filter(d=>d.name===name&&d.shiny)).toHaveLength(1);
    await expect(next.locator('.wants-row[data-name='+JSON.stringify(name)+'] img.myrow-sprite')).toHaveAttribute('src',r.assets.shiny);
  }
  await next.evaluate(()=>stopAccountSyncRuntime());
});

test('anonymous share renders the reviewed costume set with ten explicit unavailable requests',async({page})=>{
  const declarations=variants.map(({name,gender,shiny})=>({
    intent:'lf',name,category:'wishlist',p:'H',mod:gender==='f'?'female':gender?'male':'',
    gender,shiny,lucky:false,xxl:false,xxs:false,backgroundId:'',note:''
  }));
  const projection={version:2,username:'PublicTrainer',
    profile:{friendCode:'',bio:'',discord:'',avatarPokemon:'',lastUpdated:1788000000000},
    lists:{wishlist:{},dynamax:{},gmax:{},costumes:{}},publishedListTypes:['wishlist','dynamax','gmax','costumes'],
    updatedAt:1788000000000,declarations,declarationCount:declarations.length};
  await installPublicFirebase(page,{projection,realSprites:true});
  await page.goto('/?view=PublicTrainer&list=wishlist');
  await assertPublicPrivacy(page);
  await expect(page.locator('.share-pcard')).toHaveCount(50);
  await expect(page.locator('.share-pcard .known-unavailable')).toHaveCount(10);
  const srcs=await page.locator('.share-pcard img').evaluateAll(async imgs=>{
    await Promise.all(imgs.map(i=>{i.loading='eager';return i.decode();}));
    return imgs.map(i=>i.getAttribute('src'));
  });
  expect(srcs.sort()).toEqual(variants.map(v=>v.url).filter(Boolean).sort());
});
