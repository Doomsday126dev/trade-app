const {test,expect}=require('@playwright/test');
const {install,entities,settled}=require('./helpers/want-editor-application.cjs');
const {original}=require('./helpers/special-trades.cjs');
test.use({serviceWorkers:'block'});

async function openFixture(page){
  const seed=original();
  seed.wishlist.LocalTrainer={Bulbasaur:'H',Pikachu:'H',Charmander:'H',Squirtle:'M',Snorlax:'M',Eevee:'L',Pidgey:'L'};
  await install(page,seed);
}

// Older devices can have an explicit order by priority. Exercise that
// compatibility model directly. Only Special trades now has a reorder UI.
test('UX-01 historical priority order, cross-section rejection and persistence survive reload',async({page})=>{
  // The device order has to predate the migration. A user without that
  // record gets the migration's unknown-rank marker instead.
  await page.addInitScript(()=>{
    const key='pogoMyListOrder_v1:want-editor-local-uid:wishlist';
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
      version:1,owner:{uid:'want-editor-local-uid',username:'LocalTrainer'},
      priorities:{H:['Bulbasaur','Charmander','Pikachu'],M:['Squirtle','Snorlax'],L:['Eevee','Pidgey'],U:[]}
    }));
  });
  await openFixture(page);
  await expect(page.locator('#mylist-reorder-toggle,.drag-handle')).toHaveCount(0);
  const order=()=>page.evaluate(()=>currentMyListOrderModel().priorities);
  expect((await order()).H).toEqual(['Bulbasaur','Charmander','Pikachu']);
  await page.evaluate(()=>toggleReorderMode(true));
  const move=async (src,to)=>page.evaluate(([a,b])=>reorderMyListEntry(a,b),[src,to]);
  expect(await move('Pikachu','Bulbasaur')).toBe(true);
  await settled(page);
  await page.evaluate(()=>renderMyList());
  expect((await order()).H).toEqual(['Pikachu','Bulbasaur','Charmander']);
  expect(await move('Pikachu','Charmander')).toBe(true);
  await settled(page);
  expect(await move('Pikachu','Squirtle')).toBe(false);
  expect((await order()).H).toEqual(['Bulbasaur','Charmander','Pikachu']);
  expect(await move('Pikachu','Bulbasaur')).toBe(true);
  await settled(page);
  await page.evaluate(()=>movePriority('Pikachu','M'));
  await settled(page);
  const medium=['Squirtle','Snorlax','Pikachu'];
  expect((await order()).M).toEqual(medium);
  const record=()=>page.evaluate(()=>readMyListOrder('wishlist','LocalTrainer'));
  expect((await record()).priorities.M).toEqual(medium);
  const snapshot=await page.evaluate(()=>structuredClone(__editorFixture.remote));
  await page.reload();
  await page.evaluate(()=>window.__pogoEnsureFullApp('historical-order'));
  await page.waitForFunction(()=>typeof ensureAccountSyncRuntime==='function'&&window.__pogoStartup?.firebaseStartupSettledAt!=null);
  const {seedWantEditor}=require('./helpers/want-editor-application.cjs');
  expect((await page.evaluate(seedWantEditor,snapshot)).ok).toBe(true);
  await settled(page);
  expect((await record()).priorities.M).toEqual(medium);
  expect((await order()).M).toEqual(medium);
  expect(await page.evaluate(()=>readMyListOrder('wishlist','OtherTrainer'))).toBeNull();
  expect(await page.evaluate(()=>{
    const model=currentMyListOrderModel();
    return [
      persistMyListOrder({...model,owner:{...model.owner,uid:'another-local-owner'}}),
      persistMyListOrder({...model,owner:{...model.owner,username:'OtherTrainer'}}),
      persistMyListOrder(model,'wishlist','OtherTrainer')
    ];
  })).toEqual([false,false,false]);
  expect((await record()).priorities.M).toEqual(medium);
});

