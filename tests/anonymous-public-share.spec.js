const {test,expect}=require('@playwright/test');
const path=require('node:path');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');

const {publicProjection,installPublicFirebase,assertPublicPrivacy}=require('./helpers/anonymous-reader.cjs');

// Literal policy oracles must retain the requirements in each fixture. Deriving
// an expected query from only {no} incorrectly treats special wants as ordinary.
const PUBLIC_POLICY_QUERIES=Object.freeze({
  en:{ordinaryPikachu:'!4*&!traded&!shiny&CP-2500&!shadow&!purified&!background&25',specialPikachu:'!4*&!traded&CP-2500&!shadow&!purified&!background&25',specialEevee:'!4*&!traded&!shiny&CP-2500&!shadow&!purified&!background&133'},
  ja:{ordinaryPikachu:'!4*&!こうかん&!色違い&cp-2500&!しゃどう&!らいと&!はいけい&25',specialPikachu:'!4*&!こうかん&cp-2500&!しゃどう&!らいと&!はいけい&25',specialEevee:'!4*&!こうかん&!色違い&cp-2500&!しゃどう&!らいと&!はいけい&133'},
  es:{ordinaryPikachu:'!4*&!intercambiados&!variocolor&PC-2500&!oscuro&!purificado&!fondo&25',specialPikachu:'!4*&!intercambiados&PC-2500&!oscuro&!purificado&!fondo&25',specialEevee:'!4*&!intercambiados&!variocolor&PC-2500&!oscuro&!purificado&!fondo&133'},
  de:{ordinaryPikachu:'!4*&!getauscht&!Schillernd&WP-2500&!Crypto&!Erlöst&!hintergrund&25',specialPikachu:'!4*&!getauscht&WP-2500&!Crypto&!Erlöst&!hintergrund&25',specialEevee:'!4*&!getauscht&!Schillernd&WP-2500&!Crypto&!Erlöst&!hintergrund&133'}
});

function representativePublicProjection(){
  const declaration=(name,p='',extra={})=>({intent:'lf',name,category:'wishlist',p,mod:'',gender:'',backgroundId:'',note:'',lucky:false,shiny:false,xxl:false,xxs:false,...extra});
  const declarations=[
    declaration('Pikachu','H',{gender:'f',shiny:true,note:'Female shiny wanted'}),
    declaration('Sinistea','M',{mod:'Antique'}),declaration('Bulbasaur','L'),
    declaration('Pikachu','',{lucky:true}),declaration('Snorlax','',{xxl:true}),
    declaration('Joltik','',{xxs:true}),declaration('Gengar','',{shiny:true}),
    declaration('Ralts','',{lucky:true,shiny:true}),declaration('Psyduck','',{note:'Legacy request'})
  ];
  return{...publicProjection,version:2,declarations,declarationCount:declarations.length};
}

