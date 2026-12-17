'use strict';

const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const path=require('node:path');
const {install,addDialog,seedWantEditor,settled}=require('./helpers/want-editor-application.cjs');
const {enableLocalBackgrounds}=require('./helpers/background-local.cjs');
const {loadIdentities}=require('../scripts/reconcile-catalogue.cjs');
const names=new Map(loadIdentities().all.map(row=>[row.catalogId,row.name]));
const costumes=require('../data/costume-sprite-catalog.json').entries;
// These forms use distinct HOME IDs even though they share a National Dex number.
const formIds=new Map([
 ['Gengar (Gigantamax)',10202],['Rillaboom (Gigantamax)',10209],
 ['Inteleon (Gigantamax)',10211],['A-Ninetales',10104],
 ['Toxtricity (Gigantamax)',10219],['Toxtricity (Amped)',849]
]);
function checkSprite({catalogId,name,shiny},src){
 const costume=costumes.find(c=>c.names.includes(name));
 if(costume){
  expect('assets/'+src).toBe(costume.assets[shiny?'shiny':'default']);
  return;
 }
 const number=formIds.get(name)||Number(catalogId.split(':')[1]);
 const allowed=['/PokeAPI/sprites/master/sprites/pokemon/other/home/'+(shiny?'shiny/':'')+number+'.png'];
 if(!formIds.has(name))allowed.push('/sprites/home/'+(shiny?'shiny/':'normal/')+name.toLowerCase()+'.png');
 expect(allowed).toContain(src);
}
const catalogue=require('../data/background-runtime-catalog.json');
const added=catalogue.records.slice(3749);
const detailed=process.env.APRI_ALL_REVIEW_CHOICES==='1';
const usePublicSprites=process.env.APRI_PUBLIC_SPRITES==='1';
// An explicit pinned run cannot fall back to the network. The existing public
// provider run remains independent so it can still detect route changes.
const fixtureDir=process.env.APRI_CHOICE_SPRITE_CACHE;
if(fixtureDir&&usePublicSprites)throw Error('Choose either public providers or the pinned background cache.');
function pinnedImages(directory){
 const {qualifiedFiles,backgroundSpriteUrls}=require('../scripts/assets/browser-sprites.cjs');
 const {entries,files}=qualifiedFiles(directory,backgroundSpriteUrls());
 return new Map(entries.map(row=>[row.url,files.get(path.basename(row.file))]));
}
const images=fixtureDir?pinnedImages(fixtureDir):null;
const partyHat=r=>r.id.startsWith('sb-team-leader-')&&/^pokemon:[1-9]:/.test(r.catalogId);
const starterSample=r=>partyHat(r)&&(
 r.id==='sb-team-leader-red'&&/^pokemon:[123]:/.test(r.catalogId)||
 r.id==='sb-team-leader-yellow'&&r.catalogId.startsWith('pokemon:4:')||
 r.id==='sb-team-leader-blue'&&r.catalogId.startsWith('pokemon:9:'));
const focus=added.filter(r=>r.catalogId.endsWith(':modern-jacket-2026')||starterSample(r)||
 (images||usePublicSprites)&&(['lc-mlb-tampabayrays2','sb-go-fest-2024-radiance','sb-go-fest-2024-umbra'].includes(r.id)||r.id==='lc-esa-spaceexpo-nl'&&/^pokemon:60[56]:/.test(r.catalogId))||
 r.id==='serebii:festivaloflights'||r.id==='lc-pokecenter-golab'||r.id==='lc-go-fest-2026-chicago'||
 (images||usePublicSprites)&&(r.id==='lc-times-square-2026'||r.id==='lc-gowildarea-2024-fukuoka'&&r.category==='gmax')||
 usePublicSprites&&(r.catalogId.includes('A-Ninetales')||r.catalogId.startsWith('pokemon:94:gmax:')));
const cases=detailed?added:focus;
async function verifySeedArt(page){
 if(!images)return;
 for(const [name,no] of [['Pikachu',25],['Rotom',479],['Psyduck',54]]){
  const art=page.locator('.wants-row[data-name="'+name+'"] img').first();
  await expect(art).toBeAttached();
  const src=await art.evaluate(async img=>{
   img.loading='eager';await img.decode();
   return img.naturalWidth>1?img.currentSrc:'';
  });
  expect(src).toBe('https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/'+no+'.png');
 }
}
const folder=process.env.APRI_CHOICE_EVIDENCE;
const identity=r=>[r.catalogId,r.backgroundId||r.id,r.shiny];
const snapshot=page=>page.evaluate(()=>backgroundOwnerRuntime.repository.snapshot().entries);

