const {test,expect}=require('@playwright/test');
test.use({serviceWorkers:'block'});

const {install,settled,mountDemoDatabase}=require('./helpers/normal-sync.cjs');

// A background lookup can still be in route.fetch when WebKit closes the
// page. Let the emulator reply before disposing its request context.
async function finishEmulatedSession(page){
  await page.evaluate(()=>stopAccountSyncRuntime());
  await page.unrouteAll({behavior:'wait'});
}

test('legacy account preserves inert FT while wants edits and publication survive IndexedDB reopen',async({page,context})=>{
  const result=await install(page);expect(result.canary).toBe(false);expect(result.started.ok).toBe(true);expect(result.authority).toBe('canonical');await settled(page);
  expect(await page.evaluate(()=>accountSyncCanonicalEntities.filter(e=>!e.deleted).length)).toBe(2);
  const inert=await page.evaluate(()=>JSON.stringify(accountSyncCanonicalEntities.filter(e=>e.identity.lane==='for-trade'||e.identity.lane==='offering')));
  await expect(page.locator('#combined-list')).not.toContainText('Eevee');
  expect(await page.evaluate(()=>addManagedIntentEntries('lf',[{name:'Squirtle',p:'',shiny:true}]))).toBe(true);await settled(page);
  expect(await page.evaluate(()=>addManagedIntentEntries('lf',[{name:'Bulbasaur',p:'',gender:'f'}]))).toBe(true);await settled(page);
  await page.evaluate(async()=>{
    const entry=accountSyncCanonicalEntities.find(e=>e.identity.lane==='looking-for'&&accountSyncCatalogEntryForId(e.identity.catalogId)?.name==='Squirtle');
    const authority=await accountSyncMutationAuthority();
    await applyAccountSyncTradeMutations([{kind:'patch',entityType:'tradeEntry',entityId:entry.entityId,patch:{shiny:false,gender:'m',priority:'H'}}],authority.controller);
  });await settled(page);
  expect(await page.evaluate(()=>addManagedIntentEntries('lf',[{name:'Charmander',p:'M'}]))).toBe(true);await settled(page);
  await page.evaluate(async()=>{
    const entry=accountSyncCanonicalEntities.find(e=>e.identity.lane==='looking-for'&&accountSyncCatalogEntryForId(e.identity.catalogId)?.name==='Charmander');
    await applyAccountSyncTradeMutations([{kind:'delete',entityType:'tradeEntry',entityId:entry.entityId}],(await accountSyncMutationAuthority()).controller);
  });await settled(page);
  const before=await page.evaluate(async()=>{
    await managedAccountSyncRuntime.publishCurrentProjection();
    return{remote:structuredClone(__normal.remote),entities:accountSyncCanonicalEntities,original:__normal.original,writes:__normal.writes};
  });
  expect(before.remote.users.NormalProduct.specialTradeBoard).toEqual(before.original);
  expect(before.remote.wishlist.NormalProduct).toEqual({Pikachu:'H'});
  expect(before.writes.every(path=>path.startsWith('accountSync/normal-product-uid/')||path==='publicShares/NormalProduct'||path==='users/NormalProduct/canonicalListActivity')).toBe(true);
  const declarations=before.remote.publicShares.NormalProduct.declarations;
  expect(declarations.some(e=>e.name==='Bulbasaur'&&e.intent==='lf'&&e.p==='')).toBe(true);
  expect(declarations.some(e=>e.name==='Squirtle'&&e.intent==='lf'&&e.p==='H'&&e.gender==='m'&&!e.shiny)).toBe(true);
  expect(declarations.every(e=>e.intent==='lf')).toBe(true);
  expect(await page.evaluate(()=>JSON.stringify(accountSyncCanonicalEntities.filter(e=>e.identity.lane==='for-trade'||e.identity.lane==='offering')))).toBe(inert);
  expect(declarations.some(e=>e.name==='Charmander')).toBe(false);
  await page.evaluate(()=>stopAccountSyncRuntime());
  await page.close();
  const reopened=await context.newPage(),resumed=await install(reopened,before.remote);expect(resumed.authority).toBe('canonical');await settled(reopened);
  expect(await reopened.evaluate(()=>accountSyncCanonicalEntities)).toEqual(before.entities);
  expect(await reopened.evaluate(()=>__normal.writes.filter(path=>path.startsWith('accountSync/')))).toEqual([]);
  expect(await reopened.evaluate(()=>__normal.reads.some(path=>/^wishlist\//.test(path)))).toBe(false);
  expect(await reopened.evaluate(()=>JSON.stringify(__normal.remote.users.NormalProduct.specialTradeBoard))).toBe(JSON.stringify(before.original));
  await reopened.screenshot({path:'test-results/normal-sync-reopened.png',fullPage:false});
  await reopened.evaluate(()=>stopAccountSyncRuntime());
});

test('preserved review shows only the changed priority and keeps the saved list after reopening',async({page,context})=>{
  const wishlist={Pikachu:'H',Bulbasaur:'M'};
  const remote={authIndex:{'normal-product-uid':{username:'NormalProduct'}},users:{NormalProduct:{authUid:'normal-product-uid'}},wishlist:{NormalProduct:wishlist}};
  // Populate the previous device copy through the app before the first sync.
  const seed=await context.newPage();
  await require('./helpers/login-transport.cjs').installLoginTransport(seed,{uid:'normal-product-uid',username:'NormalProduct'});
  await seed.goto('./?seed-older-copy');
  await require('./helpers/trusted-account.cjs').loadFullApp(seed,'seed-older-copy');
  expect(await seed.evaluate(older=>{
    activateOwnedSession('normal-product-uid','NormalProduct');
    return saveLocal({wishlist:{NormalProduct:older}});
  },{...wishlist,Pikachu:'L'})).toBe(true);
  await seed.close();

  const first=await install(page,remote);
  expect(first.state.state).toBe('review-required');
  expect(first.state.recoveryCandidateCount).toBe(1);
  await page.evaluate(()=>openSettingsPanel('account',{section:'data'}));
  const review=page.locator('#trainer-sync-preserved-review');
  await review.locator('summary').click();
  const rows=review.locator('.trainer-sync-preserved-item');
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('Pikachu');
  await expect(rows.locator('p').last()).toHaveText('Priority: older Low; saved High.');

  const action=review.locator('button');
  const before=await page.evaluate(()=>__normal.writes.length);
  // Confirmation follows an asynchronous recheck of the displayed candidates.
  await Promise.all([page.waitForEvent('dialog').then(dialog=>dialog.dismiss()),action.click()]);
  await expect(review).toBeVisible();
  expect(await page.evaluate(()=>__normal.writes.length)).toBe(before);
  await Promise.all([page.waitForEvent('dialog').then(dialog=>dialog.accept()),action.click()]);
  await settled(page);
  await expect(review).toBeHidden();
  const saved=await page.evaluate(async()=>{
    await stopAccountSyncRuntime();
    return {remote:__normal.remote,receipts:__normal.writes.filter(path=>path.includes('/accountSyncRecoveryReviews/'))};
  });
  const receipts=saved.remote.authIndex['normal-product-uid'].accountSyncRecoveryReviews;
  const [key]=Object.keys(receipts);
  expect(saved.receipts).toEqual(['authIndex/normal-product-uid/accountSyncRecoveryReviews/'+key]);
  expect(receipts[key]).toMatchObject({kind:'recovery-review-acceptance',ownerUid:'normal-product-uid',
    trainerUsername:'NormalProduct',candidateCount:1,evidenceFingerprint:key});
  expect(saved.remote.wishlist.NormalProduct).toEqual(wishlist);
  await page.close();

  const next=await context.newPage();
  const resumed=await install(next,saved.remote);
  await settled(next);
  expect(resumed.state.recoveryCandidateCount).toBe(0);
  expect(await next.evaluate(()=>__normal.writes.filter(path=>path.startsWith('accountSync/')||path.includes('/accountSyncRecoveryReviews/')))).toEqual([]);
  expect(await next.evaluate(()=>Object.fromEntries(accountSyncCanonicalEntities.map(row=>
    [accountSyncCatalogEntryForId(row.identity.catalogId).name,row.values.priority])))).toEqual(wishlist);
  await next.evaluate(()=>stopAccountSyncRuntime());
});

test('wants editor saves and prioritizes through the existing canonical runtime',async({page})=>{
  await install(page);await settled(page);
  await page.evaluate(()=>openCombinedEditor());
  await page.locator('#combined-name').fill('Charmander');
  await page.locator('#combined-name-suggestions').getByRole('option',{name:'Charmander',exact:true}).click();
  await expect(page.locator('#combined-name-suggestions')).toBeHidden();
  await page.locator('#combined-shiny').check();
  await page.locator('#combined-save').click();await settled(page);
  await expect(page.locator('#combined-editor-modal')).toBeHidden();
  const entries=await page.evaluate(()=>productDeclarations().entries.filter(e=>e.name==='Charmander'));
  expect(entries.map(e=>e.intent).sort()).toEqual(['lf']);expect(entries.every(e=>e.shiny)).toBe(true);
  await page.evaluate(()=>openCombinedEditor(combinedGroups().findIndex(g=>g[0].name==='Charmander')));
  await expect(page.locator('.combined-priority-field')).toBeHidden();
  await page.locator('#combined-shiny').uncheck();
  await expect(page.locator('.combined-priority-field')).toBeVisible();
  await require('./helpers/current-want-controls.cjs').priority(page,'H');await page.locator('#combined-save').click();await settled(page);
  const updated=await page.evaluate(()=>productDeclarations().entries.filter(e=>e.name==='Charmander'));
  expect(updated.find(e=>e.intent==='lf').p).toBe('H');expect(updated.find(e=>e.intent==='ft')).toBeUndefined();
  expect(await page.evaluate(()=>__normal.remote.users.NormalProduct.specialTradeBoard)).toEqual(await page.evaluate(()=>__normal.original));
  await page.evaluate(()=>stopAccountSyncRuntime());
});

test('normal product authority rejects broken identity and unresolved recovery without fallback writes',async({page})=>{
  await install(page);await settled(page);
  const result=await page.evaluate(async()=>{
    const before=__normal.writes.length;
    __normal.remote.authIndex['normal-product-uid'].username='ConflictingTrainer';
    const broken=await addManagedIntentEntries('lf',[{name:'Squirtle'}]),afterIdentity=__normal.writes.length;
    __normal.remote.authIndex['normal-product-uid'].username=cur;
    await managedAccountSyncRuntime.recordRecoveryCandidate({reason:'stale-device-cache',entityType:'tradeEntry',entityId:'unresolved:fixture',identity:{unresolved:true},values:{unresolved:true},source:'fixture'});
    const afterCandidate=__normal.writes.length,recovery=await addManagedIntentEntries('lf',[{name:'Squirtle'}]);
    return{before,broken,afterIdentity,afterCandidate,recovery,after:__normal.writes.length,state:(await managedAccountSyncRuntime.snapshot()).state};
  });
  expect(result.broken).toBe(false);expect(result.afterIdentity).toBe(result.before);
  expect(result.recovery).toBe(false);expect(result.after).toBe(result.afterCandidate);expect(result.state).toBe('review-required');
  await page.evaluate(()=>stopAccountSyncRuntime());
});



test('canonical publication ignores unneeded legacy reads, reports failure and automatically retries before reload',async({page,context})=>{
  await install(page,null,{profileOnly:true});await settled(page);
  expect(await page.evaluate(()=>__normal.remote.publicShares.NormalProduct.declarationCount)).toBe(1);
  await page.evaluate(()=>{__normal.failPublication=true;});
  expect(await page.evaluate(()=>addManagedIntentEntries('lf',[{name:'Squirtle',p:'H'}]))).toBe(true);await settled(page);
  const failed=await page.evaluate(async()=>({state:await managedAccountSyncRuntime.snapshot(),presentation:accountSyncPresentation(),remote:structuredClone(__normal.remote)}));
  expect(failed.state.state).toBe('saved');expect(failed.state.lastProjectionError).toBeTruthy();
  expect(failed.presentation.labelKey).toBe('accountSync.publicationPending');
  expect(failed.remote.publicShares.NormalProduct.declarationCount).toBe(1);
  expect(failed.remote.users.NormalProduct.canonicalListActivity.listed).toBe(2);
  const accepted=await page.evaluate(()=>Math.max(...accountSyncCanonicalEntities.filter(e=>e.entityType==='tradeEntry').map(e=>e.updatedAt)));
  expect(failed.remote.users.NormalProduct.canonicalListActivity.updatedAt).toBe(accepted);
  const row=await page.evaluate(()=>adminUserRows().find(row=>row.u===cur));expect(row.listed).toBe(2);expect(row.updated).toBe(accepted);expect(row.canonical).toBe(true);
  await page.evaluate(()=>{__normal.failPublication=false;});
  await expect.poll(()=>page.evaluate(async()=>(await managedAccountSyncRuntime.snapshot()).lastProjectionError),{timeout:5000}).toBe('');
  const saved=await page.evaluate(()=>structuredClone(__normal.remote));
  expect(saved.publicShares.NormalProduct.declarations.some(e=>e.name==='Squirtle')).toBe(true);
  await page.evaluate(()=>stopAccountSyncRuntime());await page.close();
  const reopened=await context.newPage();await install(reopened,saved,{profileOnly:true});await settled(reopened);
  const persisted=await reopened.evaluate(()=>__normal.remote.publicShares.NormalProduct);
  expect(persisted.declarations.some(e=>e.name==='Squirtle')).toBe(true);
  expect(await reopened.evaluate(()=>{const data=normalizeData({});applyPublicShareSnapshot(data,__normal.remote.publicShares.NormalProduct);return productDeclarations('NormalProduct',data).entries.map(e=>e.name);})).toContain('Squirtle');
  await reopened.evaluate(()=>stopAccountSyncRuntime());
});


test('emulator canonical save publishes under the captured rules and survives independent server read and reopen',async({page,context,request,browser})=>{
  const emulator=process.env.POGO_DATABASE_EMULATOR;test.skip(!emulator,'Run with a local RTDB emulator and the reviewed rules loaded');
  expect(emulator).toMatch(/^http:\/\/(127\.0\.0\.1|localhost):[0-9]+$/);
  await install(page,null,{profileOnly:true,emulator});await settled(page);
  expect(await page.evaluate(()=>addManagedIntentEntries('lf',[{name:'Squirtle',p:'H'}]))).toBe(true);await settled(page);
  const publicUrl=emulator+'/publicShares/NormalProduct.json?ns=demo-trade-investigation-default-rtdb';
  const publicResponse=await request.get(publicUrl);expect(publicResponse.status()).toBe(200);const published=await publicResponse.json();
  expect(published.declarations.some(e=>e.name==='Squirtle')).toBe(true);
  const server=await request.get(emulator+'/.json?ns=demo-trade-investigation-default-rtdb',{headers:{authorization:'Bearer owner'}});expect(server.status()).toBe(200);const stored=await server.json();
  expect(stored.users.NormalProduct.canonicalListActivity.listed).toBe(2);
  expect(Object.values(stored.accountSync['normal-product-uid'].tradeEntries).filter(e=>!e.deleted).length).toBe(3);
  const denied=await request.get(emulator+'/accountSync/normal-product-uid.json?ns=demo-trade-investigation-default-rtdb');expect(denied.status()).toBe(401);
  await finishEmulatedSession(page);await page.close();
  const reopened=await context.newPage();await install(reopened,stored,{profileOnly:true,emulator});await settled(reopened);
  expect(await reopened.evaluate(()=>productDeclarations().entries.some(e=>e.name==='Squirtle'))).toBe(true);
  await finishEmulatedSession(reopened);
  // A truly anonymous viewer must not inherit the owner's controlling SW, which
  // can bypass the SDK transport routes below (notably in WebKit).
  const {viewport,userAgent,deviceScaleFactor,isMobile,hasTouch,baseURL}=test.info().project.use;
  const viewerContext=await browser.newContext({viewport,userAgent,deviceScaleFactor,isMobile,hasTouch,baseURL,serviceWorkers:'block'});
  const viewer=await viewerContext.newPage();
  try{
  await mountDemoDatabase(viewer,emulator);
  await viewer.route('**/sw.js*',route=>route.abort());
  await viewer.route('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js',route=>route.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:'export function initializeApp(){return{}}'}));
  await viewer.route('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-check.js',route=>route.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:'export class ReCaptchaEnterpriseProvider{};export function initializeAppCheck(){return{}};export async function getToken(){return{token:"emulator-only"}}'}));
  await viewer.route('https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js',route=>route.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:`export function getDatabase(){return{}};export function ref(db,path){return path};export async function get(path){const response=await fetch('/__normal_database/'+path+'.json?ns=demo-trade-investigation-default-rtdb');if(!response.ok)throw new Error('emulator read failed');const value=await response.json();return{exists:()=>value!=null,val:()=>value}}`}));
  await viewer.goto('./?view=NormalProduct');await expect(viewer.locator('#share-list-out')).toContainText('Squirtle');
  await viewer.reload();await expect(viewer.locator('#share-list-out')).toContainText('Squirtle');
  }finally{
    try{await viewer.unrouteAll({behavior:'wait'});}
    finally{await viewerContext.close();}
  }
});


