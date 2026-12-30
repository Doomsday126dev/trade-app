const {test,expect}=require('@playwright/test');
const fs=require('node:fs');

test('group results label Max variants explicitly and preserve their public notes',async({page})=>{
  await fixture(page);
  await page.evaluate(async()=>{window.__whoVariants=true;await openTrainerGroup('favorites');});
  await expect(page.locator('.group-wants')).toContainText('Pikachu · Gigantamax');
  await expect(page.locator('.group-wants')).toContainText('Check details');
});
test('Who wants this uses current exact public variants, groups and fenced copy without inventory',async({page},testInfo)=>{
  await fixture(page);
  await page.evaluate(()=>{window.__whoVariants=true;const s=ensureTrainerHistoryStore(),tag=s.createTag('NYC trades');s.setFavoriteTags('Alice',[tag.id]);});
  await page.getByRole('tab',{name:'Who wants this?',exact:true}).click();
  await expect(page.locator('#favorite-browse-input')).toBeFocused();
  const input=page.locator('#favorite-browse-input');await input.fill('Pikachu');await input.press('Enter');
  const output=page.locator('#favorite-browse-results');
  await expect(output.locator('.favorite-browse-row')).toHaveCount(4);
  await expect(output).toContainText('All forms shown. Check each trainer’s preferences.');await expect(output).toContainText('Older publication');
  await expect(output).toContainText('Private · Unavailable');
  const variant=page.locator('#favorite-lookup-variant');
  const exact=await variant.locator('option').evaluateAll(options=>options.find(option=>option.textContent.includes('♀')).value);
  await variant.selectOption(exact);await expect(output.locator('.favorite-browse-row')).toHaveCount(1);
  await expect(output).toContainText('Same form and preferences. Check the notes before trading.');await expect(output).toContainText('Special trades');await expect(output).not.toContainText('High');await expect(output).toContainText('NYC trades');
  await output.locator('[data-contextual-copy]').first().click();expect(await page.evaluate(()=>__copy)).toContain('25');
  const reads=await page.evaluate(()=>__reads.length);
  await page.locator('#favorite-lookup-scope').selectOption({label:'NYC trades'});
  expect(await page.evaluate(()=>__reads.length)).toBe(reads);
  await variant.selectOption('');await expect(output.locator('.favorite-browse-row')).toHaveCount(2);
  await expect(output).toContainText('Gigantamax');
  await variant.selectOption(exact);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  if(process.env.WHO_SCREENSHOTS){fs.mkdirSync(process.env.WHO_SCREENSHOTS,{recursive:true});await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:`${process.env.WHO_SCREENSHOTS}/who-${testInfo.project.name}.png`,animations:'disabled'});}
  await page.evaluate(()=>window.__revokedAlice=true);await output.getByRole('button',{name:'Refresh wants',exact:true}).click();
  await expect(output).toContainText('Selected variant is no longer available');
  await expect(output.locator('.favorite-browse-row')).toHaveCount(0);await expect(output.locator('[data-contextual-copy]')).toHaveCount(0);
  await page.evaluate(()=>{window.__revokedAlice=false;});await output.getByRole('button',{name:'Refresh wants',exact:true}).click();
  await expect(output.locator('[data-contextual-copy]')).toHaveCount(1);
  await page.evaluate(()=>{const now=Date.now;Date.now=()=>now()+300002;window.__copy='unchanged';});
  await output.locator('[data-contextual-copy]').first().click();expect(await page.evaluate(()=>__copy)).toBe('unchanged');
  await expect(output.locator('.favorite-browse-row')).toHaveCount(0);
  await page.evaluate(()=>{const s=ensureTrainerHistoryStore();s.deleteTag(favoriteLookupScope);renderFavoriteBrowseResults();});
  await expect(page.locator('#favorite-lookup-scope option:checked')).toHaveText('Unavailable');
  await expect(output.locator('.favorite-browse-row')).toHaveCount(0);
});
test.use({serviceWorkers:'block'});
async function fixture(page){
  page.on('pageerror',error=>{throw error;});
  const origin=new URL(process.env.PLAYWRIGHT_BASE_URL||'http://localhost:4174').origin;
  await page.route('https://**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await page.route('**/sw.js*',r=>r.abort());
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.__copy=text;}}}));
  await page.goto('./?groups-fixture');
  await page.waitForFunction(()=>typeof __pogoEnsureFullApp==='function');await page.evaluate(()=>__pogoEnsureFullApp('groups-fixture'));
  await page.waitForFunction(()=>typeof renderTrainerGroups==='function');
  await page.waitForFunction(()=>window.__pogoStartup?.firebaseStartupSettledAt>0);
  await page.evaluate(()=>{
    db=null;fbOn=false;managedFirebaseClient=null;managedAccountSyncRuntime=null;accountSyncUiState=null;
    cur='GroupFixture';auth={currentUser:{uid:'synthetic-group'}};allData=normalizeData({users:{GroupFixture:{authUid:'synthetic-group'}}});
    accountSyncMutationAuthority=async()=>({mode:'legacy'});accountSyncAuthorityCurrent=()=>true;
    const store=ensureTrainerHistoryStore();for(const name of ['Alice','Bob','Private','Old'])store.saveFavoriteOrganization(name);
    window.__reads=[];
    const cache=favoriteShareSessionCacheData.createFavoriteShareSessionCache({repository:{read:async name=>{
      __reads.push(name);
      if(window.__offlineOnce?.includes(name)){
        window.__offlineOnce=window.__offlineOnce.filter(item=>item!==name);
        return{ok:false,error:{code:'offline'}};
      }
      if(name==='Private'||name==='Alice'&&window.__revokedAlice)return{ok:true,value:null};
      const updatedAt=Date.now()-(name==='Old'?31*86400000:1000);
      if(window.__whoVariants&&name==='Alice'){
        const declarations=publicSharePublicationDomain.publicDeclarations([{intent:'lf',category:'wishlist',name:'Pikachu',p:'H',shiny:true,gender:'f',note:'Check details'},{intent:'lf',category:'gmax',name:'Pikachu',p:'L'}]);
        return{ok:true,value:{version:2,username:name,profile:{friendCode:'',lastUpdated:updatedAt},lists:{wishlist:{},dynamax:{},gmax:{},costumes:{}},publishedListTypes:['wishlist','dynamax','gmax','costumes'],declarations,declarationCount:declarations.length,updatedAt}};
      }
      return{ok:true,value:{version:1,username:name,profile:{avatarPokemon:name==='Alice'&&window.__testAvatar?'Pikachu':'',friendCode:'',lastUpdated:updatedAt},lists:{wishlist:{Pikachu:name==='Bob'?'M':'H',...(name==='Alice'?{Snom:'L',...window.__extraWants}:{})},dynamax:{},gmax:{},costumes:{}},publishedListTypes:['wishlist','dynamax','gmax','costumes'],updatedAt}};
    }},validateProjection:publicSharePublicationDomain.publicShareProjectionStatus,projectSnapshot:favoritePokemonBrowseDomain.projectSnapshot});
    cache.activate({uid:'synthetic-group',username:cur});ensureFavoriteShareSessionCache=()=>cache;
    document.getElementById('login-pg').style.display='none';document.getElementById('app').style.display='flex';switchTab('find',{render:false});setTrainerDiscoveryMode('favorites');document.querySelector('.favorite-groups-disclosure').open=true;renderTrainerQuickLists();
  });
}
test('group overview uses fresh matching snapshots for overlapping tags',async({page})=>{
  await fixture(page);
  const result=await page.evaluate(async()=>{
    const store=ensureTrainerHistoryStore(),first=store.createTag('First'),second=store.createTag('Second');
    store.setFavoriteTags('Alice',[first.id,second.id]);
    store.setFavoriteTags('Bob',[second.id]);
    store.setFavoriteTags('Old',[first.id]);
    await openTrainerGroup('favorites');
    markTrainerWantsChecked();
    window.__extraWants={Eevee:'L'};
    await openTrainerGroup('favorites');
    await openTrainerGroup('');
    const labels=()=>[...document.querySelectorAll('.group-row')].map(row=>row.querySelector('.group-update')?.textContent||'');
    const current=labels(),reads=__reads.length;
    const cache=ensureFavoriteShareSessionCache(),peek=cache.peek;
    let changes={targetUid:'different-user'};
    ensureFavoriteShareSessionCache=()=>({...cache,peek:member=>member.displayName==='Alice'?{...peek(member),...changes}:peek(member)});
    renderTrainerGroups();
    const mismatch=labels();
    changes={fetchedAt:Date.now()-300001};
    renderTrainerGroups();
    const expired=labels();
    return {current,mismatch,expired,reads:__reads.length-reads};
  });
  expect(result).toEqual({current:['1 updated','1 updated','1 updated'],mismatch:['','',''],expired:['','',''],reads:0});
});

