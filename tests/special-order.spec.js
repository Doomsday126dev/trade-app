const {test,expect}=require('@playwright/test');
const {installPriorityReviewFixture}=require('./helpers/my-list-priority-fixture.cjs');
test('special trade cards, filters, owner order and stale drafts',async({page},info)=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await installPriorityReviewFixture(page);
 const special=page.locator('#combined-list [data-wants-section="SHINY"].wants-row');
 await expect(special).toHaveCount(3);
 await expect(special.first()).toHaveAttribute('data-name','Rayquaza');
 const scope=page.locator('#trade-scope');
 await scope.selectOption('EVERYDAY');
 await expect(special).toHaveCount(0);
 await scope.selectOption('SHINY');
 await expect(page.locator('.wants-row')).toHaveCount(3);
 await page.locator('#fold-wants').click();await expect(special).toHaveCount(0);
 await page.locator('#fold-wants').click();await expect(special).toHaveCount(3);
 await page.locator('.order-open').first().click();
 const grid=page.locator('#special-order .rank-grid button');
 await expect(grid).toHaveCount(3);
 await grid.last().click();
 await page.locator('#special-order .rank-tools button').first().click();
 await expect(grid.first()).toContainText('Gengar');
 await page.locator('#special-order .rank-tools').last().locator('button').first().click();
 await expect(grid.first()).toContainText('Rayquaza');
 await grid.first().click();await grid.last().click();
 await expect(grid.last()).toContainText('Rayquaza');
 await page.evaluate(()=>allData.wishlist.Avery.Gengar='H');
 await page.locator('#special-order .bsave').click();
 await expect(page.locator('#special-order [role=status]')).toHaveText(await page.evaluate(()=>i18nCore.t('phase2.changed')));
 await page.keyboard.press('Escape');
 expect(errors).toEqual([]);
});

test('owner reorder patches only sortOrder and keeps priority, notes and the public field allowlist',async({page})=>{
 await installPriorityReviewFixture(page);
 await page.evaluate(()=>{
   const active=productDeclarations().entries.filter(priorityValueDomain.isSpecialTradeWant);
   accountSyncCanonicalEntities=active.map(e=>{
     const identity={surface:'my-list',lane:'wishlist',catalogId:accountSyncCatalogIdentity('wishlist',e.name,e).catalogId};
     return {entityType:'tradeEntry',entityId:accountSyncModel.tradeEntryId(identity),identity,generation:1,revision:4,deleted:false,
       values:accountSyncProduct.tradeValues({...e,note:'preserve',priority:e.p})};
   });
   accountSyncMutationAuthority=async()=>({mode:'canonical',controller:{}});
   accountSyncAuthorityCurrent=()=>true;
   applyAccountSyncTradeMutations=async mutations=>{
     window.__ordered=mutations;
     for(const m of mutations){const row=accountSyncCanonicalEntities.find(e=>e.entityId===m.entityId);row.values=accountSyncProduct.tradeValues({...row.values,...m.patch});}
     const projection=accountSyncProduct.projectTradeEntities({entities:accountSyncCanonicalEntities,catalogEntryForId:accountSyncCatalogEntryForId,encodePriority:accountSyncEncodedPriority});
     allData.users[cur].specialOrders=projection.specialOrders;
     return{ok:true};
   };
 });
 await page.locator('#trade-scope').selectOption('SHINY');
 await page.locator('#combined-list .order-open').click();
 const cards=page.locator('#special-order .rank-grid button');
 if(test.info().project.name==='desktop')await cards.last().dragTo(cards.first());
 else{await cards.last().click();await page.locator('#special-order .rank-tools button').first().click();}
 await expect(cards.first()).toContainText('Gengar');
 await page.locator('#special-order .bsave').click();
 await expect(page.locator('#special-order')).toHaveCount(0);
 const result=await page.evaluate(()=>{
   const publicRows=publicSharePublicationDomain.publicDeclarations(productDeclarations(cur,allData).entries).filter(priorityValueDomain.isSpecialTradeWant);
   return {names:publicRows.map(e=>e.name),exposed:publicRows.some(e=>'sortOrder' in e),patches:__ordered.map(m=>Object.keys(m.patch)),notes:accountSyncCanonicalEntities.map(e=>e.values.note),priority:allData.wishlist.Avery.Rayquaza};
 });
 expect(result).toEqual({names:['Gengar','Rayquaza','Gardevoir'],exposed:false,patches:Array(3).fill(['sortOrder']),notes:Array(3).fill('preserve'),priority:'H[shiny]'});
 await page.locator('#combined-list .wants-name').first().click();
 await expect(page.locator('.combined-priority-field')).toBeHidden();
});

