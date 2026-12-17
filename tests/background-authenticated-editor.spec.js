const{test,expect}=require('@playwright/test');const{install,priority,entities,settled,addDialog}=require('./helpers/want-editor-application.cjs');const path=require('node:path');const fs=require('node:fs');
const {backgroundTools,chooseBackup,backToList}=require('./helpers/background-tools.cjs');
test.use({serviceWorkers:'block'});
const base='http://127.0.0.1:9220',ns='demo-pogo-background-reference';
const{enable}=require('./helpers/background-authenticated.cjs');
async function add(page,bg){await page.locator('#wants-add-name').fill('Pikachu');await page.locator('#wants-add-name').press('Escape');await page.locator('.wants-add-form [type="submit"]').click();await priority(page,'L');await page.locator('#combined-preferences summary').click();await page.locator('#combined-background').selectOption(bg);await page.locator('#combined-save').click();await expect(page.locator('#combined-editor-modal')).toBeHidden();}
async function twoBackgrounds(page,request,artMode,records,bgA,bgB){
 await request.delete('http://127.0.0.1:9319/emulator/v1/projects/demo-pogo-background-reference/accounts');await request.delete(base+'/.json?ns='+ns+'-default-rtdb',{headers:{authorization:'Bearer owner'}});const created=await request.post('http://127.0.0.1:9319/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake',{headers:{authorization:'Bearer owner'},data:{localId:'want-editor-local-uid',email:'browser-background@example.test',password:'emulator-only-password',returnSecureToken:true}});const user=await created.json();expect(user.localId).toBe('want-editor-local-uid');const signed=await request.post('http://127.0.0.1:9319/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake',{data:{email:'browser-background@example.test',password:'emulator-only-password',returnSecureToken:true}});const login=await signed.json();expect(typeof login.idToken).toBe('string');const token=login.idToken;
 const admin=async(p,v)=>{const r=await request.put(base+'/'+p+'.json?ns='+ns+'-default-rtdb',{headers:{authorization:'Bearer owner','content-type':'application/json'},data:JSON.stringify(v)});expect(r.ok()).toBe(true);};await admin('users/LocalTrainer',{authUid:user.localId});await admin('authIndex/'+user.localId,{username:'LocalTrainer'});
 await page.route('**/__background_emulator/**',async route=>{const u=new URL(route.request().url());const response=await route.fetch({url:'http://127.0.0.1:9220/'+u.pathname.split('/__background_emulator/')[1]+u.search});await route.fulfill({response});});await page.route(/\/(?:025|25)\.png(?:\?.*)?$/,route=>route.fulfill({contentType:'image/png',body:fs.readFileSync(path.join(__dirname,'fixtures/art/pikachu-normal.png'))}));if(artMode==='synthetic')await page.route('**/assets/backgrounds/*.png',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><path fill="#bbcbd5" d="M0 0h64v64H0z"/><path fill="#8caca0" d="M0 0h32v32H0zM32 32h32v32H32z"/></svg>'}));await install(page);await enable(page,token,false,records);const plain=await entities(page);await add(page,bgA);await add(page,bgB);expect(await page.evaluate(()=>backgroundV2PrototypeAdapter.list(auth.currentUser.uid).length)).toBe(2);expect(await entities(page)).toEqual(plain);
 return {token,plain};
}

for(const reload of [false,true])test('unpublishing survives a normal edit after resuming background tools until the owner publishes again'+(reload?' across reloads':''),async({page,request})=>{
 const {token}=await twoBackgrounds(page,request,'synthetic',null,'moonlight','abbey');
 const copies=[];
 await page.exposeFunction('recordLocalCopy',value=>{copies.push(value);});
 const useClipboard=()=>page.evaluate(()=>{
   Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:value=>recordLocalCopy(value)}});
 });
 await useClipboard();
 // Reload the actual document. Restore only the synthetic normal-account
 // service. Background visibility, the snapshot and the public copy live in
 // the authenticated database emulator across both navigations.
 async function reloadOwner(){
   const saved=await page.evaluate(()=>structuredClone(__editorFixture.remote));
   await page.reload();
   await page.waitForFunction(()=>typeof window.__pogoEnsureFullApp==='function');
   await page.evaluate(()=>window.__pogoEnsureFullApp('want-editor-local'));
   await page.waitForFunction(()=>typeof ensureAccountSyncRuntime==='function'&&window.__pogoStartup?.firebaseStartupSettledAt!=null);
   const {seedWantEditor}=require('./helpers/want-editor-application.cjs');
   expect((await page.evaluate(seedWantEditor,saved)).ok).toBe(true);
   await settled(page);
   await enable(page,token,false,null,false);
   await page.evaluate(()=>{
     // Bind the owner read to the same local transport as publication.
     managedPublicShareRepository=publicShareRepositoryData.createPublicShareRepository(
       firebaseClientService.createFirebaseClient({database:db,ref,get,onValue}));
   });
   const review=await page.evaluate(()=>inspectOwnPublicShareAfterHydration());
   await expect(page.locator('#owner-share-notice')).toBeHidden();
   expect(await page.evaluate(()=>backgroundOwnerRuntime.repository.snapshot().entries.length)).toBe(2);
   return review;
 }
 const share=page.locator('.wants-list-toolbar button[onclick="openProductShare()"]');
 const link=page.locator('#share-link-action');
 const remote=()=>page.evaluate(async()=>(await __backgroundDb('GET','publicShares/'+cur)).value);
 await share.click();
 await link.click();
 await expect(link).toHaveText('Copy link');
 expect((await remote()).version).toBe(3);
 await page.locator('#product-share-modal .mact button').click();

 // Seed an account in maintenance. Everything after this uses the visible actions.
 await page.evaluate(()=>changeBackgroundMode('pause'));
 const recovery=page.locator('#background-recovery');
 await recovery.locator('summary').click();
 page.once('dialog',dialog=>dialog.accept());
 await recovery.getByRole('button',{name:'Unpublish shared list',exact:true}).click();
 await expect(page.locator('#toast')).toHaveText('Your list is no longer shared.');
 expect(await remote()).toBeNull();
 await recovery.getByRole('button',{name:'Resume background editing',exact:true}).click();
 await expect(recovery).toBeHidden();
 if(reload){
   expect(await reloadOwner()).toMatchObject({status:'unpublished',republishRequired:false});
   await useClipboard();
   expect(await remote()).toBeNull();
 }
 await addDialog(page,'Bulbasaur');
 await priority(page,'M');
 await page.locator('#combined-save').click();
 await expect(page.locator('#combined-editor-modal')).toBeHidden();
 await settled(page);
 const state=async()=>{
   const result=await page.evaluate(async()=>{
     const s=await managedAccountSyncRuntime.snapshot();
     return [s.state,s.lastProjectionError,!!currentPublicLinkConfirmation(),backgroundOwnerRuntime.repository.snapshot().entries.length];
   });
   return [...result,copies.length];
 };
 await expect.poll(state).toEqual(['saved','',false,2,1]);
 expect(await remote()).toBeNull();
 await share.click();
 await expect(link).toHaveText('Publish and copy link');
 await expect(page.locator('#share-public-url')).toBeHidden();
 await link.click();
 await expect(link).toHaveText('Copy link');
 await expect.poll(state).toEqual(['saved','',true,2,2]);
 const published=await remote();
 expect(published.version).toBe(3);
 expect(published.backgroundRevision).toBe(await page.evaluate(()=>'r'+backgroundOwnerRuntime.repository.snapshot().head));
 expect(JSON.stringify(published)).toContain('Bulbasaur');
 if(reload){
   expect(await reloadOwner()).toMatchObject({status:'valid_complete_projection',republishRequired:false});
   await share.click();
   await expect(link).toHaveText('Copy link');
   expect(copies).toHaveLength(2);
 }
 await page.evaluate(()=>{managedSubscriptions.unsubscribeByKey('session:background-owner');return stopAccountSyncRuntime();});
 await page.unrouteAll({behavior:'wait'});
});