test('UX-01 handles and keyboard moves keep focus at all historical touch widths',async({page},info)=>{
  await install(page,original());
  const before=await entities(page);
  await page.locator('#trade-scope').selectOption('SHINY');
  const opener=page.locator('#combined-list .order-open');
  for(const width of [320,375,390,430]){
    await page.setViewportSize({width,height:780});
    await opener.click();
    const entries=page.locator('#special-order .rank-grid button');
    const names=()=>entries.locator('.rank-name').allTextContents();
    const initial=await names();
    expect(initial.length).toBeGreaterThanOrEqual(7);
    await expect(page.locator('#special-order .rank-grip')).toHaveCount(initial.length);
    await expect(entries.first().locator('.rank-grip')).toHaveCSS('touch-action','none');
    await entries.first().focus();
    await page.keyboard.press('Alt+ArrowDown');
    expect(await names()).toEqual([initial[1],initial[0],...initial.slice(2)]);
    await expect(entries.nth(1)).toBeFocused();
    if(info.project.use.hasTouch)await page.locator('[data-rank=last]').tap();
    else await page.locator('[data-rank=last]').click();
    expect(await names()).toEqual([...initial.slice(1),initial[0]]);
    await expect(entries.last()).toBeFocused();
    await page.locator('[data-rank=cancel]').click();
    await expect(opener).toBeFocused();
    expect(await page.evaluate(()=>getComputedStyle(document.body).overflowY)).not.toBe('hidden');
    expect(await entities(page)).toEqual(before);
  }
});

test('UX-01 a swipe cannot delete a row and canceling explicit removal restores it in place',async({page,browserName},info)=>{
  await page.setViewportSize({width:320,height:780});await openFixture(page);
  await page.locator('#wants-layout').click();
  const row=page.locator('.myrow[data-name="Bulbasaur"]'),name=row.locator('.myrow-name');
  await expect(row).toBeVisible();
  await row.scrollIntoViewIfNeeded();
  const before=await entities(page),box=await row.boundingBox();
  if(browserName==='chromium'&&info.project.use.hasTouch){
    const input=await page.context().newCDPSession(page);
    const finger=(type,x)=>input.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:box.y+box.height/2}]:[]});
    await finger('touchStart',180);
    for(let x=170;x>=70;x-=10)await finger('touchMove',x);
    await finger('touchEnd');await input.detach();
  }else{
    for(const [type,x] of [['touchstart',180],['touchmove',70],['touchend',null]]){
      await name.dispatchEvent(type,{touches:x?[{identifier:0,clientX:x,clientY:box.y+box.height/2}]:[]});
    }
  }
  await expect(page.locator('#combined-editor-modal')).toBeHidden();
  await expect(row).toBeVisible();
  expect(await row.evaluate(node=>node.style.transform)).toBe('');
  expect(await entities(page)).toEqual(before);
  await name.click();await page.locator('#wants-remove').click();
  await expect(page.locator('#confirm-want-remove')).toBeVisible();
  await page.locator('#want-remove-back').click();
  await page.locator('#combined-close').click();
  await expect(row).toBeVisible();
  await expect(name).toBeFocused();
  expect(await row.evaluate(node=>node.style.transform)).toBe('');
  expect(await entities(page)).toEqual(before);
});

