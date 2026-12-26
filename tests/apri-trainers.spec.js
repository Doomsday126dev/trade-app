const {test,expect}=require('@playwright/test');
const {expectReachable}=require('./helpers/field-focus.cjs');
const {installReviewFixture,installPublicReview}=require('./helpers/ui-review-fixture.cjs');
test.use({serviceWorkers:'block'});

async function enter(page){
  await installReviewFixture(page);
  // Shared trainer reads use the same synthetic public projections as Compare.
  await page.evaluate(()=>{
    managedSessionCache.activate({uid:auth.currentUser.uid,username:cur});saveLocal(allData);
    loadPublicShareData=async username=>{
      const snapshot=__reviewProjections[username];
      if(!snapshot||!applyPublicShareSnapshot(selectedTrainerData(username),snapshot))throw Error('Missing synthetic share');
      allData=runtimeDataWithSelectedTrainer(allData);
      return {ok:true,username,snapshot};
    };
  });
  await page.locator('#nav-find').click();
  await expect(page.locator('#find-trainer-input')).toBeVisible();
}
const tab=(page,mode)=>page.locator('[data-discovery-mode="'+mode+'"]');
async function showing(page,mode){
  const target=tab(page,mode);
  await expect(target).toHaveAttribute('aria-selected','true');
  await expect(page.locator('.trainer-discovery-modes [tabindex="0"]')).toHaveCount(1);
  const visible=page.locator('[data-discovery-panel]:visible');
  await expect(visible).toHaveCount(1);
  await expect(visible).toHaveAttribute('aria-labelledby',await target.getAttribute('id'));
  expect(await visible.getAttribute('id')).toBe(await target.getAttribute('aria-controls'));
}

test('a shorter viewport keeps Favorites and Compare search above the bottom navigation before typing',async({page})=>{
  const size=height=>page.setViewportSize({width:320,height});
  await size(568);
  await enter(page);
  for(const [mode,selector] of [['favorites','#favorite-trainer-search'],['compare','.compare-find input']]){
    await tab(page,mode).click();
    await page.locator(mode==='favorites'?'.trainer-quick-main':'.demand-row summary').first().waitFor();
    const field=page.locator(selector);
    await field.click();
    await size(308);
    await expect.poll(()=>field.evaluate(el=>{
      const r=el.getBoundingClientRect(),x=r.left+r.width/2;
      return document.activeElement===el&&[r.top+2,r.bottom-2].every(y=>document.elementFromPoint(x,y)===el);
    }),{message:mode}).toBe(true);
    await page.keyboard.type('a');
    await size(568);
    await expect(field).toBeFocused();
    await expect(field).toHaveValue('a');
  }
});

test('four direct tasks and roving tabs agree, and suggestions never imply another trainer owns a Pokémon',async({page})=>{
  await enter(page);
  await expect(page.locator('.trainer-discovery-modes [role=tab]')).toHaveText(['Find','Favorites','Who wants this?','Compare']);
  await showing(page,'trainers');
  await tab(page,'trainers').focus();
  for(const [key,mode] of [['ArrowRight','favorites'],['ArrowRight','pokemon'],['End','compare'],['Home','trainers'],['ArrowLeft','compare']]){
    await page.keyboard.press(key);
    await showing(page,mode);
    await expect(tab(page,mode)).toBeFocused();
  }
  await expect(page.locator('.compare-segments button').first()).toHaveAttribute('aria-pressed','true');
  await tab(page,'pokemon').click();
  await showing(page,'pokemon');
  await expect(page.locator('#favorite-browse-input')).toBeFocused();
  await expect(page.locator('.prep-summary')).toHaveCount(0);
  const suggestions=page.locator('.who-examples');
  await expect(suggestions).toContainText('My List');
  await suggestions.getByRole('button',{name:'Pikachu',exact:true}).click();
  await expect(page.locator('#favorite-browse-input')).toHaveValue('Pikachu');
  await expect(page.locator('#favorite-browse-input')).toHaveAttribute('aria-expanded','false',{timeout:1000});
  await expect(page.locator('#favorite-browse-suggestions')).toBeHidden();
  await expect(page.locator('.favorite-browse-row').first()).toBeVisible();
  await expect(page.locator('#favorite-browse-results')).not.toContainText('in stock');
  await expect(page.locator('#favorite-browse-results')).toContainText('Special trades');
  expect(await page.evaluate(()=>new Set(__reviewPublicReads).size)).toBe(6);
  await tab(page,'favorites').click();await expect(page.locator('#favorite-trainer-search')).toBeVisible();
  await tab(page,'trainers').click();await expect(page.locator('#find-trainer-input')).toBeFocused();
});

for(const method of ['browser','app'])test(method+' Back restores matrix position, filters, selection and trainer focus',async({page})=>{
  await page.setViewportSize({width:320,height:640});
  await enter(page);
  await tab(page,'compare').click();
  const matrix=page.locator('.matrix-scroll');
  await page.locator('.compare-segments button').last().click();
  await page.getByRole('button',{name:'Columns',exact:true}).click();
  await page.locator('.demand-roster input').first().uncheck();
  await page.getByRole('button',{name:'Columns',exact:true}).click();
  await page.locator('.compare-find input').fill('Pikachu');
  await page.locator('.compare-priority').selectOption('M');
  await page.getByRole('button',{name:'Next trainer'}).click();
  await expect.poll(()=>matrix.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0);
  await matrix.evaluate(e=>e.scrollIntoView({block:'center'}));
  const links=matrix.locator('thead .demand-trainer');
  const link=links.nth(1);
  const state=()=>page.evaluate(()=>({
    query:document.querySelector('.compare-find input')?.value,
    priority:document.querySelector('.compare-priority')?.value,
    checked:[...document.querySelectorAll('.demand-roster input')].map(i=>i.checked),
    columns:[...document.querySelectorAll('.matrix-scroll thead button')].map(b=>b.title),
    reads:__reviewPublicReads.length,left:document.querySelector('.matrix-scroll')?.scrollLeft,
  }));
  const before=await state();
  expect(before.columns).toHaveLength(4);expect(before.checked[0]).toBe(false);
  const name=await link.getAttribute('title');
  await link.click();
  await expect(page.locator('#share-view.active .share-pcard').first()).toBeVisible();
  await expect(page.locator('#share-hdr')).toContainText(name);
  expect(await page.evaluate(()=>Object.values(history.state))).not.toContain(name);
  if(method==='browser')await page.goBack();else await page.locator('#share-view .share-back-link').click();
  await expect(page.locator('#share-view')).toBeHidden();
  await showing(page,'compare');
  await expect(page.locator('.compare-segments button').last()).toHaveAttribute('aria-pressed','true');
  await expect(link).toBeFocused();expect(await state()).toEqual(before);
});

test('late results from Compare cannot replace another task, and empty Favorites lead back to Find',async({page})=>{
  await enter(page);
  await page.evaluate(()=>{
    const original=ensureFavoriteShareSessionCache;
    let release;const gate=new Promise(resolve=>{release=resolve;});window.releaseReads=release;
    ensureFavoriteShareSessionCache=()=>{const cache=original();return {...cache,readFavorite:async(...args)=>{await gate;return cache.readFavorite(...args);}};};
  });
  await tab(page,'compare').click();await expect(page.locator('#trainer-group-status')).not.toBeEmpty();
  await tab(page,'pokemon').click();await page.locator('#favorite-browse-input').fill('Snom');
  await page.evaluate(()=>releaseReads());
  await expect.poll(()=>page.evaluate(()=>__reviewPublicReads.length)).toBeGreaterThan(0);
  await showing(page,'pokemon');await expect(page.locator('#favorite-browse-input')).toHaveValue('Snom');
  await expect(page.locator('#favorite-browse-input')).toBeFocused();await expect(page.locator('.prep-summary')).toHaveCount(0);
  await page.evaluate(()=>{ensureTrainerHistoryStore().replaceSyncedOrganization({favorites:[],tags:{}});});
  await tab(page,'compare').click();
  await expect(page.locator('#quick-launch')).toBeHidden();
  await expect(page.locator('#trainer-group-results')).toContainText('Add a trainer to Favorites');
  await page.getByRole('button',{name:'Find a trainer'}).click();
  await showing(page,'trainers');await expect(page.locator('#find-trainer-input')).toBeFocused();
});

test('Who wants this selects a suggestion on activation, never on a canceled touch',async({page},info)=>{
  await enter(page);await tab(page,'pokemon').click();
  const input=page.locator('#favorite-browse-input');
  await input.fill('pika');
  const suggestion=page.locator('#favorite-browse-suggestions [role=option]').first();
  await expect(suggestion).toBeVisible();
  await suggestion.dispatchEvent('pointerdown',{pointerId:13,pointerType:'touch',isPrimary:true});
  await suggestion.dispatchEvent('pointercancel',{pointerId:13,pointerType:'touch',isPrimary:true});
  await expect(input).toHaveValue('pika');
  if(info.project.use.hasTouch)await suggestion.tap();else await suggestion.click();
  await expect(input).toHaveValue('Pikachu',{timeout:3000});
  await expect(input).toHaveAttribute('aria-expanded','false');
  await expect(page.locator('.favorite-browse-row').first()).toBeVisible();
});

test('in landscape the Columns chooser takes keyboard focus immediately and Escape returns to Columns',async({page})=>{
  await page.setViewportSize({width:568,height:320});
  await enter(page);await tab(page,'compare').click();
  await page.locator('.compare-segments button').last().click();
  const choose=page.getByRole('button',{name:'Columns',exact:true});
  const roster=page.locator('.compare-chooser');
  for(const open of [()=>choose.click(),()=>choose.press('Enter')]){
    await open();
    await expect(choose).toHaveAttribute('aria-expanded','true');
    const boxes=roster.getByRole('checkbox');
    await expect(boxes).toHaveCount(5);
    await expectReachable(boxes.first());
    await page.keyboard.press('Escape');
    await expect(roster).toBeHidden();
    await expect(choose).toHaveAttribute('aria-expanded','false');
    await expectReachable(choose);
  }
  await expect(page.locator('.matrix-scroll thead th')).toHaveCount(6);
});