for(const failure of ['none','offline','lost-ack'])test('mixed order reopens on a separate client after '+failure,async({page,browser})=>{
 const offline=failure!=='none';
 const {install}=require('./helpers/want-editor-application.cjs');
 const {enableLocalBackgrounds}=require('./helpers/background-local.cjs');
 const uid='want-editor-local-uid',username='LocalTrainer';
 await install(page,{authIndex:{[uid]:{username}},users:{[username]:{authUid:uid,specialTradeBoard:{lf:[],ft:[]}}},wishlist:{[username]:{Pikachu:'H',Gengar:'H[shiny]'}},dynamax:{[username]:{}},gmax:{[username]:{}},costumes:{[username]:{}}},{backgroundRollout:false});
 await enableLocalBackgrounds(page);
 await page.evaluate(async()=>{
   const {catalogId}=accountSyncCatalogIdentity('wishlist','Groudon');
   await backgroundV2PrototypeAdapter.addMany(auth.currentUser.uid,['lc-go-fest-2026-chicago','lc-go-fest-2026-tokyo'].map(backgroundId=>({catalogId,backgroundId,shiny:false})));
   renderMyList();
 });
 await page.locator('#combined-list .order-open').click();
 const cards=page.locator('#special-order .rank-grid button');
 await expect(cards).toHaveCount(3);
 const labels=()=>cards.evaluateAll(nodes=>nodes.map(node=>node.lastElementChild.previousElementSibling.textContent+node.lastElementChild.textContent));
 const names=await labels();
 await cards.last().click();
 await page.locator('#special-order .rank-tools button').first().click();
 if(offline)await page.evaluate(mode=>{
   __localBackgroundTransport.failWrites=mode==='offline';
   __localBackgroundTransport.loseAcknowledgement=mode==='lost-ack';
 },failure);
 await page.locator('#special-order .bsave').click();
 if(offline){
   await expect(page.locator('#special-order [role=status]')).toContainText('Order not confirmed');
   await expect(page.locator('#special-order')).toBeVisible();
   expect(await page.evaluate(()=>backgroundOwnerRuntime.repository.snapshot().entries.map(e=>e.backgroundId).sort())).toEqual(['lc-go-fest-2026-chicago','lc-go-fest-2026-tokyo']);
   const writes=await page.evaluate(()=>{
     __localBackgroundTransport.failWrites=__localBackgroundTransport.loseAcknowledgement=false;
     return __localBackgroundTransport.writes.filter(w=>w.method==='PATCH').map(w=>w.value.head);
   });
   await page.getByRole('button',{name:'Retry sync'}).click();
   expect(writes).toEqual(failure==='lost-ack'?[1,2]:[1]);
 }
 await expect(page.locator('#special-order')).toHaveCount(0);
 await page.locator('#combined-list .order-open').click();
 const expected=[names[2],names[0],names[1]];
 expect(await labels()).toEqual(expected);
 await require('./helpers/want-editor-application.cjs').settled(page);
 // Only PATCH advances the order. Visibility markers can arrive asynchronously.
 await expect.poll(()=>page.evaluate(()=>__localBackgroundTransport.writes.some(w=>
   w.method==='PUT'&&w.path.endsWith('/published/r2')
 ))).toBe(true);
 expect(await page.evaluate(()=>__localBackgroundTransport.writes.filter(w=>w.method==='PATCH').map(w=>w.value.head))).toEqual([1,2]);
 const saved=await page.evaluate(()=>({account:__editorFixture.remote,background:__localBackgroundStore}));
 const other=await browser.newPage({baseURL:new URL(page.url()).origin});
 try{
   await install(other,saved.account,{backgroundRollout:false});
   await enableLocalBackgrounds(other,saved.background);
   await other.locator('#combined-list .order-open').click();
   expect(await other.locator('#special-order .rank-grid button').evaluateAll(nodes=>nodes.map(node=>node.lastElementChild.previousElementSibling.textContent+node.lastElementChild.textContent))).toEqual(expected);
 }finally{await other.close();}
});

test('Retry releases the opening snapshot but preserves the exact durable order after another failure',async({page,browserName})=>{
 const {install}=require('./helpers/want-editor-application.cjs');
 const {enableLocalBackgrounds}=require('./helpers/background-local.cjs');
 await install(page,null,{backgroundRollout:false});
 await enableLocalBackgrounds(page);
 await page.evaluate(async()=>{
   const {catalogId}=accountSyncCatalogIdentity('wishlist','Groudon');
   await backgroundV2PrototypeAdapter.addMany(auth.currentUser.uid,['lc-go-fest-2026-chicago','lc-go-fest-2026-tokyo'].map(backgroundId=>({catalogId,backgroundId,shiny:false})));
   renderMyList();
 });
 const cdp=browserName==='chromium'?await page.context().newCDPSession(page):null;
 if(cdp)await page.evaluate(()=>{
   // Strings cannot be weakly referenced. Box just the original value, preserving
   // strict equality for both pre-save checks without retaining it in the test.
   const snapshot=specialOrderSnapshot;
   specialOrderSnapshot=()=>{
     const value=snapshot(),opening=window.__openingOrder?.deref();
     if(opening?.value===value)return opening;
     const box={value};
     window.__openingOrder??=new WeakRef(box);
     return box;
   };
 });
 const openingAlive=async()=>{
   await cdp.send('HeapProfiler.collectGarbage');
   return page.evaluate(()=>!!window.__openingOrder.deref());
 };
 const dialog=page.locator('#special-order');
 await page.locator('#combined-list .order-open').click();
 await dialog.locator('.rank-grid button').last().click();
 await dialog.locator('[data-rank=first]').click();
 if(cdp)expect(await openingAlive()).toBe(true);
 await page.evaluate(()=>{__localBackgroundTransport.failWrites=true;});
 await dialog.locator('.bsave').click();
 const retry=dialog.getByRole('button',{name:'Retry sync'});
 await expect(retry).toBeEnabled();
 const pending=()=>page.evaluate(()=>backgroundOwnerRuntime.repository.snapshot().pending);
 const original=await pending();
 expect(original.entries).toHaveLength(2);
 if(cdp){
   expect(await openingAlive()).toBe(false);
   await cdp.detach();
 }
 await retry.click();
 await expect(retry).toBeEnabled();
 expect(await pending()).toEqual(original);
 await page.evaluate(()=>{__localBackgroundTransport.failWrites=false;});
 await retry.click();
 await expect(dialog).toHaveCount(0);
 const saved=await page.evaluate(()=>backgroundOwnerRuntime.repository.snapshot());
 expect(saved.pending).toBeNull();
 expect(saved.entries).toEqual(original.entries);
 expect(saved.head).toBe(original.base+1);
});