test.describe('anonymous public share bootstrap',()=>{

test('compatibility-only updates refresh a V2 list once and duplicate deliveries preserve the cards',async({page})=>{
  const projection=representativePublicProjection();
  await installPublicFirebase(page,{projection,live:true});
  await page.goto('./?view=PublicTrainer&list=wishlist');
  const cards=page.locator('#share-list-out .share-pcard');
  await expect(cards).toHaveCount(projection.declarations.length);
  const changed={...projection,lists:{...projection.lists,wishlist:{...projection.lists.wishlist,Charmander:'L'}}};
  const sameCard=await page.evaluate(async value=>{
    const card=()=>document.querySelector('#share-list-out .share-pcard');
    const deliver=async()=>{
      __livePublicData({exists:()=>true,val:()=>value});
      await Promise.resolve();
    };
    const before=card();
    await deliver();
    const after=card();
    await deliver();
    return [before===after,after===card()];
  },changed);
  expect(sameCard).toEqual([false,true]);
  await expect(cards).toHaveCount(projection.declarations.length);
  await expect(page.locator('#share-list-out')).not.toContainText('Charmander');
});

test('public scripts download ahead of a failed prerequisite and execute in order on retry',async({page})=>{
  await installPublicFirebase(page);
  let release,unavailable=true;
  const blocked=new Promise(resolve=>{release=resolve;});
  await page.route('**/pokemonNames/variants.js*',async route=>{
    if(!unavailable)return route.continue();
    await blocked;
    await route.abort('connectionreset');
  });
  const requested=page.waitForRequest('**/app/publicShareApp.js*');
  await page.goto('./?view=PublicTrainer&list=wishlist',{waitUntil:'domcontentloaded'});
  try{
    await requested;
    expect(await page.evaluate(()=>typeof window.__pogoStartPublicShare)).toBe('undefined');
  }finally{release();}
  await expect(page.locator('#share-list-out')).toContainText('The shared list could not be loaded');
  expect(await page.evaluate(()=>[typeof window.__pogoStartPublicShare,window.__publicShareReads])).toEqual(['undefined',undefined]);
  unavailable=false;
  await page.evaluate(()=>window.__pogoEnsurePublicShareApp());
  await expect(page.locator('#share-list-out .share-pcard')).toHaveCount(2);
  await assertPublicPrivacy(page);
});

test('a shared link opens only a compact language picker, including after translation',async({page})=>{
  await installPublicFirebase(page,{projection:publicProjection});
  await page.goto('./?view=PublicTrainer&list=wishlist');
  const opener=page.locator('#share-language-trigger');
  await expect(page.locator('#share-view .share-pcard').first()).toBeVisible();
  await opener.click();
  const chooser=page.locator('#settings-language'),panel=page.locator('#settings-modal');
  await expect(chooser).toBeFocused();
  await expect(panel.locator('.settings-account-only:visible')).toHaveCount(0);
  await expect(panel.locator('button:visible')).toHaveCount(1);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  for(const [width,height,locale] of [[1440,900,'de'],[320,640,'ja'],[390,844,'es'],[768,1024,'en']]){
    await page.setViewportSize({width,height});
    await chooser.selectOption(locale);
    await expect(page.locator('html')).toHaveAttribute('lang',locale);
    await expect(panel.locator('h2:visible')).toHaveCount(1);
    await expect(panel.locator('#settings-title')).toHaveText(await panel.locator('#settings-language-heading').textContent());
    await expect(panel.locator('.settings-account-only:visible')).toHaveCount(0);
    await expect(chooser).toBeFocused();
    await expect(chooser).toBeInViewport({ratio:1});
    const bounds=await panel.locator('.settings-modal').boundingBox();
    expect(bounds.width).toBeLessThanOrEqual(Math.min(width,580));
    expect(bounds.height).toBeLessThan(height*.8);
    await page.keyboard.press('Tab');await expect(panel.locator('.settings-modal-close')).toBeFocused();
    await page.keyboard.press('Tab');await expect(chooser).toBeFocused();
  }
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  expect(errors).toEqual([]);
});

  test('reviewed Max and Rockruff shared art works without private catalog data and never guesses a Gmax style',async({page})=>{
    const names=['Charmander (Dynamax)','Toxtricity (Amped) (Dynamax)','Toxtricity (Low Key) (Dynamax)','Urshifu (Single Strike) (Dynamax)','Urshifu (Rapid Strike) (Dynamax)','Rockruff (Dusk)','Urshifu (Gigantamax)'];
    const declarations=names.map(name=>({intent:'lf',name,category:name.includes('Gigantamax')?'gmax':name.includes('Dynamax')?'dynamax':'wishlist',p:'H',mod:'',gender:'',backgroundId:'',note:'',lucky:false,shiny:false,xxl:false,xxs:false}));
    await installPublicFirebase(page,{projection:{...publicProjection,version:2,declarations,declarationCount:7},realSprites:true});
    await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.__maxSearch=value;}}}));
    await page.goto('./?view=PublicTrainer&list=wishlist');
    const cards=page.locator('#share-list-out .share-pcard');
    await expect(cards).toHaveCount(1);
    expect(await page.evaluate(()=>typeof POGO_TRADE_DB)).toBe('undefined');
    const expected={
      'Charmander (Dynamax)':'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/4.png',
      'Toxtricity (Amped) (Dynamax)':'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/849.png',
      'Toxtricity (Low Key) (Dynamax)':'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/10184.png',
      'Urshifu (Single Strike) (Dynamax)':'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/892.png',
      'Urshifu (Rapid Strike) (Dynamax)':'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/10191.png',
      'Rockruff (Dusk)':'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/10151.png',
      'Urshifu (Gigantamax)':null
    };
    const seen=[];
    for(const [category,count,query] of [
      ['wishlist',1,'!4*&!traded&!shiny&CP-2500&!shadow&!purified&!background&744'],
      ['dynamax',5,'!4*&!traded&!shiny&CP-2500&!shadow&!purified&!background&4,849'],
      ['gmax',1,'!4*&!traded&!shiny&CP-2500&!shadow&!purified&!background&892']
    ]){
      await page.locator(`[data-list-type="${category}"]`).click();
      await expect(cards).toHaveCount(count);
      await cards.locator('img.public-share-pokemon-sprite').evaluateAll(images=>images.forEach(image=>{image.loading='eager';}));
      const imageCount=category==='gmax'?0:count;
      await expect.poll(()=>cards.locator('img.public-share-pokemon-sprite').evaluateAll(images=>images.filter(image=>image.complete&&image.naturalWidth>1).length),{timeout:30000}).toBe(imageCount);
      for(const row of await cards.evaluateAll(nodes=>nodes.map(node=>({name:node.querySelector('.share-pcard-name').textContent,src:node.querySelector('img')?.getAttribute('src')||null})))){
        expect(row.src,row.name).toBe(expected[row.name]);seen.push(row.name);
      }
      await expect(cards.locator('.public-share-pokemon-mark')).toHaveCount(category==='gmax'?1:0);
      const key=category==='gmax'?'SHINY':'H';
      const copy=page.locator(`[data-want-section="${key}"] [data-contextual-copy]`);
      await expect(copy).toHaveCount(1);await copy.click();
      expect(await page.evaluate(()=>__maxSearch)).toBe(query);
      if(category==='dynamax'){
        const special=page.locator('[data-want-section="SHINY"]');
        await expect(special.locator('.share-pcard')).toHaveCount(2);
        await special.locator('[data-contextual-copy]').click();
        expect(await page.evaluate(()=>__maxSearch)).toBe('!4*&!traded&!shiny&CP-2500&!shadow&!purified&!background&892');
      }
    }
    expect(new Set(seen)).toEqual(new Set(names));
    await assertPublicPrivacy(page);
  });

  test('all 27 pattern identities load through anonymous bootstrap and image failures cannot remove search species',async({page,browser})=>{
    const patterns=['Archipelago','Continental','Elegant','Garden','High Plains','Icy Snow','Jungle','Marine','Meadow','Modern','Monsoon','Ocean','Polar','River','Sandstorm','Savanna','Sun','Tundra'];
    const names=[...patterns.map(pattern=>`Scatterbug (${pattern})`),...Array.from({length:8},(_,index)=>`Spinda (Form ${index+1})`),'Spinda (Heart)'];
    const declarations=names.map(name=>({intent:'lf',name,category:'wishlist',p:'H',mod:'',gender:'',backgroundId:'',note:'',lucky:false,shiny:false,xxl:false,xxs:false}));
    const projection={...publicProjection,version:2,declarations,declarationCount:27};
    await installPublicFirebase(page,{projection,realSprites:true});
    await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.__patternSearch=value;}}}));
    await page.goto('./?view=PublicTrainer&list=wishlist');
    const cards=page.locator('#share-list-out .share-pcard');
    await expect(cards).toHaveCount(27);
    await cards.locator('img.public-share-pokemon-sprite').evaluateAll(images=>images.forEach(image=>{image.loading='eager';}));
    await expect.poll(()=>cards.locator('img.public-share-pokemon-sprite').evaluateAll(images=>images.length===27&&images.every(image=>image.complete&&image.naturalWidth>1)),{timeout:30000}).toBe(true);
    const rendered=await cards.evaluateAll(nodes=>nodes.map(node=>({name:node.querySelector('.share-pcard-name').textContent,src:node.querySelector('img')?.getAttribute('src')})));
    expect(new Set(rendered.map(row=>row.name)).size).toBe(27);
    for(const row of rendered){
      if(row.name.startsWith('Scatterbug'))expect(row.src,row.name).toBe('https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/664.png');
      else{
        const number=row.name==='Spinda (Heart)'?'09':row.name.match(/Form (\d+)/)[1].padStart(2,'0');
        expect(row.src,row.name).toBe(`assets/sprites/go/spinda-${number}.png`);
      }
    }
    const expected='!4*&!traded&!shiny&CP-2500&!shadow&!purified&!background&327,664';
    const copy=page.locator('[data-want-section="H"] [data-contextual-copy]');
    await expect(copy).toHaveCount(1);await copy.click();
    expect(await page.evaluate(()=>__patternSearch)).toBe(expected);
    await assertPublicPrivacy(page);
    // A fresh context prevents the already decoded successful images from
    // satisfying the forced-failure case out of the browser's memory cache.
    const failed=await browser.newPage();
    await installPublicFirebase(failed,{projection,realSprites:true});
    await failed.route('**/__pattern_art_unavailable__.png',route=>route.fulfill({status:404,body:'Forced fixture artwork failure'}));
    await failed.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.__patternSearch=value;}}}));
    await failed.goto('./?view=PublicTrainer&list=wishlist');
    const failedCards=failed.locator('#share-list-out .share-pcard'),failedCopy=failed.locator('[data-want-section="H"] [data-contextual-copy]');
    await expect(failedCards).toHaveCount(27);
    await failedCards.locator('img').evaluateAll(images=>images.forEach(image=>{image.loading='eager';image.src='/__pattern_art_unavailable__.png';}));
    await expect(failedCards.locator('.public-share-pokemon-mark')).toHaveCount(27);
    await expect(failedCopy).toHaveAttribute('data-contextual-copy',expected);await failedCopy.click();
    expect(await failed.evaluate(()=>__patternSearch)).toBe(expected);
    await expect(failed.locator('#share-list-out .contextual-omitted')).toHaveCount(0);
    expect(await failedCards.locator('.share-pcard-name').allTextContents()).toEqual(rendered.map(row=>row.name));
    await assertPublicPrivacy(failed);
    await failed.close();
  });

  test('public section copy preserves priority, standalone requirements and distinct same-species wants',async({page})=>{
    const projection=representativePublicProjection();
    await installPublicFirebase(page,{projection,realSprites:!!process.env.WANT_WORKFLOW_SCREENSHOT_DIR});
    await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.__sectionCopy=text;}}}));
    await page.goto('./?view=PublicTrainer&list=wishlist');
    await expect(page.locator('.share-pcard')).toHaveCount(projection.declarationCount);
    await expect(page.locator('#share-list-out > .contextual-search')).toHaveCount(0);
    await expect(page.locator('#share-list-out select')).toHaveCount(0);
    await expect(page.locator('#share-list-out')).not.toContainText('Other entries');
    await expect(page.locator('[data-want-section="NEEDS_PRIORITY"] .share-section-title')).toContainText('Priority not set');
    await expect(page.locator('#share-list-out')).not.toContainText('Needs priority');
    await expect(page.locator('[data-want-section="L"] .contextual-details')).toBeHidden();
    await expect(page.locator('[data-want-section="LUCKY"] .contextual-details')).toBeHidden();
    for(const [key,expected] of [

      ['M','!4*&!traded&!shiny&CP-2500&!shadow&!purified&!background&854'],
      ['L','!4*&!traded&!shiny&CP-2500&!shadow&!purified&!background&1'],
      ['LUCKY','!4*&!traded&!shiny&CP-2500&!shadow&!purified&!background&25'],
      ['XXL','!4*&!traded&!shiny&CP-2500&!shadow&!purified&!background&xxl&143'],
      ['XXS','!4*&!traded&!shiny&CP-2500&!shadow&!purified&!background&xxs&595'],
      ['SHINY','!4*&!traded&CP-2500&!shadow&!purified&!background&25,94,280'],
      ['NEEDS_PRIORITY','!4*&!traded&!shiny&CP-2500&!shadow&!purified&!background&54']
    ]){
      const section=page.locator(`[data-want-section="${key}"]`);
      await expect(section.locator('.share-pcard')).toHaveCount(key==='SHINY'?3:1);
      await expect(section.locator('.share-pcard .badge')).toHaveCount(0);
      await section.locator('[data-contextual-copy]').click();
      expect(await page.evaluate(()=>window.__sectionCopy)).toBe(expected);
      await expect(section.locator('textarea')).toBeHidden();
    }
    const high=page.locator('[data-want-section="SHINY"]'),lucky=page.locator('[data-want-section="LUCKY"]');
    await expect(high.locator('.share-pcard-flag.shiny')).toHaveText(Array(3).fill('Shiny only'));
    await expect(lucky.locator('.share-pcard-flag.lucky')).toHaveCount(0);
    await expect(page.locator('[data-want-section="SHINY"] .share-pcard:has(.lucky) .share-pcard-flag.shiny')).toHaveText('Shiny only');
    await expect(high).toContainText('Female shiny wanted');
    await expect(lucky).not.toContainText('Female shiny wanted');
    await high.locator('[data-public-share-action="toggle-section"]').click();
    await expect(high.locator('.share-pcard')).toHaveCount(0);
    await expect(lucky.locator('.share-pcard')).toHaveCount(1);
    await high.locator('[data-contextual-copy]').click();
    await high.locator('[data-public-share-action="toggle-section"]').click();
    await expect(high.locator('.share-pcard')).toHaveCount(3);
    await expect(high.locator('[data-public-share-action="toggle-section"]')).toBeFocused();
    for(const [width,theme] of [[1440,'dark'],[390,'dark'],[320,'dark'],[390,'light']]){
      await page.setViewportSize({width,height:900});
      await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      for(const button of await page.locator('[data-contextual-copy]').all())expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
      if(process.env.WANT_WORKFLOW_SCREENSHOT_DIR&&(!process.env.WANT_WORKFLOW_CAPTURE_ONLY_390||width===390&&theme==='dark')){
        const folder=path.join(process.env.WANT_WORKFLOW_SCREENSHOT_DIR,'after');
        fs.mkdirSync(folder,{recursive:true});
        await page.locator('#share-list-out img').evaluateAll(images=>images.forEach(image=>image.loading='eager'));
        await expect.poll(()=>page.locator('#share-list-out img').evaluateAll(images=>images.every(image=>image.complete)),{timeout:30000}).toBe(true);
        await page.locator('.contextual-copy-status').evaluateAll(nodes=>nodes.forEach(node=>node.textContent=''));
        await page.screenshot({path:path.join(folder,`public-${width}-${theme}.png`),fullPage:true});
      }
    }
    await assertPublicPrivacy(page);
  });

  test('paired public baseline evidence uses the same synthetic recipient wants',async({page})=>{
    test.skip(!process.env.WANT_WORKFLOW_BASELINE_REF||!process.env.WANT_WORKFLOW_SCREENSHOT_DIR,'Explicit visual review capture only.');
    await installPublicFirebase(page,{projection:representativePublicProjection(),realSprites:true});
    for(const file of ['css/app.css','js/app/publicShareApp.js','js/ui/stringHtml.js']){
      const body=execFileSync('git',['show',`${process.env.WANT_WORKFLOW_BASELINE_REF}:${file}`],{cwd:path.join(__dirname,'..'),encoding:'utf8'});
      await page.route(`**/${file}*`,route=>route.fulfill({body,contentType:file.endsWith('.css')?'text/css':'application/javascript'}));
    }
    await page.goto('./?view=PublicTrainer&list=wishlist');
    await expect(page.locator('.share-pcard')).toHaveCount(9);
    const folder=path.join(process.env.WANT_WORKFLOW_SCREENSHOT_DIR,'before');
    fs.mkdirSync(folder,{recursive:true});
    for(const width of [1440,390]){
      await page.setViewportSize({width,height:900});
      await page.evaluate(()=>document.documentElement.dataset.theme='dark');
      await page.locator('#share-list-out img').evaluateAll(images=>images.forEach(image=>image.loading='eager'));
      await expect.poll(()=>page.locator('#share-list-out img').evaluateAll(images=>images.every(image=>image.complete)),{timeout:30000}).toBe(true);
      await page.screenshot({path:path.join(folder,`public-${width}-dark.png`),fullPage:true});
    }
    await assertPublicPrivacy(page);
  });

  test('public fold batches mixed sections and restores keyboard focus with the current filters',async({page})=>{
    const projection=representativePublicProjection();
    const declarations=projection.declarations.slice(0,3).map(row=>({...row,shiny:false,note:'batch'}));
    await installPublicFirebase(page,{projection:{...projection,declarations,declarationCount:declarations.length}});
    await page.goto('./?view=PublicTrainer&list=wishlist');
    const search=page.locator('#aw-find'),filter=page.locator('#aw-browse .aw-filter');
    const fold=page.locator('#aw-browse .order-open'),out=page.locator('#share-list-out');
    const toggles=out.locator('.share-section-toggle');
    await search.fill('batch');
    await filter.selectOption('EVERYDAY');
    await expect(toggles).toHaveCount(3);
    await toggles.first().click();
    await expect(toggles.first()).toHaveAttribute('aria-expanded','false');
    await out.evaluate(host=>{
      window.__foldDraws=0;
      window.__oldFold=document.querySelector('#aw-browse .order-open');
      const observer=new MutationObserver(changes=>{
        for(const change of changes){
          if([...change.addedNodes].some(node=>node.matches?.('.share-section')))window.__foldDraws++;
        }
      });
      observer.observe(host,{childList:true});
    });
    await fold.press('Enter');
    await expect(out.locator('.share-section-toggle[aria-expanded="false"]')).toHaveCount(3);
    await expect(toggles.last()).toBeFocused();
    await expect(toggles.last()).toBeInViewport();
    await page.evaluate(()=>window.__oldFold.click());
    expect(await page.evaluate(()=>window.__foldDraws)).toBe(1);
    await fold.press('Space');
    await expect(out.locator('.share-section-toggle[aria-expanded="true"]')).toHaveCount(3);
    await expect(toggles.last()).toBeFocused();
    await expect(search).toHaveValue('batch');
    await expect(filter).toHaveValue('EVERYDAY');
    expect(await page.evaluate(()=>window.__foldDraws)).toBe(2);
  });

  test('one thousand public wants stay bounded and section copy includes entries beyond the visible page',async({page})=>{
    // These distinct unknown labels produce intentional unavailable art, never speculative sprite URLs.
    const wishlist=Object.fromEntries(Array.from({length:999},(_,index)=>[`架空ポケモン${String.fromCodePoint(0x4e00+index)}`,'H']));
    wishlist.Snorlax='H';
    await installPublicFirebase(page,{projection:{...publicProjection,lists:{...publicProjection.lists,wishlist}}});
    await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.__largeSectionCopy=text;}}}));
    await page.goto('./?view=PublicTrainer&list=wishlist');
    const high=page.locator('[data-want-section="H"]');
    await expect(high.locator('.share-pcard')).toHaveCount(80);
    await expect(high.locator('.share-section-toggle')).toContainText('1,000 entries');
    await expect(high.locator('.share-pgrid')).toContainText('Snorlax');
    expect(await high.locator('*').count()).toBeLessThan(1300);
    const copy=high.locator('[data-contextual-copy]');
    await copy.click();
    const expected='!4*&!traded&!shiny&CP-2500&!shadow&!purified&!background&143';
    expect(await page.evaluate(()=>window.__largeSectionCopy)).toBe(expected);
    await high.locator('[data-public-share-action="toggle-section"]').click();
    await expect(high.locator('.share-pcard')).toHaveCount(0);
    await copy.click();
    expect(await page.evaluate(()=>window.__largeSectionCopy)).toBe(expected);
    await high.locator('[data-public-share-action="toggle-section"]').click();
    const images=high.locator('.share-pcard img[data-optical-sprite]');
    await images.evaluateAll(nodes=>nodes.forEach(image=>{image.loading='eager';}));
    await expect(high.locator('div.public-share-pokemon-mark[role="img"]')).toHaveCount(79);
    await expect(images).toHaveCount(1);
    await expect.poll(()=>images.first().evaluate(image=>image.complete&&image.naturalWidth>1)).toBe(true);
    await expect(high.locator('span.public-share-pokemon-mark[aria-hidden="true"]')).toHaveCount(0);
    const firstImage=await images.first().elementHandle();
    const more=high.locator('[data-public-share-action="more-section"]');
    await more.press('Enter');
    await expect(high.locator('.share-pcard')).toHaveCount(160);
    expect(await firstImage.evaluate(image=>image.isConnected)).toBe(true);
    await expect(more.locator('.share-section-count')).toHaveText('160 / 1,000');
    await expect(high.locator('.share-pcard').nth(80)).toBeInViewport({ratio:0.8});
    await expect(high.locator('.share-pcard').nth(80)).toBeFocused();
    while(await more.count())await more.click();
    await expect(high.locator('.share-pcard')).toHaveCount(1000);
    await expect(high.locator('div.public-share-pokemon-mark[role="img"]')).toHaveCount(999);
    await expect(more).toHaveCount(0);
    await expect(high.locator('.share-pcard').nth(960)).toBeFocused();
    expect(await firstImage.evaluate(image=>image.isConnected)).toBe(true);
    await expect(high.locator('.share-pgrid')).toContainText('Snorlax');
    await assertPublicPrivacy(page);
  });

  function installOrdinaryPage(page){
    const species=[
      'Bulbasaur','Ivysaur','Venusaur','Charmander','Charmeleon','Charizard','Squirtle','Wartortle','Blastoise','Caterpie',
      'Metapod','Butterfree','Weedle','Kakuna','Beedrill','Pidgey','Pidgeotto','Pidgeot','Rattata','Raticate',
      'Spearow','Fearow','Ekans','Arbok','Pikachu','Raichu','Sandshrew','Sandslash','Nidorina','Nidoqueen',
      'Nidorino','Nidoking','Clefairy','Clefable','Vulpix','Ninetales','Jigglypuff','Wigglytuff','Zubat','Golbat',
      'Oddish','Gloom','Vileplume','Paras','Parasect','Venonat','Venomoth','Diglett','Dugtrio','Meowth',
      'Persian','Psyduck','Golduck','Mankey','Primeape','Growlithe','Arcanine','Poliwag','Poliwhirl','Poliwrath',
      'Abra','Kadabra','Alakazam','Machop','Machoke','Machamp','Bellsprout','Weepinbell','Victreebel','Tentacool',
      'Tentacruel','Geodude','Graveler','Golem','Ponyta','Rapidash','Slowpoke','Slowbro','Magnemite','Magneton','Doduo'
    ];
    const wishlist=Object.fromEntries(species.map(name=>[name,'H']));
    return installPublicFirebase(page,{projection:{...publicProjection,lists:{...publicProjection.lists,wishlist}}});
  }

  test('healthy public sprites stay mounted when the final card is revealed',async({page})=>{
    await installOrdinaryPage(page);
    await page.goto('./?view=PublicTrainer&list=wishlist');
    const high=page.locator('[data-want-section="H"]');
    const cards=high.locator('.share-pcard');
    const images=cards.locator('img[data-optical-sprite]');
    await expect(cards).toHaveCount(80);
    await images.evaluateAll(nodes=>nodes.forEach(image=>{image.loading='eager';}));
    await expect.poll(()=>images.evaluateAll(nodes=>nodes.filter(image=>image.complete&&image.naturalWidth>1).length)).toBe(80);
    const first=await images.first().elementHandle();
    await high.locator('[data-public-share-action="more-section"]').press('Enter');
    await expect(cards).toHaveCount(81);
    await expect(cards.nth(80)).toBeFocused();
    await expect(high.locator('[data-public-share-action="more-section"]')).toHaveCount(0);
    expect(await first.evaluate(image=>image.isConnected)).toBe(true);
    await expect(high.locator('span.public-share-pokemon-mark[aria-hidden="true"]')).toHaveCount(0);
  });

  test.describe(()=>{
    // A worker can claim the page between sprite attempts and bypass page.route.
    test.use({serviceWorkers:'block'});

    test('show more retries exhausted sprite URLs after recovery and focuses the new card',async({page})=>{
      const requests=await installOrdinaryPage(page);
      await page.addInitScript(()=>{
        window.__spriteLoads=new WeakSet();
        document.addEventListener('load',event=>{
          const image=event.target;
          if(image.matches?.('img.public-share-pokemon-sprite'))window.__spriteLoads.add(image);
        },true);
      });
      let unavailable=true;
      const primary='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/25.png';
      const fallback='https://img.pokemondb.net/sprites/home/normal/pikachu.png';
      const attempts=[];
      const sprite=fs.readFileSync(path.join(__dirname,'fixtures/art/pikachu-normal.png'));
      for(const url of [primary,fallback])await page.route(url,route=>{
        attempts.push(url);
        return unavailable?route.fulfill({status:404,body:'Unavailable'}):route.fulfill({
          contentType:'image/png',headers:{'access-control-allow-origin':'*','cross-origin-resource-policy':'cross-origin'},body:sprite
        });
      });
      await page.goto('./?view=PublicTrainer&list=wishlist');
      const high=page.locator('[data-want-section="H"]');
      const pikachu=high.locator('.share-pcard').filter({hasText:'Pikachu'});
      const exhausted=high.locator('span.public-share-pokemon-mark[aria-hidden="true"]');
      await expect(high.locator('.share-pcard')).toHaveCount(80);
      await high.locator('img[data-optical-sprite]').evaluateAll(nodes=>nodes.forEach(image=>{image.loading='eager';}));
      await expect(pikachu.locator('span.public-share-pokemon-mark[aria-hidden="true"]')).toHaveCount(1);
      expect(attempts).toEqual([primary,fallback]);
      expect(requests.filter(url=>url===primary||url===fallback)).toEqual([primary,fallback]);
      await expect(exhausted).toHaveCount(1);
      unavailable=false;
      await high.locator('[data-public-share-action="more-section"]').press('Enter');
      await expect(high.locator('.share-pcard')).toHaveCount(81);
      await expect(high.locator('.share-pcard').nth(80)).toBeFocused();
      const recovered=pikachu.locator('img[data-optical-sprite]');
      await recovered.evaluate(image=>{image.loading='eager';});
      await expect(recovered).toHaveAttribute('src',primary);
      await expect.poll(()=>recovered.evaluate(image=>image.complete&&image.naturalWidth>1)).toBe(true);
      await expect(recovered).toHaveAttribute('data-optical-ready','true');
      // A cached response can load without a second route callback. Observe the new DOM image itself.
      await expect.poll(()=>recovered.evaluate(image=>window.__spriteLoads.has(image))).toBe(true);
      await expect(exhausted).toHaveCount(0);
    });
  });

  test('legacy FT remains inert while public wants copy is localized and scoped',async({page})=>{
    const declaration=(intent,name,p='',extra={})=>({intent,name,category:'wishlist',p,mod:'',gender:'',backgroundId:'',note:'',lucky:false,shiny:false,xxl:false,xxs:false,...extra});
    const declarations=[declaration('lf','Pikachu','H'),declaration('lf','Eevee','', {gender:'f',note:'Public note'}),declaration('ft','Mewtwo','L'),declaration('ft','Mewtwo','M',{shiny:true}),declaration('ft','Charmander','H',{category:'dynamax'})];
    await installPublicFirebase(page,{projection:{...publicProjection,version:2,declarations,declarationCount:declarations.length}});
    await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.__unifiedCopy=text;}}}));
    await page.goto('./?view=PublicTrainer&list=wishlist');
    for(const [width,locale] of [[320,'en'],[390,'ja'],[430,'es'],[1440,'de']]){
      await page.setViewportSize({width,height:900});
      await page.locator('#share-language-trigger').click();await page.locator('#settings-language').selectOption(locale);await page.keyboard.press('Escape');
      await expect(page.locator('html')).toHaveAttribute('lang',locale);
      for(const intent of ['lf']){
        await expect(page.locator('[data-public-share-action="intent"]')).toHaveCount(0);
        await expect(page.locator('.share-pcard')).toHaveCount(2);
        for(const [key,queryKey] of [['H','ordinaryPikachu'],['NEEDS_PRIORITY','specialEevee']]){
          const expected=PUBLIC_POLICY_QUERIES[locale][queryKey];
          await page.locator(`[data-want-section="${key}"] [data-contextual-copy]`).click();
          expect(await page.evaluate(()=>window.__unifiedCopy)).toBe(expected);
        }
        expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
        expect(await page.evaluate(()=>{
          const button=document.querySelector('[data-public-share-action="copy-friend"]').getBoundingClientRect();
          const meta=document.querySelector('.share-hdr-meta').getBoundingClientRect();
          const header=document.querySelector('#share-hdr').getBoundingClientRect();
          return button.top>=meta.bottom&&button.right<=header.right&&meta.right<=header.right;
        })).toBe(true);
        if(process.env.TRUSTED_READINESS_SCREENSHOT_DIR){
          fs.mkdirSync(process.env.TRUSTED_READINESS_SCREENSHOT_DIR,{recursive:true});
          await page.screenshot({path:path.join(process.env.TRUSTED_READINESS_SCREENSHOT_DIR,`unified-public-${intent}-${width}-${locale}.png`)});
        }
      }
    }
    await expect(page.locator('[data-list-type="dynamax"]')).toHaveCount(0);
    await expect(page.locator('#share-list-out')).not.toContainText('Mewtwo');
    await assertPublicPrivacy(page);
  });
  test('unprioritized special entries keep their meaning and friend-code copy needs no account',async({page})=>{
    await installPublicFirebase(page,{projection:{...publicProjection,lists:{...publicProjection.lists,wishlist:{Pikachu:'L',Eevee:'[shiny]'}}}});
    await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.__friendCodeCopy=text;}}}));
    await page.goto('./?view=PublicTrainer&list=wishlist');
    const neutral=page.locator('[data-want-section="SHINY"]');
    await expect(neutral).toContainText('Eevee');await expect(neutral).not.toContainText('Pikachu');
    await expect(page.locator('.share-section').filter({hasText:'Low'})).toContainText('Pikachu');
    await page.getByRole('button',{name:'Copy friend code'}).click();
    expect(await page.evaluate(()=>window.__friendCodeCopy)).toBe('123456789012');
    await expect(page.locator('[data-public-share-action="copy-friend"]')).toHaveText('Copied!');
    await expect(page.locator('#share-hdr code')).toHaveText('1234 5678 9012');
    await assertPublicPrivacy(page);
  });
  test('viewer locale, category and clipboard behavior use the canonical search on the anonymous route',async({page})=>{
    await page.addInitScript(()=>{
      localStorage.setItem('pogoUiLocale:v1','ja');
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{
        if(window.__denyCopy)throw new Error('clipboard-denied');
        window.__copiedSearch=value;
      }}});
    });
    const projection={...publicProjection,language:'de',lists:{...publicProjection.lists,
      dynamax:{Charmander:{p:'H'}},costumes:{'Pikachu (Worlds 2025)':{p:'H'}}}};
    await installPublicFirebase(page,{projection});
    await page.goto('./?view=PublicTrainer&list=wishlist');
    let section=page.locator('[data-want-section="SHINY"]'),copy=section.locator('[data-contextual-copy]');
    for(const locale of ['ja','en','es','de']){
      await page.locator('#share-language-trigger').click();
      await page.locator('#settings-language').selectOption(locale);
      await page.locator('#settings-modal button:visible').first().focus();
      await page.keyboard.press('Shift+Tab');
      await expect.poll(()=>page.evaluate(()=>document.getElementById('settings-modal').contains(document.activeElement))).toBe(true);
      await page.keyboard.press('Escape');
      await expect(page.locator('#settings-modal')).not.toHaveClass(/open/);
      await expect(page.locator('#share-language-trigger')).toBeFocused();
      const expected=PUBLIC_POLICY_QUERIES[locale].specialPikachu;
      await expect(copy).toHaveAttribute('data-contextual-copy',expected);
      await copy.click();
      expect(await page.evaluate(()=>window.__copiedSearch)).toBe(expected);
      await expect(section.locator('.contextual-copy-status')).not.toBeEmpty();
      expect(await copy.innerText()).not.toContain('share.');
    }
    section=page.locator('[data-want-section="H"]');copy=section.locator('[data-contextual-copy]');
    await page.locator('[data-list-type="dynamax"]').click();
    await expect(copy).toHaveAttribute('data-contextual-copy','!4*&!getauscht&!Schillernd&WP-2500&!Crypto&!Erlöst&!hintergrund&4');
    await page.locator('[data-list-type="costumes"]').click();
    await expect(copy).toHaveAttribute('data-contextual-copy','!4*&!getauscht&!Schillernd&WP-2500&!Crypto&!Erlöst&!hintergrund&25');
    await page.evaluate(()=>{window.__denyCopy=true;});
    await copy.click();
    await expect(section.locator('.contextual-details')).toHaveAttribute('open','');
    await expect(section.locator('.contextual-search textarea')).toBeFocused();
    expect(await section.locator('.contextual-search textarea').evaluate(node=>node.selectionEnd-node.selectionStart)).toBeGreaterThan(0);
    await assertPublicPrivacy(page);
  });

  test('regional-form clipboard policy is independent of interface and Pokémon GO languages',async({browser})=>{
    const declaration={intent:'lf',name:'H-Typhlosion',category:'wishlist',p:'H',mod:'',gender:'',backgroundId:'',note:'',lucky:false,shiny:false,xxl:false,xxs:false};
    const projection={...publicProjection,version:2,declarations:[declaration],declarationCount:1};
    for(const [interfaceLocale,gameLocale,expected] of [
      ['ja','en','!4*&!traded&!shiny&CP-2500&!shadow&!purified&!background&157'],
      ['en','ja','!4*&!こうかん&!色違い&cp-2500&!しゃどう&!らいと&!はいけい&157']
    ]){
      const context=await browser.newContext();
      const page=await context.newPage();
      await page.addInitScript(({interfaceLocale,gameLocale})=>{
        localStorage.setItem('pogoUiLocale:v1',interfaceLocale);
        localStorage.setItem('pogoPokemonGoSearchLocale:v1',JSON.stringify(gameLocale));
        localStorage.setItem('pogoPokemonGoSearchLocaleOverride:v1','true');
        Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.__regionalCopy=value;}}});
      },{interfaceLocale,gameLocale});
      await installPublicFirebase(page,{projection});
      await page.goto('./?view=PublicTrainer&list=wishlist');
      expect(await page.evaluate(()=>PogoI18n.core.getLocale())).toBe(interfaceLocale);
      const copy=page.locator('[data-want-section="H"] [data-contextual-copy]');
      await expect(copy).toHaveAttribute('data-contextual-copy',expected);
      await copy.click();
      expect(await page.evaluate(()=>window.__regionalCopy)).toBe(expected);
      await context.close();
    }
  });

  test('locale fallback and four responsive sizes preserve a usable public action',async({browser})=>{
    for(const [saved,browserLocale,expected,width,height] of [
      ['', 'ja-JP','ja',320,568],['es','de-DE','es',390,844],
      ['fr','de-DE','de',430,932],['','fr-FR','en',1440,900]
    ]){
      const context=await browser.newContext({locale:browserLocale,viewport:{width,height}});
      const page=await context.newPage();
      await page.addInitScript(value=>{if(value)localStorage.setItem('pogoUiLocale:v1',value);},saved);
      await installPublicFirebase(page);
      await page.goto('./?view=PublicTrainer&list=wishlist');
      await expect(page.locator('[data-contextual-copy]').first()).toBeVisible();
      expect(await page.evaluate(()=>PogoI18n.core.getLocale())).toBe(expected);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      const box=await page.locator('[data-contextual-copy]').first().boundingBox();
      expect(box.height).toBeGreaterThanOrEqual(44);
      if(process.env.PRODUCT_AUDIT_SCREENSHOT_DIR){
        for(const sprite of await page.locator('.public-share-pokemon-sprite').all())await expect(sprite).toHaveAttribute('data-optical-ready','true');
        fs.mkdirSync(process.env.PRODUCT_AUDIT_SCREENSHOT_DIR,{recursive:true});
        await page.screenshot({path:path.join(process.env.PRODUCT_AUDIT_SCREENSHOT_DIR,`public-${width}-${expected}.png`),fullPage:true});
      }
      await context.close();
    }
  });

  test('empty categories offer no search and unknown entries never silently disappear from a query',async({page})=>{
    await installPublicFirebase(page,{projection:{...publicProjection,lists:{...publicProjection.lists,wishlist:{'Unmapped Event Form':{p:'H'}}}}});
    await page.goto('./?view=PublicTrainer&list=wishlist');
    await expect(page.locator('[data-contextual-copy]')).toHaveCount(0);
    await expect(page.locator('.contextual-search')).toContainText('1 not included');
    await page.goto('./?view=PublicTrainer&list=gmax');
    await expect(page.locator('.public-share-empty')).toBeVisible();
    await expect(page.locator('[data-contextual-copy]')).toHaveCount(0);
  });
  test('direct signed-out link renders only the public projection after App Check',async({page})=>{
    const requests=await installPublicFirebase(page);
    await page.goto('./?legal=privacy');
    await page.goto('./?view=PublicTrainer&list=wishlist',{waitUntil:'domcontentloaded'});
    await expect(page.locator('#share-hdr')).toContainText('PublicTrainer’s trade list');
    await expect(page.locator('#share-hdr')).toContainText('1234 5678 9012');
    await expect(page.locator('#share-hdr')).toContainText('Public trade notes only.');
    await expect(page.locator('#share-list-out')).toContainText('Pikachu');
    await expect(page.locator('#share-list-out')).not.toContainText('Chicago 2026');
    await expect(page.locator('.background-badge-kind')).toHaveCount(0);
    await expect(page.locator('#share-list-out')).toContainText('Create your trade list');
    await expect(page.locator('.public-share-pokemon-sprite')).toHaveCount(2);
    await expect(page.locator('[data-want-section="SHINY"] .public-share-pokemon-sprite')).toHaveAttribute('src',/raw\.githubusercontent\.com\/PokeAPI\/sprites\/master\/sprites\/pokemon\/other\/home\/shiny\/female\/25\.png/);
    await expect(page.locator('.public-share-pokemon-mark')).toHaveCount(0);
    await assertPublicPrivacy(page);
    await page.locator('#app-legal-footer button').click();
    await expect(page.locator('#legal-dialog')).toBeVisible();
    await expect(page.locator('#legal-dialog')).toContainText('Data & asset acknowledgements');
    await expect(page.locator('#legal-dialog a')).toHaveCount(0);
    await expect(page.locator('#legal-dialog')).not.toContainText(/https?:\/\//);
    expect(requests.some(url=>/firebase-auth\.js/.test(url))).toBe(false);
    await page.keyboard.press('Escape');
    await page.goBack();await expect(page).toHaveURL(/legal=privacy/);
  });

  test('fresh visitor context and mobile viewport keep the public route independent of login',async({page})=>{
    await page.setViewportSize({width:390,height:844});
    await page.addInitScript(()=>{
      localStorage.clear();sessionStorage.clear();
      localStorage.setItem('pgu','A previously signed-in browser must not affect this public route');
    });
    await installPublicFirebase(page);
    await page.goto('./?view=PublicTrainer&list=wishlist',{waitUntil:'domcontentloaded'});
    await expect(page.locator('#share-view')).toBeVisible();
    await expect(page.locator('.share-pcard-name')).toHaveText(['Eevee','Pikachu']);
    await expect(page.locator('[data-want-section="M"] .share-pcard-name')).toHaveText('Eevee');
    await expect(page.locator('[data-want-section="SHINY"] .share-pcard-name')).toHaveText('Pikachu');
    await expect(page.locator('.public-share-cta')).toBeVisible();
    await assertPublicPrivacy(page);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
  });

  test('provider-only public share resolves through the anonymous callable without Auth or RTDB fallback',async({page})=>{
    await page.addInitScript(()=>{window.__POGO_PROVIDER_CAPABILITIES__={providerPublicReadSupport:true};});
    const requests=await installPublicFirebase(page,{exists:false});
    await page.route('https://www.gstatic.com/firebasejs/10.12.2/firebase-functions.js',route=>route.fulfill({
      contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},
      body:`globalThis.__providerProjection=${JSON.stringify(publicProjection)};
        export function getFunctions(app,region){return{app,region}}
        export function httpsCallable(_functions,name,options){return async body=>{
          globalThis.__providerPublicCall={name,options,body};return{data:{code:'SUCCESS',share:globalThis.__providerProjection}};
        }}`
    }));
    await page.goto('./?view=PublicTrainer&list=wishlist',{waitUntil:'domcontentloaded'});
    await expect(page.locator('#share-view')).toBeVisible();
    await expect(page.locator('#share-hdr')).toContainText('PublicTrainer');
    await expect(page.locator('#share-list-out')).toContainText('Pikachu');
    const evidence=await page.evaluate(()=>({
      call:window.__providerPublicCall,
      reads:window.__publicShareReads||[],
      diagnostics:window.__pogoPublicShareDiagnostics,
      authLoaded:performance.getEntriesByType('resource').some(entry=>/firebase-auth\.js/.test(entry.name))
    }));
    expect(evidence.call).toEqual({name:'readE1ProviderPublicShare',options:{limitedUseAppCheckTokens:true},
      body:{schemaVersion:1,trainerHandle:'PublicTrainer'}});
    expect(JSON.stringify(evidence.call)).not.toMatch(/uid|idToken|authorization|email|credential/i);
    expect(evidence.reads).toEqual([]);
    expect(evidence.diagnostics.readPaths).toEqual(['gateway:trainer-handle']);
    expect(evidence.authLoaded).toBe(false);
    expect(requests.some(url=>/firebase-auth\.js/.test(url))).toBe(false);

    // A V2 response can carry older compatibility lists. Only declarations drive its cards.
    const declarations=representativePublicProjection().declarations.slice(0,2);
    declarations[0]={...declarations[0],name:'Bulbasaur',gender:'',shiny:false,note:''};
    declarations[1]={...declarations[1],name:'Charmander',category:'dynamax',mod:''};
    const refresh=projection=>page.evaluate(value=>{
      window.__providerProjection=value;
      dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
    },projection);
    await refresh({...publicProjection,version:2,declarations,declarationCount:declarations.length});
    const cards=page.locator('#share-list-out .share-pcard-name');
    await expect(cards).toHaveText(['Bulbasaur']);
    await page.locator('#aw-find').fill('Pikachu');
    await expect(cards).toHaveCount(0);
    await page.locator('#aw-find').fill('');
    await page.locator('#share-list-tabs [data-list-type="dynamax"]').click();
    await expect(cards).toHaveText(['Charmander']);
    await page.locator('#share-list-tabs [data-list-type="wishlist"]').click();
    await refresh(publicProjection);
    await expect(cards).toHaveText(['Eevee','Pikachu']);
    expect(await page.evaluate(()=>window.__publicShareReads||[])).toEqual([]);
  });

  test('costume art stays exact and transparent-canvas sprites normalize without shifting cards',async({page})=>{
    const projection={...publicProjection,lists:{
      ...publicProjection.lists,
      wishlist:{
        Snom:{p:'H'},
        'Pikachu (Worlds 2025)':{p:'M'},
        'Pikachu (Worlds 2026)':{p:'L'},
        'Pikachu (Gloria)':{p:'L'}
      }
    }};
    const requests=await installPublicFirebase(page,{projection});
    await page.goto('./?view=PublicTrainer&list=wishlist',{waitUntil:'domcontentloaded'});

    const snom=page.locator('.share-pcard').filter({hasText:'Snom'});
    const worlds2025=page.locator('.share-pcard').filter({hasText:'Pikachu (Worlds 2025)'});
    const worlds2026=page.locator('.share-pcard').filter({hasText:'Pikachu (Worlds 2026)'});
    const unresolvedCostume=page.locator('.share-pcard').filter({hasText:'Pikachu (Gloria)'});
    await expect(snom.locator('img')).toHaveAttribute('data-optical-ready','true');
    const geometry=await snom.evaluate(card=>({
      cardHeight:card.getBoundingClientRect().height,
      column:card.querySelector('.share-pcard-sprite-wrap').getBoundingClientRect().width,
      scale:Number(card.querySelector('img').style.transform.match(/[\d.]+/)?.[0]||1)
    }));
    expect(geometry.cardHeight).toBeGreaterThanOrEqual(52);
    const viewport=page.viewportSize();
    // CSS grid tracks may be fractional. Compare both boxes in the same coordinate space.
    expect(Math.round(geometry.column)).toBe(await snom.evaluate(card=>card.clientWidth));
    for(const [width,columns] of [[320,3],[359,3],[360,3],[390,4],[768,6],[1440,8]]){
      await page.setViewportSize({width,height:viewport.height});
      const bounds=await snom.evaluate(card=>{
        const wrap=card.querySelector('.share-pcard-sprite-wrap').getBoundingClientRect();
        const grid=card.closest('.share-pgrid');
        return {column:wrap.width,inner:card.clientWidth,height:wrap.height,columns:getComputedStyle(grid).gridTemplateColumns.split(' ').length};
      });
      expect(bounds.columns).toBe(columns);
      expect(Math.round(bounds.column)).toBe(bounds.inner);
      expect(bounds.height).toBe(width<=700?54:64);
    }
    await page.setViewportSize(viewport);
    expect(geometry.scale).toBeGreaterThanOrEqual(1);
    expect(requests.some(url=>/raw\.githubusercontent\.com\/PokeAPI\/sprites\/master\/sprites\/pokemon\/other\/home\/872\.png/.test(url))).toBe(true);

    await expect(worlds2025.locator('img')).toHaveAttribute('src',/assets\/sprites\/go\/pikachu-world-champs-2025\.png/);
    await expect(worlds2025.locator('img')).toHaveAttribute('data-optical-ready','true');
    expect(await worlds2025.locator('img').evaluate(image=>Number(image.style.transform.match(/[\d.]+/)?.[0]||1))).toBeGreaterThan(1.5);
    await expect(unresolvedCostume.locator('.public-share-pokemon-mark.known-unavailable')).toHaveText('?');
    await expect(unresolvedCostume.locator('.public-share-pokemon-mark.known-unavailable')).toHaveAttribute('aria-label','Artwork not yet available for Pikachu (Gloria)');
    await expect(unresolvedCostume.locator('.public-share-pokemon-mark.known-unavailable')).toHaveAttribute('title','Artwork not yet available for Pikachu (Gloria)');
    await expect(unresolvedCostume.locator('img')).toHaveCount(0);
    await expect(worlds2026.locator('img')).toHaveAttribute('src','assets/sprites/go/dittobase-25-pikachu-wcs-2026.png');
    expect(await page.locator('.public-share-pokemon-sprite').evaluateAll(images=>images.some(image=>/\/pikachu(?:-female)?\.png$/.test(new URL(image.src).pathname)))).toBe(false);
  });

  test('invalid links fail publicly without requesting Firebase',async({page})=>{
    const requests=[];page.on('request',request=>requests.push(request.url()));
    await page.route('**/sw.js*',route=>route.abort());
    await page.route('https://static.cloudflareinsights.com/**',route=>route.abort());
    await page.goto('./?view=bad.name&list=wishlist',{waitUntil:'domcontentloaded'});
    await expect(page.locator('#share-view')).toBeVisible();
    await expect(page.locator('#share-list-out')).toContainText('This shared-list link is not valid');
    await expect(page.locator('#login-pg')).toBeHidden();
    expect(requests.some(url=>/firebasejs/.test(url))).toBe(false);
  });

  test('nonexistent public projections show a clean public empty state',async({page})=>{
    await installPublicFirebase(page,{exists:false});
    await page.goto('./?view=PublicTrainer&list=wishlist',{waitUntil:'domcontentloaded'});
    await expect(page.locator('#share-list-out')).toContainText('not published');
    await expect(page.locator('#share-hdr').getByRole('heading',{level:1})).toContainText('PublicTrainer',{timeout:1800});
    const theme=page.locator('.share-meta-banner .aw-theme');
    await expect(theme).toBeVisible();
    const current=await theme.getAttribute('aria-pressed');
    await theme.press('Enter');await expect(theme).toBeFocused();
    await expect(theme).toHaveAttribute('aria-pressed',current==='true'?'false':'true');
    await expect(page.getByRole('main')).toHaveCount(1);
    await expect(page.locator('#aw-browse,.aw-dock')).toHaveCount(0);
    await page.locator('#share-language-trigger').click();
    await page.locator('#settings-language').selectOption('es');
    await expect(page.locator('html')).toHaveAttribute('lang','es');
    await page.keyboard.press('Escape');
    await expect(page.locator('#share-hdr')).toContainText('Lista de intercambios de PublicTrainer');
    await expect(page.locator('#share-list-out')).toContainText('Este Entrenador aún no ha publicado una lista.');
    await expect(page.locator('[data-public-share-action="retry"]')).toHaveText('Intentar de nuevo');
    await expect(page.locator('#login-pg')).toBeHidden();
    expect(await page.evaluate(()=>window.__publicShareReads)).toEqual(['publicShares/PublicTrainer']);
  });
});