test('favorite search skips identical checked lists and still detects changes and new bindings',async({page})=>{
  await fixture(page);
  const result=await page.evaluate(async()=>{
    const store=ensureTrainerHistoryStore(),cache=ensureFavoriteShareSessionCache();
    const tag=store.createTag('Neighbors');
    store.saveFavoriteOrganization('Alice',{targetUid:'alice-first',tagIds:[tag.id]});
    const favorites=store.read().favorites,alice=favorites.find(item=>item.displayName==='Alice');
    await cache.hydrate(favorites);
    const checks=favorites.flatMap(item=>{
      const record=cache.peek(item);
      return record?.listSnapshot?[{username:item.displayName,targetUid:item.targetUid,snapshot:record.listSnapshot,seenAt:record.fetchedAt}]:[];
    });
    const saved=store.rememberCheckedBatch(checks).ok;
    const original=groupSnapshotEntries;
    let calls=0;
    groupSnapshotEntries=(...args)=>{calls++;return original(...args);};
    const search=()=>{
      calls=0;
      const reads=__reads.length;
      setFavoriteSearch('Ali');
      const badges=[...document.querySelectorAll('.group-row')].map(row=>row.querySelector('.group-update')?.textContent||'');
      return {calls,badges,reads:__reads.length-reads};
    };
    try{
      const unchanged=search();
      // The latest list can change without a new publication timestamp.
      cache.peek(alice).listSnapshot.lists.wishlist.Snom='H';
      const changed=search();
      store.saveFavoriteOrganization('Alice',{targetUid:'alice-next',tagIds:[tag.id]});
      const next=store.favoriteFor('Alice');
      await cache.readFavorite(next);
      const rebound=search();
      window.__whoVariants=true;
      const current=await cache.readFavorite(next,{force:true});
      const savedV2=store.rememberChecked('Alice',current.listSnapshot,{targetUid:next.targetUid,seenAt:current.fetchedAt}).ok;
      const v2=search();
      return {saved,savedV2,unchanged,changed,rebound,v2};
    }finally{
      groupSnapshotEntries=original;
    }
  });
  const quiet={calls:0,badges:['',''],reads:0};
  expect(result).toEqual({
    saved:true,savedV2:true,unchanged:quiet,
    changed:{calls:2,badges:['1 updated','1 updated'],reads:0},
    rebound:quiet,v2:{calls:2,badges:['',''],reads:0}
  });
});

