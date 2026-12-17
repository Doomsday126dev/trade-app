const {test,expect}=require('@playwright/test');
const path=require('node:path');
const fs=require('node:fs');
const {installReviewFixture,showReviewSurface}=require('./helpers/ui-review-fixture.cjs');

test.use({serviceWorkers:'block'});

const preview=async(page,name)=>{
  if(!process.env.TRAINER_LAYOUT_PREVIEW)return;
  fs.mkdirSync(process.env.TRAINER_LAYOUT_PREVIEW,{recursive:true});
  await page.screenshot({path:path.join(process.env.TRAINER_LAYOUT_PREVIEW,`${name}.png`),animations:'disabled'});
};

async function installPopulatedFavorites(page){
  await installReviewFixture(page);
  await page.evaluate(async()=>{
    const store=ensureTrainerHistoryStore();
    store.renameTag(window.__reviewGroupIds.regional,'Regional swaps and distance trades');
    store.renameTag(window.__reviewGroupIds.raid,'Raid friends with a very long group name');
    const ids=window.__reviewGroupIds,tags=store.read().tags;
    const names=['Alice','Blair','Jamie','Noah','RegionalCollectorWithALongName','PrivateTrainer',
      ...Array.from({length:18},(_,index)=>`Trainer Number ${String(index+7).padStart(2,'0')}`)];
    const favorites=names.map((displayName,index)=>({
      key:displayName.toLowerCase().replaceAll(' ',''),displayName,
      tagIds:index%3===0?[ids.weekend]:index%3===1?[ids.regional]:[ids.raid],
      createdAt:index+1,updatedAt:index+1
    }));
    store.replaceSyncedOrganization({favorites,tags});
    Object.assign(allData.loginDirectory,Object.fromEntries(names.map(name=>[name,{authReady:true}])));
    managedFavoriteAdditions={};
    window.__layoutOpened='';window.__layoutOrganized='';
    openFavoriteTrainerByName=name=>{window.__layoutOpened=name;};
    openTrainerOrganizer=name=>{window.__layoutOrganized=name;};
    switchTab('find');setTrainerDiscoveryMode('favorites');await renderTrainerQuickLists();
    document.getElementById('toast').classList.remove('show');scrollTo(0,0);
  });
}