test('changing visible trainers keeps the first in-view column, even when an earlier column disappears',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await enter(page);await tab(page,'compare').click();
  await page.locator('.compare-segments button').last().click();
  const choose=page.getByRole('button',{name:'Columns',exact:true});
  const roster=page.locator('.compare-chooser');
  await expect(choose).toHaveAccessibleDescription('Visible trainers');
  await expect(roster.locator('.demand-roster')).toHaveAttribute('aria-label','Visible trainers');
  const first=()=>page.locator('.matrix-scroll thead').evaluate(head=>{
    const [species,...people]=head.querySelectorAll('th');
    const start=species.getBoundingClientRect().right;
    return people.find(e=>e.getBoundingClientRect().left>=start-1)?.querySelector('button')?.title;
  });
  const previous=await first(),next=page.getByRole('button',{name:'Next trainer'});
  await next.click();await expect.poll(first).not.toBe(previous);
  await next.click();await expect(page.locator('.matrix-range')).toContainText('3–');
  const anchor=await first();
  await choose.click();
  await roster.locator('input').first().uncheck();
  await expect.poll(first).toBe(anchor);
  await expect(choose).toHaveAttribute('aria-controls',await roster.getAttribute('id'));
  await expect(roster.getByRole('status')).toHaveText('4 / 5');
  await roster.getByRole('button',{name:'Select all'}).press('Enter');
  await expect.poll(first).toBe(anchor);
  await expect(roster.getByRole('status')).toHaveText('5 / 5');
  await expect(roster.locator('input').first()).toBeFocused();
  await page.keyboard.press('Escape');await expect(roster).toBeHidden();
  await expect(choose).toBeFocused();await expect(choose).toBeInViewport();
  await expect.poll(first).toBe(anchor);
});