test('publication cannot follow an account switch while its activity transaction is pending',async({page})=>{
  await install(page);await settled(page);
  const result=await page.evaluate(async()=>{
    const rows=accountSyncModel.publicTradeProjection(accountSyncCanonicalEntities),before=__normal.writes.length;
    let release,entered;const started=new Promise(resolve=>{entered=resolve;});
    runTransaction=async(path,fn)=>{const value=fn(__normal.remote.users.NormalProduct.canonicalListActivity);entered();return new Promise(resolve=>{release=()=>resolve({committed:true,snapshot:{val:()=>value}});});};
    const pending=publishAccountSyncProjection(rows,{}, {updatedAt:Date.now()}).then(()=>'',error=>error.message);
    await started;cur='OtherTrainer';auth={currentUser:{uid:'other-user'}};activateOwnedSession('other-user','OtherTrainer');release();
    return{error:await pending,writes:__normal.writes.slice(before)};
  });
  expect(result.error).toBe('share-publication/session-changed');expect(result.writes).toEqual([]);
  await page.evaluate(()=>stopAccountSyncRuntime());
});

test('emulator account fence cannot make activity analytics block an allowed public update',async({page,request})=>{
  const emulator=process.env.POGO_DATABASE_EMULATOR;test.skip(!emulator,'Local emulator required');
  expect(emulator).toMatch(/^http:\/\/(127\.0\.0\.1|localhost):[0-9]+$/);
  await install(page,null,{profileOnly:true,emulator});await settled(page);
  const fence=await request.put(emulator+'/legacyIdentityFences/normal-product-uid.json?ns=demo-trade-investigation-default-rtdb',{headers:{authorization:'Bearer owner'},data:{fixture:true}});expect(fence.status()).toBe(200);
  await page.evaluate(async()=>{
    const row=accountSyncCanonicalEntities.find(e=>!e.deleted&&e.entityType==='tradeEntry'&&accountSyncCatalogEntryForId(e.identity.catalogId)?.name==='Pikachu');
    await applyAccountSyncTradeMutations([{kind:'patch',entityType:'tradeEntry',entityId:row.entityId,patch:{priority:'L'}}],(await accountSyncMutationAuthority()).controller);
  });await settled(page);
  expect(await page.evaluate(async()=>(await managedAccountSyncRuntime.snapshot()).lastProjectionError)).toBe('');
  const published=await request.get(emulator+'/publicShares/NormalProduct.json?ns=demo-trade-investigation-default-rtdb');expect(published.status()).toBe(200);
  expect((await published.json()).declarations.some(e=>e.name==='Pikachu'&&e.p==='L')).toBe(true);
  await finishEmulatedSession(page);
});