test('public cards show exact saved background art beside plain requests',async({page},info)=>{
  const declaration=(name,p,backgroundId='')=>({intent:'lf',name,category:'wishlist',p,mod:'',gender:'',backgroundId,note:'',lucky:false,shiny:false,xxl:false,xxs:false});
  const token='bgs_'+'f'.repeat(32);
  const projection={...publicProjection,version:3,backgroundRef:token,backgroundRevision:'r1',declarations:[declaration('Pikachu','M')],declarationCount:1};
  const record=require('../data/background-runtime-catalog.json').records.find(row=>row.id==='lc-2026-jp-jetgreen'&&row.catalogId==='pokemon:1:standard:legacy:Bulbasaur'&&!row.shiny);
  expect(record).toBeTruthy();
  const backgroundSnapshot={entriesJson:JSON.stringify([{catalogId:record.catalogId,backgroundId:record.id,priority:'H',note:'',gender:'',variant:'',shiny:false,lucky:false,xxl:false,xxs:false,quantity:1}])};
  await installPublicFirebase(page,{projection,backgroundSnapshot,live:true});await page.goto('./?view=PublicTrainer&list=wishlist');
  await expect(page.locator('#share-list-out .share-pcard')).toHaveCount(2);
  const cards=page.locator('#share-list-out .share-pcard');
  const decorated=cards.filter({hasText:'Bulbasaur'}),plain=cards.filter({hasText:'Pikachu'});
  await expect(decorated.locator('.share-pcard-background-label')).toHaveText('Jet Green 2026');
  await expect(decorated.locator('img.share-pcard-background')).toHaveAttribute('src',record.url);
  expect(await decorated.locator('img.share-pcard-background').evaluate(async image=>{await image.decode();return image.naturalWidth;})).toBeGreaterThan(32);
  await expect(plain.locator('.share-pcard-background-label, img.share-pcard-background')).toHaveCount(0);
  for(const width of [390,1440]){await page.setViewportSize({width,height:width===390?844:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:`${test.info().outputPath()}/trade170-public-background-${info.project.name}-${width}.png`,animations:'disabled'});}
  const evidence=await page.evaluate(()=>({reads:window.__publicShareReads,authLoaded:performance.getEntriesByType('resource').some(entry=>/firebase-auth\.js/.test(entry.name)),privateModules:performance.getEntriesByType('resource').filter(entry=>/accountSync|application\.js/.test(entry.name)).map(entry=>entry.name)}));
  expect(evidence.reads).toEqual(['publicShares/PublicTrainer',`backgroundStores/${token}/snapshots/r1`]);expect(evidence.authLoaded).toBe(false);expect(evidence.privateModules).toEqual([]);
  await page.evaluate(next=>__livePublicData({exists:()=>true,val:()=>next}),{...projection,version:2,declarations:[declaration('Pikachu','M')],declarationCount:1,backgroundRef:undefined,backgroundRevision:undefined});
  await expect(cards).toHaveCount(1);await expect(cards.locator('.share-pcard-background-label, img.share-pcard-background')).toHaveCount(0);
});

