const {expect}=require('@playwright/test');

// Synthetic service boundary; the editor, authority, controller, journal,
// repository and projection are the application's unmodified implementations.
// Also serialized by the local-only interactive review launcher.
async function seedWantEditor(saved){
  managedSubscriptions.unsubscribeAll?.();managedListenerLifecycle.deactivateSession('want-editor-fixture');managedOwnedDataCoordinator?.reset();
  await stopAccountSyncRuntime();
  const uid='want-editor-local-uid',username='LocalTrainer';
  const original={lf:[],ft:[{name:'Eevee',no:133,qty:2,note:'Untouched offering'}]};
  const remote=saved||{authIndex:{[uid]:{username}},users:{[username]:{authUid:uid,specialTradeBoard:original}},wishlist:{[username]:{Pikachu:'H',Psyduck:'',Rotom:'M'}},dynamax:{[username]:{}},gmax:{[username]:{}},costumes:{[username]:{}}};
  const listeners=new Set(),writes=[],reads=[],clone=v=>v==null?null:structuredClone(v);
  const read=path=>path.split('/').reduce((v,k)=>v?.[k],remote)??null;
  const snapshot=path=>({val:()=>clone(read(path)),exists:()=>read(path)!=null});
  const put=(path,value)=>{const parts=path.split('/'),last=parts.pop();let parent=remote;for(const part of parts)parent=parent[part]??={};if(value===null)delete parent[last];else parent[last]=clone(value);};
  window.__editorFixture={remote,writes,reads,original,holdReads:false,readWaiters:[],offline:false};
  // A server multi-path PATCH is atomic and null removes a key, just as RTDB
  // does. Never expose an intermediate Favorite/slot state to the controller.
  // Notify subscribers to the affected paths only. Writing an authIndex
  // review receipt must not advance an unrelated accountSync listener.
  __editorFixture.receive=changes=>{
    for(const [path,value]of Object.entries(changes))put(path,value);
    for(const item of listeners)if(Object.keys(changes).some(path=>!item.path||item.path===path||item.path.startsWith(path+'/')||path.startsWith(item.path+'/')))item.onData(snapshot(item.path));
  };
  ref=(_db,path)=>path;serverTimestamp=()=>Date.now();
  get=async path=>{reads.push(path);if(__editorFixture.holdReads)await new Promise(resolve=>__editorFixture.readWaiters.push(resolve));return snapshot(path);};
  onValue=(path,onData,onError)=>{const item={path,onData,onError};listeners.add(item);queueMicrotask(()=>onData(snapshot(path)));return()=>listeners.delete(item);};
  // A service-side listener failure, not a forged runtime/UI status.
  __editorFixture.failListeners=()=>{for(const item of [...listeners])item.onError?.(Object.assign(Error('Synthetic listener disconnect'),{code:'NETWORK_ERROR'}));};
  runTransaction=async(path,fn,options)=>{
    if(!path.startsWith(`accountSync/${uid}/`)&&!path.startsWith(`authIndex/${uid}/accountSyncRecoveryReviews/`))throw Error(`Unexpected transaction: ${path}`);
    if(options?.applyLocally!==false)throw Error('Unverified local transaction');
    if(__editorFixture.offline)throw Object.assign(Error('Synthetic transport offline'),{code:'NETWORK_ERROR'});
    const next=fn(clone(read(path)));if(next===undefined)return{committed:false,snapshot:snapshot(path)};
    writes.push(path);__editorFixture.receive({[path]:next});return{committed:true,snapshot:snapshot(path)};
  };
  set=async(path,value)=>{if(path!==`publicShares/${username}`)throw Error(`Unexpected write: ${path}`);writes.push(path);put(path,value);};
  update=async()=>{throw Error('Unexpected legacy update');};
  auth={currentUser:{uid}};cur=username;currentAuthUid=uid;_authStateKnown=true;firebaseDataProtectionReady=true;db={};fbOn=true;activeCanonicalIdentity=null;
  // Reads and subscriptions must describe the same synthetic server. Keeping
  // the startup client here would deliver unrelated real-SDK null snapshots.
  managedFirebaseClient=firebaseClientService.createFirebaseClient({database:db,ref,get,onValue});
  window.__installSyntheticFavoriteTransport?.();
  activateOwnedSession(uid,username);
  if(!saved){allData=normalizeData(clone(remote));saveLocal(allData);}
  for(const surface of publicSharePublicationDomain.REQUIRED_SOURCE_SURFACES)managedPublicSharePublication.markLoaded(activePublicShareHydrationToken,surface);
  _pathLoadState={wishlist:'loaded',dynamax:'loaded',gmax:'loaded',costumes:'loaded',have:'loaded'};
  document.getElementById('login-pg').style.display='none';document.getElementById('app').style.display='flex';
  for(const id of ['my-un','top-un','account-menu-name','settings-account-name'])document.getElementById(id).textContent=username;
  refreshOwnedAvatarChrome();switchTab('mylist',{render:false});
  const started=await ensureAccountSyncRuntime();renderMyList();setSyncStatus('online');return started;
}
async function install(page,saved=null,{favoriteTransport=false,backgroundRollout=null,spriteFixtures=null}={}){
  await require('./usability-fixture.cjs').installLoginTransport(page);
  if(favoriteTransport)await page.addInitScript(require('./favorite-transport.cjs').prepareFavoriteTransport);
  await page.route(/(?:firebaseio\.com|firebasedatabase\.app|identitytoolkit\.googleapis\.com|securetoken\.googleapis\.com|firestore\.googleapis\.com)/,r=>r.abort());
  // Serve only the supplied files, before seeding can trigger artwork requests.
  if(spriteFixtures){
    await page.route(url=>url.protocol==='https:'&&spriteFixtures.has(url.href),route=>{
      const req=route.request();
      if(req.resourceType()!=='image'||req.method()!=='GET')return route.abort();
      return route.fulfill({body:spriteFixtures.get(req.url()),contentType:'image/png',headers:{'access-control-allow-origin':'*'}});
    });
  }
  await page.goto('./?want-editor-local');
  await page.waitForFunction(()=>typeof window.__pogoEnsureFullApp==='function');
  await page.evaluate(()=>window.__pogoEnsureFullApp('want-editor-local'));
  await page.waitForFunction(()=>typeof ensureAccountSyncRuntime==='function'&&window.__pogoStartup?.firebaseStartupSettledAt!=null);
  if(backgroundRollout!==null)await page.evaluate(enabled=>{BACKGROUND_ROLLOUT.enabled=enabled;},backgroundRollout);
  expect((await page.evaluate(seedWantEditor,saved)).ok).toBe(true);await settled(page);
}
async function settled(page){
  await expect.poll(()=>page.evaluate(async()=>{
    // Recovery disposes the old runtime before asynchronously starting its
    // replacement. Observe that boundary; never drain a missing/stale runtime.
    const runtime=managedAccountSyncRuntime;
    if(!runtime)return 'starting';
    await runtime.controller.drain();
    const snapshot=await runtime.snapshot();
    return runtime===managedAccountSyncRuntime?snapshot.state:'restarting';
  })).toBe('saved');
}
async function addDialog(page,name=''){await page.locator('#wants-add-name').fill(name);await page.locator('#wants-add-name').press('Escape');await expect(page.locator('#wants-add-name-suggestions')).toBeHidden();if(name)await page.locator('.wants-add-form [type=submit]').click();else await page.evaluate(()=>openWantsAddEditor());await expect(page.locator('#combined-editor-modal')).toBeVisible();if(await page.locator('#combined-name-field').getAttribute('hidden')!==null){
  // Special trades use explicit order. Their priority radios are hidden.
  const special=await page.locator('.combined-priority-field').isHidden();
  const target=page.locator(special?'#combined-shiny':'#combined-priorities input:checked');
  await expect(target).toBeVisible();await expect(target).toBeFocused();
}else await expect(page.locator('#combined-name')).toBeFocused();if(await page.locator('#combined-name').getAttribute('aria-expanded')==='true')await page.locator('#combined-name').press('Escape');await expect(page.locator('#combined-name-suggestions')).toBeHidden();await expect(page.locator('#combined-editor-modal')).toBeVisible();}
async function edit(page,name){await page.locator(`#combined-list .wants-row[data-name=${JSON.stringify(name)}]`).first().locator('.wants-name').click();await expect(page.locator('#combined-editor-title')).toHaveText(await page.evaluate(()=>i18nCore.t('wantEditor.edit')));}
async function priority(page,value){await page.locator(`#combined-priorities input[value="${value}"]`).check();}
async function entities(page){return page.evaluate(()=>structuredClone(accountSyncCanonicalEntities));}
module.exports={seedWantEditor,install,settled,addDialog,edit,priority,entities};