test('stale offline profile edit and old queued replay cannot overwrite canonical activity',async({page})=>{
  const emulator=process.env.POGO_DATABASE_EMULATOR||'';
  await install(page,null,{emulator});await settled(page);
  const result=await page.evaluate(async emulator=>{
    const stale=structuredClone(getLocal().users[cur]);
    const fresh={schemaVersion:1,updatedAt:Date.now()+1000,listed:9};
    const serverSet=set,serverUpdate=update;
    if(emulator)await runTransaction(ref(db,`users/${cur}/canonicalListActivity`),()=>fresh,{applyLocally:false});
    else __normal.remote.users[cur].canonicalListActivity=fresh;
    update=async()=>{throw new Error('offline profile transport');};
    await writeUserNow(cur,{...stale,bio:'offline biography'});clearTimeout(syncFlushTimer);
    const generated=Object.values(syncQueue).filter(item=>item.path?.includes('/canonicalListActivity')).map(item=>item.path);
    // Persisted .126 queue shapes must also be safe after upgrading.
    syncQueue[`users/${cur}/canonicalListActivity`]={kind:'set',path:`users/${cur}/canonicalListActivity`,data:stale.canonicalListActivity,ts:1};
    syncQueue[`users/${cur}/canonicalListActivity/listed`]={kind:'set',path:`users/${cur}/canonicalListActivity/listed`,data:1,ts:1};
    syncQueue[`users/${cur}`]={kind:'set',path:`users/${cur}`,data:{bio:'offline biography',canonicalListActivity:stale.canonicalListActivity,'canonicalListActivity/listed':1},ts:1};
    _onOwnedDataSnapshot({surface:'profile',path:`users/${cur}`,value:structuredClone(__normal.remote.users[cur])});
    const overlaid=structuredClone(getLocal().users[cur].canonicalListActivity);
    const attempts=[];
    const apply=(path,value)=>{const parts=path.split('/'),key=parts.pop();let node=__normal.remote;for(const part of parts)node=node[part]??={};node[key]=structuredClone(value);};
    set=async(path,value)=>{attempts.push(path);if(emulator)return serverSet(path,value);apply(path,value);};
    update=async(path,fields)=>{attempts.push(path);if(emulator)return serverUpdate(path,fields);for(const [field,value]of Object.entries(fields))apply(path+'/'+field,value);};
    await flushSyncQueue();clearTimeout(syncFlushTimer);
    return{generated,overlaid,fresh,remote:emulator?(await get(ref(db,`users/${cur}`))).val():__normal.remote.users[cur],attempts,remaining:Object.keys(syncQueue)};
  },emulator);
  expect.soft(result.generated).toEqual([]);
  expect.soft(result.overlaid).toEqual(result.fresh);
  expect.soft(result.remote.canonicalListActivity).toEqual(result.fresh);
  expect(result.remote.bio).toBe('offline biography');
  expect(result.attempts.some(path=>path.includes('/canonicalListActivity'))).toBe(false);
  expect(result.remaining).toEqual([]);
  await finishEmulatedSession(page);
});