test('group CRUD and membership reuse private favorites; aggregate and copy only fresh permitted wants',async({page})=>{
  await fixture(page);await page.locator('.group-new > summary').click();await page.getByLabel('New group name',{exact:true}).fill('NYC trades');await page.getByRole('button',{name:'Create group',exact:true}).click();
  await expect(page.locator('.group-empty')).toHaveText('No members in this group.');
  await expect(page.locator('.group-review')).toHaveCount(0);
  await expect(page.locator('.group-view-controls')).toBeVisible();
  await expect(page.locator('.group-actions')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Delete group',exact:true})).toBeHidden();
  if(process.env.GROUP_SCREENSHOTS){fs.mkdirSync(process.env.GROUP_SCREENSHOTS,{recursive:true});await page.screenshot({path:`${process.env.GROUP_SCREENSHOTS}/groups-empty-${test.info().project.name}.png`,animations:'disabled'});}
  await page.locator('.group-management > summary').click();
  await expect(page.getByRole('button',{name:'Delete group',exact:true})).toBeVisible();
  await page.locator('.group-membership summary').click();
  for(const name of ['Alice','Bob','Private','Old']){
    const input=page.locator(`[data-group-member="${name}"]`);if(!await input.isVisible())await page.locator('.group-membership summary').click();await input.check();
    await expect(page.locator('[data-group-action="refresh"]')).toBeEnabled();
  }
  await expect(page.locator('.group-availability')).toContainText('Private');await expect(page.locator('.group-availability')).toContainText('Unavailable');
  await expect(page.locator('.group-wants')).toContainText('Alice');await expect(page.locator('.group-wants')).toContainText('Bob');await expect(page.locator('.group-wants')).toContainText('Old');
  expect(await page.evaluate(()=>__reads.length)).toBe(4);
  await page.locator('#trainer-group-scope').selectOption('top');await expect(page.locator('.group-wants')).not.toContainText('Bob');
  await page.locator('#trainer-group-results [data-contextual-copy]').click();expect(await page.evaluate(()=>__copy)).toBe('!4*&!traded&!shiny&CP-2500&!shadow&!purified&!background&25');
  await page.locator('[data-group-form="rename"] input').fill('Japan friends');await page.getByRole('button',{name:'Rename',exact:true}).click();
  expect(await page.evaluate(()=>Object.values(ensureTrainerHistoryStore().read().tags).map(x=>x.label))).toEqual(['Japan friends']);
  await page.locator('.group-membership summary').click();
  await page.locator('#trainer-group-scope').selectOption('all');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  if(process.env.GROUP_SCREENSHOTS){
    fs.mkdirSync(process.env.GROUP_SCREENSHOTS,{recursive:true});
    await page.evaluate(()=>scrollTo(0,0));
    await page.screenshot({path:`${process.env.GROUP_SCREENSHOTS}/groups-${test.info().project.name}.png`,animations:'disabled'});
    await page.evaluate(()=>scrollTo(0,document.getElementById('trainer-group-results').getBoundingClientRect().top+scrollY-120));
    await page.screenshot({path:`${process.env.GROUP_SCREENSHOTS}/groups-search-${test.info().project.name}.png`,animations:'disabled'});
  }
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Delete group',exact:true}).click();
  expect(await page.evaluate(()=>ensureTrainerHistoryStore().read().favorites.length)).toBe(4);
  expect(await page.evaluate(()=>Object.keys(ensureTrainerHistoryStore().read().tags).length)).toBe(0);
});
test('canonical group operations use only existing tag entities; blocked writes never fall back locally',async({page})=>{
  await fixture(page);
  const result=await page.evaluate(async()=>{
    const store=ensureTrainerHistoryStore(),calls=[];
    const project=(id,label,deleted=false)=>{
      const state=store.read(),tags={...state.tags};if(deleted)delete tags[id];else tags[id]={id,label};
      store.replaceSyncedOrganization({favorites:state.favorites,tags});
    };
    accountSyncMutationAuthority=async()=>({mode:'canonical',controller:{
      addEntity:async input=>{calls.push(input);project(input.entityId,input.values.label);return{ok:true};},
      patchEntity:async input=>{calls.push(input);project(input.entityId,input.patch.label);return{ok:true};},
      deleteEntity:async input=>{calls.push(input);project(input.entityId,'',true);return{ok:true};}
    }});
    const created=await saveTrainerGroup('create','Canonical'),id=trainerGroupState.id;
    const renamed=await saveTrainerGroup('rename','Renamed'),deleted=await saveTrainerGroup('delete','');
    accountSyncMutationAuthority=async()=>({mode:'blocked'});
    const blocked=await saveTrainerGroup('create','Blocked');
    return{created,renamed,deleted,blocked,id,calls,remaining:Object.keys(store.read().tags).length};
  });
  expect(result).toMatchObject({created:true,renamed:true,deleted:true,blocked:false,remaining:0});
  expect(result.calls.map(call=>call.entityType)).toEqual(['tag','tag','tag']);
  expect(result.calls.every(call=>call.entityId===result.id)).toBe(true);
});
test('expired results cannot copy and identity changes clear groups',async({page})=>{
  await fixture(page);
  await page.evaluate(async()=>{const store=ensureTrainerHistoryStore(),tag=store.createTag('One');store.setFavoriteTags('Alice',[tag.id]);await openTrainerGroup(tag.id);trainerGroupState.records.forEach(record=>record.fetchedAt=Date.now()-300001);window.__copy='';});
  await page.locator('#trainer-group-results [data-contextual-copy]').click();expect(await page.evaluate(()=>__copy)).toBe('');
  await expect(page.locator('#trainer-group-results [data-contextual-copy]')).toHaveCount(0);
  await page.evaluate(()=>{resetTrainerOrganizerState();cur='Other';auth={currentUser:{uid:'synthetic-other'}};renderTrainerGroups();});
  await expect(page.locator('#trainer-groups')).not.toContainText('Alice');
});
test('late public responses cannot restore a previous account group',async({page})=>{
  await fixture(page);
  await page.evaluate(()=>{
    const store=ensureTrainerHistoryStore(),tag=store.createTag('Pending');store.setFavoriteTags('Alice',[tag.id]);
    ensureFavoriteShareSessionCache=()=>({syncFavorites(){},readFavorite:()=>new Promise(resolve=>{window.__resolveGroup=resolve;})});
    window.__pendingGroup=openTrainerGroup(tag.id);
  });
  await expect(page.locator('.group-availability')).toContainText('Checking');
  await page.evaluate(async()=>{
    resetTrainerOrganizerState();cur='Other';auth={currentUser:{uid:'synthetic-other'}};renderTrainerGroups();
    __resolveGroup({status:'published',fetchedAt:Date.now(),updatedAt:Date.now(),listSnapshot:{lists:{wishlist:{Pikachu:'H'}}}});
    await __pendingGroup;
  });
  await expect(page.locator('#trainer-groups')).not.toContainText('Alice');
  expect(await page.evaluate(()=>trainerGroupState.records.length)).toBe(0);
});
test('Favorite changes use explicit local baselines and current permitted new-wants searches',async({page})=>{
  await fixture(page);await page.locator('[data-group-open-id="favorites"]').click();
  await page.locator('.group-review > summary').click();
  await expect(page.locator('.group-availability')).toContainText('First check');
  await page.locator('[data-group-action="checked"]').click();
  await expect(page.locator('.group-availability')).toContainText('No changes');
  await page.evaluate(()=>{window.__extraWants={Snom:'H',Eevee:'L'};});
  await page.locator('[data-group-action="refresh"]').click();
  await expect(page.locator('.group-availability')).toContainText('Updated · 1 new · 1 added to High');
  await page.locator('#trainer-group-scope').selectOption('new');
  await expect(page.locator('.group-wants')).toContainText('Eevee');
  await expect(page.locator('.group-wants')).toContainText('Snom');
  await expect(page.locator('.group-wants')).not.toContainText('Pikachu');
  await page.locator('#trainer-group-results [data-contextual-copy]').click();
  expect(await page.evaluate(()=>__copy)).toContain('133');
  if(process.env.GROUP_SCREENSHOTS){
    await page.evaluate(()=>scrollTo(0,document.getElementById('trainer-group-results').getBoundingClientRect().top+scrollY-120));
    await page.screenshot({path:`${process.env.GROUP_SCREENSHOTS}/changes-${test.info().project.name}.png`,animations:'disabled'});
  }
  await page.locator('#trainer-group-scope').selectOption('newTop');
  await expect(page.locator('.group-wants')).toContainText('Snom');
  await expect(page.locator('.group-wants')).not.toContainText('Eevee');
  const checked=page.locator('[data-group-checked-trainer="Alice"]');
  await expect(page.locator('#trainer-group-results')).not.toHaveAttribute('data-review-signature');
  await expect(page.locator('#trainer-group-results')).not.toHaveAttribute('data-group-signature');
  await checked.click();
  await expect(page.locator('#trainer-group-results [data-contextual-copy]')).toHaveCount(0);
  const baseline=await page.evaluate(()=>JSON.stringify(ensureTrainerHistoryStore().snapshotFor('Alice')));
  await page.evaluate(()=>{window.__revokedAlice=true;});
  await page.locator('[data-group-action="refresh"]').click();
  await expect(page.locator('[data-group-checked-trainer="Alice"]')).toHaveCount(0);
  expect(await page.evaluate(()=>JSON.stringify(ensureTrainerHistoryStore().snapshotFor('Alice')))).toBe(baseline);
});

test('Quick Copy changes priorities locally, marks copies and blocks revoked lists',async({page})=>{
  await fixture(page);
  await page.locator('#quick-launch').click();
  const panel=page.locator('.prep-panel');
  await expect(panel).toBeVisible();
  const alice=panel.locator('.prep-row').filter({hasText:'Alice'});
  await expect(alice.locator('button')).toBeVisible();
  await alice.locator('button').click();
  expect(await page.evaluate(()=>__copy)).toMatch(/25,872$/);
  await expect(alice.locator('button')).toHaveClass(/prep-copied/);
  const chips=panel.locator('.prep-chip');
  await expect(chips).toHaveCount(3);
  await expect(panel.locator('.prep-chip[aria-pressed=true]')).toHaveCount(3);
  await panel.getByRole('button',{name:'Low',exact:true}).click();
  await expect(chips.last()).toBeFocused();
  await expect(alice.locator('button')).toHaveText('Copy');
  await alice.locator('button').click();
  expect(await page.evaluate(()=>__copy)).toMatch(/&25$/);
  await expect(panel.locator('.prep-row').filter({hasText:'Private'}).locator('button')).toHaveCount(0);
  expect(await page.evaluate(()=>__reads.length)).toBe(4);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:test.info().outputPath()+'/quick-'+page.viewportSize().width+'.png'});
  // Traverse all seven scopes. Returning to a scope preserves its copy mark.
  for(const [index,selected] of [[1,'H'],[2,'HL'],[0,'L'],[1,'ML'],[2,'M'],[0,'HM'],[2,'HML']]){
    await chips.nth(index).click();
    const pressed=panel.locator('.prep-chip[aria-pressed=true]');
    expect((await pressed.allTextContents()).map(label=>label[0]).join('')).toBe(selected);
    if(selected.length===1)await expect(pressed).toBeDisabled();
    await expect(alice.locator('button')).toHaveCount(selected==='M'?0:1);
  }
  await expect(alice.locator('button')).toHaveText('Copied');
  expect(await page.evaluate(()=>__reads.length)).toBe(4);
  await page.evaluate(async()=>{window.__revokedAlice=true;await openTrainerGroup('favorites');});
  await expect(alice.locator('button')).toHaveCount(0);
});
test('Today reports unique trainers, priority edits and newly wanted species, with no extra reads',async({page})=>{
  await fixture(page);
  await page.locator('#prep-today').click();
  const summary=page.locator('.prep-summary');
  await expect(summary.locator('.demand-row summary').first()).toHaveAccessibleName(/Pikachu · .* · Total 3 · High 2/);
  await expect(summary.locator('.compare-insights')).toBeHidden();
  await summary.locator('.compare-count').click();
  await page.locator('[data-group-action="checked"]').click();
  await page.evaluate(async()=>{window.__extraWants={Snom:'H',Eevee:'L'};await openTrainerGroup('favorites');});
  const before=await page.evaluate(()=>__reads.length);
  await page.locator('#prep-today').click();
  await summary.locator('.compare-today').click();
  await expect(summary.locator('.compare-insights')).toBeVisible();
  await expect(summary.locator('.compare-stats > span')).toHaveText(['Lists available3 / 4','Older or undated1','Added1','Removed0','Changed1']);
  expect(await page.evaluate(()=>__reads.length)).toBe(before);
});
test('Ten consecutive trainer copies need no new reads and a circle narrows the cleanup scope',async({page})=>{
  await fixture(page);
  await page.evaluate(()=>{
    const s=ensureTrainerHistoryStore(),group=s.createTag('Regulars');
    for(let i=0;i<10;i++){
      s.saveFavoriteOrganization('Partner'+i);
      s.setFavoriteTags('Partner'+i,[group.id]);
    }
    window.__circle=group.id;
  });
  await page.locator('#quick-launch').click();
  await page.locator('.compare-scope').selectOption({label:'Regulars'});
  const panel=page.locator('.prep-panel');
  await expect(panel.locator('.prep-row')).toHaveCount(10);
  const reads=await page.evaluate(()=>__reads.length);
  for(let i=0;i<10;i++){
    await panel.locator('.prep-row').filter({hasText:'Partner'+i}).locator('button').click();
    await expect(panel).toContainText('Copied · Partner'+i);
  }
  await expect(panel.locator('.prep-copied')).toHaveCount(10);
  expect(await page.evaluate(()=>__reads.length)).toBe(reads);
  await panel.getByRole('button',{name:'Clear space'}).click();
  await expect(page.locator('#stb-trainer-grid')).not.toContainText('Alice');
  await expect(page.locator('#stb-trainer-grid')).toContainText('Partner9');
});