test('A11Y-02 live add picker traverses every result, wraps, resets and supports pointer selection',async({page},info)=>{
  await openFixture(page);
  const input=page.locator('#wants-add-name'),list=page.locator('#wants-add-name-suggestions'),options=list.getByRole('option');
  await input.fill('a');await expect(options).toHaveCount(25);
  for(let i=0;i<30;i++){
    await input.press('ArrowDown');
    await expect(input).toHaveAttribute('aria-activedescendant','wants-add-name-suggestions-'+(i%25));
    await expect(options.nth(i%25)).toHaveAttribute('aria-selected','true');
    if(i===24){
      const row=await options.last().boundingBox(),panel=await list.boundingBox();
      expect(row.y).toBeGreaterThanOrEqual(panel.y-1);
      expect(row.y+row.height).toBeLessThanOrEqual(panel.y+panel.height+1);
    }
  }
  await input.press('Enter');await expect(input).toHaveAttribute('aria-expanded','false');
  await expect(page.locator('#combined-editor-modal')).toBeVisible();
  await expect(page.locator('#combined-name')).not.toHaveValue('');
  await page.locator('#combined-close').click();
  await input.fill('pika');await input.press('ArrowDown');
  await expect(input).toHaveAttribute('aria-activedescendant','wants-add-name-suggestions-0');
  await input.fill('bulba');await expect(input).not.toHaveAttribute('aria-activedescendant',/.+/);
  await input.press('ArrowDown');await input.press('Escape');
  await expect(input).toHaveAttribute('aria-expanded','false');await expect(input).toBeFocused();
  await input.fill('char');
  if(info.project.use.hasTouch)await options.first().tap();
  else await options.first().click();
  await expect(page.locator('#combined-editor-modal')).toBeVisible();
  await expect(page.locator('#combined-name')).toHaveValue(/^Char/i);
});

test('PERF-01 and PERF-02 keep decorative work local and bounded',async({page})=>{
  await openFixture(page);
  await page.waitForFunction(()=>_scaleDetectActive===0,null,{timeout:10_000});
  const metrics=await page.evaluate(async()=>{
    const originalFetch=window.fetch,originalScaleRunner=_runSpriteScaleDetection;
    let typeRequests=0;
    window.fetch=async url=>{if(String(url).includes('pokeapi.co'))typeRequests++;return originalFetch(url);};
    document.getElementById('combined-list').replaceChildren();
    const host=document.createElement('div');host.id='type-stress';host.style.cssText='position:fixed;inset:0;z-index:99999;overflow:auto;background:white';
    host.innerHTML=Array.from({length:1000},(_,index)=>`<div class="myrow" data-dex="${index+1}" style="height:58px"></div>`).join('');document.body.append(host);
    const typeStartedAt=performance.now();applyTypeColors(host);const typeCpu=performance.now()-typeStartedAt;
    const coloredTypes=host.querySelectorAll('.myrow[style*="--type-color"]').length;

    let opticalStarted=0,opticalActive=0,opticalPeak=0;
    _runSpriteScaleDetection=async url=>{opticalStarted++;opticalActive++;opticalPeak=Math.max(opticalPeak,opticalActive);await new Promise(resolve=>setTimeout(resolve,4));opticalActive--;spriteScaleCache[url]={scale:1,cx:.5,cy:.5,t:Date.now()};};
    spriteScaleCache={};_scaleDetectInflight.clear();_scaleDetectQueue.length=0;_scaleDetectActive=0;
    const spriteStartedAt=performance.now();for(let index=0;index<1000;index++)spriteImg((index%1025)+1,34,'stress-sprite',`Pokemon ${index}`);const markupProbes=opticalStarted,spriteCpu=performance.now()-spriteStartedAt;
    const probes=Array.from({length:20},(_,index)=>detectSpriteScale(`https://img.example/${index}.png`));
    await new Promise(resolve=>setTimeout(resolve,0));const loadedProbes=opticalStarted;
    await Promise.all(probes);
    host.remove();window.fetch=originalFetch;_runSpriteScaleDetection=originalScaleRunner;
    return{typeRequests,coloredTypes,typeCpu,markupProbes,loadedProbes,opticalPeak,spriteCpu};
  });
  expect(metrics.typeRequests).toBe(0);expect(metrics.coloredTypes).toBe(1000);expect(metrics.typeCpu).toBeLessThan(50);
  expect(metrics.markupProbes).toBe(0);expect(metrics.loadedProbes).toBe(4);expect(metrics.opticalPeak).toBeLessThanOrEqual(4);
  console.log(`LAUNCH_FIX_PERF ${JSON.stringify(metrics)}`);
});