test('auth binding preserves the newer server activity summary',async({page})=>{
  const emulator=process.env.POGO_DATABASE_EMULATOR||'';
  await install(page,null,{emulator});await settled(page);
  const result=await page.evaluate(async emulator=>{
    const fresh={schemaVersion:1,updatedAt:Date.now()+2000,listed:12};
    if(emulator)await runTransaction(ref(db,`users/${cur}/canonicalListActivity`),()=>fresh,{applyLocally:false});
    else __normal.remote.users[cur].canonicalListActivity=fresh;
    const uid='normal-product-uid',indexPath=`authIndex/${uid}`,profilePath=`users/${cur}`;
    const before=(await get(ref(db,profilePath))).val();
    const stale={...before,canonicalListActivity:{schemaVersion:1,updatedAt:fresh.updatedAt-5000,listed:1},
      specialTradeBoard:{lf:[{name:'Squirtle',no:7,p:'H'}]}};
    const patches=[],serverUpdate=update;
    update=async(path,fields)=>{
      if(emulator)await serverUpdate(path,fields);
      else{
        const target=path.split('/').reduce((node,key)=>node[key],__normal.remote);
        Object.assign(target,structuredClone(fields));
      }
      patches.push([path,Object.keys(fields)]);
    };
    // Existing login only. Keep both metadata writes and their reads under the
    // real demo rules. Only Firebase Auth is stubbed in this member fixture.
    signInWithEmailAndPassword=async client=>({user:client.currentUser});
    const ident=await ensureFirebaseIdentity(cur,'0'.repeat(6),stale);
    const index=await syncOwnAuthIndex(cur,ident,stale);
    const lastSeen=Date.now();
    await writeUserNow(cur,{...stale,authEmail:ident.email,authVersion:ident.version,authUid:ident.uid,lastSeen});
    return{fresh,patches,index,lastSeen,before,remote:(await get(ref(db,profilePath))).val(),
      binding:(await get(ref(db,indexPath))).val()};
  },emulator);
  expect(result.index.status).toBe('refreshed');
  expect(result.binding).toMatchObject({username:'NormalProduct',lastSeen:result.index.lastSeen});
  expect(result.patches).toEqual([['authIndex/normal-product-uid',['lastSeen']],['users/NormalProduct',expect.arrayContaining(['authUid','lastSeen'])]]);
  expect(result.patches[1][1]).not.toContain('canonicalListActivity');
  expect(result.patches[1][1]).not.toContain('specialTradeBoard');
  expect(result.before.canonicalListActivity).toEqual(result.fresh);
  expect(result.remote.canonicalListActivity).toEqual(result.fresh);
  expect(result.remote.authUid).toBe('normal-product-uid');
  expect(result.remote.lastSeen).toBe(result.lastSeen);
  expect(result.before.specialTradeBoard.ft[0].name).toBe('Eevee');
  expect(result.remote.specialTradeBoard).toEqual(result.before.specialTradeBoard);
  await finishEmulatedSession(page);
});