test('100 favorites settle in a bounded number of renders and reuse loaded shares',async({page})=>{
  await fixture(page);
  const result=await page.evaluate(async()=>{
    const store=ensureTrainerHistoryStore();
    for(let i=0;i<96;i++)store.saveFavoriteOrganization('Regular'+i);
    const original=renderTrainerGroupResults;
    let renders=0;
    renderTrainerGroupResults=()=>{renders++;return original();};
    const start=performance.now();
    await openTrainerGroup('favorites',{force:false});
    const cold={ms:performance.now()-start,renders,reads:__reads.length,members:trainerGroupModel().members.length};
    await openTrainerGroup('favorites',{force:false});
    return {...cold,warmReads:__reads.length-cold.reads};
  });
  console.log('CIRCLE_100',JSON.stringify(result));
  expect(result).toMatchObject({reads:100,members:100,warmReads:0});
  expect(result.renders).toBeLessThanOrEqual(3);
});

test('Quick Copy rechecks expired shares once and drops revoked partners',async({page})=>{
  await fixture(page);
  await page.evaluate(async()=>{
    await openTrainerGroup('favorites',{force:false});
    window.__revokedAlice=true;
    const now=Date.now();
    Date.now=()=>now+301000;
    await openTrainerGroup('favorites',{force:false});
    await openTrainerGroup('favorites',{force:false});
  });
  expect(await page.evaluate(()=>[__reads.length,trainerGroupModel().members.find(m=>m.displayName==='Alice').status])).toEqual([8,'unavailable']);
});