test('a burst of V3 updates reads only the newest background revision and still reads a later update',async({page})=>{
  const token='bgs_'+'f'.repeat(32);
  const projection={...publicProjection,version:3,backgroundRef:token,backgroundRevision:'r1',declarationCount:1,
    declarations:[{intent:'lf',name:'Pikachu',category:'wishlist',p:'H',mod:'',gender:'',backgroundId:'',note:'',lucky:false,shiny:false,xxl:false,xxs:false}]};
  await installPublicFirebase(page,{projection,backgroundSnapshot:{entriesJson:'[]'},live:true});
  await page.goto('./?view=PublicTrainer&list=wishlist');
  const cards=page.locator('#share-list-out .share-pcard-name');
  await expect(cards).toHaveText(['Pikachu']);
  const update=(name,revision)=>({...projection,backgroundRevision:revision,declarations:[{...projection.declarations[0],name}]});
  await page.evaluate(updates=>{
    for(const value of updates)window.__livePublicData({exists:()=>true,val:()=>value});
  },[update('Eevee','r2'),update('Charmander','r3'),update('Bulbasaur','r4')]);
  await expect(cards).toHaveText(['Bulbasaur']);
  await page.evaluate(value=>window.__livePublicData({exists:()=>true,val:()=>value}),update('Eevee','r5'));
  await expect(cards).toHaveText(['Eevee']);
  const path=revision=>`backgroundStores/${token}/snapshots/${revision}`;
  await assertPublicPrivacy(page,['publicShares/PublicTrainer',path('r1'),path('r4'),path('r5')]);
});