test('a delayed legacy public queue cannot overwrite a newer canonical publication',async({page})=>{
  await install(page);await settled(page);
  await page.evaluate(async()=>{
    const old=structuredClone(__normal.remote.publicShares.NormalProduct),serverSet=set;let release,entered;
    const barrier=new Promise(r=>release=r),started=new Promise(r=>entered=r);
    let held=false;
    set=async(path,value)=>{if(path==='publicShares/NormalProduct'&&!held&&value.declarationCount===1){held=true;entered();await barrier;}return serverSet(path,value);};
    __normal.releaseLegacy=release;
    queueSync('publicShares/NormalProduct',old);clearTimeout(syncFlushTimer);
    __normal.legacyFlush=flushSyncQueue();await started;
  });
  expect(await page.evaluate(()=>addManagedIntentEntries('lf',[{name:'Squirtle',p:'H'}]))).toBe(true);
  // The unfixed queue writer is outside canonical serialization: the newer
  // publication can finish while its stale cached public write is held.
  await page.waitForFunction(()=>__normal.remote.publicShares.NormalProduct.declarationCount===2,null,{timeout:500}).catch(()=>{});
  await page.evaluate(async()=>{__normal.releaseLegacy();await __normal.legacyFlush;});
  await settled(page);
  const result=await page.evaluate(async()=>({state:await managedAccountSyncRuntime.snapshot(),count:__normal.remote.publicShares.NormalProduct.declarationCount,names:__normal.remote.publicShares.NormalProduct.declarations.map(e=>e.name)}));
  expect(result.state.pendingCount).toBe(0);expect(result.state.lastProjectionError).toBe('');
  expect(result.count).toBe(2);expect(result.names).toContain('Squirtle');
  await page.evaluate(()=>stopAccountSyncRuntime());
});