test('Quick Copy renders localized titles and actions after each language switch',async({page})=>{
  await fixture(page);
  for(const [locale,title,action] of [['de','Schnellkopie','Kopieren'],['es','Copia rápida','Copiar'],['ja','クイックコピー','コピー']]){
    await page.evaluate(locale=>changeInterfaceLocale(locale),locale);
    await page.locator('#quick-launch').click();
    const panel=page.locator('.prep-panel');
    await expect(panel.locator('summary').first()).toHaveText(title);
    await expect(panel.locator('.prep-copy').first()).toHaveText(action);
    await expect(page.locator('#quick-launch')).toHaveAccessibleName(title);
    await page.locator('#quick-launch').click();
    await expect(panel).toBeHidden();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
});

test('species search never reads directory-only trainers through the real share client',async({page})=>{
  await page.route('https://**/*',route=>route.abort());
  await page.route('**/sw.js*',route=>route.abort());
  await page.goto('./?favorites-only-191');
  await page.waitForFunction(()=>typeof window.__pogoEnsureFullApp==='function');
  await page.evaluate(()=>__pogoEnsureFullApp('favorites-only-test'));
  await page.waitForFunction(()=>window.__pogoStartup?.firebaseStartupSettledAt>0);
  await page.evaluate(async()=>{
    managedSubscriptions.unsubscribeAll();
    cur='Viewer';currentAuthUid='viewer';auth={currentUser:{uid:currentAuthUid}};
    allData=normalizeData({users:{Viewer:{authUid:currentAuthUid}}});
    const token=managedLoginDirectory.begin();
    window.__setRoster=count=>{
      allData.loginDirectory=Object.fromEntries(Array.from({length:count},(_,i)=>['Outside'+i,{authReady:i%2===0}]));
      managedLoginDirectory.succeed(token,allData.loginDirectory);
    };
    __setRoster(10);
    const log=window.__shareTrace={attempts:[],network:[],sdk:[],listeners:[]};
    const {createFirebaseClient,createServerConfirmedReader}=PogoServices.firebaseClient;
    const reader=createServerConfirmedReader({
      databaseUrl:'http://127.0.0.1:9000',
      appCheckReady:async()=>({ok:true,instance:{}}),
      loadAppCheckSdk:async()=>({getToken:async()=>({token:'fixture'})}),
      fetchImpl:async url=>{log.network.push(new URL(url).pathname);return new Response('null',{status:200});}
    });
    const client=createFirebaseClient({
      database:{},ref:(_,path)=>path,
      get:async path=>{
        log.sdk.push(path);
        const name=path.split('/').pop(),now=Date.now();
        return {exists:()=>true,val:()=>({version:1,username:name,profile:{friendCode:'',lastUpdated:now},
          lists:{wishlist:{Pikachu:'H'},dynamax:{},gmax:{},costumes:{}},
          publishedListTypes:['wishlist','dynamax','gmax','costumes'],updatedAt:now})};
      },
      onValue:path=>{log.listeners.push(path);return ()=>{};},
      serverReader:{read:(path,options)=>{log.attempts.push(path);return reader.read(path,options);}}
    });
    managedPublicShareRepository=publicShareRepositoryData.createPublicShareRepository(client);
    trainerHistoryStore=null;favoriteShareSessionCache=null;
    document.getElementById('login-pg').style.display='none';
    document.getElementById('app').style.display='flex';
    switchTab('find',{render:false});setTrainerDiscoveryMode('pokemon');
  });
  const search=async()=>{
    const input=page.locator('#favorite-browse-input');
    await input.fill('Pikachu');await input.press('Enter');
    await page.waitForFunction(()=>favoriteBrowseState.selected?.no==25&&!favoriteBrowseState.busy);
    await expect(page.locator('#prep-community')).toHaveCount(0);
    expect(await page.evaluate(()=>typeof window.ApriPrep.community)).toBe('undefined');
    await expect(page.getByRole('button',{name:/Search community|Check next group/})).toHaveCount(0);
  };
  await search();
  expect(await page.evaluate(()=>window.__shareTrace)).toEqual({attempts:[],network:[],sdk:[],listeners:[]});
  await page.evaluate(()=>{
    clearFavoriteBrowse();__setRoster(1000);
    ensureTrainerHistoryStore().saveFavoriteOrganization('Alice');
  });
  await search();
  await expect(page.locator('#favorite-browse-results .favorite-browse-row')).toHaveCount(1);
  await expect(page.locator('#favorite-browse-results')).toContainText('Alice');
  await page.evaluate(()=>{__setRoster(2);renderFavoriteBrowseResults();});
  expect(await page.evaluate(()=>window.__shareTrace)).toEqual({attempts:[],network:[],sdk:['publicShares/Alice'],listeners:[]});
  // Positive controls distinguish an invalid operation from a successful request.
  const control=await page.evaluate(async()=>{
    const invalid=await managedPublicShareRepository.readFresh('Probe');
    const valid=await managedPublicShareRepository.readFresh('Probe',{operationId:'positive-control'});
    return [invalid.error?.code,valid.ok,__shareTrace.attempts,__shareTrace.network];
  });
  expect(control).toEqual(['firebase/server-read-operation-invalid',true,['publicShares/Probe','publicShares/Probe'],['/publicShares/Probe.json']]);
});

test('30 favorites compare in scrollable columns with no refetch and open a trainer directly',async({page,isMobile})=>{
  await fixture(page);
  await page.evaluate(()=>{
    const store=ensureTrainerHistoryStore();
    window.__testAvatar=true;
    for(let i=0;i<26;i++)store.saveFavoriteOrganization('Partner'+i);
  });
  // Supply a local sprite because the fixture blocks external image requests.
  await page.route(/\/25\.png(\?|$)/,r=>r.fulfill({path:'assets/sprites/go/pikachu-detective.png'}));
  await page.locator('#prep-today').click();
  const panel=page.locator('.prep-summary');
  const first=panel.locator('.demand-row').first();
  await expect(first.locator('summary')).toHaveAccessibleName(/Pikachu · .* · Total 29 · High 28/);
  await expect(first.locator('.compare-amount')).toHaveText('29 / 29');
  await expect(first.locator('.compare-high')).toHaveText('28');
  await expect(first.locator('.compare-avatar')).toHaveCount(4);
  await expect(panel.locator('.compare-open select')).toBeHidden();
  await expect(panel.locator('.demand-tools > button')).toBeHidden();
  const avatar=first.locator('.compare-avatar[title="Alice"]');
  await expect(avatar.locator('img')).toHaveJSProperty('complete',true);
  expect(await avatar.locator('img').evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);
  await expect(avatar.locator('[title]')).toHaveCount(0);
  if(!isMobile){
    await avatar.hover();
    expect(await avatar.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2).closest('[title]').title;
    })).toBe('Alice');
  }
  await expect(first.locator('.compare-rest')).toHaveText('+25');
  await expect(first.locator('.compare-rest-mobile')).toHaveText('+28');
  await expect(panel.locator('.compare-segments button').first()).toHaveAttribute('aria-pressed','true');
  await expect(panel.locator('.compare-bar span').first()).toHaveCSS('display','block');
  await expect(page.locator('.group-wants')).toBeHidden();
  await expect(page.locator('.prep-panel')).toBeHidden();
  await page.locator('#quick-launch').click();
  await expect(page.locator('.prep-panel .prep-row')).toHaveCount(30);
  await page.locator('#quick-launch').click();
  await first.locator('summary').click();
  await expect(first.locator('.match-people .demand-trainer')).toHaveCount(6);
  await first.locator('.match-more').click();
  await expect(first.locator('.match-people .demand-trainer')).toHaveCount(12);
  await expect(first.locator('.match-people .demand-trainer').nth(6)).toBeFocused();
  await panel.locator('.compare-priority').selectOption('M');
  await expect(first.locator('.compare-amount')).toHaveText('1 / 29');
  await first.locator('summary').click();
  await expect(first.locator('.demand-detail button.match-more')).toBeHidden();
  await expect(first.locator('.demand-detail .demand-trainer .match-name')).toHaveText('Bob');
  await expect(first.locator('.demand-detail .demand-trainer .compare-badge')).toHaveText('Medium');
  await panel.locator('.compare-priority').selectOption('*');
  const reads=await page.evaluate(()=>__reads.length);
  await panel.locator('.compare-segments button').last().click();
  await expect(panel.locator('.demand-matrix thead th')).toHaveCount(30);
  if(isMobile)await page.setViewportSize({width:320,height:740});
  const matrix=panel.locator('.matrix-scroll');
  const prev=panel.getByRole('button',{name:'Previous trainer'}),next=panel.getByRole('button',{name:'Next trainer'});
  await expect(prev).toBeDisabled();await expect(next).toBeEnabled();
  const pinned=matrix.locator('thead th').first(),x=(await pinned.boundingBox()).x;
  await next.click();
  await expect.poll(()=>matrix.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0);
  expect((await pinned.boundingBox()).x).toBeCloseTo(x,0);
  await prev.click();
  await expect.poll(()=>matrix.evaluate(el=>el.scrollLeft)).toBe(0);
  await matrix.evaluate(el=>el.scrollLeft=el.scrollWidth);
  await expect(next).toBeDisabled();
  await expect(panel.locator('.matrix-range')).toContainText('29 / 29');
  await expect(matrix.locator('thead th').last()).toBeInViewport();
  expect(await matrix.locator('.compare-art').first().evaluate(el=>{
    const art=el.firstElementChild;
    return art.offsetWidth<=el.clientWidth&&art.offsetHeight<=el.clientHeight;
  })).toBe(true);
  await panel.getByRole('button',{name:'Columns',exact:true}).click();
  await panel.locator('.demand-roster input').last().uncheck();
  await expect(panel.locator('.demand-matrix thead th')).toHaveCount(29);
  await panel.locator('.compare-chooser button').click();
  await expect(panel.locator('.demand-matrix thead th')).toHaveCount(30);
  expect(await matrix.locator('thead th').first().evaluate(el=>{
    const label=document.createRange();label.selectNodeContents(el);
    return label.getClientRects().length;
  })).toBe(1);
  await expect(matrix.locator('thead .demand-trainer').first()).toHaveAccessibleName('Alice');
  await panel.locator('input[type=search]').fill('Pikachu');
  await expect(panel.locator('.demand-matrix tbody tr')).toHaveCount(1);
  await expect(panel.locator('.demand-matrix tbody td').first()).toHaveText('High');
  expect(await page.evaluate(()=>__reads.length)).toBe(reads);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.evaluate(()=>{openFavoriteTrainerByName=name=>{window.__opened=name;};});
  await panel.locator('.compare-count').click();
  await panel.locator('.compare-open select').selectOption({label:'Bob'});
  expect(await page.evaluate(()=>__opened)).toBe('Bob');
});