test.use({serviceWorkers:'block'});
test.describe.configure({mode:'parallel'});

test('the earlier Valor-only catalogue cannot offer other teams or the Shiny lane',async({page})=>{
 // Reproduce the last reviewed catalogue without these new release receipts.
 await page.route(url=>url.pathname.endsWith('/data/background-runtime-catalog.json'),
  route=>route.fulfill({json:{...catalogue,records:catalogue.records.slice(0,3945)}}));
 await install(page,null,{backgroundRollout:false});
 await enableLocalBackgrounds(page);
 await addDialog(page,'Bulbasaur (Red Party)');
 const teams=page.locator('#combined-background option[value^="sb-team-leader-"]');
 await expect(teams).toHaveCount(1);
 await expect(teams).toHaveAttribute('value','sb-team-leader-red');
 await page.locator('#combined-shiny').check();
 await expect(teams).toHaveCount(0);
 await page.locator('#combined-shiny').uncheck();
 await expect(teams).toHaveCount(1);
 await expect(teams).toHaveAttribute('value','sb-team-leader-red');
 expect(await snapshot(page)).toHaveLength(0);
});

test('choosing a background keeps the loaded sprite while Shiny changes the artwork',async({page})=>{
 await install(page,null,{backgroundRollout:false});
 await enableLocalBackgrounds(page);
 const art=page.locator('#combined-identity-art img');
 const background=page.locator('#combined-background');
 const normal='assets/sprites/go/electivire-spark-bracelet.png';
 const shiny='assets/sprites/go/pogorewind-consolidated-0466-00-00-01-shiny.png';
 const requests=[];
 page.on('request',req=>{
  if(req.url().endsWith('/'+normal)||req.url().endsWith('/'+shiny))requests.push(req.url());
 });
 const loaded=async file=>{
  await expect(art).toHaveAttribute('src',file);
  const image=await art.elementHandle();
  expect(await image.evaluate(async node=>{await node.decode();return node.naturalWidth})).toBeGreaterThan(1);
  return image;
 };
 await addDialog(page,'Electivire Spark motif');
 const first=await loaded(normal);
 // Optical analysis reads the same URL once after load. Count only requests
 // after it settles, so the assertion isolates changes to the background.
 await page.waitForFunction(url=>spriteScaleCache[url]!==undefined,normal);
 const count=requests.length;
 expect(count).toBeGreaterThan(0);
 await background.selectOption('sb-team-leader-yellow');
 await expect(background).toHaveValue('sb-team-leader-yellow');
 expect(await first.evaluate(node=>node.isConnected&&node.complete&&node===document.querySelector('#combined-identity-art img'))).toBe(true);
 expect(requests).toHaveLength(count);
 await page.locator('#combined-shiny').check();
 const second=await loaded(shiny);
 expect(await first.evaluate(node=>node.isConnected)).toBe(false);
 await expect(background).toHaveValue('sb-team-leader-yellow');
 await background.selectOption('');
 expect(await second.evaluate(node=>node.isConnected&&node.complete)).toBe(true);
 await page.locator('#combined-shiny').uncheck();
 await loaded(normal);
 expect(await second.evaluate(node=>node.isConnected)).toBe(false);
 expect(await snapshot(page)).toHaveLength(0);
});