test('canonical public queue retains failed work and reports publication pending',async({page})=>{
  await install(page);await settled(page);
  const failed=await page.evaluate(async()=>{
    __normal.failPublication=true;queueSync('publicShares/NormalProduct',structuredClone(__normal.remote.publicShares.NormalProduct));clearTimeout(syncFlushTimer);
    await flushSyncQueue();clearTimeout(syncFlushTimer);
    return{queued:!!syncQueue['publicShares/NormalProduct'],state:await managedAccountSyncRuntime.snapshot(),presentation:accountSyncPresentation()};
  });
  expect(failed.queued).toBe(true);expect(failed.state.state).toBe('saved');expect(failed.state.lastProjectionError).toBeTruthy();
  expect(failed.presentation.publicationPending).toBe(true);
  await page.evaluate(async()=>{__normal.failPublication=false;await flushSyncQueue();clearTimeout(syncFlushTimer);});
  expect(await page.evaluate(()=>!!syncQueue['publicShares/NormalProduct'])).toBe(false);
  expect(await page.evaluate(async()=>(await managedAccountSyncRuntime.snapshot()).lastProjectionError)).toBe('');
  await page.evaluate(()=>stopAccountSyncRuntime());
});

test('same-account runtime replacement recovers a held save without waiting for its old transport',async({page})=>{
  await install(page);await settled(page);
  await page.evaluate(async()=>{
    const transaction=runTransaction;let release,entered,held=false;
    const gate=new Promise(r=>release=r),waiting=new Promise(r=>entered=r);
    runTransaction=async(...args)=>{if(!held&&String(args[0]).includes('/tradeEntries/')){held=true;entered();await gate;}return transaction(...args);};
    __normal.heldSave={release,waiting,restore:()=>{runTransaction=transaction;}};
    // Repositories capture their transport at construction time.
    await stopAccountSyncRuntime();await ensureAccountSyncRuntime();
  });
  expect(await page.evaluate(()=>addManagedIntentEntries('lf',[{name:'Squirtle',p:'H'}]))).toBe(true);
  await page.evaluate(async()=>{await __normal.heldSave.waiting;__normal.heldSave.oldDrain=managedAccountSyncRuntime.controller.drain();});
  const result=await page.evaluate(async()=>{
    const started=performance.now();await stopAccountSyncRuntime();const elapsed=performance.now()-started;
    __normal.heldSave.restore();const replacement=await ensureAccountSyncRuntime();
    await managedAccountSyncRuntime.controller.drain();
    const entity=managedAccountSyncRuntime.controller.activeEntities('tradeEntry').find(e=>e.identity.catalogId.includes('squirtle')||accountSyncCatalogEntryForId(e.identity.catalogId,e.identity)?.name==='Squirtle');
    if(!entity)throw Error('Recovered declaration missing');
    const changed=await managedAccountSyncRuntime.controller.patchEntity({entityType:'tradeEntry',entityId:entity.entityId,patch:{priority:'M'}});
    if(!changed.ok)throw Error('Replacement edit failed');await managedAccountSyncRuntime.controller.drain();
    __normal.heldSave.release();await __normal.heldSave.oldDrain;
    return{elapsed,replacement,state:await managedAccountSyncRuntime.snapshot(),server:structuredClone(__normal.remote.accountSync['normal-product-uid']),public:structuredClone(__normal.remote.publicShares.NormalProduct)};
  });
  expect(result.elapsed).toBeLessThan(1500);expect(result.replacement.ok).toBe(true);expect(result.state.state).toBe('saved');
  // Two public wants plus the preserved, inert legacy FT entry.
  const rows=Object.values(result.server.tradeEntries).filter(e=>!e.deleted);expect(rows).toHaveLength(3);expect(result.public.declarations).toHaveLength(2);
  expect(result.public.declarations.find(e=>e.name==='Squirtle').p).toBe('M');
  await page.evaluate(()=>stopAccountSyncRuntime());
});