test('Compare defaults to a compact summary and keeps localized controls in the viewport',async({page})=>{
  await fixture(page);
  for(const [locale,title,width] of [['de','Trainer vergleichen',320],['es','Comparar Entrenadores',390],['ja','トレーナーを比較',768],['en','Compare trainers',1280]]){
    await page.setViewportSize({width,height:800});
    await page.evaluate(locale=>changeInterfaceLocale(locale),locale);
    await page.locator('#prep-today').click();
    const view=page.locator('.prep-summary');
    await expect(page.getByRole('heading',{level:1,name:title})).toBeVisible();
    await expect(view.locator('.demand-row').first()).toBeVisible();
    await expect(view.locator('.compare-insights')).toBeHidden();
    const geometry=await view.evaluate(el=>{
      const rect=s=>el.querySelector(s).getBoundingClientRect();
      return [document.documentElement.scrollWidth<=innerWidth,rect('.compare-card').right<=innerWidth,
        rect('.compare-faces svg').left>=rect('.compare-faces .compare-avatar').right,
        parseFloat(getComputedStyle(el.querySelector('.compare-find input')).paddingLeft)>=30,
        rect('.compare-art').width>=32];
    });
    expect(geometry).toEqual([true,true,true,true,true]);
    await page.locator('#trainer-mode-favorites').click();
    await expect(view).toHaveCount(0);
    await expect(page.locator('#trainer-mode-favorites')).toBeFocused();
    await expect(page.locator('#favorite-trainers-list')).toBeVisible();
  }
});

test('variant selection and comparison align notes and missing wants without new lookups',async({page})=>{
  await fixture(page);
  await page.evaluate(()=>{window.__whoVariants=true;});
  await page.locator('#prep-today').click();
  const view=page.locator('.prep-summary'),first=view.locator('.demand-row').first();
  await first.locator('summary').click();
  const options=first.locator('.match-form');
  await expect(options).toHaveCount(3);
  const reads=await page.evaluate(()=>__reads.length);
  await options.filter({hasText:'Check details'}).click();
  await expect(first.locator('.match-name')).toHaveText(['Alice']);
  await options.filter({hasText:'Gigantamax'}).click();
  await expect(first.locator('.match-name')).toHaveText(['Alice']);
  await view.locator('.compare-segments button').last().click();
  const forms=view.locator('.demand-matrix tbody').first();
  await expect(forms.locator('tr')).toHaveCount(3);
  const noted=forms.locator('tr').filter({hasText:'Check details'});
  await expect(noted.locator('.compare-species small')).not.toContainText('Pikachu');
  await expect(noted.locator('.compare-badge')).toHaveCount(1);
  await expect(noted.locator('td').nth(1)).toHaveText('—');
  expect(await page.evaluate(()=>__reads.length)).toBe(reads);
});