for(let start=0;start<cases.length;start+=16){
 const batch=cases.slice(start,start+16);
 test('exact background choices through My List, reload and image export '+(start+1)+'–'+(start+batch.length),async({page},info)=>{
  test.setTimeout(180000);
  await install(page,null,{backgroundRollout:false,spriteFixtures:images});
  if(!images&&(detailed||usePublicSprites)) await page.route(url=>url.protocol==='https:'&&(
    (url.hostname==='img.pokemondb.net'&&url.pathname.startsWith('/sprites/'))||
    (url.hostname==='raw.githubusercontent.com'&&url.pathname.startsWith('/PokeAPI/sprites/'))||
    (url.hostname==='images.weserv.nl'&&/^(?:raw\.githubusercontent\.com\/PokeAPI\/sprites\/|img\.pokemondb\.net\/sprites\/)/.test(url.searchParams.get('url')))
   ),route=>route.request().resourceType()==='image'&&route.request().method()==='GET'?route.continue():route.abort());
  await enableLocalBackgrounds(page);
  await verifySeedArt(page);
  const result=[];
  const capture=async name=>{
   if(folder){
    fs.mkdirSync(folder,{recursive:true});
    await page.screenshot({path:path.join(folder,info.project.name+'-'+name+'.png')});
   }
  };
  for(const r of batch)await test.step(names.get(r.catalogId)+' / '+r.label+(r.shiny?' Shiny':''),async()=>{
   const name=names.get(r.catalogId);
   expect(name).toBeTruthy();
   await addDialog(page,name);
   await page.locator('#combined-shiny').setChecked(r.shiny);
   const art=page.locator('#combined-identity-art img').first();
   await expect(art).toBeVisible();
   const sprite=await art.evaluate(async img=>{await img.decode();return new URL(img.currentSrc).pathname.split('/assets/').pop()});
   checkSprite({...r,name},sprite);
   if(r.catalogId.endsWith(':modern-jacket-2026'))
    expect(sprite).toBe('sprites/go/dittobase-68-machamp-modern-jacket'+(r.shiny?'-shiny':'')+'.png');
   await expect(page.locator('#combined-preferences')).not.toHaveAttribute('open','');
   const field=page.locator('#combined-background');
   await expect(field).toBeVisible();
   await expect(field.locator('option[value="'+r.id+'"]')).toHaveText(r.label);
   await field.selectOption(r.id);
   await expect(field).toHaveValue(r.id);
   const preview=await page.locator('#combined-identity-art').evaluate(async node=>{
    const match=/^url\(["']?([^"')]+)["']?\)$/.exec(getComputedStyle(node).backgroundImage);
    if(!match)return null;
    const image=new Image();image.src=match[1];await image.decode();
    return {file:new URL(image.currentSrc).pathname.split('/assets/').pop(),local:new URL(image.currentSrc).origin===location.origin};
   });
   expect(preview).toEqual({file:r.url.slice('assets/'.length),local:true});
   checkSprite({...r,name},await art.evaluate(async img=>{await img.decode();return new URL(img.currentSrc).pathname.split('/assets/').pop()}));
   await expect(page.locator('.combined-priority-field')).toBeHidden();
   if(r.catalogId.endsWith(':modern-jacket-2026')&&r.id.includes('sendai')&&r.shiny){
    await expect(field.locator('option[value="lc-city-safari-2023-mexico-city"]')).toHaveCount(0);
    await capture('jacket');
   }
   if(r.id==='lc-pokecenter-golab'){
    expect(r.catalogId).toBe('pokemon:25:costume:PIKACHU_ANNIVERSARY_2026');
    expect(r.shiny).toBe(true);
    expect(sprite).toBe('sprites/go/dittobase-25-pikachu-anniversary-2026-shiny.png');
    await capture('lab');
   }
   if(r.id==='lc-gowildarea-2024-fukuoka'&&r.category==='gmax'){
    expect(r.catalogId).toBe('pokemon:849:gmax:legacy:Toxtricity%20(Gigantamax)');
    expect(r.shiny).toBe(true);
    expect(sprite).toBe('/PokeAPI/sprites/master/sprites/pokemon/other/home/shiny/10219.png');
    await capture('fukuoka');
   }
   if(r.id==='lc-times-square-2026'){
    expect(r.catalogId).toBe('pokemon:150:standard:legacy:Mewtwo');
    expect(r.shiny).toBe(true);
    await expect(field.locator('option[value="sb-gofest2026-mewtwo"]')).toHaveCount(1);
    await capture('times-square');
   }
   if(r.id==='lc-go-fest-2026-chicago'){
    expect(['Elekid (Spark)','Electabuzz Spark motif','Electivire Spark motif']).toContain(name);
    await expect(field.locator('option[value="sb-team-leader-yellow"]')).toHaveCount(1);
    if(name==='Elekid (Spark)'&&r.shiny){
     expect(sprite).toBe('sprites/go/pogorewind-consolidated-0239-00-00-01-shiny.png');
     await capture('chicago');
    }
   }
   if(partyHat(r)){
    expect(name).toMatch(/\(Red Party\)|Party Hat$/);
    const options=await field.locator('option[value^="sb-team-leader-"]').evaluateAll(nodes=>nodes.map(n=>n.value));
    expect(options.sort()).toEqual(['sb-team-leader-blue','sb-team-leader-red','sb-team-leader-yellow']);
    if(name==='Bulbasaur (Red Party)'&&r.id==='sb-team-leader-red'){
     expect(sprite).toBe('sprites/go/'+(r.shiny?'serebii-starter-001-partyhat-shiny':'bulbasaur-red-party-hat')+'.png');
     await capture(r.shiny?'valor-shiny':'valor');
    }
   }
   if(['sb-go-fest-2024-radiance','sb-go-fest-2024-umbra'].includes(r.id)){
    const moon=r.id.endsWith('umbra');
    expect(name).toBe(moon?'Lunala':'Solgaleo');
    expect(r.shiny).toBe(true);
    await expect(field.locator('option[value^="lc-go-fest-2024-"],option[value="sb-gofest2026-global"]')).toHaveCount(0);
    await capture(moon?'umbra':'radiance');
   }
   if(r.id==='lc-mlb-tampabayrays2'){
    expect(['Pikachu','Raichu']).toContain(name);
    expect(r.shiny).toBe(true);
    if(name==='Pikachu')await capture('rays');
   }
   if(r.id==='lc-esa-spaceexpo-nl'&&name==='Beheeyem'&&r.shiny){
    expect(sprite).toBe('/PokeAPI/sprites/master/sprites/pokemon/other/home/shiny/606.png');
    await capture('space');
   }
   if(r.id==='serebii:festivaloflights'&&name.includes('Saree')&&r.shiny){
    await expect(field.locator('option[value="sb-festivalofcolors-2026"]')).toHaveCount(1);
    await capture('lights');
   }
   await page.locator('#combined-save').click();
   await expect(page.locator('#combined-editor-modal')).toBeHidden();
   const rows=await snapshot(page);
   expect(identity(rows.at(-1))).toEqual(identity(r));
   result.push({catalogId:r.catalogId,shiny:r.shiny,id:r.id,name,sprite,background:r.url});
  });
  const saved=await page.evaluate(()=>({bg:__localBackgroundStore,account:__editorFixture.remote,rows:backgroundOwnerRuntime.repository.snapshot().entries}));
  expect(saved.rows.map(identity)).toEqual(batch.map(identity));
  // A true document reload with the same synthetic service data. The
  // production repository reconstructs every record from that boundary.
  await page.reload();
  await page.waitForFunction(()=>typeof window.__pogoEnsureFullApp==='function');
  await page.evaluate(()=>window.__pogoEnsureFullApp('want-editor-local'));
  await page.waitForFunction(()=>typeof ensureAccountSyncRuntime==='function'&&window.__pogoStartup?.firebaseStartupSettledAt!=null);
  await page.evaluate(()=>{BACKGROUND_ROLLOUT.enabled=false});
  expect((await page.evaluate(seedWantEditor,saved.account)).ok).toBe(true);
  await settled(page);
  await enableLocalBackgrounds(page,saved.bg);
  await verifySeedArt(page);
  expect(await snapshot(page)).toEqual(saved.rows);
  await expect(page.locator('#combined-list')).not.toContainText('Background unavailable');
  if(!start)await capture('saved');
  const [transfer]=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>exportBackgroundRequests())]);
  expect(JSON.parse(fs.readFileSync(await transfer.path(),'utf8')).backgroundRequests).toEqual(saved.rows);
  await page.evaluate(()=>{
   const original=drawImageContain;
   window.__reviewDraws=[];
   drawImageContain=function(ctx,img,...args){
    if(img?.src)window.__reviewDraws.push({url:img.src,w:img.naturalWidth,h:img.naturalHeight});
    return original.call(this,ctx,img,...args);
   };
  });
  await page.locator('#tab-mylist button[onclick="openProductShare()"]').click();
  await page.locator('#product-share-format').selectOption('image');
  const {bytes,delivery}=await require('./helpers/capture-image-export.cjs').captureImageExport(
   page,page.locator('#product-share-image').getByRole('button',{name:'Export as image'}));
  expect(bytes.subarray(1,4).toString()).toBe('PNG');
  const drawn=await page.evaluate(()=>__reviewDraws);
  const backgrounds=drawn.filter(r=>r.url.includes('/assets/backgrounds/'));
  expect(backgrounds.map(r=>r.url.split('/').at(-1))).toEqual(batch.map(r=>r.url.split('/').at(-1)));
  for(const [idx,b] of backgrounds.entries()){
   const sprite=drawn[drawn.indexOf(b)+1];
   expect(sprite).toBeTruthy();
   expect(Math.min(b.w,b.h,sprite.w,sprite.h)).toBeGreaterThan(1);
   checkSprite(result[idx],new URL(sprite.url).pathname.split('/assets/').pop());
  }
  expect(await snapshot(page)).toEqual(saved.rows);
  expect(await page.evaluate(()=>__localBackgroundTransport.writes)).toHaveLength(0);
  if(folder){
   fs.mkdirSync(folder,{recursive:true});
   const out=path.join(folder,info.project.name+'-'+start);
   fs.writeFileSync(out+'.png',bytes);
   fs.writeFileSync(out+'.json',JSON.stringify({result,drawn,delivery},null,2));
  }
 });
}