for(const artMode of ['synthetic','reviewed'])test(artMode+' art: actual editor persists two authenticated backgrounds, reloads, edits, shares, transfers and removes without plain-entry writes',async({page,request},info)=>{
 const bgA=artMode==='reviewed'?'lc-pokelid-fukuoka':'moonlight',bgB=artMode==='reviewed'?'lc-pokelid-yamagata':'abbey',records=artMode==='reviewed'?JSON.parse(fs.readFileSync(path.join(__dirname,'../data/background-runtime-catalog.json'))).records.filter(r=>r.catalogId==='pokemon:25:standard:legacy:Pikachu'&&!r.shiny&&[bgA,bgB].includes(r.id)):null;if(records)expect(records).toHaveLength(2);
 const {token,plain}=await twoBackgrounds(page,request,artMode,records,bgA,bgB);
 const normalRemote=await page.evaluate(()=>structuredClone(__editorFixture.remote));await install(page,normalRemote);await enable(page,token,false,records);expect(await page.evaluate(()=>backgroundV2PrototypeAdapter.list(auth.currentUser.uid).map(r=>r.backgroundId).sort())).toEqual([bgA,bgB].sort());
 const row=page.locator('.wants-row[data-wants-section="SHINY"][data-name="Pikachu"]');
 await expect(row).toHaveCount(2);
 await row.last().locator('.wants-name').click();
 await expect(page.locator('.combined-priority-field')).toBeHidden();
 await page.locator('#combined-preferences summary').click();
 await page.locator('#combined-note').fill('Bring on Sunday');
 await page.locator('#combined-save').click();
 await expect(page.locator('#combined-editor-modal')).toBeHidden();
 expect(await page.evaluate(()=>backgroundV2PrototypeAdapter.list(auth.currentUser.uid).filter(e=>e.note==='Bring on Sunday'&&e.p==='L').length)).toBe(1);
 const transfer=await page.evaluate(()=>backgroundV2PrototypeAdapter.exportData());expect(JSON.parse(transfer).backgroundRequests).toHaveLength(2);await expect(page.evaluate(text=>backgroundV2PrototypeAdapter.importData(text),transfer)).rejects.toThrow(/duplicate/);
 expect(await page.evaluate(async()=>(await __backgroundDb('GET','backgroundStores/bgs_'+'f'.repeat(32)+'/visible')).value)).toBe(null);
 // Go through the visible My List command before also checking the direct
 // writer. Only the clipboard is synthetic here. Verify the public revision
 // and the resulting remote rows against the authenticated local emulator.
 const revision=await page.evaluate(()=>{
   window.__copiedBackgroundLinks=[];
   Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
     writeText:async text=>{__copiedBackgroundLinks.push(text);}
   }});
   return 'r'+backgroundOwnerRuntime.repository.snapshot().head;
 });
 await page.locator('.wants-list-toolbar button[onclick="openProductShare()"]').click();
 const copy=page.locator('#share-link-action');
 // Account sync has already confirmed the plain list during sign-in.
 const plainShare=await page.evaluate(async()=>{
   const prior=__editorFixture.remote.publicShares?.[cur]||(await __backgroundDb('GET','publicShares/'+cur)).value;
   return {version:prior?.version,background:prior?.backgroundRevision??null,verified:!!currentPublicLinkConfirmation()};
 });
 expect(plainShare).toEqual({version:2,background:null,verified:true});
 await expect(copy).toHaveText('Update and copy link');
 await copy.click();
 await expect(copy).toHaveText('Copy link');
 const publicCopy=()=>page.evaluate(async()=>({
   public:(await __backgroundDb('GET','publicShares/'+cur)).value,
   copies:[...__copiedBackgroundLinks],
   writes:__bgWriteCount,
   link:location.origin+location.pathname+'?view='+encodeURIComponent(cur)+'&list=wishlist'
 }));
 const firstCopy=await publicCopy();
 expect(firstCopy.public).toMatchObject({username:'LocalTrainer',version:3,backgroundRef:'bgs_'+'f'.repeat(32),backgroundRevision:revision});
 expect(firstCopy.copies).toEqual([firstCopy.link]);
 const anonymous=await request.get(base+'/backgroundStores/'+firstCopy.public.backgroundRef+'/snapshots/'+revision+'.json?ns='+ns+'-default-rtdb');
 expect(anonymous.status()).toBe(200);
 const requests=JSON.parse((await anonymous.json()).entriesJson);
 expect(requests.map(row=>row.backgroundId).sort()).toEqual([bgA,bgB].sort());
 expect(requests.map(row=>row.note).filter(Boolean)).toEqual(['Bring on Sunday']);
 expect(requests.every(row=>row.catalogId==='pokemon:25:standard:legacy:Pikachu')).toBe(true);
 await copy.click();
 await expect.poll(()=>publicCopy()).toEqual({...firstCopy,copies:[firstCopy.link,firstCopy.link]});
 await page.locator('#product-share-modal .mact button').click();
 const published=await page.evaluate(async()=>{const built=publicShareSnapshotForUser(cur,getLocal(),'explicit_share',true);if(!built.ok)throw Error('base-not-ready');await writeVerifiedLegacyPublicSnapshot(cur,built.snapshot,{explicitBackgrounds:true});const raw=(await __backgroundDb('GET','publicShares/'+cur)).value;return{version:raw.version,revision:raw.backgroundRevision};});expect(published.version).toBe(3);
 const shared=await page.evaluate(async()=>{const ref=await backgroundV2PrototypeAdapter.shareReference();return BackgroundEditorAdapter.readV3({snapshot:ref,readPublic:async p=>{const r=await fetch(location.origin+'/__background_emulator/'+p+'.json?ns=demo-pogo-background-reference-default-rtdb');if(!r.ok)throw Error('read-failed-status-'+r.status);return r.json();},validateEntries:__backgroundProtocol.validate});});expect(shared).toHaveLength(2);const loaded=await page.evaluate(async()=>{const result=await loadPublicShareData(cur);return{ok:result.ok,backgrounds:selectedTrainerData(cur).users[cur]?.publicDeclarations?.filter(r=>r.isBackgroundV2).length};});expect(loaded).toEqual({ok:true,backgrounds:2});expect(await page.evaluate(async()=>{const raw=(await __backgroundDb('GET','publicShares/'+cur)).value,result=await resolveBackgroundConsumerResult({ok:true,value:raw});return{ok:result.ok,count:result.value?.declarations?.filter(r=>r.backgroundId).length};})).toEqual({ok:true,count:2});expect(await page.evaluate(async()=>{const raw=(await __backgroundDb('GET','publicShares/'+cur)).value;await onPublicShareSnapshot(cur,{exists:()=>true,val:()=>raw});return selectedTrainerData(cur).users[cur].publicDeclarations.filter(r=>r.isBackgroundV2).length;})).toBe(2);const copied=await page.evaluate(async()=>{openProductShare('link');const original=copyText;let copies=0;copyText=async()=>{copies++;};try{await copyShareLink();const kind=publicLinkPublicationState(true).kind,before=window.__bgWriteCount||0;await copyShareLink();return{kind,copies,copyWrites:(window.__bgWriteCount||0)-before};}finally{copyText=original;closeModal('product-share-modal');}});expect(copied).toMatchObject({kind:'current',copies:2,copyWrites:0});const image=await page.evaluate(async()=>{const rows=productDeclarations().entries.filter(r=>r.name==='Pikachu'),calls=[],original=drawImageContain;drawImageContain=function(ctx,img,x,y,w,h,...rest){calls.push({url:img.src,w,h});return original(ctx,img,x,y,w,h,...rest)};try{const blob=await renderProductShareImage(rows,cur);return{rows:rows.map(r=>({bg:r.backgroundId||'',v2:!!r.isBackgroundV2})),calls,bytes:blob.size,data:await new Promise(resolve=>{const fr=new FileReader();fr.onload=()=>resolve(fr.result);fr.readAsDataURL(blob)})};}finally{drawImageContain=original}});expect(image.rows).toHaveLength(3);expect(image.rows.filter(r=>r.v2)).toHaveLength(2);expect(image.calls.filter(r=>r.url.includes('/assets/backgrounds/'))).toHaveLength(2);if(records)expect(image.calls.filter(r=>r.url.includes('/assets/backgrounds/')).map(r=>new URL(r.url).pathname.slice(1)).sort()).toEqual(records.map(r=>r.url).sort());expect(image.bytes).toBeGreaterThan(1000);fs.writeFileSync(test.info().outputPath()+'/trade-background-auth-export-'+artMode+'-'+info.project.name+'.png',Buffer.from(image.data.split(',')[1],'base64'));
 if(artMode==='reviewed'){const anonymous=await page.evaluate(async()=>{const raw=(await __backgroundDb('GET','publicShares/'+cur)).value,held=backgroundExportCatalog,original=get;try{backgroundExportCatalog={coverageComplete:false,records:[]};get=async p=>{if(typeof p==='string'&&/^backgroundStores\/[^/]+\/snapshots\//.test(p)){const response=await fetch(location.origin+'/__background_emulator/'+p+'.json?ns=demo-pogo-background-reference-default-rtdb');if(!response.ok)throw Error('anonymous-read-'+response.status);const value=await response.json();return{val:()=>value};}return original(p);};return(await resolveBackgroundPublicRows(raw)).length;}finally{backgroundExportCatalog=held;get=original;}});expect(anonymous).toBe(2);}
 await row.last().locator('.wants-name').click();
 await page.locator('#wants-remove').click();
 await page.locator('#confirm-want-remove').click();
 await expect(page.locator('#combined-editor-modal')).toBeHidden();
 expect(await page.evaluate(()=>backgroundV2PrototypeAdapter.list(auth.currentUser.uid).length)).toBe(1);
 expect(await entities(page)).toEqual(plain);
 await row.last().locator('.wants-name').click();
 await page.locator('#combined-preferences summary').click();
 await page.locator('#combined-background').selectOption(bgB);
 await page.locator('#combined-save').click();
 await expect(page.locator('#combined-editor-modal')).toBeHidden();
 expect(await page.evaluate(()=>backgroundV2PrototypeAdapter.list(auth.currentUser.uid)[0].backgroundId)).toBe(bgB);
 await row.last().locator('.wants-name').click();
 await page.locator('#wants-remove').click();
 await page.locator('#confirm-want-remove').click();
 await expect(page.locator('#combined-editor-modal')).toBeHidden();
 expect(await page.evaluate(()=>backgroundV2PrototypeAdapter.list(auth.currentUser.uid).length)).toBe(0);
 const tools=await backgroundTools(page);
 const submit=tools.getByRole('button',{name:'Add requests',exact:true});
 const count=()=>page.evaluate(()=>backgroundV2PrototypeAdapter.list(auth.currentUser.uid).length);
 await chooseBackup(page,tools,transfer);
 await expect(tools.getByRole('status')).toHaveText('Ready to add · 2');
 await expect(submit).toBeVisible();
 expect(await count()).toBe(0);
 await tools.getByRole('button',{name:'Cancel',exact:true}).click();
 await expect(submit).toHaveCount(0);
 expect(await count()).toBe(0);
 expect(await entities(page)).toEqual(plain);
 await chooseBackup(page,tools,transfer);
 await submit.click();
 await expect(tools.getByRole('status')).toHaveText('Background requests saved.');
 expect(await count()).toBe(2);
 expect(await entities(page)).toEqual(plain);
 await backToList(page);
 await page.setViewportSize({width:390,height:844});
 await expect(page.locator('#background-recovery')).toBeHidden();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:test.info().outputPath()+'/trade-background-recovery-'+artMode+'-'+info.project.name+'.png'});
 const reopened=await backgroundTools(page);
 const [download]=await Promise.all([
  page.waitForEvent('download'),
  reopened.getByRole('button',{name:'Export requests',exact:true}).click()
 ]);
 const restored=JSON.parse(fs.readFileSync(await download.path(),'utf8')).backgroundRequests;
 expect(restored).toHaveLength(2);
 expect(restored).toEqual(JSON.parse(transfer).backgroundRequests);
 await backToList(page);
 await page.evaluate(()=>changeBackgroundMode('pause'));await expect.poll(()=>page.evaluate(()=>backgroundOwnerRuntime.paused)).toBe(true);await page.evaluate(()=>changeBackgroundMode('resume'));await expect.poll(()=>page.evaluate(()=>backgroundOwnerRuntime.paused)).toBe(false);expect(await page.evaluate(()=>backgroundV2PrototypeAdapter.list(auth.currentUser.uid).length)).toBe(2);
 await page.evaluate(()=>changeBackgroundMode('unpublish'));
 await expect.poll(()=>page.evaluate(async()=>(await __backgroundDb('GET','backgroundStores/bgs_'+'f'.repeat(32)+'/visible')).value)).toBe(false);
 expect(await page.evaluate(()=>backgroundV2PrototypeAdapter.list(auth.currentUser.uid).length)).toBe(2);
 await expect.poll(()=>page.evaluate(()=>!!backgroundOwnerRuntime.busy)).toBe(false);
 expect(await entities(page)).toEqual(plain);
 await page.evaluate(async()=>{
  const read=get;
  get=async p=>{
   if(typeof p==='string'&&p.startsWith('backgroundStores/')&&p.endsWith('/head'))throw Error('synthetic-offline');
   return read(p);
  };
  const draft=backgroundOwnerRuntime.repository.snapshot().entries.map(r=>({...r,priority:'M'}));
  try{await backgroundOwnerRuntime.repository.replace(draft);}catch{}finally{get=read;}
  renderMyList();
 });
 const recovery=page.locator('#background-recovery');
 const useCloud=recovery.getByRole('button',{name:'Use cloud requests',exact:true});
 const snapshot=()=>page.evaluate(()=>backgroundOwnerRuntime.repository.snapshot());
 await expect(useCloud).toBeVisible();
 const draft=(await snapshot()).pending;
 expect(draft.entries).toEqual(restored.map(r=>({...r,priority:'M'})));
 await useCloud.click();
 const keep=recovery.getByRole('button',{name:'Keep draft',exact:true});
 await expect(keep).toBeFocused();
 expect((await snapshot()).pending).toEqual(draft);
 await keep.click();
 await expect(useCloud).toBeFocused();
 expect((await snapshot()).pending).toEqual(draft);
 await useCloud.click();
 await recovery.getByRole('button',{name:'Discard draft',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>!!backgroundOwnerRuntime.repository.snapshot().pending)).toBe(false);
 await expect(recovery).toBeHidden();
 expect((await snapshot()).entries).toEqual(restored);
 expect(await entities(page)).toEqual(plain);
 const finalNormal=await page.evaluate(()=>structuredClone(__editorFixture.remote));
 await page.evaluate(()=>{managedSubscriptions.unsubscribeByKey('session:background-owner');return stopAccountSyncRuntime();});
 await install(page,finalNormal);
 await enable(page,token,true,records);
 expect(await page.evaluate(()=>backgroundV2PrototypeAdapter.list(auth.currentUser.uid).length)).toBe(2);
 expect((await snapshot()).entries).toEqual(restored);
 expect(await page.evaluate(()=>backgroundOwnerRuntime.remoteUnavailable)).toBe(true);
 expect(await entities(page)).toEqual(plain);
 await page.evaluate(()=>{managedSubscriptions.unsubscribeByKey('session:background-owner');return stopAccountSyncRuntime();});
 await page.unrouteAll({behavior:'wait'});
});

test('synthetic eligibility only: exact intrinsic IDs persist without changing generic wants or optional gender',async({page,request})=>{
 await request.delete('http://127.0.0.1:9319/emulator/v1/projects/demo-pogo-background-reference/accounts');await request.delete(base+'/.json?ns='+ns+'-default-rtdb',{headers:{authorization:'Bearer owner'}});
 // The normal fixture UID is a local synthetic identity, so create the emulator auth identity with that exact UID.
 await request.post('http://127.0.0.1:9319/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake',{headers:{authorization:'Bearer owner'},data:{localId:'want-editor-local-uid',email:'intrinsic@example.test',password:'emulator-only-password',returnSecureToken:true}});
 const signed=await request.post('http://127.0.0.1:9319/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake',{data:{email:'intrinsic@example.test',password:'emulator-only-password',returnSecureToken:true}}),login=await signed.json();
 for(const [p,v]of [['users/LocalTrainer',{authUid:'want-editor-local-uid'}],['authIndex/want-editor-local-uid',{username:'LocalTrainer'}]])expect((await request.put(base+'/'+p+'.json?ns='+ns+'-default-rtdb',{headers:{authorization:'Bearer owner'},data:v})).ok()).toBe(true);
 await page.route('**/__background_emulator/**',async route=>{const u=new URL(route.request().url());await route.fulfill({response:await route.fetch({url:base+'/'+u.pathname.split('/__background_emulator/')[1]+u.search})});});
 const template=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/background-runtime-catalog.json'))).records[0];
 const ids=['pokemon:916:standard:legacy:Oinkologne','pokemon:916:standard:background:female','pokemon:670:standard:background:red-flower','pokemon:671:standard:background:red-flower'];const records=[...ids.map(catalogId=>({...template,catalogId,category:'wishlist',shiny:false})),{...template,catalogId:ids[1],category:'wishlist',shiny:true}];
 await install(page);await enable(page,login.idToken,false,records);const plain=await entities(page);
 const addExact=async(value)=>{await page.locator('#wants-add-name').fill('Oinkologne');await page.locator('#wants-add-name').press('Escape');await page.locator('.wants-add-form [type="submit"]').click();await priority(page,'H');await page.locator('#combined-preferences summary').click();await page.locator('#combined-background').selectOption(value);expect(await page.locator('#combined-gender').inputValue()).toBe('');await page.locator('#combined-save').click();await expect(page.locator('#combined-editor-modal')).toBeHidden();};
 await addExact(template.id);await addExact(template.id+'|'+ids[1]);
 await page.evaluate(async({ids,bg})=>{for(const catalogId of ids.slice(2))await backgroundV2PrototypeAdapter.save(auth.currentUser.uid,{catalogId,backgroundId:bg,p:'L',note:'preserved',gender:''},{expectedKey:'',expectedRevision:0});await backgroundV2PrototypeAdapter.save(auth.currentUser.uid,{catalogId:ids[1],backgroundId:bg,p:'M',note:'shiny preserved',gender:'',shiny:true},{expectedKey:'',expectedRevision:0});renderMyList();},{ids,bg:template.id});
 const transfer=await page.evaluate(()=>backgroundV2PrototypeAdapter.exportData());expect(JSON.parse(transfer).backgroundRequests.map(r=>r.catalogId).sort()).toEqual([...ids,ids[1]].sort());expect(JSON.parse(transfer).backgroundRequests.filter(r=>r.shiny).map(r=>[r.catalogId,r.gender,r.note])).toEqual([[ids[1],'','shiny preserved']]);expect(JSON.parse(transfer).backgroundRequests.every(r=>r.gender==='')).toBe(true);expect(await entities(page)).toEqual(plain);
 const proof=await page.evaluate(()=>{const female=accountSyncCatalogEntryForId('pokemon:916:standard:background:female');return{female:entrySpriteUrl({...female,shiny:false}),shinyFemale:entrySpriteUrl({...female,shiny:true}),fallback:exportSpriteFallbackUrls({...female,shiny:false,gender:''}),plain:accountSyncCatalogEntryForId('pokemon:916:standard:legacy:Oinkologne').name};});expect(proof.female).toContain('female');expect(proof.shinyFemale).toContain('shiny');expect(proof.shinyFemale).toContain('female');expect(proof.shinyFemale).not.toBe(proof.female);expect(proof.fallback.every(url=>/female/.test(url))).toBe(true);expect(proof.plain).toBe('Oinkologne');
 const normal=await page.evaluate(()=>structuredClone(__editorFixture.remote));await install(page,normal);await enable(page,login.idToken,false,records);expect(await page.evaluate(()=>backgroundV2PrototypeAdapter.list(auth.currentUser.uid).map(r=>[r.name,r.gender]))).toEqual(expect.arrayContaining([['Oinkologne (Female Form)',''],['Oinkologne',''],['Floette (Red Flower)',''],['Florges (Red Flower)','']]));
 expect(await page.evaluate(async()=>{const built=publicShareSnapshotForUser(cur,getLocal(),'explicit_share',true);await writeVerifiedLegacyPublicSnapshot(cur,built.snapshot,{explicitBackgrounds:true});const raw=(await __backgroundDb('GET','publicShares/'+cur)).value;return(await resolveBackgroundPublicRows(raw)).map(r=>[r.catalogId,r.gender]);})).toEqual(expect.arrayContaining(ids.map(id=>[id,''])));
 expect(await entities(page)).toEqual(plain);await page.evaluate(()=>{managedSubscriptions.unsubscribeByKey('session:background-owner');return stopAccountSyncRuntime();});await page.unrouteAll({behavior:'wait'});
});

test('background choice saves through the existing editor without an enable or separate-list step',async({page,request})=>{
 await request.delete('http://127.0.0.1:9319/emulator/v1/projects/demo-pogo-background-reference/accounts');await request.delete(base+'/.json?ns='+ns+'-default-rtdb',{headers:{authorization:'Bearer owner'}});
 await request.post('http://127.0.0.1:9319/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake',{headers:{authorization:'Bearer owner'},data:{localId:'want-editor-local-uid',email:'lazy-background@example.test',password:'emulator-only-password',returnSecureToken:true}});
 const response=await request.post('http://127.0.0.1:9319/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake',{data:{email:'lazy-background@example.test',password:'emulator-only-password',returnSecureToken:true}}),login=await response.json();
 for(const [p,v]of [['users/LocalTrainer',{authUid:'want-editor-local-uid'}],['authIndex/want-editor-local-uid',{username:'LocalTrainer'}]])expect((await request.put(base+'/'+p+'.json?ns='+ns+'-default-rtdb',{headers:{authorization:'Bearer owner'},data:v})).ok()).toBe(true);
 await page.route('**/__background_emulator/**',async route=>{const u=new URL(route.request().url());await route.fulfill({response:await route.fetch({url:base+'/'+u.pathname.split('/__background_emulator/')[1]+u.search})});});
 await install(page);await enable(page,login.idToken,false,null,false);const before=await entities(page);expect(await page.evaluate(()=>backgroundOwnerRuntime)).toBe(null);await expect(page.getByRole('button',{name:'Enable background requests',exact:true})).toHaveCount(0);await expect(page.locator('#background-recovery')).toBeHidden();
 await page.evaluate(()=>{crypto.getRandomValues=array=>{array.fill(255);return array;};});await add(page,'moonlight');expect(await page.evaluate(()=>backgroundV2PrototypeAdapter.list(auth.currentUser.uid).length)).toBe(1);expect(await entities(page)).toEqual(before);await expect(page.locator('#background-recovery')).toBeHidden();await page.evaluate(()=>{managedSubscriptions.unsubscribeByKey('session:background-owner');return stopAccountSyncRuntime();});await page.unrouteAll({behavior:'wait'});
});

test('editing one plain request assigns and removes a background in place, preserving preferences without duplicates',async({page,request})=>{
 await request.delete('http://127.0.0.1:9319/emulator/v1/projects/demo-pogo-background-reference/accounts');await request.delete(base+'/.json?ns='+ns+'-default-rtdb',{headers:{authorization:'Bearer owner'}});
 await request.post('http://127.0.0.1:9319/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake',{headers:{authorization:'Bearer owner'},data:{localId:'want-editor-local-uid',email:'unified-edit@example.test',password:'emulator-only-password',returnSecureToken:true}});const signed=await request.post('http://127.0.0.1:9319/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake',{data:{email:'unified-edit@example.test',password:'emulator-only-password',returnSecureToken:true}}),login=await signed.json();
 for(const [p,v]of [['users/LocalTrainer',{authUid:'want-editor-local-uid'}],['authIndex/want-editor-local-uid',{username:'LocalTrainer'}]])expect((await request.put(base+'/'+p+'.json?ns='+ns+'-default-rtdb',{headers:{authorization:'Bearer owner'},data:v})).ok()).toBe(true);
 await page.route('**/__background_emulator/**',async route=>{const u=new URL(route.request().url());await route.fulfill({response:await route.fetch({url:base+'/'+u.pathname.split('/__background_emulator/')[1]+u.search})});});await install(page);await enable(page,login.idToken);await page.evaluate(async()=>{const entry=accountSyncCanonicalEntities.find(e=>!e.deleted&&e.entityType==='tradeEntry'&&e.identity.catalogId.includes('Pikachu'));const c=managedAccountSyncRuntime.controller;const out=await c.patchEntity({entityType:'tradeEntry',entityId:entry.entityId,patch:{note:'Keep every note',quantity:3,sortOrder:7,mirror:true,lucky:true}});if(!out.ok)throw Error('fixture-patch');await c.drain();renderMyList();});
 const row=page.locator('.wants-row').filter({has:page.locator('.myrow-name',{hasText:'Pikachu'})});await expect(row).toHaveCount(1);await row.locator('.wants-name').click();await page.locator('#combined-preferences summary').click();await page.locator('#combined-background').selectOption('moonlight');await page.locator('#combined-save').click();await expect(page.locator('#combined-editor-modal')).toBeHidden();await expect(row).toHaveCount(1);
 const bg=await page.evaluate(()=>backgroundV2PrototypeAdapter.list(auth.currentUser.uid)[0]);expect(bg).toMatchObject({note:'Keep every note',quantity:3,sortOrder:7,mirror:true,lucky:true,backgroundId:'moonlight',p:'H'});expect(await page.evaluate(()=>localStorage.getItem('background-transition-v1:'+auth.currentUser.uid))).toBe(null);
 await row.locator('.wants-name').click();await page.locator('#combined-preferences summary').click();await page.locator('#combined-background').selectOption('');await priority(page,'L');await page.locator('#combined-mod').fill('Edited exact variant');await page.locator('#combined-save').click();await expect(page.locator('#combined-editor-modal')).toBeHidden();await expect(row).toHaveCount(1);expect(await page.evaluate(()=>backgroundV2PrototypeAdapter.list(auth.currentUser.uid))).toEqual([]);const source=await page.evaluate(()=>accountSyncCanonicalEntities.find(e=>!e.deleted&&e.entityType==='tradeEntry'&&e.identity.catalogId.includes('Pikachu')));expect(source.values).toMatchObject({note:'Keep every note',quantity:3,sortOrder:7,mirror:true,lucky:true,priority:'L',variant:'Edited exact variant',backgroundId:''});
 await row.locator('.wants-name').click();await page.locator('#combined-preferences summary').click();await page.locator('#combined-background').selectOption('moonlight');await page.evaluate(async()=>{const e=accountSyncCanonicalEntities.find(e=>!e.deleted&&e.entityType==='tradeEntry'&&e.identity.catalogId.includes('Pikachu'));const c=managedAccountSyncRuntime.controller;await c.patchEntity({entityType:'tradeEntry',entityId:e.entityId,patch:{note:'Changed on another device'}});await c.drain();});await page.locator('#combined-save').click();await expect(page.locator('#combined-editor-modal')).toBeVisible();expect(await page.evaluate(()=>backgroundV2PrototypeAdapter.list(auth.currentUser.uid))).toEqual([]);expect(await page.evaluate(()=>accountSyncCanonicalEntities.find(e=>!e.deleted&&e.entityType==='tradeEntry'&&e.identity.catalogId.includes('Pikachu')).values.note)).toBe('Changed on another device');await page.locator('#combined-close').click();
 await page.evaluate(()=>{managedSubscriptions.unsubscribeByKey('session:background-owner');return stopAccountSyncRuntime();});await page.unrouteAll({behavior:'wait'});
});
