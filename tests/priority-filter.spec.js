const {test,expect}=require('@playwright/test');
const {normalFixture,settled,fixture}=require('./helpers/usability-fixture.cjs');
const filter=(page,key)=>page.locator(`[data-wants-priority-filter="${key}"]`);
test('priority views count actual rows, preserve selected/full share scopes and update after canonical edits',async({page})=>{
 await normalFixture(page);
 expect(await page.evaluate(()=>addManagedIntentEntries('lf',[{name:'Charmander',p:'M'},{name:'Squirtle',p:'L'},{name:'Bulbasaur',shiny:true}]))).toBe(true);await settled(page);
 await expect(page.locator('.wants-row')).toHaveCount(4);
 for(const [key,count]of Object.entries({ALL:4,H:1,M:1,L:1}))await expect(filter(page,key).locator('.wants-filter-count')).toHaveText(String(count));
 const original=await page.evaluate(()=>({entries:productDeclarations().entries,all:productScopeEntries('full'),top:productScopeEntries('top'),writes:__normal.writes.length}));
 await page.locator('#wants-select-toggle').click();await page.locator('.wants-row[data-name="Pikachu"] input').check();
 await filter(page,'M').focus();await page.keyboard.press('Enter');await expect(filter(page,'M')).toHaveAttribute('aria-pressed','true');await expect(page.locator('.wants-row')).toHaveCount(1);
 await expect(page.locator('#wants-selection-filter-note')).toContainText('1 selected in other priorities');
 expect(await page.evaluate(()=>productScopeEntries('selected').map(e=>e.name))).toEqual(['Pikachu']);
 expect(await page.evaluate(()=>productScopeEntries('full'))).toEqual(original.all);expect(await page.evaluate(()=>productScopeEntries('top'))).toEqual(original.top);
 expect(await page.evaluate(()=>__normal.writes.length)).toBe(original.writes);
 // Copy and file export retain their explicit scope while the Medium view is active.
 await page.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__copiedText=text;}}});openProductShare('text');});
 await page.locator('#product-share-text button').click();
 for(const name of ['Pikachu','Charmander','Squirtle','Bulbasaur'])expect(await page.evaluate(()=>__copiedText)).toContain(name);
 await page.locator('#product-share-scope').selectOption('selected');await page.locator('#product-share-text button').click();
 expect(await page.evaluate(()=>__copiedText)).toContain('Pikachu');expect(await page.evaluate(()=>__copiedText)).not.toContain('Charmander');
 await page.locator('#product-share-format').selectOption('markdown');
 await expect(page.locator('[data-full-list-export]').first()).toBeDisabled();await expect(page.locator('[data-full-list-export]').last()).toBeDisabled();
 await page.locator('#product-share-scope').selectOption('full');
 await page.locator('#product-share-format').selectOption('csv');const downloaded=page.waitForEvent('download');await page.locator('#product-share-csv [data-full-list-export]').click();
 const csv=require('node:fs').readFileSync(await(await downloaded).path(),'utf8');
 for(const name of ['Pikachu','Charmander','Squirtle','Bulbasaur'])expect(csv).toContain(name);
 await page.locator('#product-share-modal .mact button').click();

 await page.locator('.wants-row[data-name="Charmander"] .wants-name').click();await require('./helpers/current-want-controls.cjs').priority(page,'L');await page.locator('#combined-save').click();await settled(page);
 await expect(page.locator('.wants-row')).toHaveCount(0);await expect(page.locator('#combined-list')).toContainText('No Pokémon with Medium priority');
 await expect(filter(page,'M').locator('.wants-filter-count')).toHaveText('0');await expect(filter(page,'L').locator('.wants-filter-count')).toHaveText('2');
 await filter(page,'ALL').click();await expect(page.locator('.wants-row')).toHaveCount(4);await expect(page.locator('.wants-row[data-name="Pikachu"] input')).toBeChecked();
 await expect(page.locator('#wants-selection-filter-note')).toBeHidden();await expect(page.locator('[data-wants-section="SHINY"] .wants-section-title')).toHaveText('Special trades');
 // Add priority still controls additions, independently of the view selector.
 await filter(page,'H').click();expect(await page.evaluate(()=>addManagedIntentEntries('lf',[{name:'Eevee',p:'M'}]))).toBe(true);await settled(page);
 await expect(page.locator('.wants-row')).toHaveCount(1);await expect(filter(page,'M').locator('.wants-filter-count')).toHaveText('1');
 await page.evaluate(()=>setWantsFindOpen(true));await page.locator('#combined-filter').fill('no such pokemon');await expect(page.locator('.wants-row')).toHaveCount(0);await expect(filter(page,'ALL').locator('.wants-filter-count')).toHaveText('5');
 await page.evaluate(()=>stopAccountSyncRuntime());
});
test('priority selection is local to account, all includes unprioritized rows, empty choices remain usable',async({page})=>{
 await fixture(page);await page.setViewportSize({width:390,height:844});
 await page.evaluate(()=>{allData.users[cur].specialTradeBoard={lf:[],ft:[]};for(const type of ['wishlist','dynamax','gmax','costumes'])allData[type][cur]={};renderMyList();});
 for(const key of ['ALL','H','M','L']){await expect(filter(page,key).locator('.wants-filter-count')).toHaveText('0');await filter(page,key).click();await expect(filter(page,key)).toHaveAttribute('aria-pressed','true');expect((await filter(page,key).boundingBox()).height).toBeGreaterThanOrEqual(44);}
 await expect(page.locator('#combined-list')).toContainText('No Pokémon with Low priority');
 await page.evaluate(()=>{cur='OtherPreviewOwner';allData.users[cur]={};for(const type of ['wishlist','dynamax','gmax','costumes'])allData[type][cur]={};renderMyList();});
 await expect(filter(page,'ALL')).toHaveAttribute('aria-pressed','true');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('empty trade and appearance filters name the active choice in all interface languages',async({page})=>{
 await fixture(page);
 await page.evaluate(()=>{
   allData.users[cur].specialTradeBoard={lf:[],ft:[]};
   for(const type of ['wishlist','dynamax','gmax','costumes'])allData[type][cur]={};
   renderMyList();
 });
 const scope=page.locator('#trade-scope'),empty=page.locator('#combined-list .empty');
 for(const locale of ['en','de','es','ja']){
   await page.evaluate(lang=>changeInterfaceLocale(lang),locale);
   for(const value of ['BACKGROUND','EVERYDAY','SHINY','SPARKLE','UNRANKED']){
     await scope.selectOption(value);
     const label=await scope.locator('option:checked').textContent();
     expect(label.trim().length).toBeGreaterThan(0);
     await expect(empty).toHaveAttribute('role','status');
     expect(await empty.innerText()).not.toMatch(/undefined|null|\{filter\}|apri\./);
     await expect(empty).toContainText(label);
     await expect(page.locator('#fold-wants')).toBeDisabled();
   }
   await filter(page,'ALL').click();
   await expect(page.locator('#wants-combine')).toBeHidden();
   await expect(page.locator('#wants-add-name')).toBeEnabled();
 }
});

test('special trades and wants with no priority complete the visible totals and preserve selection and search',async({page})=>{
 const {installPriorityReviewFixture}=require('./helpers/my-list-priority-fixture.cjs');
 await installPriorityReviewFixture(page);
 const original=await page.evaluate(()=>productDeclarations().entries);
 const scope=page.locator('#trade-scope'),rows=page.locator('.wants-row');
 await page.setViewportSize({width:320,height:720});
 const counts={ALL:18,H:3,M:4,L:2,SHINY:3,UNRANKED:6};
 for(const locale of ['en','de','es','ja']){
   await page.evaluate(lang=>changeInterfaceLocale(lang),locale);
   for(const [key,count] of Object.entries(counts)){
     const item=filter(page,key),rect=await item.boundingBox();
     await expect(item.locator('.wants-filter-count')).toHaveText(String(count));
     expect(rect.width).toBeGreaterThanOrEqual(44);
     expect(rect.height).toBeGreaterThanOrEqual(44);
     if(key!=='ALL')await expect(item).toHaveAccessibleName((await scope.locator('option[value="'+key+'"]').textContent())+' '+count);
     expect(await item.evaluate(node=>node.scrollWidth<=node.clientWidth+1&&node.scrollHeight<=node.clientHeight+1)).toBe(true);
   }
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 await page.evaluate(()=>changeInterfaceLocale('en'));
 await page.locator('#wants-select-toggle').click();
 await rows.filter({hasText:'Snorlax'}).locator('input').check();
 await filter(page,'SHINY').focus();await page.keyboard.press('Enter');
 await expect(filter(page,'SHINY')).toBeFocused();await expect(scope).toHaveValue('SHINY');
 await expect(rows).toHaveCount(3);
 await expect(page.locator('#wants-selection-filter-note')).toContainText('1 selected');
 await scope.selectOption('UNRANKED');await expect(filter(page,'UNRANKED')).toHaveAttribute('aria-pressed','true');
 await expect(rows).toHaveCount(6);
 await page.locator('#wants-list-tools summary').click();
 await page.locator('#wants-list-tools button[onclick*="setWantsFindOpen"]').click();
 await page.locator('#combined-filter').fill('Squirtle');await expect(rows).toHaveCount(1);
 await expect(rows.first()).toHaveAttribute('data-name','Squirtle');
 await filter(page,'SHINY').click();await expect(rows).toHaveCount(0);
 await expect(filter(page,'UNRANKED').locator('.wants-filter-count')).toHaveText('6');
 await page.locator('#wants-result [data-i18n="wantsView.all"]').click();await expect(rows).toHaveCount(1);
 await page.locator('#wants-find button').click();
 await expect(rows).toHaveCount(18);await expect(rows.filter({hasText:'Snorlax'}).locator('input')).toBeChecked();
 expect(await page.evaluate(()=>productDeclarations().entries)).toEqual(original);
});

for(const width of [320,1440])test('a distant match comes first, reveal works from a folded section and full copies stay intact at '+width,async({page})=>{
 await page.setViewportSize({width,height:750});
 await require('./helpers/my-list-priority-fixture.cjs').installPriorityReviewFixture(page,{large:true});
 const sections=page.locator('#combined-list > .wants-section');
 const order=()=>sections.evaluateAll(nodes=>nodes.map(el=>el.dataset.wantsSection));
 const previousOrder=await order(),initial=await page.evaluate(()=>JSON.stringify(allData));
 const high=page.locator('#combined-list > [data-wants-section=H] [data-contextual-copy]').first();
 const full=await high.getAttribute('data-contextual-copy');
 await page.locator('#fold-wants').click();
 await page.locator('#wants-list-tools summary').click();
 await page.locator('#wants-list-tools button[onclick*="setWantsFindOpen"]').click();
 const input=page.locator('#combined-filter');
 await input.fill('Squirtle');
 await expect(page.locator('#wants-result')).toContainText('Matches: 1 of 1004');
 expect((await order())[0]).toBe('XXS');
 await expect(input).toBeFocused();
 await expect(page.locator('#combined-list .wants-row')).toHaveCount(0);
 await expect(page.locator('#combined-list .other-copy-note')).toBeVisible();
 await expect(page.locator('#combined-list .wants-search-scope:visible')).toHaveCount(0);
 await expect(high).toHaveAccessibleDescription(/Copies the whole High section/);
 await page.keyboard.press('Enter');
 const target=page.locator('#combined-list .wants-row[data-name=Squirtle]');
 await expect(target.locator('.wants-name')).toBeFocused({timeout:2000});await expect(target).toBeInViewport({ratio:1});
 await expect(page.locator('#combined-editor-modal')).toBeHidden();
 await expect(high).toBeVisible();await high.click();
 expect(await page.evaluate(()=>__priorityReviewCopied)).toEqual(full);
 await input.fill('nothing-matches-this');await input.press('Enter');
 await expect(page.locator('#wants-result')).toContainText('No matches');
 await expect(input).toBeFocused();
 // Press Enter as soon as the query changes, before a delayed render fires.
 await input.fill('Psyduck');await input.press('Enter');
 await expect(page.locator('.wants-row[data-name=Psyduck] .wants-name')).toBeFocused();
 await input.fill('Squirtle');await expect(page.locator('#wants-result')).toContainText('Matches: 1 of 1004');
 await page.locator('#wants-result [data-jump-match]').click();
 await expect(target.locator('.wants-name')).toBeFocused();
 await page.locator('#wants-find button').click();
 expect(await order()).toEqual(previousOrder);
 await expect(page.locator('#combined-list .other-copy-note')).toHaveCount(0);
 await expect(high).not.toHaveAttribute('aria-describedby',/.+/);
 await expect(page.locator('#combined-list > [data-wants-section=H] .mylist-priority-toggle')).toHaveAttribute('aria-expanded','false');
 expect(await page.evaluate(()=>JSON.stringify(allData))).toEqual(initial);
});

test('the match count stays under the pointer through filtering and releases to the latest result',async({page})=>{
 await page.setViewportSize({width:1440,height:750});
 const {installPriorityReviewFixture,PRIORITY_REVIEW_NOW}=require('./helpers/my-list-priority-fixture.cjs');
 await installPriorityReviewFixture(page,{large:true});
 await page.locator('#fold-wants').click();
 await page.locator('#wants-list-tools summary').click();
 await page.locator('#wants-list-tools button[onclick*="setWantsFindOpen"]').click();
 const input=page.locator('#combined-filter'),jump=page.locator('#wants-result [data-jump-match]');
 const match=name=>page.locator('#combined-list .wants-row[data-name="'+name+'"] .wants-name');
 await input.fill('Squirtle');await input.press('Enter');
 await expect(match('Squirtle')).toBeFocused();
 await input.fill('Psyduck');await input.press('Enter');
 await expect(match('Psyduck')).toBeFocused();

 // Make the debounce expire between a real pointer press and release.
 await page.clock.install({time:new Date(PRIORITY_REVIEW_NOW)});
 await page.clock.pauseAt(new Date(PRIORITY_REVIEW_NOW+60000));
 async function pressDuringSearch(value){
  await input.fill(value);
  const box=await jump.boundingBox();
  const x=box.x+box.width/2,y=box.y+box.height/2;
  await page.mouse.move(x,y);await page.mouse.down();
  await page.clock.runFor(180);
  expect(await jump.evaluate((button,{x,y})=>button.contains(document.elementFromPoint(x,y)),{x,y})).toBe(true);
 }
 await pressDuringSearch('Squirtle');await page.mouse.up();
 await expect(match('Squirtle')).toBeFocused();
 // A drag away must still finish filtering, without activating the shortcut.
 await pressDuringSearch('Psyduck');await page.mouse.move(2,2);await page.mouse.up();
 await page.clock.runFor(180);
 await expect(match('Psyduck')).toBeVisible();
 await expect(match('Psyduck')).not.toBeFocused();
 await expect(match('Squirtle')).toHaveCount(0);
 expect(await page.evaluate(()=>JSON.stringify(allData)===__priorityReviewData)).toBe(true);
});

for(const selecting of [false,true])test('Show more focuses the first new card even on the last page'+(selecting?' in selection mode':''),async({page})=>{
 await page.setViewportSize({width:390,height:840});
 await require('./helpers/my-list-priority-fixture.cjs').installPriorityReviewFixture(page,{large:true});
 if(selecting)await page.locator('#wants-select-toggle').click();
 await filter(page,'H').click();
 const more=page.locator('#combined-list .wants-show-more'),rows=page.locator('#combined-list .wants-row');
 const initial=await page.evaluate(()=>JSON.stringify(allData));
 for(const [first,next] of [[120,240],[240,330]]){
   await expect(rows).toHaveCount(first);
   await more.focus();await page.keyboard.press('Enter');
   await expect(rows).toHaveCount(next);
   const firstNew=rows.nth(first);
   await expect(firstNew.locator(selecting?'.wants-select':'.wants-name')).toBeFocused({timeout:2000});
   await expect(firstNew).toBeInViewport({ratio:1});
   await expect(page.locator('#combined-editor-modal')).toBeHidden();
 }
 await expect(more).toHaveCount(0);await expect(page.locator('.wants-select:checked')).toHaveCount(0);
 expect(await page.evaluate(()=>JSON.stringify(allData))).toBe(initial);
});

test('filter groups and the layout switch keep their labels as languages, views and priorities change',async({page})=>{
  const {installPriorityReviewFixture}=require('./helpers/my-list-priority-fixture.cjs');
  await installPriorityReviewFixture(page);
  const scope=page.locator('#trade-scope'),layout=page.locator('#wants-layout');
  const initial=await page.evaluate(()=>JSON.stringify(allData));
  for(const [lang,width]of [['de',320],['es',701],['ja',390],['en',1440]]){
    await page.setViewportSize({width,height:780});
    await page.evaluate(l=>changeInterfaceLocale(l),lang);
    const labels=await page.evaluate(()=>['wantsView.tradeType','wantEditor.preferences','wantEditor.listPriority','wantsView.showRows','wantsView.showCards'].map(key=>i18nCore.t(key)));
    expect(labels.every(text=>!!text&&!text.includes('.'))).toBe(true);
    expect(await scope.locator('optgroup').evaluateAll(groups=>groups.map(group=>[group.label,...Array.from(group.children,o=>o.value)]))).toEqual([
      [labels[0],'EVERYDAY','SHINY'],[labels[1],'SPARKLE','BACKGROUND'],[labels[2],'H','M','L','UNRANKED']
    ]);
    await scope.selectOption('SPARKLE');
    await expect(scope).toHaveAttribute('data-extra-filter','true');
    await filter(page,'H').click();
    await expect(scope).toHaveValue('H');await expect(scope).toHaveAttribute('data-extra-filter','false');
    await expect(layout).toHaveAccessibleName(labels[3]);
    await layout.focus();await page.keyboard.press('Enter');
    await expect(layout).toBeFocused();await expect(layout).toHaveAccessibleName(labels[4]);
    await expect(page.locator('#combined-list')).not.toHaveClass(/compact-wants/);
    await expect(page.locator('.wants-row')).toHaveCount(3);
    await layout.click();await expect(layout).toHaveAccessibleName(labels[3]);
    await expect(page.locator('#combined-list')).toHaveClass(/compact-wants/);
    await expect(scope).toHaveValue('H');
    for(const button of [scope,layout,page.locator('#fold-wants')]){
      const box=await button.boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(44);expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.x+box.width).toBeLessThanOrEqual(width);
    }
  }
  expect(await page.evaluate(()=>JSON.stringify(allData))).toBe(initial);
});