test('Compare opens Summary and Who wants this opens the direct species lookup',async({page})=>{
  await fixture(page);
  await page.locator('#prep-today').click();
  await expect(page.locator('#prep-today')).toBeFocused();
  await expect(page.locator('#prep-today')).toHaveAttribute('aria-selected','true');
  await expect(page.locator('.compare-segments button').first()).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.demand-row')).toHaveCount(2);
  const offsets=await page.locator('.prep-summary').evaluate(panel=>{
    const heading=panel.querySelector('.compare-labels').children;
    const cells=panel.querySelector('.demand-row summary').children;
    const center=el=>{
      const rect=el.getBoundingClientRect();
      return rect.left+(rect.width-parseFloat(getComputedStyle(el).paddingRight))/2;
    };
    return [2,3].map(i=>Math.abs(center(heading[i])-center(cells[i])));
  });
  expect(Math.max(...offsets)).toBeLessThan(1);
  await page.locator('#trainer-mode-pokemon').click();
  await expect(page.locator('#favorite-browse-input')).toBeFocused();
  await expect(page.locator('#trainer-mode-pokemon')).toHaveAttribute('aria-selected','true');
});

test('Who wants this scopes projected species without losing trainer coverage or name-only matches',async({page})=>{
  await fixture(page);
  const result=await page.evaluate(async()=>{
    window.__whoVariants=true;
    const cache=ensureFavoriteShareSessionCache();
    await cache.hydrate(ensureTrainerHistoryStore().read().favorites);
    const reads=__reads.length;
    const lookup=selected=>{
      favoriteBrowseState.selected=selected;
      const model=favoriteLookupModel();
      return {members:model.members.map(m=>[m.displayName,m.status]),names:model.entries.map(e=>e.name)};
    };
    const species=lookup({name:'Pikachu',no:25});
    const absent=lookup({name:'Bulbasaur',no:1});
    const byName=lookup({name:'Pikachu',no:null});
    return {species,absent,byName,reads:__reads.length-reads};
  });
  expect(result.reads).toBe(0);
  expect(result.species.members).toEqual([['Alice','available'],['Bob','available'],['Old','available'],['Private','unavailable']]);
  expect(result.absent).toEqual({members:result.species.members,names:[]});
  expect(result.byName).toEqual(result.species);
  expect(result.species.names).toEqual(['Pikachu','Pikachu','Pikachu']);
});

