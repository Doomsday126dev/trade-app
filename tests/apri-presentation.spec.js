const {test,expect}=require('@playwright/test');
const {normalFixture,fixture,settled}=require('./helpers/usability-fixture.cjs');
const records=require('../data/reviewed-consolidated-shiny-assets.json').records;
const events=require('./helpers/presentation-events.cjs');
async function noOverflow(page){expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
async function seedList(page){
 await normalFixture(page);await page.evaluate(async()=>{const e=accountSyncCanonicalEntities.find(e=>!e.deleted&&e.entityType==='tradeEntry'&&accountSyncCatalogEntryForId(e.identity.catalogId)?.name==='Pikachu');await applyAccountSyncTradeMutations([{kind:'delete',entityType:'tradeEntry',entityId:e.entityId}],(await accountSyncMutationAuthority()).controller);});await settled(page);
 // Use reviewed local costumes with exact normal and Shiny artwork for offline QA.
 const chosen=[...records.slice(0,18),...records.slice(120,138)];
 expect(await page.evaluate(input=>addManagedIntentEntries('lf',input),chosen.map((r,i)=>({name:r.name,no:r.no,p:i<18?'H':i<28?'M':'L',shiny:i%3===0,gender:r.sourceGenders.includes('f')&&i%4===0?'f':r.sourceGenders[0]})))).toBe(true);await settled(page);
}
for(const width of [390,820,1440])test(`Apri themes preserve 36-row list and tab layout at ${width}`,async({page},info)=>{
 await page.setViewportSize({width,height:width===390?844:1000});await seedList(page);
 for(const theme of ['light','dark']){
  await page.evaluate(theme=>{applyTheme(theme);switchTab('mylist');renderMyList();},theme);
  await expect(page.locator('.wants-row')).toHaveCount(36);
  await page.locator('.wants-row img').evaluateAll(async imgs=>{for(const image of imgs){image.loading='eager';try{await image.decode();}catch{throw Error('Failed '+image.getAttribute('src'));}if(!image.naturalWidth)throw Error('Missing exact sprite');}});
  await expect(page.locator('#toast')).toBeHidden({timeout:10000});await noOverflow(page);
  await expect(page.locator('.wants-row').first()).toHaveCSS('opacity','1');
  await expect(page.locator('#wants-add-name')).toHaveCSS('border-top-color',theme==='light'?'rgb(133, 131, 125)':'rgb(129, 133, 142)');
  await expect(page.locator('.myrow-trait.shiny')).toHaveCount(12);await expect(page.locator('.wants-name .sr-only').first()).toContainText('Shiny');

  await page.screenshot({path:`${process.env.APRI_REVIEW||info.outputPath()}/${info.project.name}-mylist-${width}-${theme}.png`,fullPage:true,animations:'disabled'});await page.screenshot({path:`${process.env.APRI_REVIEW||info.outputPath()}/${info.project.name}-mylist-${width}-${theme}-viewport.png`,animations:'disabled'});
  await expect(page.locator('[data-wants-priority-filter="ALL"] .wants-filter-count')).toHaveText('36');
  // Four of the ten Medium seeds are Shiny and belong to Special trades.
  await expect(page.locator('.wants-row[data-wants-section="SHINY"]')).toHaveCount(12);
  await page.locator('[data-wants-priority-filter="M"]').click();
  await expect(page.locator('.wants-row')).toHaveCount(6);
  await expect(page.locator('.wants-row[data-wants-section="M"]')).toHaveCount(6);
  await page.screenshot({path:`${process.env.APRI_REVIEW||info.outputPath()}/${info.project.name}-priority-medium-${width}-${theme}-viewport.png`,animations:'disabled'});
  await page.locator('[data-wants-priority-filter="ALL"]').click();

  const first=page.locator('.wants-row').first();await expect(first).toHaveCSS('opacity','1');
  await page.locator('#nav-more').click();await expect(page.locator('#tab-more .more-profile')).toHaveCount(1);await noOverflow(page);
  await page.screenshot({path:`${process.env.APRI_REVIEW||info.outputPath()}/${info.project.name}-more-${width}-${theme}.png`,fullPage:true,animations:'disabled'});await page.screenshot({path:`${process.env.APRI_REVIEW||info.outputPath()}/${info.project.name}-more-${width}-${theme}-viewport.png`,animations:'disabled'});
  await page.locator('#tab-more [onclick*="appearance"]').click();await expect(page.locator('#settings-modal')).toBeVisible();await page.locator('#settings-modal').getByRole('button',{name:'Close settings',exact:true}).click();await expect(page.locator('#settings-modal')).toBeHidden();
  await page.evaluate(events=>{_eventData={events,raids:[],fetchedAt:Date.now()};_eventLoadState='ready';eventLastAttemptAt=Date.now();eventCalendarDate='2026-10-27';eventAllSchedule=false;switchTab('schedule');renderEventsOnly();},events);
  await expect(page.locator('.event-agenda-card')).toHaveCount(5);
  await expect(page.locator('.event-agenda-card').first()).toHaveAttribute('data-event-id','raid-review');
  if(width===390)expect((await page.locator('.event-agenda-card').first().boundingBox()).y).toBeLessThan(350);
await expect(page.locator('.event-agenda-card[data-event-id="raid-review"]')).toContainText('Origin Forme');await expect(page.locator('.event-agenda-card[data-event-id="hour-review"]')).toContainText('2× catch XP');await noOverflow(page);
  await page.screenshot({path:`${process.env.APRI_REVIEW||info.outputPath()}/${info.project.name}-events-${width}-${theme}.png`,fullPage:true,animations:'disabled'});await page.screenshot({path:`${process.env.APRI_REVIEW||info.outputPath()}/${info.project.name}-events-${width}-${theme}-viewport.png`,animations:'disabled'});
 }
 await page.evaluate(()=>stopAccountSyncRuntime());
});
test('Trainers distinguish direct lookup, saved demand, and publication time without extra reads',async({page},info)=>{
 await page.setViewportSize({width:1440,height:1000});await fixture(page);
 await page.evaluate(async()=>{
  const store=ensureTrainerHistoryStore();store.clear();store.toggleFavorite('ReviewTrainerA');store.toggleFavorite('ReviewTrainerB');
  favoriteShareSessionCache=favoriteShareSessionCacheData.createFavoriteShareSessionCache({repository:{read:async name=>({ok:true,value:{version:1,username:name,profile:{},lists:{wishlist:{Pikachu:'H'},dynamax:{},gmax:{},costumes:{}},publishedListTypes:['wishlist','dynamax','gmax','costumes'],updatedAt:name==='ReviewTrainerA'?Date.parse('2026-10-26T14:35:00Z'):0}})},validateProjection:publicSharePublicationDomain.publicShareProjectionStatus,projectSnapshot:favoritePokemonBrowseDomain.projectSnapshot});
  favoriteShareSessionCache.activate({uid:auth.currentUser.uid,username:cur});
  const favorites=favoriteShareSessionCache.syncFavorites(store.read().favorites);await Promise.all(favorites.map(f=>favoriteShareSessionCache.readFavorite(f)));
  switchTab('find');setTrainerDiscoveryMode('favorites');await renderTrainerQuickLists();
 });
 await expect(page.locator('.favorite-publication')).toHaveCount(2);await expect(page.locator('.favorite-publication time')).toHaveCount(1);await expect(page.locator('.favorite-publication').filter({hasNot:page.locator('time')})).toHaveText('Last updated—');await expect(page.locator('.favorite-publication').first()).toHaveAttribute('aria-label',/Not the trainer’s last sign-in/);
 for(const width of [1440,390])for(const theme of ['light','dark']){await page.setViewportSize({width,height:width===390?844:1000});await page.evaluate(t=>applyTheme(t),theme);await noOverflow(page);await page.screenshot({path:`${process.env.APRI_REVIEW||info.outputPath()}/${info.project.name}-favorites-${width}-${theme}.png`,fullPage:true,animations:'disabled'});await page.screenshot({path:`${process.env.APRI_REVIEW||info.outputPath()}/${info.project.name}-favorites-${width}-${theme}-viewport.png`,animations:'disabled'});}
 await page.locator('#trainer-mode-trainers').click();await expect(page.locator('#find-trainer-description')).toContainText('No Favorite required');
 for(const width of [1440,390])for(const theme of ['light','dark']){await page.setViewportSize({width,height:width===390?844:1000});await page.evaluate(t=>applyTheme(t),theme);await noOverflow(page);await page.screenshot({path:`${process.env.APRI_REVIEW||info.outputPath()}/${info.project.name}-trainers-lookup-${width}-${theme}-viewport.png`,animations:'disabled'});}

 await page.locator('#trainer-mode-pokemon').click();
 await expect(page.locator('#favorite-browse-input')).toBeFocused();
 await expect(page.locator('#find-trainer-description')).toHaveText('Search your Favorites’ shared requests. A request doesn’t mean the trainer has one to trade.');
});
test('populated trainer lookup opens the selected published list with keyboard and no owner writes',async({page},info)=>{
 await fixture(page);
 await page.evaluate(records=>{
  allData.loginDirectory={ReviewTrainerA:{ready:true},ReviewTrainerB:{ready:true}};
  window.__previewReads=[];window.__trustedWrites=[];
  loadPublicShareData=async username=>{
   window.__previewReads.push(username);
   const declarations=records.map((r,i)=>({intent:'lf',name:r.name,category:'costumes',p:i<2?'H':i<4?'M':'L',mod:'',gender:r.sourceGenders[0],backgroundId:'',note:'',lucky:false,shiny:true,xxl:false,xxs:false}));
   const snapshot={version:2,username,profile:{bio:'Synthetic shared list for design review.'},lists:{wishlist:{},dynamax:{},gmax:{},costumes:{}},declarations,declarationCount:declarations.length,publishedListTypes:['wishlist','dynamax','gmax','costumes'],updatedAt:Date.parse('2026-10-26T14:35:00Z')};
   if(!applyPublicShareSnapshot(selectedTrainerData(username),snapshot))throw Error('Invalid synthetic public snapshot');
   allData=runtimeDataWithSelectedTrainer(allData);
   return {ok:true,username,snapshot};
  };
  switchTab('find');setTrainerDiscoveryMode('trainers');
 },records.slice(0,6));
 await page.locator('#find-trainer-input').fill('ReviewTrainer');
 await expect(page.locator('.trainer-suggestion')).toHaveCount(2);
 await expect(page.locator('.trainer-suggestion-name').first()).toHaveText('ReviewTrainerA');
 for(const width of [1440,390])for(const theme of ['light','dark']){
  await page.setViewportSize({width,height:width===390?844:1000});await page.evaluate(t=>applyTheme(t),theme);
  await noOverflow(page);await page.screenshot({path:`${process.env.APRI_REVIEW||info.outputPath()}/${info.project.name}-trainers-results-${width}-${theme}-viewport.png`,animations:'disabled'});
 }
 await page.locator('#find-trainer-input').focus();await page.keyboard.press('ArrowDown');await expect(page.locator('.trainer-suggestion[aria-selected=true] .trainer-suggestion-name')).toHaveText('ReviewTrainerB');await page.keyboard.press('Enter');
 await expect(page.locator('#share-view')).toHaveClass(/active/);await expect(page.locator('#share-hdr')).toContainText('ReviewTrainerB');
 await page.locator('#share-list-tabs [data-list-type=costumes]').click();await expect(page.locator('#share-list-out .share-pcard')).toHaveCount(6);await expect(page.locator('#share-list-out')).toContainText(records[0].name);await expect(page.locator('#share-list-out')).toContainText('Shiny');
 expect(await page.evaluate(()=>__previewReads)).toEqual(['ReviewTrainerB']);expect(await page.evaluate(()=>__trustedWrites)).toEqual([]);
 for(const width of [1440,390])for(const theme of ['light','dark']){
  await page.setViewportSize({width,height:width===390?844:1000});await page.evaluate(t=>applyTheme(t),theme);
  await page.locator('#share-list-out img').evaluateAll(async imgs=>{for(const image of imgs){image.loading='eager';try{await image.decode();}catch{throw Error('Failed '+image.getAttribute('src'));}if(!image.naturalWidth)throw Error('Missing exact sprite');}});
  await noOverflow(page);await page.screenshot({path:`${process.env.APRI_REVIEW||info.outputPath()}/${info.project.name}-trainer-shared-list-${width}-${theme}-viewport.png`,animations:'disabled'});
 }
});
test('event headline dedup retains exact forms, multiple identities and full details',async({page})=>{
 await fixture(page);
 const values=await page.evaluate(event=>{
  const render=value=>eventBonusesHtml(value);
  const form={...event,name:'Giratina Spotlight Hour',extraData:{spotlight:{bonus:'2× catch XP',list:[{name:'Giratina (Origin Forme)'}]}}};
  const multiple={...event,extraData:{spotlight:{bonus:'2× catch XP',list:[{name:'Gastly'},{name:'Haunter'}]}}};
  return {exact:render(event),form:render(form),multiple:render(multiple),full:eventBonusesHtml(form,{full:true})};
 },events[1]);
 expect(values.exact).not.toContain('event-featured');expect(values.exact.replace(/<[^>]*>/g,'')).toContain('2× catch XP');
 expect(values.form).toContain('Giratina (Origin Forme)');expect(values.multiple).toContain('Gastly · Haunter');expect(values.full.replace(/<[^>]*>/g,'')).toContain('2× catch XP');
});
test('day navigation, details, all events and load/error/offline states remain truthful',async({page})=>{
 await fixture(page);await page.setViewportSize({width:390,height:844});
 await page.evaluate(events=>{_eventData={events,raids:[],fetchedAt:Date.now()};_eventLoadState='ready';eventLastAttemptAt=Date.now();eventCalendarDate='2026-10-27';eventAllSchedule=false;switchTab('schedule');renderEventsOnly();},events);
 await page.locator('.event-agenda-card[data-event-id="hour-review"] [data-event-action="details"]').click();await expect(page.locator('#event-detail-modal')).toBeVisible();await page.keyboard.press('Escape');await expect(page.locator('.event-agenda-card[data-event-id="hour-review"] [data-event-action="details"]')).toBeFocused();
 await page.locator('.event-week-day[data-date="2026-10-28"]').click();await expect(page.locator('.event-agenda-card[data-event-id="hour-review"]')).toHaveCount(0);await expect(page.locator('.event-agenda-card[data-event-id="tomorrow-review"]')).toBeVisible();
 const lastCategory=page.locator('.event-filter').last();await lastCategory.focus();await expect(lastCategory).toBeFocused();
 expect(await lastCategory.evaluate(e=>{const box=e.getBoundingClientRect(),row=e.parentElement.getBoundingClientRect();return box.right<=row.right+1&&box.left>=row.left-1;})).toBe(true);
 await page.keyboard.press('Enter');await expect(lastCategory).toHaveAttribute('aria-pressed','true');
 await page.locator('[data-event-action="all-schedule"]').first().click();await expect(page.locator('.event-agenda-card')).toHaveCount(0);
 await page.evaluate(()=>{_eventData.stale=true;renderEventsOnly();});await expect(page.locator('.events-source.is-stale')).toBeVisible();

 for(const state of ['loading','error','offline']){await page.evaluate(state=>{_eventData={events:[],raids:[],fetchedAt:0};_eventLoadState=state;renderEventsOnly();},state);await expect(page.locator('.events-state')).toBeVisible();await noOverflow(page);}
});

test('theme contrast, system preference, reduced motion and keyboard More actions',async({page})=>{
 await fixture(page);await page.setViewportSize({width:390,height:844});
 const contrast=async selector=>page.locator(selector).evaluateAll(elements=>{
  const rgb=c=>(c.match(/[\d.]+/g)||[]).map(Number),mix=(front,back)=>front.slice(0,3).map((v,i)=>v*(front[3]??1)+back[i]*(1-(front[3]??1)));
  const lum=c=>c.slice(0,3).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
  return elements.filter(e=>e.getBoundingClientRect().height).map(e=>{let chain=[],n=e;while(n){chain.unshift(n);n=n.parentElement;}let bg=[255,255,255];for(const a of chain)bg=mix(rgb(getComputedStyle(a).backgroundColor),bg);const fg=mix(rgb(getComputedStyle(e).color),bg),a=lum(fg),b=lum(bg);return{text:e.textContent.trim(),ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};});
 });
 for(const theme of ['light','dark']){
  await page.evaluate(t=>applyTheme(t),theme);
  const boundary=await page.locator('#wants-add-name').evaluate(e=>{const c=getComputedStyle(e),rgb=s=>s.match(/[\d.]+/g).slice(0,3).map(Number),lum=s=>rgb(s).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0),r=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);return [r(lum(c.borderTopColor),lum(c.backgroundColor)),r(lum(c.borderTopColor),lum(getComputedStyle(e.closest('.add-form')).backgroundColor))];});
  for(const ratio of boundary)expect(ratio).toBeGreaterThanOrEqual(3);
  await page.locator('#nav-more').click();
  await expect(page.locator('#nav-more')).toHaveAttribute('aria-selected','true');
  await expect(page.locator('#nav-more')).toHaveCSS('color',theme==='light'?'rgb(115, 77, 0)':'rgb(255, 208, 71)');
  await expect(page.locator('.more-entry-copy strong')).toHaveCount(10);
  const values=await contrast('.more-entry-copy strong,.more-entry-copy small,.more-intro,#nav-more');expect(values.length).toBeGreaterThanOrEqual(12);for(const v of values)expect(v.ratio,v.text).toBeGreaterThanOrEqual(4.5);
  for(const section of ['appearance','language','tools','data','security']){const button=page.locator(`#tab-more [onclick*="'${section}'"]`);await button.focus();await page.keyboard.press('Enter');await expect(page.locator('#settings-modal')).toBeVisible();await page.locator('#settings-modal').getByRole('button',{name:'Close settings',exact:true}).click();await expect(button).toBeFocused();}
  for(const id of ['#nav-mylist','#nav-find','#nav-events','#nav-more']){await page.locator(id).click();await expect(page.locator(id)).toHaveAttribute('aria-selected','true');await noOverflow(page);}
 }
 await page.emulateMedia({colorScheme:'light',reducedMotion:'reduce'});await page.evaluate(()=>applyTheme('auto'));await expect(page.locator('html')).not.toHaveAttribute('data-theme');await expect(page.locator('body')).toHaveCSS('color','rgb(32, 36, 45)');
 await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});await expect(page.locator('body')).toHaveCSS('color','rgb(245, 243, 237)');
 const duration=await page.locator('#nav-more').evaluate(e=>getComputedStyle(e).transitionDuration);expect(duration.split(',').every(v=>parseFloat(v)<=.01)).toBe(true);
});