test('historical order and priority completions cannot write ranks into another list',async({page})=>{
  await openFixture(page);
  const result=await page.evaluate(async()=>{
    toggleReorderMode(true);
    const home=myListType,other='gmax',owner=cur;
    const key=myListOrderStorageKey(other,owner);
    const incoming=()=>localStorage.getItem(key);
    const before=incoming();
    const authority=accountSyncMutationAuthority,save=writeList;
    try{
      let release;
      accountSyncMutationAuthority=()=>new Promise(resolve=>{release=resolve;});
      const move=reorderMyListEntry('Pikachu','Bulbasaur');
      myListType=other;
      release({mode:'legacy'});
      const moved=await move,afterOrder=incoming();
      myListType=home;
      writeList=()=>new Promise(resolve=>{release=resolve;});
      const priority=movePriority('Pikachu','M');
      myListType=other;
      release(true);
      await priority;
      return{home,other,before,moved,afterOrder,afterPriority:incoming()};
    }finally{
      myListType=home;writeList=save;accountSyncMutationAuthority=authority;
    }
  });
  expect(result.home).not.toBe(result.other);
  expect.soft(result.moved).toBe(false);
  expect.soft(result.afterOrder).toEqual(result.before);
  expect(result.afterPriority).toEqual(result.before);
});

test('form numbers filter Add results without borrowing another species’ Dex prefix',async({page})=>{
  await openFixture(page);
  const input=page.locator('#wants-add-name');
  const options=page.locator('#wants-add-name-suggestions [role=option]');
  const before=await entities(page);
  await input.fill('Spinda 2');
  await expect(options).toHaveText(['Spinda (Form 2)']);
  await input.fill('porygon2');
  await expect(options.first()).toHaveText('Porygon2');
  expect((await options.allTextContents()).every(t=>t.startsWith('Porygon2'))).toBe(true);
  await input.fill('Spinda 15');
  await expect(input).toHaveAttribute('aria-expanded','false');
  await expect(options).toHaveCount(0);
  for(const query of ['#0025','dex 025','25','No. 25']){
    await input.fill(query);
    await expect(options.first()).toHaveText(/^Pikachu\s*#25$/);
  }
  await input.fill('Pikachu #25');
  await expect(options.first()).toHaveText('Pikachu');
  await input.fill('Spinda 327');
  await expect(options.first()).toHaveText('Spinda');
  await input.fill('Spinda form 2');
  await input.press('ArrowDown');await input.press('Enter');
  await expect(page.locator('#combined-editor-modal')).toBeVisible();
  await expect(page.locator('#combined-name')).toHaveValue('Spinda (Form 2)');
  await page.locator('#combined-close').click();
  expect(await entities(page)).toEqual(before);
});

test('an empty Add search explains how to recover without replacing a draft or swallowing Escape',async({page})=>{
  await openFixture(page);
  const input=page.locator('#wants-add-name');
  const feedback=page.locator('#wants-add-name-empty');
  const before=await entities(page);
  for(const [locale,term] of [['en','Dex number'],['ja','図鑑番号'],['es','Pokédex'],['de','Pokédex']]){
    await page.evaluate(lang=>changeInterfaceLocale(lang),locale);
    await input.fill('Spinda 15');
    await expect(feedback).toHaveAttribute('role','status');
    await expect(feedback).toBeVisible();
    await expect(feedback).toContainText(term);
    await expect(input).toHaveAttribute('aria-expanded','false');
    const {inside,overflow}=await feedback.evaluate(el=>{
      const {left,right}=el.getBoundingClientRect();
      return {inside:left>=0&&right<=innerWidth,overflow:el.scrollWidth-el.clientWidth};
    });
    expect(inside).toBe(true);expect(overflow).toBeLessThanOrEqual(1);
    await input.press('Escape');
    await expect(feedback).toBeHidden();
    await expect(input).toHaveValue('Spinda 15');await expect(input).toBeFocused();
    await input.fill('Spinda 9');await expect(feedback).toBeVisible();
    await input.fill('');await expect(feedback).toBeHidden();
  }
  await input.fill('Spinda 9');await input.press('Tab');await expect(feedback).toBeHidden();
  await input.fill('Spinda 2');await expect(feedback).toBeHidden();
  expect(await entities(page)).toEqual(before);
});