test('another device repairs the public list through the product allowlist',async({page})=>{
  await install(page);await settled(page);
  await page.evaluate(async()=>{
    const ownerUid=auth.currentUser.uid,journal=accountSyncJournalData.createAccountSyncJournal({ownerUid,databaseName:'repair-peer-'+Date.now()});
    const repository=accountSyncRepositoryData.createAccountSyncRepository({database:db,ref,get,onValue,runTransaction,serverTimestamp,ownerUid});
    const peer=window.PogoData.accountSyncController.createAccountSyncController({ownerUid,journal,repository,enabled:true,writesEnabled:true,admitted:true});
    await peer.activate();await peer.waitForListenerReady();
    const old=peer.activeEntities('tradeEntry').find(e=>e.identity.surface==='my-list');
    const changed=await peer.patchEntity({entityType:'tradeEntry',entityId:old.entityId,patch:{priority:'L'}});if(!changed.ok)throw Error('Peer mutation failed');
    await peer.drain();await peer.deactivate();await journal.close();
  });
  await expect.poll(()=>page.evaluate(()=>__normal.remote.publicShares.NormalProduct.declarations.find(e=>e.name==='Pikachu')?.p),{timeout:5000}).toBe('L');
  const result=await page.evaluate(async()=>({public:__normal.remote.publicShares.NormalProduct,state:await managedAccountSyncRuntime.snapshot()}));
  expect(result.public.declarations.every(e=>e.intent==='lf')).toBe(true);expect(result.public.declarations.some(e=>e.name==='Eevee')).toBe(false);
  expect(result.public.favorites).toBeUndefined();expect(result.public.tags).toBeUndefined();expect(result.public.recoveryCandidates).toBeUndefined();
  expect(result.state.lastProjectionError).toBe('');await page.evaluate(()=>stopAccountSyncRuntime());
});