test('Who wants this lists each trainer once and associates every want with the right note, priority and group',async({page})=>{
  await fixture(page);
  await page.evaluate(()=>{
    window.__whoVariants=true;
    const store=ensureTrainerHistoryStore(),group=store.createTag('Weekend trades');
    store.setFavoriteTags('Alice',[group.id]);
  });
  await page.getByRole('tab',{name:'Who wants this?',exact:true}).click();
  const input=page.locator('#favorite-browse-input');
  await input.fill('Pikachu');
  await input.press('Enter');
  const output=page.locator('#favorite-browse-results'),wants=output.locator('.favorite-browse-row');
  await expect(wants).toHaveCount(4);
  await expect(output.locator('.who-summary strong')).toHaveText('3 trainers');
  const links=output.locator('[data-trainer-action="open"]');
  expect(await links.allTextContents()).toEqual(['Alice','Bob','Old']);
  const trainers=output.getByRole('article');
  await expect(trainers).toHaveCount(3);
  const alice=output.getByRole('article',{name:'Alice',exact:true});
  await expect(alice.getByText(/Weekend trades/)).toHaveCount(1);
  const forms=alice.getByRole('listitem');
  await expect(forms).toHaveCount(2);
  await expect(forms.filter({hasText:'♀'})).toContainText('Check details');
  await expect(forms.filter({hasText:'Gigantamax'})).not.toContainText('Check details');
  await expect(alice.locator('.who-priority')).toHaveText(['Special trades','Special trades']);
  await expect(output.getByRole('article',{name:'Bob'}).locator('.who-priority')).toHaveText('Medium');
  await expect(output.getByRole('article',{name:'Old'}).locator('.who-priority')).toHaveText('High');
  // Simulate a batch boundary between two variants. Growing the results should
  // keep both rows inside Alice's article without moving focus to Bob.
  await page.evaluate(()=>{favoriteLookupLimit=1;renderFavoriteBrowseResults();});
  await expect(wants).toHaveCount(1);
  await output.locator('[data-lookup-more]').click();
  await expect(links).toHaveCount(3);
  await expect(forms.nth(1)).toBeFocused();
  await expect(wants).toHaveCount(4);
  await expect(alice.locator('button')).toHaveCount(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('Who wants this explains interruptions and retries only failed reads in the visible group',async({page})=>{
  await fixture(page);
  await page.evaluate(()=>{
    const s=ensureTrainerHistoryStore(),tag=s.createTag('Weekends');
    s.setFavoriteTags('Alice',[tag.id]);
    window.__whoVariants=true;
    window.__offlineOnce=['Alice','Bob'];
  });
  await page.getByRole('tab',{name:'Who wants this?',exact:true}).click();
  const input=page.locator('#favorite-browse-input'),scope=page.locator('#favorite-lookup-scope');
  await input.fill('Pikachu');await input.press('Enter');
  const output=page.locator('#favorite-browse-results'),retry=output.locator('[data-favorite-action="retry-browse"]');
  await expect(output.locator('.favorite-browse-row')).toHaveCount(1);
  expect(await retry.count()).toBe(1);
  await expect(output).toContainText('2 of 4');
  await expect(output).toContainText('Private · Unavailable');
  await scope.selectOption({label:'Weekends'});
  await expect(output).toContainText('1 of 1');
  await expect(output).not.toContainText('No matches in the shared lists you can view.');
  const first=await page.evaluate(()=>__reads.slice());
  await retry.focus();await retry.press('Enter');
  await expect(output.locator('.favorite-browse-row')).toHaveCount(2);
  await expect(output.getByRole('button',{name:'Alice',exact:true})).toBeFocused();
  await expect(retry).toHaveCount(0);
  expect(await page.evaluate(()=>__reads.slice())).toEqual([...first,'Alice']);
  await scope.selectOption({label:'All Favorites'});
  await expect(output.locator('.favorite-browse-row')).toHaveCount(3);
  await expect(output).toContainText('1 of 4');
  await retry.click();
  await expect(output.locator('.favorite-browse-row')).toHaveCount(4);
  await expect(output).toContainText('Private · Unavailable');
  await expect(retry).toHaveCount(0);
  expect(await page.evaluate(()=>__reads.slice())).toEqual([...first,'Alice','Bob']);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('a temporary read failure keeps the exact variant and cannot announce it as withdrawn',async({page})=>{
  await fixture(page);
  await page.evaluate(()=>{window.__whoVariants=true;});
  await page.getByRole('tab',{name:'Who wants this?',exact:true}).click();
  const input=page.locator('#favorite-browse-input'),output=page.locator('#favorite-browse-results');
  await input.fill('Pikachu');await input.press('Enter');
  const variant=page.locator('#favorite-lookup-variant');
  await expect(output.locator('.favorite-browse-row')).toHaveCount(4);
  const exact=await variant.locator('option').evaluateAll(options=>options.find(o=>o.textContent.includes('♀')).value);
  await variant.selectOption(exact);
  await page.evaluate(()=>{window.__offlineOnce=['Alice'];});
  await output.getByRole('button',{name:'Refresh wants'}).click();
  await expect(output.locator('.favorite-browse-row')).toHaveCount(0);
  await expect(output).not.toContainText('Selected variant is no longer available');
  await expect(output.locator('[data-contextual-copy]')).toHaveCount(0);
  await expect(variant).toHaveValue(exact);
  await output.locator('[data-favorite-action="retry-browse"]').click();
  await expect(variant).toHaveValue(exact);
  await expect(output.locator('.favorite-browse-row')).toHaveCount(1);
  await expect(output).toContainText('Check details');
  await expect(output.locator('[data-contextual-copy]')).toHaveCount(1);
});

test('Who wants this recovers from an interrupted batch without showing missing variants or an empty result as certain',async({page})=>{
  await fixture(page);
  await page.evaluate(()=>{
    const current=ensureFavoriteShareSessionCache();
    let fail=true;
    ensureFavoriteShareSessionCache=()=>({...current,hydrateForDisplay(...args){
      if(fail){fail=false;throw new Error('fixture interruption');}
      return current.hydrateForDisplay(...args);
    }});
  });
  await page.getByRole('tab',{name:'Who wants this?',exact:true}).click();
  const input=page.locator('#favorite-browse-input'),output=page.locator('#favorite-browse-results');
  await input.fill('Pikachu');await input.press('Enter');
  await expect(output.locator('.who-interrupted')).toContainText('Couldn’t finish checking');
  await expect(output).not.toHaveAttribute('aria-busy','true');
  await expect(output).not.toContainText('fixture interruption');
  await expect(output.locator('[data-contextual-copy]')).toHaveCount(0);
  await expect(output.locator('[data-favorite-action="retry-browse"]')).toHaveCount(0);
  await output.getByRole('button',{name:'Refresh wants'}).click();
  await expect(output.locator('.favorite-browse-row')).toHaveCount(3);
  await expect(output.locator('.who-interrupted')).toHaveCount(0);
  await expect(output.locator('[data-contextual-copy]')).toHaveCount(1);
});

test('signing out clears the rendered search, private groups, notes and inactive trainer panels',async({page})=>{
  await fixture(page);
  await page.evaluate(()=>{
    firebaseSignOut=async()=>{auth.currentUser=null;};
    window.__whoVariants=true;
    const s=ensureTrainerHistoryStore(),tag=s.createTag('Weekend trades');
    s.setFavoriteTags('Alice',[tag.id]);
    renderTrainerQuickLists();
  });
  await page.locator('#favorite-trainer-search').fill('Alice');
  await expect(page.locator('#favorite-trainers-list')).toContainText('Alice');
  await page.getByRole('tab',{name:'Who wants this?',exact:true}).click();
  const input=page.locator('#favorite-browse-input'),output=page.locator('#favorite-browse-results');
  await input.fill('Pikachu');await input.press('Enter');
  await expect(output).toContainText('Check details');
  await expect(output).toContainText('Weekend trades');
  await expect(output).not.toHaveAttribute('data-lookup-signature');
  await page.locator('#account-trigger').click();
  await page.locator('#account-signout-action').click();
  await expect(page.locator('#login-pg')).toBeVisible();
  const remnants=await page.evaluate(()=>({
    query:document.getElementById('favorite-browse-input').value,
    search:document.getElementById('favorite-trainer-search').value,
    result:document.getElementById('favorite-browse-results').childElementCount,
    privateLabels:['Alice','Weekend trades','Check details'].filter(text=>document.getElementById('tab-find').innerHTML.includes(text)),
    busy:document.getElementById('favorite-browse-results').hasAttribute('aria-busy'),
    snapshot:!!favoriteBrowseState.copySignature||document.getElementById('favorite-browse-results').hasAttribute('data-lookup-signature')
  }));
  expect(remnants).toEqual({query:'',search:'',result:0,privateLabels:[],busy:false,snapshot:false});
});

test('the variant selector keeps distinguishing traits visible beside the species field at 320 px',async({page})=>{
  await page.setViewportSize({width:320,height:740});
  await fixture(page);
  await page.evaluate(()=>{window.__whoVariants=true;});
  await page.getByRole('tab',{name:'Who wants this?',exact:true}).click();
  const input=page.locator('#favorite-browse-input');await input.fill('Pikachu');await input.press('Enter');
  const variant=page.locator('#favorite-lookup-variant');
  await expect(variant.locator('option')).toHaveCount(4);
  expect(await variant.locator('option').allTextContents()).toEqual(['All variants','Shiny only · ♀','Gigantamax','Standard']);
  const options=await variant.locator('option').evaluateAll(items=>items.map(({value})=>value));
  expect(new Set(options).size).toBe(4);
  const fits=await variant.evaluate(select=>{
    const style=getComputedStyle(select),ctx=document.createElement('canvas').getContext('2d');
    ctx.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
    return [...select.options].every(option=>ctx.measureText(option.label).width<=select.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight));
  });
  expect(fits).toBe(true);
  await variant.selectOption({label:'Shiny only · ♀'});
  await expect(page.locator('.favorite-browse-row')).toHaveCount(1);
  await expect(page.locator('.favorite-browse-row')).toContainText('Pikachu · Shiny only · ♀');
  await expect(input).toHaveValue('Pikachu');
  await variant.selectOption({label:'Standard'});
  await expect(page.locator('.favorite-browse-row')).toHaveCount(2);
  await expect(page.locator('.who-priority')).toHaveText(['Medium','High']);
  await variant.selectOption({label:'Gigantamax'});
  await expect(page.locator('.favorite-browse-row')).toHaveCount(1);
  await expect(page.locator('.favorite-browse-row')).toContainText('Pikachu · Gigantamax');
});