test('high-density phone header and empty list remain clear',async({browser,baseURL},info)=>{
 const context=await browser.newContext({baseURL,viewport:{width:390,height:844},deviceScaleFactor:2,serviceWorkers:'block'});const page=await context.newPage();await fixture(page);
 await page.evaluate(()=>{allData.users[cur].specialTradeBoard={lf:[],ft:[]};for(const type of ['wishlist','dynamax','gmax','costumes'])allData[type][cur]={};combinedRowCache.clear();switchTab('mylist');renderMyList();});
 await expect(page.locator('.wants-row')).toHaveCount(0);
 for(const theme of ['light','dark']){await page.evaluate(t=>applyTheme(t),theme);await expect(page.locator('#toast')).toBeHidden();await noOverflow(page);await page.screenshot({path:`${process.env.APRI_REVIEW||info.outputPath()}/${info.project.name}-empty-390-${theme}-2x.png`,animations:'disabled'});}
 await context.close();
});

test('a live highlight shows the remaining hours and minutes in every supported language',async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  const at=await page.evaluate(()=>new Date(2026,11,14,18,45).getTime());
  await page.clock.setFixedTime(at);
  await fixture(page);
  await page.evaluate(()=>{
    _eventData={events:[{
      eventID:'fixture-december-0',eventType:'max-mondays',name:'Dynamax Eevee during Max Monday',
      start:'2026-12-14T06:00:00',end:'2026-12-14T21:00:00'
    }],raids:[],fetchedAt:Date.now()};
    _eventLoadState='ready';eventLastAttemptAt=Date.now();
  });
  const label=page.locator('.event-up-next-row[data-event-id="fixture-december-0"] .event-up-next-category');
  for(const [locale,text] of Object.entries({
    en:'Ends in 2h 15m',de:'Endet in 2 Std. 15 Min.',es:'Termina en 2 h 15 min',ja:'終了まで2時間15分'
  })){
    await page.locator('#nav-more').click();
    await page.locator(`.more-entry[onclick*="section:'language'"]`).click();
    await page.locator('#settings-language').selectOption(locale);
    await page.locator('.settings-modal-close').click();
    await page.locator('#nav-events').click();
    await expect(label).toBeVisible();
    await expect(label).toHaveText(text);
    expect(await label.evaluate(node=>node.scrollWidth<=node.clientWidth)).toBe(true);
  }
});