test('a restored V3 startup sharing a pending catalog reads the background revision once',async({page})=>{
  const token='bgs_'+'f'.repeat(32);
  const projection={...publicProjection,version:3,backgroundRef:token,backgroundRevision:'r1',declarationCount:1,
    declarations:[{intent:'lf',name:'Pikachu',category:'wishlist',p:'H',mod:'',gender:'',backgroundId:'',note:'',lucky:false,shiny:false,xxl:false,xxs:false}]};
  await installPublicFirebase(page,{projection,backgroundSnapshot:{entriesJson:'[]'},live:true});
  let release,catalogRequests=0;
  const blocked=new Promise(resolve=>{release=resolve;});
  await page.route('**/data/background-runtime-catalog.json*',async route=>{
    catalogRequests++;
    await blocked;
    await route.continue();
  });
  const requested=page.waitForRequest('**/data/background-runtime-catalog.json*');
  const path='publicShares/PublicTrainer';
  try{
    await page.goto('./?view=PublicTrainer&list=wishlist',{waitUntil:'domcontentloaded'});
    await requested;
    expect(await page.evaluate(()=>window.__publicShareReads)).toEqual([path]);
    await page.evaluate(()=>{
      dispatchEvent(new Event('pagehide'));
      dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
    });
    await page.waitForFunction(()=>window.__publicShareReads?.length===2);
  }finally{release();}
  await expect(page.locator('#share-list-out .share-pcard-name')).toHaveText(['Pikachu']);
  expect(catalogRequests).toBe(1);
  expect(await page.evaluate(()=>window.__livePublicSubscriptions)).toBe(1);
  expect(await page.evaluate(()=>window.__publicShareReads)).toEqual([path,path,`backgroundStores/${token}/snapshots/r1`]);
});

