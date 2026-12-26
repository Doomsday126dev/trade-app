'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {db,ok,oauth,authCall}=require('./google-admission-fixture.cjs');
const {build,site,launch,shot,identity,choose,chooser,createIdentity,close}=require('./google-browser-helpers.cjs');
const {artifact}=require('./google-admission-transport.cjs');

async function seed(trainer,key){
  const email=trainer.toLowerCase()+'@pogotrades.nyc';
  const current=await authCall('signUp',{email,password:'314159'});
  if(key)assert.equal((await oauth(key,current)).uid,current.uid);
  await ok(db('fixture','','PUT',{
    users:{[trainer]:{authUid:current.uid,isAdmin:false,isOwner:false,authEmail:email,pin:'test-verifier',pinHashed:true,authVersion:1}},
    loginDirectory:{[trainer]:{authReady:true,authVersion:1}},
    authIndex:{[current.uid]:{username:trainer,isAdmin:false,isOwner:false}},
    wishlist:{[trainer]:{Bulbasaur:'L',Eevee:'H'}},offers:{[trainer]:{first:{from:'Star'}}},
    publicShares:{[trainer]:{version:2,username:trainer}}
  }));
  return current.uid;
}
async function signIn(page,trainer,uid){
  await page.click('#login-user');
  await page.waitForFunction(()=>window.__pogoBootComplete&&managedLoginDirectory.snapshot().status==='loaded');
  await page.fill('#login-user',trainer);
  await page.fill('#login-pin','314159');
  await page.click('#login-btn');
  await identity(page,trainer,uid);
  await page.locator('#combined-list').getByText('Eevee',{exact:true}).first().waitFor();
}
async function assertReport(page,uid,linked){
  await page.waitForFunction(value=>googleLinkReport?.pending===false&&googleLinkReport.linked===value,linked,{timeout:6000});
  const entry=await ok(db('fixture','authIndex/'+uid+'/googleLink'));
  assert.equal(entry?.linked,linked);
  assert.ok(Number.isSafeInteger(entry.checkedAt));
  assert.deepEqual(Object.keys(entry).sort(),['checkedAt','linked']);
}
async function settings(page){
  const action='[data-provider="google"] [data-provider-action]';
  await page.click('#account-trigger');
  await page.click('#account-google-action');
  await page.click(action);
  await page.locator('[data-provider-action="continue"]').waitFor();
  return action;
}
for(const engine of ['chromium','webkit']){
  for(const remove of [false,true])test('a second tab can finish first sync while the signed-in tab is reading its lists · '+engine+(remove?' · with removal':''),async()=>{
    const trainer=(remove?'Remove':'Parallel')+engine,uid=await seed(trainer);
    const browser=await launch(engine);
    try{
      const user=await site(browser,engine==='webkit'?390:1440,'dark'),slow=user.page;
      await slow.click('#login-user');
      await slow.waitForFunction(()=>window.__pogoBootComplete&&managedLoginDirectory.snapshot().status==='loaded');
      // Pause only after the real SDK has read the original lists. Both tabs
      // keep the same browser storage, Auth session and live database listener.
      await slow.evaluate(()=>{
        const read=accountSyncReadLegacySources;
        accountSyncReadLegacySources=async input=>{
          const sources=await read(input);
          await new Promise(resolve=>{window.resumeFirstSync=resolve;});
          return sources;
        };
      });
      await slow.fill('#login-user',trainer);
      await slow.fill('#login-pin','314159');
      await slow.click('#login-btn');
      await slow.waitForFunction(()=>!!window.resumeFirstSync);
      const fast=await user.context.newPage();
      await fast.goto(slow.url());
      await identity(fast,trainer,uid);
      await fast.waitForFunction(()=>accountSyncUiState?.state==='saved'&&managedAccountSyncRuntime?.projectionReady);
      await slow.waitForFunction(()=>managedAccountSyncRuntime.controller.activeEntities('tradeEntry').length===2);
      if(remove){
        const entry=fast.locator('#combined-list .wants-row[data-name="Eevee"] .wants-name');
        await entry.click();
        await fast.locator('#wants-remove').click();
        await fast.locator('#confirm-want-remove').click();
        await entry.waitFor({state:'hidden'});
        await fast.waitForFunction(()=>accountSyncUiState?.state==='saved');
        await slow.waitForFunction(()=>managedAccountSyncRuntime.controller.activeEntities('tradeEntry').length===1);
      }
      const before=await ok(db('fixture','accountSync/'+uid));
      assert.equal(Object.keys(before.tradeEntries).length,2);
      assert.equal(Object.values(before.tradeEntries).filter(row=>row.deleted).length,remove?1:0);
      assert.equal(Object.keys(before.migrations).length,1);
      await slow.evaluate(()=>window.resumeFirstSync());
      await slow.waitForFunction(()=>managedAccountSyncRuntime.projectionReady||accountSyncUiState?.state==='sync-error');
      for(const page of [slow,fast]){
        assert.equal(await page.evaluate(()=>managedAccountSyncRuntime.projectionReady),true);
        await identity(page,trainer,uid);
        await page.waitForFunction(()=>accountSyncUiState?.state==='saved');
        const state=await page.evaluate(()=>managedAccountSyncRuntime.snapshot());
        assert.equal(state.pendingCount+state.blockedCount+state.conflictCount,0);
        assert.equal(state.lastError,'');
        for(const name of ['Bulbasaur','Eevee']){
          const entry=page.locator('#combined-list').getByText(name,{exact:true});
          const deleted=remove&&name==='Eevee';
          await entry.first().waitFor({state:deleted?'hidden':'visible'});
          assert.equal(await entry.count(),deleted?0:1);
        }
      }
      const after=await ok(db('fixture','accountSync/'+uid));
      assert.deepEqual(after.tradeEntries,before.tradeEntries);
      assert.deepEqual(after.migrations,before.migrations);
      // Private saves can finish before the public list is confirmed. Verify
      // the user-visible status on both tabs and the actual shared wants.
      async function checkSharedList(priority){
        for(const page of [fast,slow]){
          await page.waitForFunction(()=>accountSyncUiState?.state==='saved'&&!accountSyncUiState.lastProjectionError&&
            document.getElementById('sync-pill')?.classList.contains('online'));
        }
        const share=await ok(db('fixture','publicShares/'+trainer));
        const expected=[['Bulbasaur',priority]];
        if(!remove)expected.push(['Eevee','H']);
        assert.deepEqual(share.declarations.map(row=>[row.name,row.p]).sort(),expected);
        assert(share.declarations.every(row=>row.intent==='lf'));
      }
      await checkSharedList('L');
      // The formerly stalled tab must also be able to send the next edit.
      await slow.locator('#combined-list .wants-row[data-name="Bulbasaur"] .wants-name').click();
      await require('../helpers/current-want-controls.cjs').priority(slow,'M');
      await slow.locator('#combined-save').click();
      for(const page of [slow,fast]){
        await page.locator('#combined-list .wants-row[data-name="Bulbasaur"][data-priority="M"]').waitFor();
        await page.waitForFunction(()=>accountSyncUiState?.state==='saved');
      }
      const edited=await ok(db('fixture','accountSync/'+uid));
      assert.equal(Object.keys(edited.tradeEntries).length,2);
      assert.equal(Object.values(edited.tradeEntries).filter(row=>!row.deleted&&row.values.priority==='M').length,1);
      assert.equal(Object.values(edited.tradeEntries).filter(row=>row.deleted).length,remove?1:0);
      assert.deepEqual(edited.migrations,before.migrations);
      await checkSharedList('M');
      // Capture every painted list, including the brief interval between
      // the old per-list reads and the account listener becoming ready.
      await fast.addInitScript(()=>{
        window.reloadLists=[];
        new MutationObserver(()=>{
          const rows=document.querySelectorAll('#combined-list .wants-row');
          if(!rows.length)return;
          const names=Array.from(rows,row=>row.dataset.name+':'+row.dataset.priority).sort().join(',');
          if(names!==reloadLists.at(-1))reloadLists.push(names);
        }).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-name','data-priority']});
      });
      await fast.reload();
      await identity(fast,trainer,uid);
      await fast.locator('#combined-list .wants-row[data-name="Bulbasaur"][data-priority="M"]').waitFor();
      assert.equal(await fast.locator('#combined-list .wants-row[data-name="Eevee"]').count(),remove?0:1);
      await checkSharedList('M');
      await fast.waitForFunction(()=>!initialListLoad&&accountSyncProjectionReady());
      assert.deepEqual(await fast.evaluate(()=>window.reloadLists),[remove?'Bulbasaur:M':'Bulbasaur:M,Eevee:H']);
      await close(user);
    }finally{await browser.close();}
  });
  test('no sign-up or implicit trainer for an unlinked Google account · '+engine,async()=>{
    const name='Drift'+engine,key='isle'+engine;
    const uid=await seed(name),guest=await oauth(key);
    const browser=await launch(engine);
    try{
      const guestSite=await site(browser,320,'dark');
      const {page}=guestSite;
      await shot(page,engine+'-existing');
      await page.click('#login-request-trigger');
      await page.locator('#req-form-card').waitFor();
      assert.equal(await page.locator('#request-heading').innerText(),'Requests paused');
      for(const field of ['#req-username','#req-note','#request-send','#request-google','#request-refresh','#request-withdraw'])
        assert.ok(await page.locator(field).isHidden(),field);
      await shot(page,engine+'-pause');
      await page.click('#request-leave');
      await choose(page,key);
      await page.locator('#login-err:not(:empty)').waitFor();
      assert.match(await page.innerText('#login-err'),/PIN/);
      assert.ok(await page.evaluate(()=>!auth.currentUser&&!cur&&!GOOGLE_REVIEW_ENABLED&&__foundationReads===1));
      for(const path of ['googleAdmission','requests','authIndex/'+guest.uid])assert.equal(await ok(db('fixture',path)),null);
      await signIn(page,name,uid);
      await close(guestSite);
    }finally{await browser.close();}
  });
  test('existing Google login fails closed during a service outage and restores the same UID on retry · '+engine,async()=>{
    const name='Moon'+engine,key='moon'+engine;
    const uid=await seed(name,key);
    const browser=await launch(engine);
    try{
      const user=await site(browser,390,'light');
      const {page}=user;
      await page.evaluate(()=>{window.__foundationOffline=true;});
      await choose(page,key);
      await page.locator('#login-err:not(:empty)').waitFor();
      assert.ok(await page.locator('#app').isHidden());
      assert.ok(await page.evaluate(()=>!cur&&!auth.currentUser&&__foundationReads===1));
      await page.evaluate(()=>{window.__foundationOffline=false;});
      await choose(page,key);
      await identity(page,name,uid);
      await page.locator('#combined-list').getByText('Eevee',{exact:true}).first().waitFor();
      await page.reload();
      await identity(page,name,uid);
      await page.locator('#combined-list').getByText('Eevee',{exact:true}).first().waitFor();
      assert.equal(await ok(db('fixture','googleAdmission')),null);
      await close(user);
    }finally{await browser.close();}
  });
  test('My List offers restored PIN trainers a consent step, preserves their trainer, then retires the reminder · '+engine,async()=>{
    const name='Trail'+engine,key='linktrail'+engine,uid=await seed(name);
    const browser=await launch(engine);
    try{
      const user=await site(browser,engine==='webkit'?320:1440,engine==='webkit'?'dark':'light');
      const {page}=user;
      const invite=page.locator('#google-invite-action');
      await signIn(page,name,uid);
      await invite.waitFor();
      await page.reload();
      await identity(page,name,uid);
      await invite.waitFor();
      await assertReport(page,uid,false);
      await shot(page,engine+'-prompt');
      const review='[data-provider="google"] [data-provider-action="continue"]';
      await invite.click();
      await page.locator(review).waitFor();
      assert.equal(page.context().pages().length,1,'nothing opens Google before consent');
      assert.deepEqual(await page.evaluate(()=>auth.currentUser.providerData.map(p=>p.providerId)),['password']);
      await page.waitForFunction(sel=>document.activeElement===document.querySelector(sel),review,{timeout:3000});
      assert.ok(await page.locator(review).evaluate(button=>{
        const area=document.getElementById('settings-detail').getBoundingClientRect(),box=button.getBoundingClientRect();
        return box.top>=area.top-1&&box.bottom<=Math.min(innerHeight,area.bottom)+1;
      }),'continue visible without scrolling');
      assert.ok(await page.locator('#settings-account-security-heading').evaluate(heading=>{
        const area=document.getElementById('settings-detail').getBoundingClientRect(),box=heading.getBoundingClientRect();
        return box.top>=area.top-1&&box.bottom<=area.bottom+1;
      }),'account heading stays visible alongside Continue');
      if(page.viewportSize().width===320){
        assert.ok(await page.locator('#settings-detail .settings-mobile-back').evaluate(button=>{
          const area=document.getElementById('settings-detail').getBoundingClientRect(),box=button.getBoundingClientRect();
          return box.height>=44&&box.top>=area.top-1&&box.bottom<=area.bottom+1;
        }),'Back to Settings stays visible alongside Continue');
        assert.ok(await page.locator('#settings-security-pin-panel .settings-section-heading').isVisible());
      }
      await shot(page,engine+'-prompt-review');
      await createIdentity(await chooser(page,review),key);
      await page.waitForFunction(()=>providerLinkingController?.snapshot()?.status==='connected');
      await assertReport(page,uid,true);
      await page.click('#settings-modal .settings-modal-close');
      await identity(page,name,uid);
      assert.ok(await invite.isHidden());
      await page.waitForFunction(()=>document.activeElement?.id==='account-trigger',undefined,{timeout:3000});
      await page.reload();
      await identity(page,name,uid);
      await page.locator('#combined-list').getByText('Eevee',{exact:true}).first().waitFor();
      assert.ok(await invite.isHidden());
      await assertReport(page,uid,true);
      assert.ok(await page.evaluate(()=>auth.currentUser.providerData.some(p=>p.providerId==='google.com')));
      assert.equal((await ok(db('fixture','users/'+name))).authUid,uid);
      assert.deepEqual(await ok(db('fixture','wishlist/'+name)),{Bulbasaur:'L',Eevee:'H'});
      assert.equal((await ok(db('fixture','publicShares/'+name))).username,name);
      assert.equal((await ok(db('fixture','offers/'+name))).first.from,'Star');
      await close(user);
    }finally{await browser.close();}
  });
  test('Google link cancellation and credential conflict leave the signed-in trainer intact · '+engine,async()=>{
    const name='Rain'+engine,key='ocean'+engine;
    const uid=await seed(name),guest=await oauth(key);
    const browser=await launch(engine);
    try{
      const user=await site(browser,430,'dark');
      const {page}=user;
      await signIn(page,name,uid);
      const action=await settings(page);
      const first=await chooser(page,action);
      await first.close();
      await page.waitForFunction(()=>providerLinkingController?.snapshot()?.code==='provider-link/canceled');
      await assertReport(page,uid,false);
      await identity(page,name,uid);
      // A canceled, already prepared link retries the chooser directly.
      assert.equal(await page.locator(action).getAttribute('data-provider-action'),'retry');
      await choose(page,key,action);
      await page.waitForFunction(()=>providerLinkingController?.snapshot()?.code==='provider-link/collision');
      await assertReport(page,uid,false);
      await identity(page,name,uid);
      assert.equal(await ok(db('fixture','authIndex/'+guest.uid)),null);
      assert.equal((await ok(db('fixture','users/'+name))).authUid,uid);
      assert.deepEqual(await page.evaluate(()=>auth.currentUser.providerData.map(p=>p.providerId)),['password']);
      await close(user);
    }finally{await browser.close();}
  });
  test('fallback accepts both sign-in methods and the same list under the restricted rules · '+engine,async()=>{
    const name='Branch'+engine,key='branch'+engine,uid=await seed(name,key);
    const fallback=artifact(process.env.APRI_FALLBACK_BUILD);
    assert.notEqual(build.root,fallback.root);
    const browser=await launch(engine);
    try{
      const pin=await site(browser,390,'light','en',fallback);
      await signIn(pin.page,name,uid);
      const google=await site(browser,1440,'dark','en',fallback);
      await google.page.click("#login-user");
      await google.page.waitForFunction(()=>window.__pogoBootComplete&&managedLoginDirectory.snapshot().status==="loaded");
      await choose(google.page,key);
      await identity(google.page,name,uid);
      await google.page.locator('#combined-list').getByText('Eevee',{exact:true}).first().waitFor();
      assert.deepEqual(await ok(db('fixture','wishlist/'+name)),{Bulbasaur:'L',Eevee:'H'});
      assert.deepEqual(await ok(db('fixture','offers/'+name)),{first:{from:'Star'}});
      await close(pin,google);
    }finally{await browser.close();}
  });
}