test('an open Events planner follows local midnight into the new year and keeps an explicit choice',async({page})=>{
  const local=await page.evaluate(()=>new Date(2026,11,31,23,59,35).getTime());
  await page.clock.install({time:local});
  await fixture(page);
  await page.evaluate(()=>{
    _eventData={events:[
      {eventID:'old-year',name:'Year end meetup',start:'2026-12-31T21:00:00',end:'2026-12-31T23:59:59'},
      {eventID:'new-year',name:'New year walk',start:'2027-01-01T10:00:00',end:'2027-01-01T11:00:00'}
    ],raids:[],fetchedAt:Date.now()};
    _eventLoadState='ready';eventLastAttemptAt=Date.now();
  });
  await page.locator('#nav-events').click();
  const selected=page.locator('.event-week-day[aria-pressed="true"]');
  const calendar=page.locator('.event-calendar-desktop .event-calendar-day[aria-selected="true"]');
  await expect(selected).toHaveAttribute('data-date','2026-12-31',{timeout:3000});
  await page.clock.fastForward(61000);
  await expect(selected).toHaveAttribute('data-date','2027-01-01',{timeout:3000});
  await expect(calendar).toHaveAttribute('data-date','2027-01-01');
  await expect(page.locator('article.event-agenda-card')).toContainText('New year walk');
  await page.locator('.event-week-day[data-date="2027-01-02"]').click();
  await page.clock.fastForward(61000);
  await expect(selected).toHaveAttribute('data-date','2027-01-02');
  await page.locator('.event-month-label [data-event-action="today"]').click();
  await expect(selected).toHaveAttribute('data-date','2027-01-01');
  await page.clock.fastForward(86400000);
  await expect(selected).toHaveAttribute('data-date','2027-01-02');
});