test('missing published background snapshot fails closed without showing an incomplete public list',async({page})=>{
  const projection={...publicProjection,version:3,backgroundRef:'bgs_'+'f'.repeat(32),backgroundRevision:'r1',declarations:[{intent:'lf',name:'Pikachu',category:'wishlist',p:'M',mod:'',gender:'',backgroundId:'',note:'',lucky:false,shiny:false,xxl:false,xxs:false}],declarationCount:1};
  await installPublicFirebase(page,{projection,backgroundSnapshot:null});await page.goto('./?view=PublicTrainer&list=wishlist');
  await expect(page.locator('#share-list-out [data-public-share-action="retry"]')).toBeVisible();
  await expect(page.locator('#share-list-out .share-pcard')).toHaveCount(0);
});

test('same species with two exact backgrounds and a plain request remain three distinct public cards',async({page})=>{
  const records=require('../data/background-runtime-catalog.json').records.filter(row=>row.catalogId==='pokemon:1:standard:legacy:Bulbasaur'&&!row.shiny).slice(0,2);
  expect(records).toHaveLength(2);
  const projection={...publicProjection,version:3,backgroundRef:'bgs_'+'f'.repeat(32),backgroundRevision:'r2',declarations:[{intent:'lf',name:'Bulbasaur',category:'wishlist',p:'L',mod:'',gender:'',backgroundId:'',note:'',lucky:false,shiny:false,xxl:false,xxs:false}],declarationCount:1};
  const backgroundSnapshot={entriesJson:JSON.stringify(records.map((record,index)=>({catalogId:record.catalogId,backgroundId:record.id,priority:index?'M':'H',note:'',gender:'',variant:'',shiny:false,lucky:false,xxl:false,xxs:false,quantity:1})))};
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.__publicBackgroundSearch=value;}}}));
  await installPublicFirebase(page,{projection,backgroundSnapshot});await page.goto('./?view=PublicTrainer&list=wishlist');
  const cards=page.locator('#share-list-out .share-pcard');await expect(cards).toHaveCount(3);
  for(const record of records)await expect(cards.filter({hasText:record.label}).locator('img.share-pcard-background')).toHaveAttribute('src',record.url);
  await expect(cards.locator('img.share-pcard-background').first()).toHaveCSS('object-fit','cover');
  await expect(cards.filter({hasText:'Bulbasaur'}).filter({has:page.locator('img.share-pcard-background')})).toHaveCount(2);
  await expect(cards.locator('img.share-pcard-background')).toHaveCount(2);
  const special=page.locator('[data-want-section="SHINY"]');
  await expect(special.locator('img.share-pcard-background')).toHaveCount(2);
  await special.locator('img.public-share-pokemon-sprite').evaluateAll(images=>images.forEach(img=>{
    img.dataset.publicSpriteFallbacks='';
    img.dispatchEvent(new Event('error'));
  }));
  await expect(special.locator('.share-pcard-sprite-wrap .public-share-pokemon-mark')).toHaveCount(2);
  for(const record of records)await expect(special.locator('img.share-pcard-background[src="'+record.url+'"]')).toBeVisible();
  await special.locator('[data-contextual-copy]').click();
  expect(await page.evaluate(()=>window.__publicBackgroundSearch)).toBe('!4*&!traded&!shiny&CP-2500&!shadow&!purified&1');
  await page.locator('[data-want-section="L"] [data-contextual-copy]').click();
  expect(await page.evaluate(()=>window.__publicBackgroundSearch)).toBe('!4*&!traded&!shiny&CP-2500&!shadow&!purified&!background&1');
  await assertPublicPrivacy(page,['publicShares/PublicTrainer',`backgroundStores/${projection.backgroundRef}/snapshots/${projection.backgroundRevision}`]);
});

