const {expect}=require('@playwright/test');

// The built app permits same-origin requests and the named production
// providers. Relay only this fixture's loopback namespace in the test runner.
// Keep CSP intact, including for the independent signed-out browser.
async function mountDemoDatabase(page,emulator){
  if(!/^http:\/\/(127\.0\.0\.1|localhost):[0-9]+$/.test(emulator))throw new Error('Local emulator required');
  await page.route('**/__normal_database/**',async route=>{
    const url=new URL(route.request().url());
    if(!['127.0.0.1','localhost'].includes(url.hostname)||url.searchParams.get('ns')!=='demo-trade-investigation-default-rtdb')return route.abort();
    const path=url.pathname.slice('/__normal_database'.length);
    const response=await route.fetch({url:emulator+path+url.search,maxRedirects:0});
    await route.fulfill({response});
  });
}

// Only the Firebase transport/auth boundary is simulated. Admission, migration,
// IndexedDB, repository transactions, product actions and publication are real.
async function install(page,state=null,{profileOnly=false,emulator=''}={}){
  // Keep real SDK imports, but do not send local-fixture attestations, Auth
  // traffic, Functions/Run calls or analytics to production during startup.
  // Context-level routes also cover reopened pages; PWA caching is tested in
  // its separate service-worker-enabled file.
  await page.context().route(url=>/(?:^|\.)(?:firebaseio\.com|firebasedatabase\.app|firebaseapp\.com|googleapis\.com|cloudfunctions\.net|run\.app|cloudflareinsights\.com)$/.test(url.hostname)||url.pathname.includes('/recaptcha/'),route=>route.abort());
  if(emulator)await mountDemoDatabase(page,emulator);
  await page.goto('./?normal-sync-qualification');
  await page.waitForFunction(()=>typeof window.__pogoEnsureFullApp==='function');
  await page.evaluate(()=>window.__pogoEnsureFullApp('normal-sync-qualification'));
  await page.waitForFunction(()=>typeof ensureAccountSyncRuntime==='function'&&window.__pogoStartup?.firebaseStartupSettledAt!=null);
  return page.evaluate(async ({saved,profileOnly,emulator})=>{
    managedSubscriptions.unsubscribeAll?.();managedListenerLifecycle.deactivateSession('normal-sync-fixture');managedOwnedDataCoordinator?.reset();
    await stopAccountSyncRuntime();
    const uid='normal-product-uid',username='NormalProduct';
    const original={lf:[],ft:[{name:'Eevee',no:133,shiny:false,qty:1}]};
    const remote=saved||{authIndex:{[uid]:{username}},users:{[username]:{authUid:uid,specialTradeBoard:original}},wishlist:{[username]:{Pikachu:'H'}},dynamax:{[username]:{}},gmax:{[username]:{}},costumes:{[username]:{}}};
    const listeners=new Set(),writes=[],reads=[];
    const clone=value=>value==null?null:structuredClone(value);
    const read=path=>path.split('/').reduce((value,key)=>value?.[key],remote)??null;
    const snapshot=path=>({val:()=>clone(read(path)),exists:()=>read(path)!=null});
    const put=(path,value)=>{const parts=path.split('/'),last=parts.pop();let parent=remote;for(const part of parts)parent=parent[part]??={};parent[last]=clone(value);};
    ref=(_db,path)=>path;get=async path=>{reads.push(path);return snapshot(path);};serverTimestamp=()=>Date.now();
    onValue=(path,onData)=>{const item={path,onData};listeners.add(item);queueMicrotask(()=>onData(snapshot(path)));return()=>listeners.delete(item);};
    const notify=changed=>{for(const {path,onData} of listeners)if(path===changed||changed.startsWith(path+'/')||path.startsWith(changed+'/'))onData(snapshot(path));};
    runTransaction=async(path,fn,options)=>{
      if(!path.startsWith(`accountSync/${uid}/`)&&!path.startsWith(`authIndex/${uid}/accountSyncRecoveryReviews/`)&&path!==`users/${username}/canonicalListActivity`)throw new Error(`Unexpected transaction: ${path}`);
      if(options?.applyLocally!==false)throw new Error('Unverified local transaction');
      const next=fn(clone(read(path)));if(next===undefined)return{committed:false,snapshot:snapshot(path)};
      writes.push(path);put(path,next);notify(path);return{committed:true,snapshot:snapshot(path)};
    };
    set=async(path,value)=>{if(window.__normal?.failPublication&&path===`publicShares/${username}`)throw Object.assign(new Error('simulated disconnect'),{code:'db/public-share-timeout'});if(path!==`publicShares/${username}`&&path!==`users/${username}/canonicalListActivity`)throw new Error(`Legacy or identity write: ${path}`);writes.push(path);put(path,value);};
    update=async()=>{throw new Error('Unexpected legacy update');};
    if(emulator){
      if(!/^http:\/\/(127\.0\.0\.1|localhost):[0-9]+$/.test(emulator))throw new Error('Local emulator required');
      const ns='demo-trade-investigation-default-rtdb',seconds=Math.floor(Date.now()/1000);
      const encode=value=>btoa(JSON.stringify(value)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
      const token=encode({alg:'none',typ:'JWT'})+'.'+encode({sub:uid,user_id:uid,aud:'demo-trade-investigation',iss:'https://securetoken.google.com/demo-trade-investigation',iat:seconds,exp:seconds+3600,email:'safe@example.test',firebase:{sign_in_provider:'password'}})+'.';
      const endpoint=(path,authenticated=true)=>`/__normal_database/${path?path+'.json':'.json'}?ns=${ns}${authenticated?'&auth='+token:''}`;
      const seed=saved?{ok:true}:await fetch(endpoint('',false),{method:'PUT',headers:{authorization:'Bearer owner','content-type':'application/json'},body:JSON.stringify(remote)});if(!seed.ok)throw new Error('Emulator fixture seed failed');
      const readServer=async path=>{const response=await fetch(endpoint(path),{headers:{'X-Firebase-ETag':'true'}});if(!response.ok)throw new Error('Emulator read failed: '+response.status);return{value:await response.json(),etag:response.headers.get('etag')};};
      get=async path=>{reads.push(path);const {value}=await readServer(path);return{exists:()=>value!=null,val:()=>clone(value)};};
      serverTimestamp=()=>({'.sv':'timestamp'});
      runTransaction=async(path,fn,options)=>{
        if(options?.applyLocally!==false)throw new Error('Unverified local transaction');
        const current=await readServer(path),next=fn(clone(current.value));if(next===undefined)return{committed:false,snapshot:{val:()=>current.value}};
        const response=await fetch(endpoint(path),{method:'PUT',headers:{'content-type':'application/json','if-match':current.etag},body:JSON.stringify(next)});if(!response.ok)throw new Error('Emulator transaction rejected: '+response.status);
        const value=await response.json();put(path,value);writes.push(path);notify(path);return{committed:true,snapshot:snapshot(path)};
      };
      set=async(path,value)=>{
        if(window.__normal?.failPublication&&path===`publicShares/${username}`)throw Object.assign(new Error('simulated disconnect'),{code:'db/public-share-timeout'});
        const response=await fetch(endpoint(path),{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(value)});if(!response.ok)throw new Error('Emulator write rejected: '+response.status);
        put(path,await response.json());writes.push(path);
      };
      update=async(path,fields)=>{
        const response=await fetch(endpoint(path),{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify(fields)});if(!response.ok)throw new Error('Emulator profile update rejected: '+response.status);
        for(const [field,value]of Object.entries(await response.json()))put(path+'/'+field,value);writes.push(path);notify(path);
      };
    }
    auth={currentUser:{uid}};cur=username;currentAuthUid=uid;_authStateKnown=true;firebaseDataProtectionReady=true;db={};fbOn=true;activeCanonicalIdentity=null;
    activateOwnedSession(uid,username);
    if(!saved){allData=normalizeData(clone(remote));saveLocal(allData);}
    for(const surface of (profileOnly?['profile']:publicSharePublicationDomain.REQUIRED_SOURCE_SURFACES))managedPublicSharePublication.markLoaded(activePublicShareHydrationToken,surface);
    _pathLoadState={wishlist:'loaded',dynamax:'loaded',gmax:'loaded',costumes:'loaded',have:'loaded'};
    document.getElementById('login-pg').style.display='none';document.getElementById('app').style.display='flex';
    for(const id of ['my-un','top-un','account-menu-name','settings-account-name'])document.getElementById(id).textContent=username;
    refreshOwnedAvatarChrome();switchTab('mylist',{render:false});
    const canary=await accountSyncCanaryMember(),started=await ensureAccountSyncRuntime();renderMyList();setSyncStatus('online');
    window.__normal={remote,writes,reads,original};
    return{canary,started,state:await managedAccountSyncRuntime.snapshot(),authority:(await accountSyncMutationAuthority()).mode};
  },{saved:state,profileOnly,emulator});
}
async function settled(page){
  await expect.poll(()=>page.evaluate(async()=>{await managedAccountSyncRuntime.controller.drain();return(await managedAccountSyncRuntime.snapshot()).state;})).toBe('saved');
}

module.exports={install,settled,mountDemoDatabase};
