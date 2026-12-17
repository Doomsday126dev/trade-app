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
async function settings(page){
  const action='[data-provider="google"] [data-provider-action]';
  await page.click('#account-trigger');
  await page.click('#account-google-action');
  await page.click(action);
  await page.locator('[data-provider-action="continue"]').waitFor();
  return action;
}
for(const engine of ['chromium','webkit']){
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
      await page.click('#settings-modal .settings-modal-close');
      await identity(page,name,uid);
      assert.ok(await invite.isHidden());
      await page.waitForFunction(()=>document.activeElement?.id==='account-trigger',undefined,{timeout:3000});
      await page.reload();
      await identity(page,name,uid);
      await page.locator('#combined-list').getByText('Eevee',{exact:true}).first().waitFor();
      assert.ok(await invite.isHidden());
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
      await identity(page,name,uid);
      // A canceled, already prepared link retries the chooser directly.
      assert.equal(await page.locator(action).getAttribute('data-provider-action'),'retry');
      await choose(page,key,action);
      await page.waitForFunction(()=>providerLinkingController?.snapshot()?.code==='provider-link/collision');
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