// Isolated SDK transport only: exercise the actual anonymous renderer lifecycle.
test('exact public listener updates, clears unavailable data and releases on pagehide',async({page})=>{
  await installPublicFirebase(page,{live:true});await page.goto('./?view=PublicTrainer');
  await expect(page.locator('#share-list-out')).toContainText('Pikachu');
  expect(await page.evaluate(()=>__livePublicPath)).toBe('publicShares/PublicTrainer');
  expect(await page.evaluate(()=>__livePublicSubscriptions)).toBe(1);
  await page.evaluate(projection=>{projection.lists.wishlist.Charmander={p:'L'};__livePublicData({exists:()=>true,val:()=>projection});},JSON.parse(JSON.stringify(publicProjection)));
  await expect(page.locator('#share-list-out')).toContainText('Charmander');
  const controller=await page.evaluateHandle(()=>document.getElementById('share-list-out')._browseController);
  expect(await controller.evaluate(value=>value.signal.aborted)).toBe(false);
  await page.evaluate(()=>__livePublicData({exists:()=>false,val:()=>null}));
  await expect(page.locator('#share-list-out')).not.toContainText('Charmander');await expect(page.locator('#share-hdr')).not.toContainText('Public trade notes');
  expect(await controller.evaluate(value=>value.signal.aborted)).toBe(true);
  expect(await page.evaluate(()=>Object.hasOwn(document.getElementById('share-list-out'),'_browseController'))).toBe(false);
  await page.evaluate(projection=>__livePublicData({exists:()=>true,val:()=>projection}),JSON.parse(JSON.stringify(publicProjection)));
  await expect(page.locator('#share-list-out')).toContainText('Pikachu');
  const restored=await page.evaluateHandle(()=>document.getElementById('share-list-out')._browseController);
  expect(await restored.evaluate((value,prior)=>value!==prior&&!value.signal.aborted,controller)).toBe(true);
  await controller.dispose();
  await page.evaluate(()=>__livePublicError(new Error('permission denied')));await expect(page.locator('#share-list-out')).not.toContainText('Pikachu');
  expect(await restored.evaluate(value=>value.signal.aborted)).toBe(true);
  await restored.dispose();
  expect(await page.evaluate(()=>Object.hasOwn(document.getElementById('share-list-out'),'_browseController'))).toBe(false);
  await page.evaluate(projection=>__livePublicData({exists:()=>true,val:()=>projection}),JSON.parse(JSON.stringify(publicProjection)));await expect(page.locator('#share-list-out')).not.toContainText('Pikachu');
  await page.evaluate(()=>dispatchEvent(new Event('pagehide')));expect(await page.evaluate(()=>__livePublicSubscriptions)).toBe(0);
});

test('public listener restores the same projection after failure and ignores duplicates and stale rejections',async({page})=>{
  await installPublicFirebase(page,{live:true,backgroundSnapshot:null});
  await page.goto('./?view=PublicTrainer');
  const cards=page.locator('#share-list-out .share-pcard');
  const retry=page.locator('#share-list-out [data-public-share-action="retry"]');
  await expect(cards).toHaveCount(2);
  const missingBackground={
    ...representativePublicProjection(),version:3,backgroundRef:'bgs_'+'f'.repeat(32),backgroundRevision:'r1'
  };
  const emit=projection=>page.evaluate(value=>__livePublicData({exists:()=>value!==null,val:()=>value}),projection);
  const checkDuplicate=async()=>{
    await expect(cards).toHaveCount(2);
    expect(await cards.first().evaluate(async(card,projection)=>{
      __livePublicData({exists:()=>true,val:()=>projection});
      await Promise.resolve();
      return card.isConnected&&__livePublicSubscriptions===1;
    },publicProjection)).toBe(true);
  };
  for(const failure of [null,{...publicProjection,version:99},missingBackground]){
    await emit(failure);
    await expect(retry).toBeVisible();
    await expect(cards).toHaveCount(0);
    await emit(publicProjection);
    await checkDuplicate();
  }
  // Wait for an in-flight read. A superseded notification still awaiting the catalog skips the read.
  await page.evaluate(()=>{
    window.__pendingBackgroundRead=new Promise(resolve=>{window.__finishBackgroundRead=resolve;});
  });
  await emit(missingBackground);
  const path='backgroundStores/'+missingBackground.backgroundRef+'/snapshots/r1';
  await page.waitForFunction(key=>__publicShareReads.filter(value=>value===key).length===2,path);
  await emit(publicProjection);
  await page.evaluate(()=>__finishBackgroundRead());
  await expect(retry).toHaveCount(0);
  await checkDuplicate();
});

test('late initial rejection cannot erase a successful bfcache-resumed public view',async({page})=>{
 await installPublicFirebase(page,{live:true,deferredFirst:true});await page.goto('./?view=PublicTrainer');await page.waitForFunction(()=>typeof __rejectFirstPublic==='function');
 await page.evaluate(()=>{dispatchEvent(new Event('pagehide'));dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));});await expect(page.locator('#share-list-out')).toContainText('Pikachu');
 await page.evaluate(()=>__rejectFirstPublic(new Error('isolated earlier request failure')));await page.waitForTimeout(50);await expect(page.locator('#share-list-out')).toContainText('Pikachu');
});