test('the compact card opens its own editor well outside the text and returns focus',async({page,browserName,hasTouch})=>{
  await seedList(page);
  const before=await page.evaluate(()=>JSON.stringify(allData));
  const editor=page.locator('#combined-editor-modal');
  const cards=page.locator('#combined-list.compact-wants .wants-row');
  await expect(cards.locator('button')).toHaveCount(36);
  await expect(cards.locator('.wants-name[aria-haspopup=dialog]')).toHaveCount(36);
  await cards.nth(2).locator('button').focus();
  await page.keyboard.press(browserName==='webkit'?'Alt+Tab':'Tab');
  await expect(cards.nth(3).locator('button')).toBeFocused();
  await expect(page.locator('#toast')).toBeHidden();
  for(const [width,height] of [[320,640],[360,800],[390,844],[430,932],[768,1024],[1440,900]]){
    await page.setViewportSize({width,height});
    for(const theme of ['light','dark']){
      await page.evaluate(theme=>applyTheme(theme),theme);
      const row=page.locator('#combined-list.compact-wants .wants-row').nth(theme==='light'?12:22);
      const hit=await row.evaluate(async card=>{
        await document.fonts.ready;
        card.scrollIntoView({block:'center',behavior:'instant'});
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const button=card.querySelector('.wants-name'),rect=card.getBoundingClientRect();
        const points=[8,rect.width-8].flatMap(dx=>[16,rect.height-16].map(dy=>[rect.x+dx,rect.y+dy]));
        return {name:card.dataset.name,width:rect.width,height:rect.height,
          hits:points.map(([x,y])=>button.contains(document.elementFromPoint(x,y))),
          outsideText:points[0][1]<button.getBoundingClientRect().top,point:points[0]};
      });
      expect(Math.min(hit.width,hit.height)).toBeGreaterThanOrEqual(44);
      expect(hit.hits,width+'px '+theme+' '+hit.name).toEqual([true,true,true,true]);
      expect(hit.outsideText).toBe(true);
      if(hasTouch)await page.touchscreen.tap(...hit.point);
      else await page.mouse.click(...hit.point);
      await expect(editor).toBeVisible();
      await expect(editor.locator('#combined-name')).toHaveValue(hit.name);
      await editor.locator('#combined-close').click();
      await expect(editor).toBeHidden();
      await expect(row.locator('.wants-name')).toBeFocused();
    }
  }
  expect(await page.evaluate(()=>JSON.stringify(allData))===before).toBe(true);
});