for(const cause of ['runtime-replaced','deadline-expired'])test(`late public write is reconciled after ${cause}`,async({page})=>{
  await install(page);await settled(page);
  await page.evaluate(async cause=>{
    const serverSet=set,timeout=withTimeout;let release,entered,held=false;
    const gate=new Promise(r=>release=r),waiting=new Promise(r=>entered=r);
    set=async(path,value)=>{
      if(path==='publicShares/NormalProduct'&&!held){held=true;entered();await gate;const result=await serverSet(path,value);__normal.latePriority=value.declarations.find(e=>e.name==='Pikachu')?.p;return result;}
      return serverSet(path,value);
    };
    if(cause==='deadline-expired')withTimeout=(promise,ms,message,code)=>timeout(promise,code==='db/public-share-timeout'?40:ms,message,code);
    __normal.latePublic={release,waiting,restoreTimeout:()=>{withTimeout=timeout;}};
    __normal.latePublic.publication=managedAccountSyncRuntime.publishCurrentProjection('late-write-fixture');
    await waiting;
  },cause);
  if(cause==='runtime-replaced')await page.evaluate(async()=>{await stopAccountSyncRuntime();await ensureAccountSyncRuntime();});
  else await page.evaluate(async()=>{await __normal.latePublic.publication;__normal.latePublic.restoreTimeout();});
  await page.evaluate(async()=>{
    const entity=managedAccountSyncRuntime.controller.activeEntities('tradeEntry').find(e=>e.identity.surface==='my-list');
    const result=await managedAccountSyncRuntime.controller.patchEntity({entityType:'tradeEntry',entityId:entity.entityId,patch:{priority:'M'}});
    if(!result.ok)throw Error('Current edit failed');await managedAccountSyncRuntime.controller.drain();
    if(__normal.remote.publicShares.NormalProduct.declarations.find(e=>e.name==='Pikachu')?.p!=='M')throw Error('Current publication missing');
    __normal.latePublic.release();await __normal.latePublic.publication;
  });
  await expect.poll(()=>page.evaluate(()=>__normal.latePriority)).toBe('H');
  await expect.poll(()=>page.evaluate(()=>__normal.remote.publicShares.NormalProduct.declarations.find(e=>e.name==='Pikachu')?.p),{timeout:5000}).toBe('M');
  await expect.poll(()=>page.evaluate(async()=>(await managedAccountSyncRuntime.snapshot()).lastProjectionError)).toBe('');
  await page.evaluate(()=>stopAccountSyncRuntime());
});

test('late-write observer handles settled deadline races and refuses another owner',async({page})=>{
  await install(page);await settled(page);await page.evaluate(()=>stopAccountSyncRuntime());
  const result=await page.evaluate(async()=>{
    const uid=auth.currentUser.uid,username=cur,calls=[];
    const runtime={ownerUid:uid,username,projectionReady:true,publishCurrentProjection:async kind=>{calls.push(kind);return{ok:true,status:'published'};}};
    managedAccountSyncRuntime=runtime;
    try{
      const completion=observePublicWriteCompletion(Promise.resolve(),username,uid);
      await Promise.resolve();completion.markUncertain();completion.markUncertain();await new Promise(r=>setTimeout(r,0));
      const afterDeadlineRace=calls.length;
      let release;const pending=new Promise(r=>release=r);observePublicWriteCompletion(pending,username,uid);
      managedAccountSyncRuntime={...runtime,ownerUid:'another-owner',username:'Another'};release();await new Promise(r=>setTimeout(r,0));
      const afterOwnerSwitch=calls.length;managedAccountSyncRuntime=runtime;
      const aborted=observePublicWriteCompletion(Promise.resolve({committed:false}),username,uid,{provider:true});aborted.markUncertain();await new Promise(r=>setTimeout(r,0));
      return{afterDeadlineRace,afterOwnerSwitch,afterProviderAbort:calls.length};
    }finally{managedAccountSyncRuntime=null;}
  });
  expect(result).toEqual({afterDeadlineRace:1,afterOwnerSwitch:1,afterProviderAbort:1});
});

test('sustained slow public acknowledgements converge without a rewrite loop and proof is one-use',async({page})=>{
  await install(page);await settled(page);
  await page.evaluate(async()=>{
    const serverSet=set,timeout=withTimeout;__normal.slowWrites=0;
    set=async(path,value)=>{if(path==='publicShares/NormalProduct'){__normal.slowWrites++;await new Promise(r=>setTimeout(r,70));}return serverSet(path,value);};
    withTimeout=(promise,ms,message,code)=>timeout(promise,code==='db/public-share-timeout'?40:ms,message,code);
    __normal.restoreSlow=()=>{set=serverSet;withTimeout=timeout;};
    await managedAccountSyncRuntime.publishCurrentProjection('sustained-slow-fixture');
  });
  await expect.poll(()=>page.evaluate(async()=>(await managedAccountSyncRuntime.snapshot()).lastProjectionError),{timeout:3000}).toBe('');
  await page.waitForTimeout(300);expect(await page.evaluate(()=>__normal.slowWrites)).toBe(1);
  await page.evaluate(()=>managedAccountSyncRuntime.publishCurrentProjection('explicit_share'));
  await expect.poll(()=>page.evaluate(async()=>(await managedAccountSyncRuntime.snapshot()).lastProjectionError),{timeout:3000}).toBe('');
  await page.waitForTimeout(300);expect(await page.evaluate(()=>__normal.slowWrites)).toBe(2);
  await page.evaluate(async()=>{__normal.restoreSlow();await stopAccountSyncRuntime();});
});