for(const shiny of [false,true])test('follow-up anonymous exact anniversary and Citrus artwork '+shiny,async({page})=>{
 const names=['Gimmighoul 9th Anniversary Coin','Gimmighoul (10th Anniversary Coin)','Pikachu (Blue Shirt (Citrus))','Pikachu (PokeXciting Taiwan)','Pikachu (PokeXciting Philippines)'];const declarations=names.map(name=>({intent:'lf',name,category:'costumes',p:'H',mod:'',gender:name.startsWith('Pikachu')?'f':'',backgroundId:'',note:'',lucky:false,shiny,xxl:false,xxs:false}));await installPublicFirebase(page,{projection:{...publicProjection,version:2,declarations,declarationCount:5},realSprites:true});await page.goto('./?view=PublicTrainer&list=costumes');const cards=page.locator('#share-list-out .share-pcard');await expect(cards).toHaveCount(5);await cards.locator('img').evaluateAll(images=>images.forEach(i=>{i.loading='eager'}));await expect.poll(()=>cards.locator('img').evaluateAll(images=>images.filter(i=>i.complete&&i.naturalWidth>0).length)).toBe(5);const rows=await cards.evaluateAll(nodes=>nodes.map(n=>({name:n.querySelector('.share-pcard-name').textContent,src:n.querySelector('img')?.getAttribute('src')})));const tenth=rows.find(r=>r.name===names[1]),ninth=rows.find(r=>r.name==='Gimmighoul (9th Anniversary Coin)'),citrus=rows.find(r=>r.name===names[2]);expect(tenth.src).toContain('dittobase-999-gimmighoul-10th-anniversary-coin'+(shiny?'-shiny':'')+'.png');expect(tenth.src).not.toBe(ninth.src);expect(citrus.src).toContain('reviewed-pikachu-citrus-shirt-female'+(shiny?'-shiny':'')+'.png');expect(rows.find(r=>r.name===names[3]).src).toContain('taiwan-01-female'+(shiny?'-shiny':'')+'.png');expect(rows.find(r=>r.name===names[4]).src).toContain('philippine-01-female'+(shiny?'-shiny':'')+'.png');await expect(cards.filter({hasText:names[4]})).not.toContainText('Announced');await assertPublicPrivacy(page);
});

test('follow-up anonymous saved Shiny choice keeps exact art and explicit release uncertainty',async({page})=>{
 const declarations=[{intent:'lf',name:'Sinistcha',category:'wishlist',p:'H',mod:'',gender:'',backgroundId:'',note:'',lucky:false,shiny:true,xxl:false,xxs:false}];await installPublicFirebase(page,{projection:{...publicProjection,version:2,declarations,declarationCount:1},realSprites:true});await page.route('https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/shiny/1013.png',route=>route.fulfill({path:path.join(__dirname,'..','proposals/catalogue-art-review/shiny-1013.png'),contentType:'image/png'}));await page.goto('./?view=PublicTrainer&list=wishlist');const card=page.locator('#share-list-out .share-pcard');await expect(card).toHaveCount(1);await expect(card).not.toContainText('Release unverified');const image=card.locator('img.public-share-pokemon-sprite');await image.evaluate(i=>{i.loading='eager'});await expect.poll(()=>image.evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);await expect(image).toHaveAttribute('src',/home\/shiny\/1013\.png$/);await assertPublicPrivacy(page);
});

for(const shiny of [false,true])test('finite67 anonymous catalogue uses exact reviewed art without private data '+shiny,async({page})=>{
 const rows=require('../data/catalogue-reviewed-assets.json').records.filter(r=>!r.sourceId.startsWith('variant-followup:'));const declarations=rows.map(r=>({intent:'lf',name:r.names[0],category:r.catalogCategory,p:'H',mod:'',gender:'',backgroundId:'',note:'',lucky:false,shiny,xxl:false,xxs:false}));await installPublicFirebase(page,{projection:{...publicProjection,version:2,declarations,declarationCount:66},realSprites:true});
 for(const category of ['wishlist','costumes','dynamax']){const expected=rows.filter(r=>r.catalogCategory===category);await page.goto('./?view=PublicTrainer&list='+category);const cards=page.locator('#share-list-out .share-pcard');await expect(cards).toHaveCount(expected.length);await cards.locator('img.public-share-pokemon-sprite').evaluateAll(images=>images.forEach(i=>i.loading='eager'));const actual=await cards.evaluateAll(nodes=>nodes.map(n=>({name:n.querySelector('.share-pcard-name').textContent,src:n.querySelector('img.public-share-pokemon-sprite')?.getAttribute('src')||''})));for(const row of expected){const asset=row.assets[shiny?'shiny':'default'];expect(actual.find(r=>r.name===row.names[0]).src).toBe(asset||'');}await expect.poll(()=>cards.locator('img.public-share-pokemon-sprite').evaluateAll(images=>images.filter(i=>i.complete&&i.naturalWidth>0).length)).toBe(expected.filter(r=>r.assets[shiny?'shiny':'default']).length);await assertPublicPrivacy(page);}
});

test('anonymous costume aliases show one label while retaining separate normal and Shiny requests',async({page})=>{
 const declarations=['Hoothoot (New Year)','Hoothoot New Years'].map((name,i)=>({intent:'lf',name,category:'costumes',p:'H',mod:'',gender:'',backgroundId:'',note:'',lucky:false,shiny:i===1,xxl:false,xxs:false}));await installPublicFirebase(page,{projection:{...publicProjection,version:2,declarations,declarationCount:2},realSprites:true});await page.goto('./?view=PublicTrainer&list=costumes');const cards=page.locator('#share-list-out .share-pcard');await expect(cards).toHaveCount(2);await expect(cards.locator('.share-pcard-name')).toHaveText(['Hoothoot (New Year Hat)','Hoothoot (New Year Hat)']);const routes=await cards.locator('img.public-share-pokemon-sprite').evaluateAll(images=>images.map(i=>i.getAttribute('src')));expect(new Set(routes).size).toBe(2);expect(routes[1]).toContain('shiny');await page.locator('#share-language-trigger').click();await page.locator('#settings-language').selectOption('ja');await page.keyboard.press('Escape');await expect(cards.locator('.share-pcard-name')).toHaveText(['ホーホー（New Year Hat）','ホーホー（New Year Hat）']);await assertPublicPrivacy(page);
});

 test('public Special trades keeps normal legendaries distinct from shiny wants and honors published order',async({page},info)=>{
 const projection=representativePublicProjection();projection.declarations=[['Groudon',false],['Charmander',true],['Kyogre',false]].map(([name,shiny])=>({...projection.declarations[0],name,shiny,p:'',gender:'',note:''}));projection.declarationCount=3;
 await installPublicFirebase(page,{projection});await page.goto('./?view=PublicTrainer&list=wishlist');
 const section=page.locator('[data-want-section="SHINY"]');await expect(section.locator('.share-section-title')).toContainText('Special trades');
 await expect(section.locator('.share-pcard-name')).toHaveText(['Groudon','Charmander','Kyogre']);await expect(section.locator('.share-pcard-flag.shiny')).toHaveCount(1);await page.screenshot({path:info.outputPath('special-trades.png'),fullPage:true});
 const filter=page.locator('#aw-browse select.aw-filter');
 await expect(filter.locator('option')).toHaveCount(8);
 for(const width of [320,390,1440]){
   await page.setViewportSize({width,height:844});
   expect(await filter.evaluate(el=>el.getBoundingClientRect().right<=innerWidth&&el.closest('#aw-browse').scrollWidth<=el.closest('#aw-browse').clientWidth+1)).toBe(true);
 }
 await filter.selectOption('SPARKLE');
 await expect(section.locator('.share-pcard-name')).toHaveText(['Charmander']);
 await filter.selectOption('SHINY');
 await expect(section.locator('.share-pcard-name')).toHaveText(['Groudon','Charmander','Kyogre']);
 });

test('a copied Full list link opens the nonempty Dynamax category',async({page,browser,baseURL})=>{
  const {installShareApplication}=require('./helpers/share-application.cjs');
  await installShareApplication(page,{allowRemoteArtwork:false});
  await page.evaluate(()=>{
    allData=normalizeData({users:{LocalTrainer:{authUid:'synthetic-share-owner'}},dynamax:{LocalTrainer:{Bulbasaur:'H'}}});
    openProductShare('link');
  });
  await page.locator('#share-link-action').click();
  await expect(page.locator('#share-link-status')).toHaveAttribute('data-state','product.publishedCopied');
  const {url,projection}=await page.evaluate(()=>({url:__shareTest.copies.at(-1),projection:__shareTest.stored}));
  expect(new URL(url).origin).toBe(new URL(baseURL).origin);
  expect(projection.declarations).toEqual([expect.objectContaining({category:'dynamax',name:expect.stringContaining('Bulbasaur')})]);
  const guest=await browser.newPage({serviceWorkers:'block'});
  try{
    const origin=new URL(baseURL).origin;
    await guest.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
    await installPublicFirebase(guest,{projection});
    await guest.goto(url);
    await expect(guest.locator('[data-list-type=dynamax]')).toHaveAttribute('aria-pressed','true');
    await expect(guest.locator('#share-list-out .share-pcard')).toHaveText(/Bulbasaur/);
    await assertPublicPrivacy(guest,['publicShares/LocalTrainer']);
  }finally{await guest.close();}
});

test('keyboard category selection retains focus and survives a reload',async({page,baseURL})=>{
  const projection={...publicProjection,lists:{...publicProjection.lists,dynamax:{Bulbasaur:{p:'H'}}}};
  const origin=new URL(baseURL).origin;
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  await installPublicFirebase(page,{projection});
  await page.goto('./?view=PublicTrainer&list=wishlist&test=kept#cards');
  const dynamax=page.locator('[data-list-type=dynamax]');
  await expect(page.locator('[data-list-type=wishlist]')).toHaveAttribute('aria-pressed','true');
  await dynamax.focus();
  await page.keyboard.press('Enter');
  await expect(dynamax).toHaveAttribute('aria-pressed','true');
  await expect(dynamax).toBeFocused();
  expect(new URL(page.url()).searchParams.get('list')).toBe('dynamax');
  expect(new URL(page.url()).searchParams.get('test')).toBe('kept');
  expect(new URL(page.url()).hash).toBe('#cards');
  await page.reload();
  await expect(dynamax).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#share-list-out .share-pcard')).toHaveText(/Bulbasaur/);
  await assertPublicPrivacy(page);
});