test('populated Favorites keeps groups direct and trainer actions distinct at desktop, 390, and 320',async({page},testInfo)=>{
  await installPopulatedFavorites(page);
  await page.setViewportSize({width:1440,height:900});
  await page.evaluate(()=>scrollTo(0,0));

  await expect(page.locator('.favorite-card-shell')).toHaveCount(24);
  await expect(page.locator('.favorite-group-access')).toBeVisible();
  await expect(page.locator('.favorite-group-access .favorite-filter-chip')).toHaveCount(4);
  await expect(page.getByRole('button',{name:'All Favorites 24',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(page.getByRole('button',{name:'View all wants',exact:true})).toBeVisible();
  await expect(page.locator('.favorite-groups-disclosure')).not.toHaveAttribute('open','');
  await preview(page,'desktop-populated-favorites');

  await page.getByRole('button',{name:'View all wants',exact:true}).click();
  await expect(page.locator('#trainer-groups-title')).toHaveText('All Favorites');
  await expect(page.locator('#trainer-group-results [data-contextual-copy]').first()).toBeFocused();
  await page.locator('[data-group-action="back"]').click();
  await expect(page.getByRole('button',{name:'View all wants',exact:true})).toBeFocused();

  const regional=page.getByRole('button',{name:'Regional swaps and distance trades 8',exact:true});
  await regional.click();
  await expect(regional).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.favorite-card-shell')).toHaveCount(8);
  const weekend=page.getByRole('button',{name:'Weekend trades 8',exact:true});
  await weekend.click();
  await expect(weekend).toHaveAttribute('aria-pressed','true');
  await expect(regional).toHaveAttribute('aria-pressed','false');
  await expect(page.locator('.favorite-card-shell')).toHaveCount(8);
  await regional.click();
  await expect(regional).toHaveAttribute('aria-pressed','true');
  await expect(weekend).toHaveAttribute('aria-pressed','false');
  await regional.click();
  await expect(regional).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.favorite-card-shell')).toHaveCount(8);
  await expect(page.getByRole('button',{name:'View group wants',exact:true})).toBeVisible();
  await page.evaluate(()=>scrollTo(0,0));
  await preview(page,'desktop-group-selected');

  await page.getByRole('button',{name:'View group wants',exact:true}).click();
  const directCopy=page.locator('#trainer-group-results [data-contextual-copy]').first();
  await expect(directCopy).toBeVisible();
  await expect(directCopy).toBeFocused();
  await expect(page.locator('.group-management')).toBeVisible();
  await expect(page.locator('.favorite-groups-disclosure > summary')).toBeHidden();
  await page.locator('.group-management > summary').click();
  await expect(page.getByRole('button',{name:'Delete group',exact:true})).toBeVisible();
  await preview(page,'desktop-group-wants-manage');
  await page.locator('.group-management > summary').click();
  await preview(page,'desktop-group-wants-copy');
  await page.locator('[data-group-action="back"]').click();
  await expect(page.getByRole('button',{name:'View group wants',exact:true})).toBeFocused();
  await expect(page.locator('.favorite-card-shell')).toHaveCount(8);

  await page.evaluate(async()=>{trainerOrganizerState.tagIds=[window.__reviewGroupIds.regional,window.__reviewGroupIds.raid];await renderTrainerQuickLists();});
  await expect(page.getByRole('button',{name:'All Favorites 24',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(page.getByRole('button',{name:'View all wants',exact:true})).toBeEnabled();
  await expect(page.locator('.favorite-card-shell')).toHaveCount(24);
  await regional.click();

  const first=page.locator('.favorite-card-shell').first();
  // Desktop has a single opening action. Its label activates the same
  // button as the trainer name. Touch layouts keep the arrow on the name.
  const open=first.locator('.favorite-card-open');
  await expect(first.locator('[data-trainer-action="open"]')).toHaveCount(1);
  await expect(open).toBeVisible();
  await expect(open.locator('svg')).toBeVisible();
  await expect(first.locator('.favorite-card-primary .favorite-card-chevron')).toBeHidden();
  expect(await open.evaluate(el=>el.control===el.closest('article').querySelector('.favorite-card-primary'))).toBe(true);
  await open.click();
  expect(await page.evaluate(()=>__layoutOpened)).toBe(await first.getAttribute('data-trainer'));
  await page.evaluate(()=>{window.__layoutOpened='';});
  await expect(first.locator('.favorite-card-primary button')).toHaveCount(0);
  await first.locator('.favorite-card-primary').click();
  await expect.poll(()=>page.evaluate(()=>window.__layoutOpened)).not.toBe('');
  await first.locator('.favorite-card-add-tag').click();
  await expect.poll(()=>page.evaluate(()=>window.__layoutOrganized)).not.toBe('');
  await first.locator('.favorite-card-more').click();
  await expect(first.locator('.favorite-card-menu')).toBeVisible();

  await page.getByRole('button',{name:'All Favorites 24',exact:true}).click();
  await expect(page.locator('.favorite-card-shell')).toHaveCount(24);
  const manage=page.locator('[data-favorite-action="manage-groups"]');
  const close=page.locator('.favorite-groups-disclosure > summary');
  await expect(close).toBeHidden();
  await manage.click();
  await expect(close).toBeFocused();
  await expect(manage).toBeHidden();
  await page.locator(`[data-group-open-id="${await page.evaluate(()=>window.__reviewGroupIds.weekend)}"]`).click();
  await expect(page.locator('#trainer-group-results [data-contextual-copy]').first()).toBeVisible();
  await expect(page.locator('.group-management')).toBeVisible();
  await expect(close).toBeHidden();
  await page.locator('[data-group-action="back"]').click();
  await expect(page.locator(`[data-group-open-id="${await page.evaluate(()=>window.__reviewGroupIds.weekend)}"]`)).toBeFocused();
  await close.press('Enter');
  await expect(manage).toBeFocused();
  await expect(close).toBeHidden();
  await expect(page.locator('.favorite-group-access')).toBeVisible();

  for(const width of [390,320]){
    await page.getByRole('button',{name:'All Favorites 24',exact:true}).click();
    await page.setViewportSize({width,height:844});
    await page.evaluate(()=>scrollTo(0,0));
    await expect(page.locator('.favorite-card-primary').first()).toBeVisible();
    await expect(page.locator('.favorite-card-more').first()).toBeVisible();
    const geometry=await page.evaluate(()=>({
      overflow:document.documentElement.scrollWidth>innerWidth,
      primary:document.querySelector('.favorite-card-primary').getBoundingClientRect().width,
      more:document.querySelector('.favorite-card-more').getBoundingClientRect().height,
      chips:document.querySelector('.favorite-group-access-list').getBoundingClientRect().width,
      action:document.querySelector('.favorite-group-wants-action').getBoundingClientRect().height
    }));
    expect(geometry.overflow).toBe(false);expect(geometry.primary).toBeGreaterThan(120);
    expect(geometry.more).toBeGreaterThanOrEqual(44);expect(geometry.chips).toBeGreaterThan(0);expect(geometry.action).toBeGreaterThanOrEqual(44);
    const lastChip=page.locator('.favorite-group-access-list [data-favorite-tag-id]').last();
    await lastChip.focus();
    await expect(lastChip).toBeInViewport();
    await lastChip.press('Enter');
    await expect(lastChip).toBeFocused();
    const chipPosition=await lastChip.evaluate((chip)=>{const item=chip.getBoundingClientRect(),strip=chip.parentElement.getBoundingClientRect();return{left:item.left-strip.left,right:item.right-strip.right};});
    expect(chipPosition.left).toBeGreaterThanOrEqual(-1);expect(chipPosition.right).toBeLessThanOrEqual(1);
    await expect(page.getByRole('button',{name:'View group wants',exact:true})).toBeVisible();
    if(testInfo.project.name==='mobile'){
      await page.getByRole('button',{name:'View group wants',exact:true}).tap();
      await expect(page.locator('#trainer-group-results [data-contextual-copy]').first()).toBeVisible();
      await page.locator('[data-group-action="back"]').tap();
    }
    if(width===390)await preview(page,'390-group-selected');
  }

  await page.evaluate(async()=>{
    const store=ensureTrainerHistoryStore();store.replaceSyncedOrganization({favorites:[],tags:{}});
    await renderTrainerQuickLists();
  });
  await expect(page.locator('.favorite-group-access')).toHaveCount(0);
  await expect(page.locator('#favorite-trainers-list .empty-state')).toBeVisible();
});

test('saved Favorites without groups still open the honest all-Favorites aggregate and Copy Search',async({page})=>{
  await installPopulatedFavorites(page);
  await page.evaluate(async()=>{
    const store=ensureTrainerHistoryStore(),state=store.read();
    store.replaceSyncedOrganization({favorites:state.favorites.map(item=>({...item,tagIds:[]})),tags:{}});
    trainerOrganizerState.query='Alice';
    await renderTrainerQuickLists();
  });
  await expect(page.locator('.favorite-group-access-list')).toHaveCount(0);
  await expect(page.locator('.favorite-card-shell')).toHaveCount(1);
  await expect(page.getByRole('button',{name:'View all wants',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'View all wants',exact:true}).click();
  await expect(page.locator('#trainer-groups-title')).toHaveText('All Favorites');
  await expect(page.locator('#trainer-groups .trainer-section-heading')).toContainText('24 trainers');
  const copy=page.locator('#trainer-group-results [data-contextual-copy]').first();
  await expect(copy).toBeVisible();await copy.click();
  await expect.poll(()=>page.evaluate(()=>window.__reviewCopy.length)).toBeGreaterThan(0);
  await page.locator('[data-group-action="back"]').click();
  await expect(page.locator('.favorite-card-shell')).toHaveCount(1);
  await expect(page.locator('#favorite-trainer-search')).toHaveValue('Alice');
});

test('Who wants this stays simple with real populated variants and priorities on mobile',async({page})=>{
  await installPopulatedFavorites(page);
  await page.setViewportSize({width:390,height:844});
  await showReviewSurface(page,'who-wants');
  await expect(page.locator('.favorite-browse-row')).toHaveCount(6);
  await expect(page.locator('.favorite-browse-row').first()).toContainText(/Pikachu/);
  await expect(page.locator('.favorite-browse-row').first()).toContainText('Special trades');
  await expect(page.locator('.favorite-browse-row').filter({hasText:/High|Medium|Low/}).first()).toBeVisible();
  const trainers=page.locator('.who-trainer');
  await expect(trainers.first().getByRole('button')).toBeVisible();
  for(const trainer of await trainers.all()){
    await expect(trainer.locator('button[data-trainer-action="open"]')).toHaveCount(1);
    await expect(trainer.locator('.favorite-browse-row').first()).toBeVisible();
  }
  await expect(page.locator('[data-contextual-copy]').first()).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await preview(page,'390-populated-who-wants');
});

test('pending and unsuccessful Favorite additions remain visible',async({page})=>{
  await installReviewFixture(page);
  await page.evaluate(async()=>{
    allData.loginDirectory.PendingTrainer={authReady:true};allData.loginDirectory.NeedsRetryTrainer={authReady:true};
    managedFavoriteAdditions={};switchTab('find');setTrainerDiscoveryMode('favorites');await renderTrainerQuickLists();
    managedAccountSyncRuntime={ownerUid:auth.currentUser.uid,controller:{activeEntities:()=>[]},listRecoveryCandidates:async()=>[]};
    favoriteAdditionUiState={remaining:98,rows:[{handle:'PendingTrainer',state:'pending'},{handle:'NeedsRetryTrainer',state:'unsuccessful',code:'favorite/identity-unavailable'}]};
    managedFavoriteAdditions={refresh:async()=>favoriteAdditionUiState,cancel:async()=>{}};
    await openFavoritePicker(document.body);
  });
  await expect(page.locator('.favorite-picker-row[data-state="pending"]')).toContainText('Pending');
  await expect(page.locator('.favorite-picker-row[data-state="unsuccessful"]')).toContainText('Needs a linked sign-in');
});

test('a delayed group cannot steal focus or expose a partial copy, and unavailable lists can be retried',async({page})=>{
  await installReviewFixture(page);
  await page.setViewportSize({width:320,height:730});
  await page.locator('#nav-find').click();
  await page.locator('#trainer-mode-favorites').click();
  await page.locator('[data-favorite-action="manage-groups"]').click();
  await page.evaluate(()=>{
    const cache=ensureFavoriteShareSessionCache(),read=cache.readFavorite.bind(cache);
    window.__pendingReads=[];
    // Gate only explicit refreshes. Passive card timestamps still read normally.
    const gated={...cache,readFavorite:(item,options)=>options?.force&&window.__holdGroup?
      new Promise(resolve=>__pendingReads.push(()=>resolve({status:'unavailable'}))):read(item,options)};
    ensureFavoriteShareSessionCache=()=>gated;
    window.__holdGroup=true;
  });
  const weekend=page.locator('.group-row').filter({hasText:'Weekend trades'});
  const back=page.locator('[data-group-action="back"]'),scope=page.locator('#trainer-group-scope');
  const copy=page.locator('#trainer-group-results [data-contextual-copy]'),refresh=page.locator('[data-group-action="refresh"]');
  await weekend.click();await expect(back).toBeFocused();
  await expect(page.locator('#trainer-group-status')).toContainText('Checking');
  await expect(refresh).toBeDisabled();
  await expect(copy).toHaveCount(0);
  await expect(page.locator('.group-empty')).toHaveCount(0);
  await page.locator('.group-review > summary').click();
  await expect(page.locator('.group-pending li')).toHaveCount(3);
  await page.evaluate(()=>__pendingReads.shift()());
  await expect(page.locator('.group-pending li')).toHaveCount(2);
  await expect(page.locator('#trainer-group-status')).toContainText('1 / 3');
  await expect(copy).toHaveCount(0);
  await scope.focus();
  await page.evaluate(()=>__pendingReads.splice(0).forEach(f=>f()));
  await expect(page.locator('.group-empty')).toContainText('No shared lists are available');
  await expect(scope).toBeFocused();
  await expect(page.locator('.group-review')).toHaveAttribute('open','');
  await expect(refresh).toBeEnabled();await expect(copy).toHaveCount(0);
  await page.evaluate(()=>{window.__holdGroup=false;});
  await refresh.press('Enter');
  await expect(copy.first()).toBeVisible();
  await expect(refresh).toBeFocused();
  await expect(page.locator('.group-people .compare-badge[data-level=H] span').first()).toHaveText('High');
  await expect(page.locator('.group-people .compare-badge[data-level=H] b[aria-hidden=true]').first()).toBeVisible();
  await back.click();await expect(weekend).toBeFocused();
  await page.evaluate(()=>{window.__holdGroup=true;});
  await weekend.click();await back.click();
  await page.evaluate(()=>{window.__holdGroup=false;});
  await page.locator('.group-row').filter({hasText:'Regional swaps'}).click();
  await expect(copy.first()).toBeVisible();await scope.focus();
  await page.evaluate(()=>__pendingReads.splice(0).forEach(f=>f()));
  await expect(scope).toBeFocused();
  await expect(page.locator('#trainer-groups-title')).toHaveText('Regional swaps');
  await expect(page.locator('#trainer-group-results')).not.toContainText('Alice');
});

test('Favorites provides recovery for an empty search and an empty roster',async({page})=>{
  await installReviewFixture(page);
  await page.locator('#nav-find').click();
  await page.locator('#trainer-mode-favorites').click();
  const search=page.locator('#favorite-trainer-search');
  await search.fill('nobody-matches-this-query');
  await page.locator('#favorite-trainers-list [data-favorite-action="clear-filters"]').click();
  await expect(search).toBeFocused();await expect(search).toHaveValue('');
  await expect(page.locator('.favorite-card-shell').first()).toBeVisible();
  await page.evaluate(()=>{ensureTrainerHistoryStore().replaceSyncedOrganization({favorites:[],tags:{}});renderTrainerQuickLists();});
  await page.locator('#favorite-trainers-list [data-favorite-action="find"]').click();
  await expect(page.locator('#trainer-mode-trainers')).toHaveAttribute('aria-selected','true');
  await expect(page.locator('#find-trainer-input')).toBeFocused();
});
