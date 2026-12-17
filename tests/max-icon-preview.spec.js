const {test,expect}=require('@playwright/test');
test.use({serviceWorkers:'block'});
const fs=require('node:fs');
const path=require('node:path');
const digest=bytes=>require('node:crypto').createHash('sha256').update(bytes).digest('hex');
const {normalFixture,settled}=require('./helpers/usability-fixture.cjs');const controls=require('./helpers/current-want-controls.cjs');
test('actual list and canvas Max comparison',async({page},info)=>{

 const directory=process.env.CATALOG_SPRITE_CACHE||path.join(require('node:os').tmpdir(),'trade-recent-catalog-sprite-cache');
 if(!process.env.CATALOG_SPRITE_CACHE)require('node:child_process').execFileSync(process.execPath,[require.resolve('../scripts/prepare-recent-catalog-sprite-fixture.cjs')]);
 const cache=new Map(JSON.parse(fs.readFileSync(path.join(directory,'manifest.json'),'utf8')).map(a=>[a.url,a]));
 const pins=new Map(require('../data/catalogue-art-checks.json').records.map(a=>[a.url,a.sha256]));
 const home='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/';
 const fallback='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/25.png';
 pins.set(fallback,'80d30eb1b9f2a05eb4a216d53034e2a0bb16f2619ec43d281f36d601e5819c2c');
 cache.set(fallback,{file:path.join(__dirname,'fixtures','art','pikachu-front.png')});
 pins.set(home+'shiny/female/133.png','0c8718dfe61be9c47dd6ceea72a35fbe46d76d416771c2c3ce9613bc17cffbd0');
 for(const [id,fixture] of [['25','pikachu-normal'],['shiny/female/133','eevee-female-shiny']]){
   cache.set(home+id+'.png',{file:path.join(__dirname,'fixtures','art',fixture+'.png')});
 }
 // Intercept each exact request before startup. A regular or male fallback
 // cannot substitute for a missing female sprite on the card or canvas.
 // Exercise the last-resort sprite even with the higher-resolution HOME
 // retry now available. Restore HOME for the independent export below.
 let rejectHome=true;
 const attempted=[];
 const installArtwork=()=>page.route('https://raw.githubusercontent.com/PokeAPI/**',async route=>{
   const url=route.request().url(),file=cache.get(url)?.file;
   if(rejectHome&&(url===home+'25.png'||url===fallback)){
     attempted.push(url);
     if(url!==fallback)return route.fulfill({status:503});
   }
   if(!file)return route.abort();
   const body=fs.readFileSync(file);
   expect(digest(body),url).toEqual(pins.get(url));
   return route.fulfill({body,contentType:'image/png',headers:{'access-control-allow-origin':'*'}});
 });
 await normalFixture(page,{installArtwork});await page.setViewportSize({width:390,height:844});
 for(const [name,shiny,gender] of [['Deino (Dynamax)',true,'f'],['Sizzlipede (Dynamax)',false,'m'],['Charizard (Gigantamax)',true,'m'],['Cinderace (Gigantamax)',true,'f'],['Eevee',true,'f']]){
 await page.locator('#wants-add-name').fill(name.slice(0,-1));await page.getByRole('option',{name,exact:true}).click();await page.keyboard.press('Escape');await page.locator('.wants-add-form button').filter({hasText:'Options'}).click();await controls.priority(page,'H');if(await page.locator('#combined-shiny').isChecked()!==shiny){await page.locator('#combined-shiny').focus();await page.keyboard.press('Space');}await controls.genderDetails(page);await page.locator('#combined-gender').selectOption(gender);await page.locator('#combined-save').click();await settled(page);
 }
 await page.locator('#wants-add-name').fill('');await page.locator('#wants-add-name').blur();await page.keyboard.press('Escape');
 // One explicit label per Shiny request and no legacy emoji trait.
 await expect(page.locator('.myrow-trait.shiny')).toHaveText(Array(4).fill('Shiny only'));
 await expect(page.locator('.myrow-trait').filter({hasText:'✨'})).toHaveCount(0);
 await expect(page.locator('.sprite-max-symbol')).toHaveCount(4);
 await expect(page.locator('.wants-row').filter({hasText:'Eevee'}).locator('.sr-only')).toContainText('Shiny');

 const offset=await page.locator('.sprite-sizzlipede-home img.myrow-sprite').evaluate(e=>getComputedStyle(e).translate);expect(offset).toMatch(/-14\.7/);
 // Capture the actual running revision. No insertion of sprite HTML or
 // execution of another application's source in the review page.
 await expect(page.locator('.wants-row[data-name="Pikachu"] .myrow-sprite')).toHaveAttribute('src',fallback);
 expect(attempted).toContain(home+'25.png');
 expect(attempted.indexOf(fallback)).toBeGreaterThan(attempted.indexOf(home+'25.png'));
 const sprites=page.locator('.wants-row img.myrow-sprite');
 await expect(sprites).toHaveCount(6);
 for(const img of await sprites.all()){
   expect(await img.evaluate(async i=>{await i.decode();return i.naturalWidth})).toBeGreaterThan(0);
 }
 await expect(page.locator('#toast')).toBeHidden();
 await page.screenshot({path:info.outputPath('list.png'),animations:'disabled'});

 await expect(page.locator('.wants-row').filter({hasText:'Eevee'}).locator('img.myrow-sprite')).toHaveAttribute('src','https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/shiny/female/133.png');
 rejectHome=false;
 const out=await page.evaluate(async()=>{const rows=productDeclarations().entries;const blob=await renderProductShareImage(rows,'Max comparison');return await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.readAsDataURL(blob)})});
 const bytes=Buffer.from(out.split(',')[1],'base64');
 expect(bytes.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');
 fs.writeFileSync(info.outputPath('share.png'),bytes);
 expect(await page.evaluate(()=>exportSpriteFallbackUrls({name:'Cinderace (Gigantamax)',no:815,shiny:true,gender:'f'}) )).toEqual(['assets/sprites/go/reviewed-cinderace-shiny.png']);
 await page.evaluate(()=>stopAccountSyncRuntime());
});