test('Max searches accept local forms without changing the underlying name or treating Gigantamax as Dynamax',async({page})=>{
 await normalFixture(page);
 await page.setViewportSize({width:320,height:720});
 const cases={
   es:[['Meowstic Dinamax','Meowstic (Dynamax)','Meowstic','Dinamax'],['Charizard Gigamax','Charizard (Gigantamax)','Charizard','Gigamax']],
   ja:[['ダイマックスニャオニクス','Meowstic (Dynamax)','ニャオニクス','ダイマックス'],['キョダイマックスリザードン','Charizard (Gigantamax)','リザードン','キョダイマックス']],
   de:[['Dynamax Psiaugon','Meowstic (Dynamax)','Psiaugon','Dynamax'],['Gigadynamax Glurak','Charizard (Gigantamax)','Glurak','Gigadynamax']],
   en:[['D-Max Meowstic','Meowstic (Dynamax)','Meowstic','Dynamax'],['Gmax Charizard','Charizard (Gigantamax)','Charizard','Gigantamax']]
 };
 for(const [locale,terms] of Object.entries(cases)){
   await page.locator('#nav-more').click();
   await page.locator(`.more-entry[onclick*="section:'language'"]`).click();
   await page.locator('#settings-language').selectOption(locale);
   await page.locator('.settings-modal-close').click();
   await page.locator('#nav-mylist').click();
   for(const [phrase,canonical,base,kind] of terms){
     await page.locator('#wants-add-name').fill(phrase);
     const result=page.locator('#wants-add-name-suggestions [role=option]');
     await expect(result,phrase).toHaveCount(1);
     const suffix=kind==='Gigadynamax'?kind+'-Form':kind==='キョダイマックス'?kind+'のすがた':kind;
     const display=locale==='ja'?base+'（'+suffix+'）':base+' ('+suffix+')';
     await expect(result).toHaveText(display);
     await result.click();
     await expect(page.locator('#combined-name')).toHaveValue(canonical);
     await expect(page.locator('#combined-identity-form')).toHaveText(kind);
     await expect(page.locator('#combined-identity-name')).toHaveText(base);
     await noOverflow(page);
     await page.locator('#combined-close').click();
     await expect(page.locator('#combined-editor-modal')).toBeHidden();
   }
 }
 await page.evaluate(()=>stopAccountSyncRuntime());
});