for(const [surface,width] of [['My List',320],['My List',430],['shared list',320],['shared list',768]]){
  test(surface+' footer links stay clear of the fixed actions at '+width,async({page})=>{
    await page.setViewportSize({width,height:width===320?640:width===430?932:1024});
    if(surface==='My List')await installReviewFixture(page);
    else await installPublicReview(page);
    const footer=page.locator('#app-legal-footer');
    const hitTest=()=>footer.evaluate(el=>{
      window.scrollTo(0,document.documentElement.scrollHeight);
      return [...el.querySelectorAll('button,a')].map(link=>{
        const b=link.getBoundingClientRect();
        return b.height>=43.5&&b.width>=43.5&&[b.top+2,b.top+b.height/2,b.bottom-2].every(y=>
          [b.left+3,b.left+b.width/2,b.right-3].every(x=>link.contains(document.elementFromPoint(x,y))));
      });
    });
    await expect.poll(hitTest,{timeout:2500}).toEqual([true,true]);
    await footer.getByRole('button').click();
    await expect(page.locator('#legal-dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(footer.getByRole('button')).toBeFocused();
    await footer.getByRole('link',{name:'Privacy'}).click();
    await expect(page.locator('#privacy-pg')).toBeVisible();
  });
}

test('switching from the comparison table to a short lookup keeps the heading and Quick Copy clear of navigation',async({page})=>{
  await page.setViewportSize({width:768,height:1024});
  await enter(page);
  await tab(page,'compare').click();
  await page.locator('.compare-segments button').last().click();
  await expect(page.locator('.matrix-nav')).toBeVisible();
  await page.evaluate(()=>window.scrollTo(0,80));
  expect(await page.evaluate(()=>window.scrollY)).toBeGreaterThan(50);
  await tab(page,'pokemon').click();
  await expect(page.locator('#favorite-browse-input')).toBeFocused();
  const visibleHeading=()=>page.evaluate(()=>{
    const edge=document.querySelector('#app .tabs').getBoundingClientRect().bottom;
    return ['find-trainer-title','quick-launch'].every(id=>document.getElementById(id).getBoundingClientRect().top>=edge);
  });
  await expect.poll(visibleHeading,{timeout:2500}).toBe(true);
  await expect(page.locator('.who-examples')).toBeVisible();
});

test('interrupted shared wants retry the same public read and keep a single step back to Find',async({page})=>{
  await enter(page);
  await page.evaluate(()=>{
    const read=loadPublicShareData;
    window.readAttempts=[];
    loadPublicShareData=async(name,options)=>{
      readAttempts.push([name,options.requestGeneration]);
      if(readAttempts.length===1)return {ok:false,status:'transport_error'};
      if(readAttempts.length===2)throw Error('Interrupted');
      return read(name,options);
    };
  });
  const input=page.locator('#find-trainer-input'),retry=page.locator('#share-list-out').getByRole('button',{name:'Try again'});
  await input.fill('Blair');await input.press('Enter');
  await expect(page.locator('#share-list-out')).toContainText('could not be loaded');
  await expect(retry).toBeFocused({timeout:2500});
  await expect(page.locator('.share-meta-banner .aw-theme')).toBeVisible({timeout:1800});
  await expect(page.getByRole('main')).toHaveCount(1);
  await page.evaluate(()=>{document.getElementById('find-trainer-input').value='Jamie';});
  await retry.press('Enter');
  await expect.poll(()=>page.evaluate(()=>readAttempts.length)).toBe(2);
  await expect(retry).toBeFocused();
  await retry.click();
  await expect(page.locator('#share-list-out .share-pcard').first()).toBeVisible();
  await expect(page.locator('#share-hdr .share-hdr-name')).toContainText('Blair');
  await expect(page.locator('#share-hdr .share-hdr-name')).toBeFocused();
  const attempts=await page.evaluate(()=>readAttempts);
  expect(attempts.map(([name])=>name)).toEqual(['Blair','Blair','Blair']);
  expect(new Set(attempts.map(([,generation])=>generation)).size).toBe(3);
  await page.goBack();
  await showing(page,'trainers');
  await expect(input).toBeFocused();await expect(input).toHaveValue('Blair');
});

test('an unpublished list stays unavailable and retries from an abandoned view do nothing',async({page})=>{
  await enter(page);
  await page.evaluate(()=>{
    window.readAttempts=[];
    loadPublicShareData=async name=>{
      readAttempts.push(name);
      return {ok:false,status:name==='Alice'?'not_published':'transport_error'};
    };
  });
  const input=page.locator('#find-trainer-input'),out=page.locator('#share-list-out');
  await input.fill('Blair');await input.press('Enter');
  const retry=out.getByRole('button',{name:'Try again'});
  await expect(retry).toBeVisible({timeout:2500});
  await retry.evaluate(el=>{window.abandonedRetry=el;});
  await page.locator('#share-view .share-back-link').click();
  await expect(input).toBeFocused();
  await input.fill('Alice');await input.press('Enter');
  await expect(out.locator('.empty-state')).toBeVisible();
  await expect(out).not.toContainText('could not be loaded');
  await expect(retry).toHaveCount(0);
  expect(await page.evaluate(()=>{abandonedRetry.click();return readAttempts;})).toEqual(['Blair','Alice']);
  await expect(page.locator('#share-hdr .share-hdr-name')).toContainText('Alice');
});

test('Back during an interrupted shared wants retry ignores late responses',async({page})=>{
  await enter(page);
  await page.evaluate(()=>{
    let first=true;
    loadPublicShareData=async()=>{
      if(first){first=false;return {ok:false,status:'transport_error'};}
      return new Promise(resolve=>{window.finishShareRead=()=>resolve({ok:false,status:'not_published'});});
    };
  });
  const input=page.locator('#find-trainer-input');
  await input.fill('Blair');await input.press('Enter');
  await page.locator('#share-list-out').getByRole('button',{name:'Try again'}).click();
  await page.waitForFunction(()=>typeof window.finishShareRead==='function');
  await expect(page.locator('.share-meta-banner .aw-brand')).toHaveText('Apri',{timeout:1800});
  await expect(page.locator('.share-meta-banner .aw-theme')).toBeVisible();
  await expect(page.locator('#aw-browse,.aw-dock')).toHaveCount(0);
  await page.goBack();
  await expect(input).toBeFocused();
  await expect(page.locator('#find-trainer-status')).toHaveText('Exact trainer match');
  await page.evaluate(async()=>{finishShareRead();await new Promise(requestAnimationFrame);});
  await expect(page.locator('#share-view')).toBeHidden();
  await expect(page.locator('#find-trainer-status')).toHaveText('Exact trainer match');
  await showing(page,'trainers');await expect(input).toBeFocused();
});

test('language changes keep the interrupted shared wants action without starting a read',async({page})=>{
  await enter(page);
  await page.evaluate(()=>{
    const read=loadPublicShareData;
    window.readAttempts=[];
    loadPublicShareData=async(name,options)=>{
      readAttempts.push(name);
      return readAttempts.length===1?{ok:false,status:'transport_error'}:read(name,options);
    };
  });
  const input=page.locator('#find-trainer-input');
  await input.fill('Blair');await input.press('Enter');
  const out=page.locator('#share-list-out');
  await expect(out.getByRole('button',{name:'Try again'})).toBeFocused();
  await page.locator('#share-language-trigger').click();
  await page.locator('#settings-language').selectOption('es');
  await expect(page.locator('html')).toHaveAttribute('lang','es');
  await page.keyboard.press('Escape');
  await expect(page.locator('#share-hdr')).toContainText('Lista de intercambios de Blair');
  await expect(out).toContainText('No se pudo cargar la lista compartida.');
  expect(await page.evaluate(()=>readAttempts)).toEqual(['Blair']);
  await out.getByRole('button',{name:'Intentar de nuevo'}).click();
  await expect(out.locator('.share-pcard').first()).toBeVisible();
  expect(await page.evaluate(()=>readAttempts)).toEqual(['Blair','Blair']);
});

test('Favorites keeps a long trainer name legible at a narrow width and opens the exact shared list',async({page})=>{
  await page.setViewportSize({width:360,height:800});
  await enter(page);
  const trainer='RegionalCollectorWithALongName';
  await page.evaluate(async()=>{
    favoriteShareSessionCache=ensureFavoriteShareSessionCache();
    await favoriteShareSessionCache.hydrate(ensureTrainerHistoryStore().read().favorites);
  });
  await tab(page,'favorites').click();
  const card=page.locator('.favorite-card-shell[data-trainer="'+trainer+'"]');
  await expect(card.locator('time')).toBeVisible();
  const label=card.locator('.trainer-quick-name'),open=card.locator('.favorite-card-primary');
  await expect(open).toHaveAccessibleName(trainer+' · View list');
  expect(await label.textContent()).toBe(trainer);
  await label.scrollIntoViewIfNeeded();
  const lines=await label.evaluate(async node=>{
    await document.fonts.ready;
    const range=document.createRange(),widths={};
    range.selectNodeContents(node);
    for(const {width,top} of range.getClientRects())if(width>0)widths[top]=(widths[top]||0)+width;
    return Object.values(widths);
  });
  // The last character used to wrap alone at 360 px.
  expect(lines.length).toBeLessThanOrEqual(2);
  expect(Math.min(...lines)).toBeGreaterThan(Math.max(...lines)*.5);
  await open.click();
  await expect(page.locator('#share-view.active .share-pcard').first()).toBeVisible();
  await expect(page.locator('#share-hdr .share-hdr-name')).toContainText(trainer);
  await page.goBack();
  await showing(page,'favorites');
  await expect(open).toBeFocused();
});

test('a directory update cannot dismiss a pending share or take away its retry',async({page})=>{
  await enter(page);
  await page.evaluate(()=>{
    const read=loadPublicShareData;
    window.readAttempts=[];
    loadPublicShareData=async(name,options)=>{
      readAttempts.push(name);
      if(readAttempts.length===1){
        await new Promise(resolve=>{window.finishFirstRead=resolve;});
        return {ok:false,status:'transport_error'};
      }
      return read(name,options);
    };
    window.deliverDirectory=()=>{
      const directory={...allData.loginDirectory};
      const directoryToken=managedLoginDirectory.begin();
      _onSubSnapshot('loginDirectory',{exists:()=>true,val:()=>directory},{directoryToken});
    };
  });
  const input=page.locator('#find-trainer-input'),out=page.locator('#share-list-out');
  await input.fill('Blair');
  await input.press('Enter');
  await page.waitForFunction(()=>typeof finishFirstRead==='function');
  const loading=await page.evaluate(()=>i18nCore.t('trainer.profileLoading'));
  await expect(page.locator('#share-view').getByText(loading,{exact:true})).toHaveCount(1,{timeout:1600});
  const waiting=await out.textContent();
  expect(waiting).toMatch(/loading/i);
  await page.evaluate(()=>deliverDirectory());
  await expect(out).toHaveText(waiting);
  await expect(page.locator('#share-list-out .share-pcard')).toHaveCount(0);
  await page.evaluate(()=>finishFirstRead());
  const retry=out.getByRole('button',{name:'Try again'});
  await expect(retry).toBeFocused();
  await page.evaluate(()=>deliverDirectory());
  await expect(retry).toBeFocused();
  expect(await page.evaluate(()=>readAttempts)).toEqual(['Blair']);
  await retry.press('Enter');
  await expect(out.locator('.share-pcard').first()).toBeVisible();
  expect(await page.evaluate(()=>readAttempts)).toEqual(['Blair','Blair']);
});

test('Find keeps the returned projection when the public reader resolves canonical case',async({page})=>{
  await enter(page);
  await page.evaluate(()=>{
    // Simulate a trainer outside the local directory. Only the public response
    // knows the casing. No second read or directory fallback should be needed.
    const read=loadPublicShareData;
    window.lookups=[];
    __reviewProjections.RobinGray={...__reviewProjections.Blair,username:'RobinGray'};
    loadPublicShareData=async requested=>{
      lookups.push(requested);
      const result=await read('RobinGray');
      selectedTrainerRuntime.source='provider';
      return result;
    };
  });
  const input=page.locator('#find-trainer-input');
  await input.fill('robingray');await input.press('Enter');
  await expect(page.locator('#share-hdr .share-hdr-name')).toContainText('RobinGray');
  expect(await page.evaluate(()=>lookups)).toEqual(['robingray']);
  await expect(page.locator('#share-view.active .share-pcard').first()).toBeVisible({timeout:2500});
  expect(await page.evaluate(()=>[selectedTrainerRuntime.username,selectedTrainerRuntime.source])).toEqual(['RobinGray','provider']);
  await page.goBack();
  await showing(page,'trainers');
  await expect(input).toBeFocused();
  expect(await page.evaluate(()=>selectedTrainerRuntime.publicData)).toBeNull();
});

test('a new valid public snapshot can restore an unavailable shared list without navigation',async({page})=>{
  await enter(page);
  const input=page.locator('#find-trainer-input');
  await input.fill('Blair');await input.press('Enter');
  const first=page.locator('#share-view.active .share-pcard').first();
  await expect(first).toBeVisible();
  await page.evaluate(()=>onPublicShareSnapshot('Blair',{exists:()=>false}));
  const title=page.locator('#share-list-out .empty-state-title');
  await expect(title).toBeFocused();
  await expect(title).toHaveAttribute('data-i18n','trainer.notPublished');
  await expect(title).not.toContainText('trainer.');
  await expect(first).toHaveCount(0);
  await page.evaluate(()=>onPublicShareSnapshot('Blair',{exists:()=>true,val:()=>__reviewProjections.Blair}));
  await expect(first).toBeVisible();
  await expect(page.locator('#share-hdr .share-hdr-name')).toContainText('Blair');
  expect(await page.evaluate(()=>selectedTrainerRuntime.source)).toBe('legacy');
});

test('Side by side keeps the search and priority controls together and the trainer picker readable',async({page})=>{
  await enter(page);
  const tools=page.locator('.demand-tools');
  const failures=[];
  for(const locale of ['en','de','es','ja']){
    await tab(page,'trainers').click();
    await page.evaluate(lang=>changeInterfaceLocale(lang),locale);
    await tab(page,'compare').click();
    await tools.locator('.compare-segments button').last().click();
    await expect(page.locator('.matrix-scroll')).toBeVisible();
    await expect(tools.locator(':scope > button')).toBeVisible();
    for(const width of [320,390,760,761,768,960,1440]){
      await page.setViewportSize({width,height:860});
      const issues=await tools.evaluate(async row=>{
        await document.fonts.ready;
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const segment=row.querySelector('.compare-segments'),choose=row.querySelector(':scope > button');
        const search=row.querySelector('.compare-find input'),filter=row.querySelector('select');
        const rect=node=>node.getBoundingClientRect();
        const center=node=>rect(node).top+rect(node).height/2;
        const problems=[];
        if(Math.abs(center(search)-center(filter))>1)problems.push('split filters');
        if(innerWidth>760&&Math.abs(center(segment)-center(filter))>1)problems.push('split toolbar');
        if(rect(search).width<110||rect(search).right>rect(filter).left)problems.push('crowded search');
        for(const control of [...segment.children,choose,search,filter]){
          if(control.scrollWidth>control.clientWidth+1||rect(control).right>rect(row).right+1||rect(control).height<44)
            problems.push('fit '+control.tagName);
        }
        const range=document.createRange();
        range.selectNodeContents(choose);
        if(range.getBoundingClientRect().height>parseFloat(getComputedStyle(choose).lineHeight)*1.5)
          problems.push('split picker label');
        return problems;
      });
      if(issues.length)failures.push([locale,width,issues]);
    }
  }
  expect(failures).toEqual([]);
});

test('Compare keeps availability counts together and returns focus after checking trainer updates',async({page})=>{
  await page.setViewportSize({width:320,height:700});
  await enter(page);
  await page.evaluate(()=>changeInterfaceLocale('ja'));
  await tab(page,'compare').click();
  const availability=page.locator('.compare-count'),updates=page.locator('.prep-summary > .group-review');
  const people=availability.locator('.compare-numbers svg');
  const chevron=availability.locator(':scope > svg');
  await expect(people).toBeVisible();
  const before=await people.evaluate(el=>getComputedStyle(el).transform);
  await availability.press('Enter');
  await expect(updates).toBeVisible();
  await expect(availability).toHaveAttribute('aria-expanded','true');
  await expect.poll(()=>chevron.evaluate(el=>getComputedStyle(el).transform)).toMatch(/^matrix\(-1,/);
  expect(await people.evaluate(el=>getComputedStyle(el).transform)).toBe(before);
  await expect(availability).toHaveAccessibleName(/トレーナー 5 \/ 6人/);
  await expect(availability).toHaveAttribute('aria-controls',await updates.getAttribute('id'));
  await expect(updates.locator('summary')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(availability).toBeFocused();
  await expect(availability).toHaveAttribute('aria-expanded','false');
  await expect(updates).toBeHidden();
  const activity=page.locator('.compare-today'),panel=page.locator('.compare-insights');
  await activity.press('Enter');
  await expect(panel).toBeVisible();
  await expect(activity).toHaveAttribute('aria-controls',await panel.getAttribute('id'));
  await activity.press('Escape');
  await expect(activity).toBeFocused();
  await expect(panel).toBeHidden();
  await expect(activity).toHaveAttribute('aria-expanded','false');
  await expect(page.locator('.compare-segments button').first()).toHaveAttribute('aria-pressed','true');
});

test('Mark checked keeps comparison, position and focus while updating member status and Activity',async({page})=>{
  await page.setViewportSize({width:320,height:640});
  await enter(page);
  await tab(page,'compare').click();
  await page.locator('.compare-segments button').last().click();
  const choose=page.getByRole('button',{name:'Columns',exact:true});
  await choose.click();
  await page.locator('.demand-roster input').last().uncheck();
  await choose.click();
  await page.locator('.compare-find input').fill('Pikachu');
  await page.locator('.compare-priority').selectOption('M');
  await page.getByRole('button',{name:'Next trainer'}).click();
  const state=()=>page.evaluate(()=>({
    query:document.querySelector('.compare-find input').value,
    priority:document.querySelector('.compare-priority').value,
    checked:[...document.querySelectorAll('.demand-roster input')].map(i=>i.checked),
    columns:[...document.querySelectorAll('.matrix-scroll thead button')].map(b=>b.title),
    reads:__reviewPublicReads.length,left:document.querySelector('.matrix-scroll')?.scrollLeft
  }));
  await expect.poll(async()=>(await state()).left).toBeGreaterThan(0);
  const activity=page.locator('.compare-insights'),updates=page.locator('.group-review');
  await page.locator('.compare-today').click();
  await expect(activity.locator('details')).toContainText('Alice');
  await page.locator('.compare-count').press('Enter');
  const row=updates.locator('li').filter({hasText:'Alice'});
  const before=await state();
  expect(before.columns).toHaveLength(4);
  await expect(row).not.toContainText('No changes');
  await expect(updates.locator('summary')).not.toContainText('0 updated');
  const mark=row.locator('[data-group-checked-trainer]');
  await mark.press('Enter');
  await expect(mark).toBeFocused({timeout:1500});
  await expect(row).toContainText('No changes');
  await expect(updates).toHaveJSProperty('open',true);
  await expect(activity).toHaveJSProperty('open',true);
  await expect(activity).not.toContainText('Alice');
  await expect(activity).toContainText('Blair');
  expect(await state()).toEqual(before);
  const all=updates.locator('[data-group-action="checked"]');
  await all.press('Enter');
  await expect(all).toBeFocused();
  await expect(updates.locator('summary')).toContainText('0 updated');
  await expect(activity).toContainText('No changes since last check');
  expect(await state()).toEqual(before);
  await expect(page.locator('#trainer-group-results')).not.toHaveAttribute('data-review-signature');
  await expect(page.locator('#trainer-group-results')).not.toHaveAttribute('data-group-signature');
});

test('an expired trainer cannot advance a local check or keep its old matrix',async({page})=>{
  await enter(page);
  await tab(page,'compare').click();
  await page.locator('.compare-segments button').last().click();
  await page.locator('.compare-count').click();
  const mark=page.locator('[data-group-checked-trainer="Alice"]');
  const snapshot=()=>page.evaluate(()=>ensureTrainerHistoryStore().snapshotFor('Alice'));
  const before=await snapshot();
  expect(before).toBeTruthy();
  await expect(mark).toHaveAccessibleName('Mark checked · Alice');
  await page.evaluate(()=>{
    const member=trainerGroupState.records.find(record=>record.displayName==='Alice'||record.key==='alice');
    member.fetchedAt=Date.now()-310000;
  });
  await mark.click();
  await expect(mark).toHaveCount(0);
  await expect(page.locator('.matrix-scroll')).toHaveCount(0);
  expect(await snapshot()).toEqual(before);
});

test('trainer update rows align at tablet width and keep long and short names reachable in each language',async({page})=>{
  await enter(page);
  await page.evaluate(()=>ensureTrainerHistoryStore().saveFavoriteOrganization('Leo'));
  const updates=page.locator('.prep-summary > .group-review'),failures=[];
  for(const locale of ['en','de','es','ja']){
    await tab(page,'trainers').click();
    await page.evaluate(lang=>changeInterfaceLocale(lang),locale);
    await tab(page,'compare').click();
    await page.locator('.compare-count').press('Enter');
    await expect(updates.locator('[data-group-open-trainer="Leo"]')).toBeVisible();
    await expect(updates.locator('[data-group-open-trainer="RegionalCollectorWithALongName"]')).toBeVisible();
    for(const width of [320,360,430,768,1440]){
      await page.setViewportSize({width,height:840});
      const problems=await updates.evaluate(async panel=>{
        await document.fonts.ready;
        const errors=[];
        const rect=element=>element.getBoundingClientRect();
        if(document.documentElement.scrollWidth>innerWidth||panel.scrollWidth>panel.clientWidth+1)errors.push('overflow');
        for(const control of panel.querySelectorAll('button,select,summary')){
          if(rect(control).width<44||rect(control).height<44||control.scrollWidth>control.clientWidth+1)
            errors.push(control.dataset.groupOpenTrainer||control.tagName);
        }
        for(const row of panel.querySelectorAll('li')){
          const [name,status,action]=row.children;
          const center=node=>rect(node).top+rect(node).height/2;
          if(innerWidth>=768&&Math.abs(center(name)-center(status))>1)errors.push('split row');
          if(action&&rect(action).left<rect(name).right)errors.push('overlap');
          if(innerWidth>=1440){
            const range=document.createRange();range.selectNodeContents(name);
            if(range.getClientRects().length!==1)errors.push('split desktop name');
          }
        }
        return [...new Set(errors)];
      });
      if(problems.length)failures.push([locale,width,problems]);
    }
  }
  expect(failures).toEqual([]);
});

test('form numbers in Who wants this never bring in unrelated trainers or species',async({page})=>{
  await enter(page);await tab(page,'pokemon').click();
  const input=page.locator('#favorite-browse-input');
  const options=page.locator('#favorite-browse-suggestions [role=option]');
  const reads=()=>page.evaluate(()=>__reviewPublicReads.length);
  const before=await reads();
  await input.fill('Spinda 2');
  await expect(options).toHaveCount(1);
  await expect(options.first()).toContainText('Spinda (Form 2)');
  const dex=options.first().locator('.ac-item-no');
  await expect(dex).toHaveText('#327');
  expect(await dex.evaluate(node=>parseFloat(getComputedStyle(node).fontSize))).toBeGreaterThanOrEqual(12);
  await page.setViewportSize({width:320,height:640});
  await input.fill('#1000');
  await expect(options.first().locator('.ac-item-name')).toHaveText('Gholdengo');
  await expect(dex).toHaveText('#1000');
  expect(await options.first().evaluate(row=>{
    const badge=row.querySelector('.ac-item-no'),label=row.querySelector('.ac-item-name');
    const range=document.createRange();range.selectNodeContents(badge);
    return range.getClientRects().length===1&&badge.getBoundingClientRect().right<=label.getBoundingClientRect().left
      &&row.scrollWidth<=row.clientWidth&&document.documentElement.scrollWidth<=innerWidth;
  })).toBe(true);
  await input.fill('Spinda 9');
  await expect(options).toHaveCount(0);
  await input.fill('notlisted 25');await expect(options).toHaveCount(0);
  await input.fill('#0025');await expect(options.first()).toContainText('Pikachu');
  expect(await reads()).toBe(before);
  await expect(input).toHaveAttribute('aria-activedescendant','favorite-browse-option-0');
  await input.press('Enter');
  await expect(input).toHaveValue('Pikachu');
  await expect(page.locator('.favorite-browse-row').first()).toBeVisible();
});

test('Compare search narrows forms, counts and visible trainer columns together',async({page},info)=>{
  await enter(page);
  await tab(page,'compare').click();
  const input=page.locator('.compare-find input'),summary=page.locator('.demand-row');
  const first=summary.first(),table=page.locator('.demand-matrix tbody tr');
  await expect(first.locator('.compare-amount')).toHaveText('5 / 5');
  const reads=await page.evaluate(()=>__reviewPublicReads.length);
  await input.fill('Gigantamax');
  await expect(summary).toHaveCount(1);
  await first.locator('summary').click();
  await page.screenshot({path:info.outputPath('form-summary.png')});
  await expect(first.locator('.compare-amount')).toHaveText('1 / 5');
  await expect(first.locator('.compare-species small')).toHaveText('Gigantamax');
  await expect(first.locator('.match-name')).toHaveText(['Alice']);
  await page.locator('.compare-segments button').last().click();
  await expect(table).toHaveCount(1);
  await expect(table).toContainText('Gigantamax');
  await expect(table.locator('.compare-badge')).toHaveCount(1);
  const pick=page.locator('[aria-controls="compare-columns-picker"]');
  await pick.click();
  const alice=page.locator('.demand-roster').getByRole('checkbox',{name:'Alice',exact:true});
  await alice.uncheck();
  await expect(table).toHaveCount(0);
  await expect(page.locator('.demand-list [role=status]')).toBeVisible();
  await alice.check();
  await pick.click();
  await input.fill('pika g-max');
  await expect(table).toHaveCount(1);
  await expect(table).toContainText('Gigantamax');
  await input.fill('shiny only');
  await expect(table).toHaveCount(2);
  await expect(table).toHaveText([/Pikachu.*Shiny only/,/Rayquaza.*Shiny only/]);
  await page.locator('.compare-priority').selectOption('M');
  await expect(table).toHaveCount(0);
  await input.fill('Pikachu');
  await expect(table).toHaveCount(1);
  await expect(table.locator('.compare-badge')).toHaveCount(2);
  await page.locator('.compare-priority').selectOption('*');
  await expect(table).toHaveCount(3);
  await input.fill('#0025');
  await expect(table).toHaveCount(3);
  await page.locator('.compare-segments button').first().click();
  await expect(summary).toHaveCount(1);
  await expect(first.locator('.compare-amount')).toHaveText('5 / 5');
  await input.clear();
  expect(await summary.count()).toBeGreaterThan(1);
  await expect(first.locator('.compare-amount')).toHaveText('5 / 5');
  expect(await page.evaluate(()=>__reviewPublicReads.length)).toBe(reads);
});

test('split Gigantamax art follows each trainer request through both comparisons, lookup and shared list',async({page})=>{
  await enter(page);
  const before=await page.evaluate(()=>{
    const data=__reviewProjections.Alice;
    data.declarations.push(...publicSharePublicationDomain.publicDeclarations([{intent:'lf',name:'Charizard',category:'gmax',shiny:true,p:'H'}]));
    data.declarationCount=data.declarations.length;
    return JSON.stringify(data);
  });
  const art='assets/sprites/go/reviewed-charizard-shiny.png';
  await tab(page,'compare').click();
  await page.locator('.compare-find input').fill('Charizard');
  await expect(page.locator('.compare-art img')).toHaveAttribute('src',art,{timeout:2500});
  await page.locator('.compare-segments button').last().click();
  await expect(page.locator('.demand-matrix .compare-art img')).toHaveAttribute('src',art);
  await tab(page,'pokemon').click();
  const input=page.locator('#favorite-browse-input');
  await input.fill('Charizard');
  await expect(input).toHaveAttribute('aria-activedescendant','favorite-browse-option-0');
  await input.press('Enter');
  await expect(page.locator('.favorite-browse-row .who-sprite img')).toHaveAttribute('src',art);
  await tab(page,'trainers').click();
  const query=page.locator('#find-trainer-input');
  await query.fill('Alice');await query.press('Enter');
  await page.locator('#share-list-tabs [data-list-type="gmax"]').click();
  const cards=page.locator('#share-list-out .share-pcard');
  await expect(cards).toHaveCount(2);
  await expect(cards.filter({hasText:'Charizard'}).locator('.share-pcard-sprite')).toHaveAttribute('src',art);
  expect(await page.evaluate(()=>JSON.stringify(__reviewProjections.Alice))).toBe(before);
});

test('split Gigantamax art in an anonymous share never borrows the standard species',async({page})=>{
  await installPublicReview(page,{extraWants:[
    {intent:'lf',category:'gmax',name:'Charizard',p:'H'},
    {intent:'lf',category:'gmax',name:'Urshifu',p:'M'},
    {intent:'lf',category:'gmax',name:'Cleffa',p:'M'}
  ]});
  await page.locator('[data-public-share-action="list"][data-list-type="gmax"]').click({timeout:3000});
  const cards=page.locator('#share-view .share-pcard');
  await expect(cards).toHaveCount(3);
  const exact=cards.filter({hasText:'Charizard'});
  await expect(exact.locator('.public-share-pokemon-sprite')).toHaveAttribute('src','assets/sprites/go/reviewed-charizard.png',{timeout:2500});
  await expect(exact.locator('.sprite-max-symbol img')).toHaveAttribute('alt','Gigantamax');
  for(const name of ['Urshifu','Cleffa']){
    const unresolved=cards.filter({hasText:name});
    await expect(unresolved).toHaveCount(1);
    await expect(unresolved.locator('.public-share-pokemon-sprite')).toHaveCount(0);
    await expect(unresolved.locator('[role="img"]')).toHaveAttribute('aria-label',new RegExp(name));
  }
  expect(await page.evaluate(()=>typeof window.allData)).toBe('undefined');
});

test('Who wants this starts with the chosen form and never widens silently',async({page},info)=>{
  await enter(page);await tab(page,'pokemon').click();
  const input=page.locator('#favorite-browse-input'),variant=page.locator('#favorite-lookup-variant');
  const rows=page.locator('.favorite-browse-row strong');
  const choose=async(value,expected)=>{
    await input.fill(value);
    const choice=page.locator('#favorite-browse-option-0');
    await expect(choice).toContainText(expected);
    await input.press('Enter');
    await expect(input).toHaveValue(expected);
    await expect(variant).toBeVisible();
  };
  await choose('Pika g-max','Pikachu (Gigantamax)');
  await page.screenshot({path:info.outputPath('who-gmax.png')});
  await expect(rows).toHaveText(['Pikachu · Gigantamax'],{timeout:2000});
  await expect(page.locator('.who-trainer button[data-trainer]')).toHaveText(['Alice']);
  await expect(variant.locator('option:checked')).toHaveText('This form');
  const reads=await page.evaluate(()=>__reviewPublicReads.length);
  await variant.selectOption({label:'All variants'});
  await expect(input).toHaveValue('Pikachu');
  await expect(rows).toHaveCount(6);
  await expect(variant).toBeFocused();
  await choose('Pikachu Worlds 2025','Pikachu (Worlds 2025)');
  await expect(rows).toHaveCount(0);
  await expect(page.locator('#favorite-browse-results')).toContainText('No matches in the shared lists you can view.');
  await expect(page.locator('#favorite-browse-results [data-contextual-copy]')).toHaveCount(0);
  await expect(variant.locator('option:checked')).toHaveText('This form');
  expect(await page.evaluate(()=>__reviewPublicReads.length)).toBe(reads);
  await variant.selectOption({label:'All variants'});
  await expect(rows).toHaveCount(6);
  await expect(input).toHaveValue('Pikachu');
});

test('Dynamax lookup separates all preferences for a form from unrelated base requests',async({page})=>{
  await enter(page);
  await page.evaluate(()=>{
    for(const [name,category,shiny] of [['Alice','dynamax',true],['Jamie','dynamax',false],['Noah','wishlist',false]]){
      const projection=__reviewProjections[name];
      projection.declarations.push(...publicSharePublicationDomain.publicDeclarations([{intent:'lf',name:'Charmander',category,shiny,p:'M'}]));
      projection.declarationCount=projection.declarations.length;
    }
  });
  await tab(page,'pokemon').click();
  const input=page.locator('#favorite-browse-input'),variant=page.locator('#favorite-lookup-variant');
  const trainers=page.locator('.who-trainer button[data-trainer]');
  await input.fill('Dynamax Charmander');
  const option=page.locator('#favorite-browse-suggestions [role=option]');
  await expect(option).toHaveCount(1,{timeout:2000});
  await option.click();
  await expect(input).toHaveValue('Charmander (Dynamax)');
  await expect(trainers).toHaveText(['Alice','Jamie']);
  await expect(page.locator('.favorite-browse-row strong')).toHaveText([/Charmander.*Dynamax.*Shiny only/,/Charmander.*Dynamax/]);
  await variant.selectOption({label:'Dynamax · Shiny only'});
  await expect(trainers).toHaveText(['Alice']);
  await page.locator('[data-favorite-action="refresh-browse"]').click();
  await expect(trainers).toHaveText(['Alice']);
  await variant.selectOption({label:'All variants'});
  await expect(trainers).toHaveText(['Alice','Jamie','Noah']);
  await expect(input).toHaveValue('Charmander');
});

test('expired Who wants this results prompt a fresh check instead of reporting no matches',async({page})=>{
  await enter(page);await tab(page,'pokemon').click();
  const input=page.locator('#favorite-browse-input'),out=page.locator('#favorite-browse-results');
  await input.fill('Pikachu');await input.press('Enter');
  const variant=out.locator('#favorite-lookup-variant'),rows=out.locator('.favorite-browse-row');
  await expect(rows).toHaveCount(6);
  await variant.selectOption({label:'Gigantamax'});
  await expect(rows).toHaveCount(1);
  await page.clock.setFixedTime(new Date(await page.evaluate(()=>Date.now()+301000)));
  // A scope change also redraws the list after resuming a suspended tab.
  await page.locator('#favorite-lookup-scope').selectOption({label:'Weekend trades'});
  await expect(rows).toHaveCount(0);
  await expect(out.locator('[data-contextual-copy]')).toHaveCount(0);
  await expect(out).not.toContainText('No matches in the shared lists you can view.',{timeout:1500});
  await expect(out).toContainText('Refresh to check these lists again.');
  await expect(variant.locator('option:checked')).toHaveText('Variant not yet confirmed');
  await out.getByRole('button',{name:'Refresh wants'}).click();
  await expect(rows).toHaveCount(1);
  await expect(variant.locator('option:checked')).toHaveText('Gigantamax');
  await expect(out).not.toContainText('Refresh to check these lists again.');
});

test('timed expiry of an open lookup moves keyboard focus to its refresh action',async({page})=>{
  await page.clock.install();
  await enter(page);await tab(page,'pokemon').click();
  const input=page.locator('#favorite-browse-input');
  await input.fill('Pikachu');await input.press('Enter');
  const out=page.locator('#favorite-browse-results'),refresh=out.getByRole('button',{name:'Refresh wants'});
  await expect(out.locator('.favorite-browse-row')).toHaveCount(6);
  await out.locator('[data-trainer="Alice"]').focus();
  await page.clock.setFixedTime(new Date(await page.evaluate(()=>Date.now()+301000)));
  await page.clock.fastForward(301000);
  await expect(out.locator('.favorite-browse-row')).toHaveCount(0,{timeout:2000});
  await expect(refresh).toBeFocused({timeout:2000});
  await expect(refresh).toBeInViewport();
  await refresh.press('Enter');
  await expect(out.locator('.favorite-browse-row')).toHaveCount(6);
  await expect(out.locator('[data-trainer="Alice"]')).toBeFocused();
});

test('Compare drops expired results and restores filters only after a fresh same-group read',async({page})=>{
  await page.setViewportSize({width:320,height:680});
  await page.clock.install();
  await enter(page);await tab(page,'compare').click();
  const panel=page.locator('#trainer-group-results'),input=panel.locator('.compare-find input');
  const matrix=panel.locator('.matrix-scroll'),priority=panel.locator('.compare-priority');
  const chooser=panel.locator('[aria-controls="compare-columns-picker"]');
  await panel.locator('.compare-segments button').last().click();
  await chooser.click();await panel.locator('.demand-roster input').first().uncheck();await chooser.click();
  await input.fill('Pikachu');await priority.selectOption('M');
  await panel.getByRole('button',{name:'Next trainer'}).click();
  const labels=()=>matrix.locator('thead button').evaluateAll(nodes=>nodes.map(n=>n.title));
  const people=await labels();
  expect(people).toHaveLength(4);expect(people).not.toContain('Alice');
  await expect(panel.locator('.matrix-range')).toContainText('2–');
  const count=()=>page.evaluate(()=>__reviewPublicReads.length);
  const reads=await count();
  await priority.focus();
  await page.clock.setFixedTime(new Date(await page.evaluate(()=>Date.now()+301000)));
  await page.clock.fastForward(301000);
  await expect(matrix).toHaveCount(0);
  await expect(input).toHaveCount(0);
  await expect(panel.locator('.demand-row,.compare-badge')).toHaveCount(0);
  expect(await count()).toBe(reads);
  const refresh=panel.getByRole('button',{name:'Refresh wants',exact:true});
  await expect(panel).toContainText('Refresh to check these lists again.',{timeout:1500});
  await expect(refresh).toBeFocused();
  await refresh.press('Enter');
  await expect(input).toHaveValue('Pikachu');
  await expect(priority).toHaveValue('M');
  await expect(matrix).toBeVisible();
  await expect(panel.locator('.matrix-range')).toContainText('2–');
  expect(await labels()).toEqual(people);
  expect(await count()).toBeGreaterThan(reads);
  await expect(panel.locator('.compare-segments button').last()).toBeFocused();
  await panel.locator('.compare-scope').selectOption({label:'Weekend trades'});
  await expect(input).toHaveValue('');
  await expect(priority).toHaveValue('*');
  await expect(matrix).toHaveCount(0);
});

test('a revoked list on refresh cannot reappear or transfer its column choice to another trainer',async({page})=>{
  await page.clock.install();
  await enter(page);await tab(page,'compare').click();
  const panel=page.locator('#trainer-group-results');
  await panel.locator('.compare-segments button').last().click();
  await panel.locator('[aria-controls="compare-columns-picker"]').click();
  await panel.locator('.demand-roster').getByRole('checkbox',{name:'Alice',exact:true}).uncheck();
  await panel.locator('[aria-controls="compare-columns-picker"]').click();
  const input=panel.locator('.compare-find input');
  await input.fill('Pikachu');
  await page.clock.setFixedTime(new Date(await page.evaluate(()=>Date.now()+301000)));
  await page.clock.fastForward(301000);
  await expect(panel.locator('.matrix-scroll')).toHaveCount(0);
  await page.evaluate(()=>{__reviewProjections.Alice=null;});
  await panel.getByRole('button',{name:'Refresh wants'}).click();
  await expect(input).toHaveValue('Pikachu');
  const table=panel.locator('.demand-matrix');
  await expect(table.locator('tbody tr')).toHaveCount(1);
  await expect(table).not.toContainText('Gigantamax');
  await expect(table).not.toContainText('Shiny only');
  const names=['Blair','Jamie','Noah','RegionalCollectorWithALongName'];
  const buttons=table.locator('thead button');
  await expect(buttons.locator('.matrix-name')).toHaveText(names);
  for(const [index,name] of names.entries()){
    await expect(buttons.nth(index)).toHaveAccessibleName(name);
    await expect(buttons.nth(index)).toHaveAttribute('title',name);
  }
  await expect(panel.locator('.demand-roster input:checked')).toHaveCount(4);
});

test('full regional names in Add and Find in list preserve exact selection and saved labels',async({page})=>{
  await installReviewFixture(page);
  const original=await page.evaluate(async()=>{
    Object.assign(allData.wishlist[cur],{'P-Tauros (Aqua)':'H','P-Tauros (Blaze)':'M',Tauros:'L','H-Typhlosion':'M'});
    renderMyList();await waitForMyListRender();
    return JSON.stringify(allData);
  });
  const add=page.locator('#wants-add-name'),choices=page.locator('#wants-add-name-suggestions [role=option]');
  await add.fill('Paldean Tauros Aqua');
  await expect(choices).toHaveCount(1,{timeout:2000});
  await expect(choices).toHaveText(['P-Tauros (Aqua)']);
  await add.fill('Hisuian Typhlosion');
  await expect(choices).toHaveText(['H-Typhlosion']);
  await choices.click();
  await expect(add).toHaveValue('H-Typhlosion');
  await expect(page.locator('#combined-name')).toHaveValue('H-Typhlosion');
  await page.locator('#combined-close').click();
  await expect(page.locator('#combined-editor-modal')).toBeHidden();
  await page.locator('#wants-list-tools > summary').click();
  await page.locator('button[data-i18n="workflow.findInList"]').click();
  const filter=page.locator('#combined-filter'),matches=page.locator('#combined-list .wants-row');
  await filter.fill('Paldean Tauros Aqua');
  await expect(matches).toHaveCount(1);
  await expect(matches).toHaveAttribute('data-name','P-Tauros (Aqua)');
  await page.locator('#wants-select-toggle').click();
  await page.locator('#wants-selection-tools [data-i18n="removal.selectMatching"]').click();
  await expect(matches.locator('input')).toBeChecked();
  await expect(page.locator('#wants-selection-filter-note')).toBeHidden();
  await filter.fill('Hisuian Typhlosion');
  await expect(matches).toHaveAttribute('data-name','H-Typhlosion');
  await expect(page.locator('#wants-selection-filter-note')).toContainText('1 selected outside this search');
  await filter.clear();
  await expect(page.locator('#combined-list .wants-row:has(input:checked)')).toHaveAttribute('data-name','P-Tauros (Aqua)');
  expect(await page.evaluate(()=>JSON.stringify(allData))).toBe(original);
});

test('full regional names narrow trainer results to the correct breed',async({page})=>{
  await enter(page);
  await page.evaluate(()=>{
    for(const [user,name] of [['Alice','P-Tauros (Aqua)'],['Blair','P-Tauros (Blaze)'],['Jamie','Tauros']]){
      const data=__reviewProjections[user];
      data.declarations.push(...publicSharePublicationDomain.publicDeclarations([{intent:'lf',name,p:'M',category:'wishlist'}]));
      data.declarationCount=data.declarations.length;
    }
  });
  await tab(page,'pokemon').click();
  const input=page.locator('#favorite-browse-input');
  await input.fill('Paldean Tauros Aqua');
  await expect(page.locator('#favorite-browse-suggestions [role=option]')).toHaveCount(1,{timeout:2000});
  await input.press('Enter');
  await expect(page.locator('.who-trainer button[data-trainer]')).toHaveText(['Alice']);
  await tab(page,'compare').click();
  await page.locator('.compare-find input').fill('Paldean Tauros Aqua');
  await expect(page.locator('.demand-row')).toHaveCount(1);
  await expect(page.locator('.compare-amount')).toHaveText('1 / 5');
  await page.locator('.demand-row summary').click();
  await expect(page.locator('.match-name')).toHaveText(['Alice']);
});

test('full regional names filter anonymous lists without losing saved names',async({page})=>{
  await installPublicReview(page,{extraWants:[
    {intent:'lf',name:'A-Vulpix',category:'wishlist',p:'H'},
    {intent:'lf',name:'G-Ponyta',category:'wishlist',p:'M'}
  ]});
  const input=page.locator('#aw-find'),cards=page.locator('#share-list-out .share-pcard');
  await expect(cards).toHaveCount(8);
  await input.fill('Alolan Vulpix');
  await expect(cards).toHaveCount(1,{timeout:2000});
  await expect(cards).toContainText('A-Vulpix');
  await input.fill('Galarian Ponyta');
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('G-Ponyta');
  await input.clear();
  await expect(cards).toHaveCount(8);
});

test('A partial tap reveals the shared search field and rotating keeps the query visible',async({page},info)=>{
  await page.setViewportSize({width:568,height:320});
  await installPublicReview(page);
  const input=page.locator('#aw-find');
  await expect(input).toBeVisible();
  await page.evaluate(()=>document.fonts.ready);
  // Leave just the top 14px visible, then use the pointer without Playwright auto-scrolling.
  const height=await input.evaluate(el=>Math.floor(el.getBoundingClientRect().top)+14);
  await page.setViewportSize({width:568,height});
  const point=await input.evaluate(el=>{
    const r=el.getBoundingClientRect();
    // Avoid the device's bottom gesture area while the text baseline is still clipped.
    const x=r.left+36,y=r.top+4;
    return {x,y,exposed:innerHeight-r.top,hit:document.elementFromPoint(x,y)===el};
  });
  expect(point.hit).toBe(true);
  expect(point.exposed).toBeGreaterThan(9);
  expect(point.exposed).toBeLessThan(20);
  if(info.project.use.hasTouch)await page.touchscreen.tap(point.x,point.y);
  else await page.mouse.click(point.x,point.y);
  await expectReachable(input);
  await page.setViewportSize({width:320,height:568});
  await page.keyboard.type('Pika');
  await expect(input).toHaveValue('Pika');
  await expectReachable(input);
  await page.setViewportSize({width:568,height});
  await expectReachable(input);
  await page.keyboard.type('chu');
  await expect(input).toHaveValue('Pikachu');
  await expect(page.locator('#share-list-out .share-pcard').first()).toContainText('Pikachu');
});

async function largeMatrix(page,width=320,height=640,additional=[]){
  await page.setViewportSize({width,height});
  await enter(page);
  await page.route('https://**',route=>route.abort());
  await page.evaluate(names=>{
    for(const username of names){
      ensureTrainerHistoryStore().saveFavoriteOrganization(username);
      __reviewProjections[username]={...__reviewProjections.Alice,username};
    }
    const wants=Object.keys(allData.wishlist.Avery).map((name,index)=>({
      intent:'lf',category:'wishlist',name,p:['H','M','L'][index%3]
    }));
    for(const list of Object.values(__reviewProjections)){
      list.declarations=publicSharePublicationDomain.publicDeclarations(wants);
      list.declarationCount=list.declarations.length;
    }
  },additional);
  await tab(page,'compare').click();
  await page.locator('.compare-segments button').last().click();
  const matrix=page.locator('.matrix-scroll');
  await expect(matrix.locator('tbody')).toHaveCount(24);
  await expect(matrix.locator('thead button')).toHaveCount(5+additional.length);
  return matrix;
}

test('Side by side shows the first results on a short phone without hiding the mode switch',async({page})=>{
  const grid=await largeMatrix(page,320,568);
  const mode=page.locator('.compare-segments button').last();
  const firstRows=()=>expect.poll(()=>grid.evaluate(el=>{
    const {top,bottom}=appContentBounds();
    const heading=el.querySelector('thead th').getBoundingClientRect();
    const visible=Math.min(el.getBoundingClientRect().bottom,bottom);
    return heading.top>=top-1&&[...el.querySelectorAll('tbody tr')].slice(0,2).every(row=>{
      const rect=row.getBoundingClientRect();
      return rect.top>=heading.bottom-1&&rect.bottom<=visible+1;
    });
  })).toBe(true);
  // Pointer activation does not necessarily focus a button in WebKit.
  await expect(mode).toBeInViewport({ratio:1});
  await firstRows();
  await page.locator('.compare-segments button').first().click();
  await page.evaluate(()=>window.scrollTo(0,0));
  await mode.focus();
  await mode.press('Enter');
  await expectReachable(mode);
  await firstRows();
});

test('Jump to trainer uses only visible columns and keeps the same species and cached public reads',async({page})=>{
  const grid=await largeMatrix(page,390,844,['Iris','Rowan','Reese','June']);
  const jump=page.getByRole('combobox',{name:'Jump to trainer'});
  const names=()=>grid.locator('thead button').evaluateAll(buttons=>buttons.map(b=>b.title));
  const options=()=>jump.locator('option').allTextContents();
  const people=await names();
  const reads=()=>page.evaluate(()=>__reviewPublicReads.length);
  const before=await reads();
  expect(await options()).toEqual(people);
  const top=await grid.evaluate(el=>{el.scrollTop=238;return el.scrollTop;});
  expect(top).toBeGreaterThan(0);
  await jump.focus();
  await jump.selectOption({label:people.at(-1)});
  await expect(jump).toBeFocused();
  await expect(grid.locator('.matrix-target button')).toHaveAccessibleName(people.at(-1));
  await expect(page.getByRole('button',{name:'Next trainer'})).toBeDisabled();
  await expect.poll(()=>grid.evaluate(el=>el.scrollTop)).toBe(top);
  await jump.selectOption({label:people[3]});
  await expect.poll(()=>grid.evaluate(el=>{
    const rect=el.querySelector('.matrix-target').getBoundingClientRect();
    const first=el.querySelector('thead th').getBoundingClientRect();
    return Math.abs(rect.left-first.right);
  })).toBeLessThanOrEqual(1);
  await expect.poll(()=>grid.evaluate(el=>el.scrollTop)).toBe(top);
  const picker=page.getByRole('button',{name:'Columns',exact:true});
  await picker.click();
  await page.locator('.demand-roster input').first().uncheck();
  await picker.click();
  expect(await options()).toEqual(people.slice(1));
  await jump.selectOption({label:people.at(-1)});
  await expect(grid.locator('.matrix-target button')).toHaveAccessibleName(people.at(-1));
  expect(await reads()).toBe(before);
});

test('the last trainer range survives typing, empty results, priority and a Summary round trip',async({page})=>{
  const grid=await largeMatrix(page,320,640);
  const range=page.locator('.matrix-range'),find=page.locator('.compare-find input');
  const same=async()=>{
    await expect(range).toHaveText('Trainers 4–5 / 5');
    await expect(page.getByRole('button',{name:'Next trainer'})).toBeDisabled();
    await expect.poll(()=>grid.evaluate(el=>el.scrollWidth-el.clientWidth-el.scrollLeft)).toBeLessThanOrEqual(1);
  };
  for(let i=0;i<3;i++)await page.getByRole('button',{name:'Next trainer'}).click();
  await same();
  const name=await grid.locator('tbody .compare-species strong').first().innerText();
  await find.fill(name);await same();
  await find.fill('NoSuchSpecies');await expect(grid).toHaveCount(0);
  await find.fill('');await same();
  await page.locator('.compare-priority').selectOption('M');await same();
  await page.locator('.compare-segments button').first().click();
  await expect(page.locator('.demand-row').first()).toBeVisible();
  await page.locator('.compare-segments button').last().click();
  await same();
  await expect(page.locator('.compare-priority')).toHaveValue('M');
});

test('Compare keeps the keyboard on the final arrow and announces the current range',async({page})=>{
  const matrix=await largeMatrix(page);
  const next=page.getByRole('button',{name:'Next trainer'}),prev=page.getByRole('button',{name:'Previous trainer'});
  for(const [control,starts] of [[next,[2,3,4]],[prev,[3,2,1]]]){
    await control.focus();
    for(const n of starts){
      await page.keyboard.press('Enter');
      await expect(page.locator('.matrix-range')).toHaveText('Trainers '+n+'–'+(n+1)+' / 5');
      await expect(control).toBeFocused();
    }
    await expect(control).toBeDisabled();
    const edge=await matrix.evaluate(el=>el.scrollLeft);
    await page.keyboard.press('Space');
    await expect(control).toBeFocused();
    expect(await matrix.evaluate(el=>el.scrollLeft)).toBe(edge);
  }
  await expect(page.locator('.matrix-range')).toHaveAttribute('role','status');
});

test('Side by side remembers the last trainer and a middle column across phone rotation',async({page})=>{
  const matrix=await largeMatrix(page,320,568);
  const next=page.getByRole('button',{name:'Next trainer'});
  const prev=page.getByRole('button',{name:'Previous trainer'});
  const range=page.locator('.matrix-range');
  const expectColumns=async(first,last)=>{
    await expect(range).toHaveText('Trainers '+first+'–'+last+' / 5');
    await expect.poll(()=>matrix.evaluate(el=>{
      const left=el.querySelector('thead th').getBoundingClientRect().right;
      const right=el.getBoundingClientRect().left+el.clientLeft+el.clientWidth;
      return [...el.querySelectorAll('thead button')].flatMap((e,i)=>{
        const r=e.getBoundingClientRect();
        return r.left>=left-1&&r.right<=right+1?[i+1]:[];
      });
    })).toEqual(Array.from({length:last-first+1},(_,i)=>first+i));
  };
  for(let i=0;i<3;i++)await next.click();
  await expectColumns(4,5);
  await page.setViewportSize({width:568,height:320});
  await expectColumns(2,5);
  await expect(next).toBeDisabled();
  await page.setViewportSize({width:320,height:568});
  await expectColumns(4,5);
  await prev.click();
  await expectColumns(3,4);
  // All five fit on a wide screen. Resetting the scroll offset there is not a user choice.
  await page.setViewportSize({width:1440,height:900});
  await expect(page.locator('.matrix-nav')).toBeHidden();
  await expect.poll(()=>matrix.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
  await page.setViewportSize({width:320,height:568});
  await expectColumns(3,4);
});

test('Compare keeps keyboard paging and its results on screen after the page shrinks',async({page})=>{
  const matrix=await largeMatrix(page,320,568);
  const next=page.getByRole('button',{name:'Next trainer'});
  const previous=page.getByRole('button',{name:'Previous trainer'});
  // Do not recenter the table in the check. Rotation can clamp window.scrollY
  // independently of both scroll offsets inside the table.
  await next.focus();
  for(let n=0;n<3;n++)await page.keyboard.press('Enter');
  await expect(next).toBeDisabled();
  await expectReachable(next);
  const checkResults=async control=>{
    await expectReachable(control);
    await expect.poll(()=>matrix.evaluate(el=>{
      const corner=el.querySelector('thead th'),box=corner.getBoundingClientRect();
      const at=(x,y)=>document.elementFromPoint(x,y);
      return corner.contains(at(box.left+box.width/2,box.top+box.height/2))&&
        !!at(box.right+20,box.bottom+18)?.closest('tbody');
    })).toBe(true);
  };
  await page.setViewportSize({width:568,height:320});
  await expect(page.locator('.matrix-range')).toHaveText('Trainers 2–5 / 5');
  await checkResults(next);
  await page.keyboard.press('Shift+Tab');
  await checkResults(previous);
  await page.setViewportSize({width:390,height:844});
  await expect(page.locator('.matrix-range')).toHaveText('Trainers 4–5 / 5');
  await checkResults(previous);
  await page.setViewportSize({width:844,height:390});
  await expect(page.locator('.matrix-nav')).toBeVisible();
  await checkResults(previous);
  await page.keyboard.press('Enter');
  await expect(next).toBeEnabled();
  await checkResults(previous);
});

test('Landscape paging leaves the final Compare row above the app navigation',async({page})=>{
  const matrix=await largeMatrix(page,375,667,['Jasper','June','Leo','Mae']);
  const next=page.getByRole('button',{name:'Next trainer'});
  const previous=page.getByRole('button',{name:'Previous trainer'});
  await next.focus();
  for(let step=0;step<9&&await next.isEnabled();step++)await page.keyboard.press('Enter');
  await expect(next).toBeDisabled();
  await matrix.evaluate(el=>el.scrollTo({top:el.scrollHeight,behavior:'instant'}));
  const checkBottom=async control=>{
    await expectReachable(control);
    await expect.poll(()=>matrix.evaluate(el=>{
      const bottom=el.querySelector('tbody:last-child tr:last-child th');
      const row=bottom.getBoundingClientRect(),top=el.querySelector('thead th').getBoundingClientRect().bottom;
      const corner=document.elementFromPoint(row.left+row.width/2,row.bottom-3);
      return row.top>=top-1&&row.bottom<=innerHeight&&bottom.contains(corner)&&
        el.scrollHeight-el.clientHeight-el.scrollTop<=1;
    })).toBe(true);
  };
  await page.setViewportSize({width:667,height:375});
  await expect(page.locator('.matrix-range')).toHaveText('Trainers 5–9 / 9');
  await checkBottom(next);
  await page.keyboard.press('Shift+Tab');
  await checkBottom(previous);
  await page.setViewportSize({width:844,height:390});
  await expect(page.locator('.matrix-range')).toHaveText('Trainers 7–9 / 9');
  await checkBottom(previous);
  await page.keyboard.press('Enter');
  await expect(next).toBeEnabled();
  await checkBottom(previous);
});

test('Rotating Compare keeps the last row and a partially read species under the sticky header',async({page})=>{
  const matrix=await largeMatrix(page,844,390);
  const distance=()=>matrix.evaluate(el=>el.scrollHeight-el.scrollTop-el.clientHeight);
  await expect.poll(distance).toBeGreaterThan(100);
  await matrix.evaluate(el=>el.scrollTo({top:el.scrollHeight,behavior:'instant'}));
  await expect.poll(distance).toBeLessThanOrEqual(1);
  const rotate=async(width,height)=>{
    await page.setViewportSize({width,height});
    await matrix.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  };
  await rotate(390,844);
  await expect.poll(distance).toBeLessThanOrEqual(1);
  const progress=()=>matrix.evaluate(el=>{
    const edge=el.querySelector('thead th').getBoundingClientRect().bottom;
    const r=el.querySelectorAll('tbody tr')[10].getBoundingClientRect();
    return (edge-r.top)/r.height;
  });
  await matrix.evaluate(el=>{
    const edge=el.querySelector('thead th').getBoundingClientRect().bottom;
    const r=el.querySelectorAll('tbody tr')[10].getBoundingClientRect();
    el.scrollTop+=r.top+r.height/3-edge;
  });
  await expect.poll(progress).toBeCloseTo(1/3,1);
  for(const [width,height] of [[844,390],[390,844]]){
    await rotate(width,height);
    await expect.poll(progress).toBeCloseTo(1/3,1);
  }
});

test('a scroll immediately before rotation can leave either edge without returning to it',async({page})=>{
  const grid=await largeMatrix(page,390,844);
  const rotate=async(width,height)=>{
    await page.setViewportSize({width,height});
    await grid.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  };
  for(const [fromBottom,width,height] of [[true,844,390],[false,390,844]]){
    await grid.evaluate(async(el,fromBottom)=>{
      el.scrollTop=fromBottom?el.scrollHeight:0;
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
      // Browsers can deliver resize before the last queued scroll event.
      el.addEventListener('scroll',e=>e.stopImmediatePropagation(),{capture:true,once:true});
      const edge=el.querySelector('thead th').getBoundingClientRect().bottom;
      const row=el.querySelectorAll('tbody tr')[6].getBoundingClientRect();
      el.scrollTop+=row.top+row.height/2-edge;
    },fromBottom);
    await rotate(width,height);
    await expect.poll(()=>grid.evaluate(el=>{
      const edge=el.querySelector('thead th').getBoundingClientRect().bottom;
      const row=el.querySelectorAll('tbody tr')[6].getBoundingClientRect();
      return (edge-row.top)/row.height;
    })).toBeCloseTo(.5,1);
  }
});

test('Compare keeps the focused trainer between the pinned species and the far edge on resize',async({page})=>{
  const matrix=await largeMatrix(page,1440,900);
  const headers=matrix.locator('thead button');
  const visible=async link=>{
    await expect(link).toBeFocused();
    await expect.poll(()=>link.evaluate(el=>{
      const box=el.getBoundingClientRect(),grid=el.closest('.matrix-scroll');
      const first=grid.querySelector('thead th').getBoundingClientRect();
      return box.left>=first.right-1&&box.right<=grid.getBoundingClientRect().left+grid.clientLeft+grid.clientWidth+1;
    })).toBe(true);
  };
  await headers.last().focus();
  await page.setViewportSize({width:320,height:640});
  await visible(headers.last());
  const longName='RegionalCollectorWithALongName';
  await expect(headers.last()).toHaveAccessibleName(longName);
  const lines=await headers.last().locator('.matrix-name').evaluate(el=>{
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),range=document.createRange();
    const rows=new Map();
    for(let node;node=walker.nextNode();){
      for(let i=0;i<node.length;i++){
        range.setStart(node,i);range.setEnd(node,i+1);
        const y=Math.round(range.getBoundingClientRect().top);
        rows.set(y,(rows.get(y)||'')+node.data[i]);
      }
    }
    return [...rows.values()];
  });
  expect(lines.join('')).toBe(longName);
  // The installed font can fit different combinations of words on one line.
  expect(lines.length).toBeGreaterThan(1);
  for(const line of lines)expect(line).toMatch(/^(?:Regional|Collector|With|ALong|Name)+$/);
  await expect(page.locator('.matrix-range')).toHaveText('Trainers 4–5 / 5');
  for(const i of [0,1,2,3,4,1]){
    const link=headers.nth(i);
    await link.focus();
    await visible(link);
  }
  await page.setViewportSize({width:430,height:860});
  await visible(headers.nth(1));
});

test('Compare shows the first new species under its headers and keeps the selected columns on Show more',async({page})=>{
  const matrix=await largeMatrix(page);
  await page.getByRole('button',{name:'Next trainer'}).click();
  await expect(page.locator('.matrix-range')).toHaveText('Trainers 2–3 / 5');
  const left=await matrix.evaluate(el=>el.scrollLeft);
  const more=page.locator('.demand-list > button').last();
  for(const start of [24,48]){
    await matrix.focus();
    await page.keyboard.press('End');
    await expect.poll(()=>matrix.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
    await more.click();
    await expect(matrix.locator('tbody')).toHaveCount(start+24);
    await expect(page.locator('.matrix-range')).toHaveText('Trainers 2–3 / 5');
    await expect(page.locator('.matrix-nav')).toBeInViewport({ratio:1});
    const first=matrix.locator('tbody').nth(start).locator('th').first();
    await expect(first).toBeFocused();
    const shown=await first.evaluate(el=>{
      const grid=el.closest('.matrix-scroll'),rect=el.getBoundingClientRect();
      const top=grid.querySelector('thead th').getBoundingClientRect().bottom;
      return {gap:rect.top-top,left:grid.scrollLeft,visible:document.elementFromPoint(rect.left+8,rect.top+12)?.closest('th')===el};
    });
    expect(shown.visible).toBe(true);
    expect(Math.abs(shown.gap)).toBeLessThanOrEqual(1);
    expect(shown.left).toBeCloseTo(left,0);
  }
});

async function expectCompleteLookupFilters(page,locale,scope,variant){
  await enter(page);
  await page.locator('#nav-more').click();
  await page.locator(`#tab-more [onclick*="'language'"]`).click();
  await page.locator('#settings-language').selectOption(locale);
  await expect(page.locator('html')).toHaveAttribute('lang',locale);
  await page.locator('.settings-modal-close').click();
  await page.locator('#nav-find').click();
  await tab(page,'pokemon').click();
  const query=page.locator('#favorite-browse-input');
  await query.fill('Pikachu');
  await query.press('Enter');
  await expect(page.locator('.favorite-browse-row').first()).toBeVisible();
  const filters=page.locator('#favorite-lookup-scope, #favorite-lookup-variant');
  expect.soft(await filters.locator('option:checked').allTextContents()).toEqual([scope,variant]);
  for(const width of [320,360,760,761,768,800,1440]){
    await page.setViewportSize({width,height:800});
    const measurements=await filters.evaluateAll(async selects=>{
      await document.fonts.ready;
      await new Promise(done=>requestAnimationFrame(done));
      return selects.map(select=>{
        // Native selects can elide the selected text without changing scrollWidth.
        const css=getComputedStyle(select),sample=document.createElement('span');
        sample.style.cssText='position:fixed;visibility:hidden;white-space:pre;width:max-content';
        for(const key of ['fontFamily','fontSize','fontWeight','letterSpacing'])sample.style[key]=css[key];
        sample.textContent=select.selectedOptions[0].text;
        document.body.append(sample);
        const needed=sample.getBoundingClientRect().width;
        sample.remove();
        const room=select.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight);
        // A label can leave one character on the next line even when the selected value fits.
        const label=document.createRange();
        label.selectNodeContents(select.closest('label').firstChild);
        const lines=new Set([...label.getClientRects()].map(rect=>rect.top)).size;
        return {name:select.id,needed,room,lines,font:parseFloat(css.fontSize),height:select.offsetHeight};
      });
    });
    expect(measurements).toHaveLength(2);
    for(const {name,needed,room,lines,font,height} of measurements){
      expect.soft(lines,name+' label at '+width+'px').toBe(1);
      expect.soft(room,name+' at '+width+'px').toBeGreaterThanOrEqual(Math.ceil(needed));
      expect.soft(font).toBeGreaterThanOrEqual(16);
      expect.soft(height).toBeGreaterThanOrEqual(44);
    }
  }
  await expect(filters.locator('option:checked')).toHaveText([scope,variant]);
}

test('Who wants this shows both complete Spanish defaults at the phone and tablet breakpoints',async({page})=>{
  await expectCompleteLookupFilters(page,'es','Todos los favoritos','Todas las variantes');
});

test('Who wants this shows both complete Japanese defaults at the phone and tablet breakpoints',async({page})=>{
  await expectCompleteLookupFilters(page,'ja','すべてのお気に入り','全バリエーション');
});

test('Who wants this shows both complete German defaults at the phone and tablet breakpoints',async({page})=>{
  await expectCompleteLookupFilters(page,'de','Alle Favoriten','Alle Varianten');
});

test('Who wants this shows both complete English defaults at the phone and tablet breakpoints',async({page})=>{
  await expectCompleteLookupFilters(page,'en','All Favorites','All variants');
});
