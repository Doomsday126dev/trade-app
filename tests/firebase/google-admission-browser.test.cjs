'use strict';
const {test,before}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {base,transport}=require('./google-admission-transport.cjs');
const {build,shots,shot,site,identity,chooser,choose,createIdentity,access,close,launch,approveOrDeny}=require('./google-browser-helpers.cjs');
const {db,ok,oauth,authCall}=require('./google-admission-fixture.cjs');
const {policy}=require('../../scripts/lib/google-admission-rules.cjs');
const owner='Doomsday126',sessions={};
const trigger='[data-provider="google"] [data-provider-action]';
const pinUser=username=>authCall('signUp',{email:username.toLowerCase()+'@pogotrades.nyc',password:'314159'});
before(async()=>{
  sessions[owner]=await pinUser(owner);
});
async function seed(name){
  const existing=[owner,name];
  const fields=fn=>Object.fromEntries(existing.map(u=>[u,fn(u)]));
  sessions[name]=await pinUser(name);
  await ok(db('fixture','','PUT',{
    users:fields(u=>({authUid:sessions[u].uid,isAdmin:u===owner,isOwner:u===owner,
      pin:'fixture-verifier',pinHashed:true,authVersion:1,authEmail:u.toLowerCase()+'@pogotrades.nyc'})),
    loginDirectory:fields(()=>({authReady:true,authVersion:1})),
    admins:{[sessions[owner].uid]:true},
    authIndex:Object.fromEntries(existing.map(u=>[sessions[u].uid,{username:u,isAdmin:u===owner,isOwner:u===owner}])),
    googleAdmission:{policy:{authority:policy,accepting:true},names:Object.fromEntries(existing.map(u=>[u.toLowerCase(),'reserved']))},
    wishlist:{[name]:{Bulbasaur:'M',Eevee:'H',Butterfree:'L'}},offers:{[name]:{existing:{from:'Coordinator'}}},
    publicShares:{[name]:{version:2,username:name}}
  }));
}
async function pinLogin(page,u){
  await page.click('#login-user');
  await page.waitForFunction(()=>window.__pogoBootComplete&&managedLoginDirectory.snapshot().status==='loaded');
  await page.fill('#login-user',u);
  await page.fill('#login-pin','314159');
  await page.click('#login-btn');
  await page.locator('#app').waitFor({timeout:15000});
  await identity(page,u,sessions[u].uid);
}
async function draft(page,text,gate){
  await page.locator('#combined-list').getByText('Eevee',{exact:true}).first().click();
  if(gate){
    try{
      await page.locator('#combined-list [aria-busy="true"]').first().waitFor({timeout:2000});
      assert.ok(gate.delayed()>0,'must have in-flight list reads');
      assert.ok(await page.locator('#combined-editor-modal').isHidden());
    }finally{gate.release();}
  }
  await page.locator('#combined-editor-modal').waitFor();
  assert.ok(await page.evaluate(()=>accountSyncProjectionReady()));
  const section=page.locator('#combined-preferences');
  if(!await section.evaluate(el=>el.open))await section.locator('summary').click();
  await page.locator('#combined-note').fill(text);
  await page.goBack();
  await page.locator('[data-draft-action=resume]').first().waitFor();
}
async function checkShare(browser,name,trainer,text){
  const reader=await transport(browser,build,{viewport:{width:390,height:844}});
  const page=await reader.context.newPage();
  await page.goto(base+'?view='+trainer+'&list=wishlist');
  await page.locator('#share-view').getByText('Eevee',{exact:true}).first().waitFor({timeout:6000});
  const words=await page.locator('body').innerText();
  assert.ok(!words.includes(text));
  await shot(page,name+'-public');
  await close(reader);
}

async function preserved(trainer,uid){
  const read=key=>ok(db('fixture',key));
  assert.equal((await read('authIndex/'+uid)).username,trainer);
  assert.equal((await read('users/'+trainer)).authUid,uid);
  assert.equal((await read('publicShares/'+trainer)).username,trainer);
  assert.deepEqual(await read('wishlist/'+trainer),{Bulbasaur:'M',Butterfree:'L',Eevee:'H'});
  assert.deepEqual(await read('offers/'+trainer),{existing:{from:'Coordinator'}});
  const entries=Object.values((await read('accountSync/'+uid)).tradeEntries);
  assert.equal(entries.length,3);
  assert.ok(entries.every(e=>e.ownerUid===uid&&!e.deleted&&e.values.note===''));
  assert.deepEqual(entries.map(e=>e.values.priority).sort(),['H','L','M']);
}
async function exitUser(page){
  await page.click('#account-trigger');
  await page.click('#account-signout-action');
  await page.locator('#login-user').waitFor();
}
for(const name of ['chromium','webkit'])test('PIN to Google keeps the same UID, private draft, offers and public URL · '+name,async()=>{
  const key=name+'star',trainer='Legacy'+name;
  await seed(trainer);
  const browser=await launch(name);
  let user;
  try{
    user=await site(browser,name==='webkit'?390:1440,'dark');
    const {page}=user;
    user.interrupt.pauseList=true;
    await pinLogin(page,trainer);
    await page.locator('#combined-list').getByText('Eevee',{exact:true}).first().waitFor();
    const text='Private idea for Friday';
    await draft(page,text,user.interrupt);
    await preserved(trainer,sessions[trainer].uid);
    await checkShare(browser,name+'-before',trainer,text);
    await page.click('#account-trigger');
    await shot(page,name+'-menu');
    await page.click('#account-google-action');
    await page.locator('#settings-account-security').waitFor();
    await page.locator(trigger).waitFor();
    await shot(page,name+'-link');
    await page.locator(trigger).click();
    await page.waitForFunction(()=>['prepared','error','needs-attention'].includes(providerLinkingController?.snapshot()?.status),null,{timeout:10000});
    await shot(page,name+'-prepare');
    assert.equal(await page.locator(trigger).getAttribute('data-provider-action'),'continue');
    await createIdentity(await chooser(page,trigger),key);
    await page.waitForFunction(()=>providerLinkingController?.snapshot()?.status==='connected');
    await shot(page,name+'-linked');
    await identity(page,trainer,sessions[trainer].uid);
    assert.ok(await page.evaluate(()=>auth.currentUser.providerData.some(e=>e.providerId==='google.com')));
    await page.click('#settings-logout');
    await page.locator('#confirm-signout').waitFor();
    await shot(page,name+'-stay');
    await page.click('#confirm-signout .btn-primary');
    const second=await site(browser,name==='webkit'?1440:390,'light');
    await choose(second.page,key);
    await identity(second.page,trainer,sessions[trainer].uid);
    await second.page.locator('#combined-list').getByText('Eevee',{exact:true}).first().waitFor();
    assert.equal(await second.page.locator('[data-draft-action=resume]').count(),0);
    await shot(second.page,name+'-return');
    await close(second);
    await page.reload();
    await identity(page,trainer,sessions[trainer].uid);
    await shot(page,name+'-google');
    await page.locator('[data-draft-action=resume]').first().waitFor();
    await page.reload();
    await identity(page,trainer,sessions[trainer].uid);
    const uid=sessions[trainer].uid;
    await preserved(trainer,uid);
    await checkShare(browser,name+'-after',trainer,text);
    if(await page.locator('#settings-modal').isVisible())await page.click('.settings-modal-close');
    await page.locator('#settings-modal').waitFor({state:'hidden'});
    await page.locator('[data-draft-action=resume]').first().click();
    assert.equal(await page.locator('#combined-note').inputValue(),text);
    await page.goBack();
    await page.locator('[data-draft-action=resume]').first().waitFor();
    await exitUserWithDraft(page,trainer,sessions[trainer].uid,key);
    await exitUser(page);
    await pinLogin(page,trainer);
    await preserved(trainer,uid);
    await close(user);
  }finally{
    await browser.close();
  }
});
async function exitUserWithDraft(page,name,uid,key){
  await page.click('#account-trigger');
  await page.click('#account-signout-action');
  await page.click('#confirm-signout .btn-destructive');
  await page.locator('#login-user').waitFor();
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('apri.drafts.v1')),null);
  await choose(page,key);
  await identity(page,name,uid);
  assert.equal(await page.locator('[data-draft-action=resume]').count(),0);
}
// Observe all visible frames, including intervals when a late legacy profile
// might replace the cached wants. Stop only after the real list is ready.
async function observeSavedList(page){
  await page.addInitScript(()=>{
    if(window.top!==window)return;
    const seen=window.__observedList={frames:0,lost:0,ready:0};
    function record(){
      const host=document.getElementById('combined-list');
      if(host?.getClientRects().length&&document.getElementById('app')?.getClientRects().length){
        seen.frames++;
        if(!host.innerText.includes('Butterfree'))seen.lost++;
        if(!initialListLoad&&accountSyncProjectionReady()&&accountSyncUiState?.state==='saved'&&
           host.querySelector('img')?.naturalWidth>0)seen.ready++;
      }
      if(seen.ready<3)requestAnimationFrame(record);
    }
    requestAnimationFrame(record);
  });
}
async function firstWant(page){
  await page.locator('#wants-add-name').fill('Butterfree');
  await page.keyboard.press('Escape');
  await page.locator('.wants-add-form [type=submit]').click();
  await page.locator('#combined-priorities label:has(input[value=H])').click();
  await page.click('#combined-save');
  await page.locator('#combined-editor-modal').waitFor({state:'hidden'});
  await page.locator('#combined-list').getByText('Butterfree',{exact:true}).first().waitFor();
  await page.waitForFunction(()=>accountSyncUiState?.state==='saved'&&accountSyncProjectionReady());
}
async function admittedGoogleSite(browser,page,key,trainer,guest,name){
  if(name)await shot(page,name+'-login');
  await choose(page,key);
  await page.locator('#req-username').waitFor({timeout:17000});
  if(name)await shot(page,name+'-request');
  await page.fill('#req-username',trainer);
  await page.fill('#req-note','Friday group');
  await page.click('#request-send');
  await page.locator('#req-sent-status').waitFor();
  if(name)await shot(page,name+'-pending');
  assert.equal((await ok(db('fixture','googleAdmission/requests/'+guest.uid))).username,trainer);
  const admin=await site(browser,1440,'dark');
  await pinLogin(admin.page,owner);
  await access(admin.page);
  const row=admin.page.locator('#join-review-list article').filter({hasText:trainer});
  await row.waitFor();
  if(name)await shot(admin.page,name+'-admin');
  await approveOrDeny(admin.page,trainer,false,name);
  assert.equal((await ok(db('fixture',qkey(guest)))).status,'approved');
  await page.click('#request-refresh');
  await identity(page,trainer,guest.uid);
  await page.waitForFunction(()=>!initialListLoad&&accountSyncProjectionReady());
  return admin;
}
for(const name of ['chromium','webkit'])test('Google request, owner approval, first want, reload and return without PIN · '+name,async()=>{
  const key=name+'demo',trainer='Sparrow'+name,member='North'+name;
  await seed(member);
  const guest=await oauth(key);
  const browser=await launch(name);
  let user,admin;
  try{
    user=await site(browser);
    const {page}=user;
    admin=await admittedGoogleSite(browser,page,key,trainer,guest,name);
    await shot(page,name+'-app');
    await firstWant(page);
    const snap=await ok(db('fixture','accountSync/'+guest.uid));
    const entries=Object.values(snap.tradeEntries);
    assert.equal(entries.length,1);
    assert.equal(entries[0].ownerUid,guest.uid);
    assert.equal(entries[0].values.priority,'H');
    assert.equal(entries[0].deleted,false);
    assert.equal(entries[0].identity.lane,'looking-for');
    assert.match(entries[0].identity.catalogId,/:12:standard:legacy:Butterfree$/);
    assert.equal(await ok(db('fixture','loginDirectory/'+trainer)),null);
    await admin.page.click('[data-admin-target="members"]');
    const approved=admin.page.locator('#admin-member-list article').filter({hasText:trainer});
    await approved.locator('.acct-pill.ok').waitFor();
    await admin.page.click('[data-admin-target="maintenance"]');
    const maintenance=admin.page.locator('#admin-maintenance-list article').filter({hasText:trainer});
    await maintenance.waitFor();
    assert.equal(await maintenance.locator('button').count(),0);
    await ok(db('fixture','loginDirectory/'+member,'PUT',null));
    await admin.page.click('[data-admin-target="diagnostics"]');
    const legitimate=admin.page.locator('#login-audit-panel .login-audit-row').filter({hasText:member});
    await legitimate.locator('[data-admin-user-action="repair-directory"]').waitFor();
    const alerts=admin.page.locator('#login-audit-panel .login-audit-row').filter({hasText:trainer});
    if(await alerts.count())await alerts.first().scrollIntoViewIfNeeded();
    await shot(admin.page,name+'-diagnostics');
    assert.equal(await alerts.count(),0,'a Google-only account must never be sent to PIN repair');
    assert.equal(await ok(db('fixture','loginDirectory/'+trainer)),null);
    await observeSavedList(page);
    await page.reload();
    await identity(page,trainer,guest.uid);
    await page.locator('#combined-list').getByText('Butterfree',{exact:true}).first().waitFor();
    await page.waitForFunction(()=>window.__observedList.ready>=3);
    const seen=await page.evaluate(()=>window.__observedList);
    assert.equal(seen.lost,0,'saved list missing in '+seen.lost+' of '+seen.frames+' visible frames');
    assert.ok(seen.frames>=3);
    await shot(page,name+'-back');
    await page.click('#account-trigger');
    assert.equal(await page.locator('#account-google-action').isVisible(),false);
    await page.click('#account-settings-action');
    await page.click('[data-settings-target="security"]');
    await page.locator('#settings-account-security').waitFor();
    assert.equal(await page.locator('#settings-security-pin-panel').isVisible(),false);
    assert.equal(await page.locator('[data-provider=username-pin]').isVisible(),false);
    assert.equal(await page.locator(trigger).isVisible(),false);
    await shot(page,name+'-google-account');
    await page.click('#settings-logout');
    await page.locator('#login-user').waitFor();
    await choose(page,key);
    await identity(page,trainer,guest.uid);
    await page.locator('#combined-list').getByText('Butterfree',{exact:true}).first().waitFor();
    assert.equal(await ok(db('fixture',qkey(guest)+'/status')),'approved');
    await close(admin,user);
  }finally{
    await browser.close();
  }
});
async function enterExisting(page){
  await page.click('#account-trigger');await page.click('#account-google-action');
  await page.locator(trigger).click();
  await page.locator('[data-provider-action="continue"]').waitFor();
}
const qkey=guest=>'googleAdmission/requests/'+guest.uid;
for(const name of ['chromium','webkit']){
  test('preflight, cancel, withdraw, reject · '+name,async()=>{
    const key='deny'+name,trainer='Raven'+name,member='Former'+name;
    await seed(member);
    const guest=await oauth(key);
    const browser=await launch(name);
    let user,admin;
    try{
      user=await site(browser,320,'dark');
      const {page}=user;
      await page.click('#login-request-trigger');
      await page.fill('#req-username',trainer);await page.fill('#req-note','Local group');
      assert.ok(await page.locator('#request-send').isHidden());
      const first=await chooser(page,'#request-google');
      await first.close();
      await page.locator('#req-err:not(:empty)').waitFor();
      await shot(page,name+'-cancel');
      assert.equal(await page.inputValue('#req-username'),trainer);
      await choose(page,key,'#request-google');
      await page.locator('#request-send').waitFor();
      assert.equal(await page.inputValue('#req-note'),'Local group');
      assert.equal(await ok(db('fixture',qkey(guest))),null);
      await page.click('#request-send');
      await page.locator('#req-sent-status').waitFor();
      const previous=await ok(db('fixture',qkey(guest)));
      assert.equal(previous.status,'pending');
      await page.reload();await page.locator('#request-withdraw').waitFor();
      await page.click('#request-withdraw');
      assert.equal((await ok(db('fixture',qkey(guest)))).reference,previous.reference);
      await page.click('#request-withdraw');
      await page.locator('#req-username').waitFor();
      assert.equal(await ok(db('fixture',qkey(guest))),null);
      await page.fill('#req-username',trainer);await page.click('#request-send');await page.locator('#req-sent-status').waitFor();
      const latest=await ok(db('fixture',qkey(guest)));
      assert.notEqual(latest.reference,previous.reference);
      admin=await site(browser,320,'light');
      await pinLogin(admin.page,owner);
      await access(admin.page);
      await approveOrDeny(admin.page,trainer,true);
      await shot(admin.page,name+'-decision');
      await page.click('#request-refresh');
      await page.getByText('Request declined',{exact:true}).waitFor();
      await shot(page,name+'-denied');
      assert.equal((await ok(db('fixture',qkey(guest)))).status,'denied');
      assert.equal(await ok(db('fixture','users/'+trainer)),null);
      assert.ok(await page.locator('#app').isHidden());
      await page.click('#request-leave');
      await page.locator('#google-login-button').waitFor();
      await choose(page,key);
      await page.getByText('Request declined',{exact:true}).waitFor();
      await close(admin,user);
    }finally{
      for(const [i,s] of [user,admin].entries())if(s&&!s.page.isClosed())await shot(s.page,name+'-denied-fail-'+i).catch(()=>{});
      await browser.close();
    }
  });
  for(const flow of ['collision','lost'])test(flow+' · '+name,async()=>{
    const trainer=(flow==='collision'?'Hippo':'Fern')+name,key='case'+flow+name;
    await seed(trainer);
    const guest=flow==='collision'?await oauth(key):null;
    const browser=await launch(name);let user;
    try{
      user=await site(browser,360,'light');const {page}=user;
      if(guest){
        // Someone who started in the newcomer flow still owns the PIN
        // trainer. Do not adopt, merge, or erase an unrelated Google UID.
        await choose(page,key);
        await page.locator('#request-send').waitFor();
        await page.fill('#req-username',trainer);
        await page.click('#request-send');
        await page.locator('#req-err:not(:empty)').waitFor();
        await shot(page,name+'-reserved');
        assert.equal(await ok(db('fixture',qkey(guest))),null);
        assert.equal(await ok(db('fixture','authIndex/'+guest.uid)),null);
        assert.equal((await ok(db('fixture','users/'+trainer))).authUid,sessions[trainer].uid);
        await page.click('#request-leave');
        await page.locator('#login-user').waitFor();
      }
      await pinLogin(page,trainer);
      await enterExisting(page);
      if(flow==='collision')await choose(page,key,trigger);
      else{
        user.interrupt.response=true;
        await createIdentity(await chooser(page,trigger),key);
      }
      await page.waitForFunction(()=>providerLinkingController?.snapshot()?.code||providerLinkingController?.snapshot()?.status==='connected');
      const linked=await page.evaluate(()=>auth.currentUser.providerData.some(d=>d.providerId==='google.com'));
      assert.equal(linked,flow==='lost');
      if(!linked){
        assert.equal(await page.evaluate(()=>providerLinkingController.snapshot().code),'provider-link/collision');
        assert.equal(await page.locator(trigger).getAttribute('data-provider-action'),'choose');
        assert.ok(await page.locator(trigger).isEnabled());
      }else assert.equal(await page.evaluate(()=>providerLinkingController.snapshot().status),'connected');
      await shot(page,name+'-'+flow);
      if(flow==='collision'){
        await page.locator(trigger).click();
        await page.locator('[data-provider-action="continue"]').waitFor();
        assert.equal(await page.evaluate(()=>auth.currentUser.providerData.some(d=>d.providerId==='google.com')),false);
      }
      await identity(page,trainer,sessions[trainer].uid);
      await page.reload();await identity(page,trainer,sessions[trainer].uid);
      await page.locator('[data-provider="google"]').waitFor();
      await shot(page,name+'-'+flow+'-restored');
      assert.equal((await ok(db('fixture','users/'+trainer))).authUid,sessions[trainer].uid);
      assert.equal(await page.evaluate(()=>auth.currentUser.providerData.some(d=>d.providerId==='google.com')),linked);
      if(flow==='lost')assert.equal(user.interrupt.dropped,1);
      else{
        await page.locator(trigger).click();
        await page.locator('[data-provider-action="continue"]').waitFor();
        await createIdentity(await chooser(page,trigger),key+'alt');
        await page.waitForFunction(()=>providerLinkingController?.snapshot()?.status==='connected');
        await identity(page,trainer,sessions[trainer].uid);
        assert.equal(await ok(db('fixture','authIndex/'+guest.uid)),null);
        await preserved(trainer,sessions[trainer].uid);
      }
      await close(user);
    }finally{
      if(user&&!user.page.isClosed())await shot(user.page,name+'-'+flow+'-fail').catch(()=>{});
      await browser.close();
    }
  });
}
for(const name of ['chromium','webkit'])test('closed admissions, offline authority and existing PIN recovery · '+name,async()=>{
  const member='Island'+name,key='tide'+name;
  await seed(member);
  const guest=await oauth(key);
  await ok(db('fixture','googleAdmission/policy/accepting','PUT',false));
  const browser=await launch(name);
  const user=await site(browser,430,'light');
  try{
    const {page}=user;
    await choose(page,key);
    await page.getByText('Requests paused',{exact:true}).waitFor();
    assert.ok(await page.locator('#request-send').isHidden());
    assert.ok(await page.locator('#app').isHidden());
    assert.equal(await ok(db('fixture',qkey(guest))),null);
    await shot(page,name+'-paused');
    await page.locator('#request-leave').click();
    await ok(db('fixture','googleAdmission/policy','PUT',null));
    await choose(page,key);
    await page.locator('#login-err:not(:empty)').waitFor();
    assert.ok(await page.locator('#app').isHidden());
    assert.ok(await page.locator('#req-form-card').isHidden());
    assert.equal(await page.evaluate(()=>auth.currentUser===null),true);
    await pinLogin(page,member);
    await page.click('#account-trigger');await page.click('#account-google-action');
    assert.equal(await page.locator(trigger).getAttribute('data-provider-action'),'connect','the failed signed-out retry must stay out of settings');
    await page.locator(trigger).click();
    await page.waitForFunction(()=>providerLinkingController?.snapshot()?.code==='provider-link/return-unverified');
    assert.ok(await page.locator('[data-provider-action="continue"]').isHidden());
    await identity(page,member,sessions[member].uid);
    assert.ok(!await page.evaluate(()=>auth.currentUser.providerData.some(d=>d.providerId==='google.com')));
    await page.getByText('Apri couldn’t verify Google sign-in.',{exact:false}).waitFor();
    await shot(page,name+'-offline');
    await close(user);
  }finally{await browser.close();}
});
for(const name of ['chromium','webkit'])test('withdraw and resubmit while the owner has the old approval open · '+name,async()=>{
  const member='Lake'+name,key='desert'+name,trainer='Dune'+name;
  await seed(member);
  const guest=await oauth(key);
  const browser=await launch(name);
  const user=await site(browser,360,'light'),admin=await site(browser,768,'dark');
  try{
    const {page}=user;
    await choose(page,key);
    const apply=async()=>{
      await page.fill('#req-username',trainer);
      await page.click('#request-send');
      await page.locator('#request-withdraw').waitFor();
      return ok(db('fixture',qkey(guest)));
    };
    const first=await apply();
    await pinLogin(admin.page,owner);
    await access(admin.page);
    const row=admin.page.locator('#join-review-list article').filter({hasText:trainer});
    await row.getByRole('button',{name:'Approve',exact:true}).click();
    await page.click('#request-withdraw');await page.click('#request-withdraw');
    const second=await apply();
    assert.notEqual(second.reference,first.reference);
    await row.locator('.btn-primary').click();
    const check=row.getByRole('button',{name:'Refresh',exact:true});
    await check.waitFor();assert.ok(await check.evaluate(n=>n===document.activeElement));
    await shot(admin.page,name+'-stale');
    assert.equal(await ok(db('fixture','users/'+trainer)),null);
    assert.equal(await ok(db('fixture','authIndex/'+guest.uid)),null);
    assert.deepEqual(await ok(db('fixture',qkey(guest))),second);
    await check.click();
    await row.getByText(second.reference,{exact:false}).waitFor();
    await approveOrDeny(admin.page,trainer);
    await page.click('#request-refresh');
    await identity(page,trainer,guest.uid);
    await close(user,admin);
  }finally{await browser.close();}
});

// Optional local captures using the same sealed emulators as the behavioral suite.
// No accounts, screenshots or credentials are accepted from the operator.
if(process.env.APRI_ADMISSION_VISUAL==='1'){
  const fs=require('node:fs');
  assert.ok(shots&&process.env.APRI_ADMISSION_ART);
  const locales=['en','es','de','ja'];
  const sizes=[320,360,390,430,768,1440];
  const modes=['light','dark'];
  async function visual(browser,name,width,theme,lang){
    const id=[name,width,theme,lang].join('-'),suffix=[name[0],width,theme[0],lang].join('');
    const folder=path.join(shots,id);
    fs.mkdirSync(folder);
    const screens={};
    const member='MorningMeetup'+suffix,key='apricot'+suffix;
    const trainer='SaturdayParkCommunityTeam'+suffix.slice(0,7);
    await seed(member);
    const guest=await oauth(key);
    const fresh=()=>site(browser,width,theme,lang);
    let user,admin,legacy;
    async function inView(node){
      await node.waitFor();
      return node.evaluate(el=>{
        const r=el.getBoundingClientRect();
        return r.top>=0&&r.bottom<=innerHeight+1&&[r.top+3,r.bottom-3].every(y=>el.contains(document.elementFromPoint(r.left+r.width/2,y)));
      });
    }
    async function snap(p,label,selector){
      const root=p.locator(selector);
      await root.waitFor();
      await p.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
      const facts=await root.evaluate(node=>{
        const controls=[...node.querySelectorAll('button,input,select,a[href]')].filter(e=>e.getClientRects().length);
        const size=e=>{const r=e.getBoundingClientRect();return Math.min(r.width,r.height);};
        const key=e=>e.id||e.getAttribute('data-provider-action')||e.className||e.tagName;
        const scroll=e=>Math.max(0,e.scrollWidth-e.clientWidth);
        const dx=e=>{const r=e.getBoundingClientRect();return Math.max(0,Math.ceil(-r.left-.5),Math.floor(r.right-innerWidth+.5));};
        const overflow=[...node.querySelectorAll('button,select,h1,h2,h3,strong,p,span,label,article,div')]
          .filter(e=>e.clientWidth&&scroll(e)>1&&!e.closest('.sr-only')).map(e=>[key(e),scroll(e)]);
        return {
          lang:document.documentElement.lang,theme:getComputedStyle(document.documentElement).colorScheme,
          page:scroll(document.documentElement),outside:Math.max(dx(node),...controls.map(dx)),
          scope:scroll(node),overflow,controls:controls.length,
          small:controls.filter(e=>size(e)<43.5).map(e=>[key(e),Math.floor(size(e))]),
          focus:key(document.activeElement),
          safe:!controls.some(e=>e.type==='password'&&e.value)
        };
      });
      assert.ok(facts.safe);
      assert.equal(facts.theme,theme);assert.equal(facts.lang,lang);
      screens[label]=facts;
      await shot(p,id+'/'+label);
      assert.ok(fs.existsSync(path.join(folder,label+'.png')));
    }
    try{
      user=await fresh();
      const {page}=user;
      await page.waitForFunction(()=>window.__pogoShellReady||window.__pogoBootComplete);
      await snap(page,'login','#login-pg .lcard:visible');
      await page.click('#login-request-trigger');
      await page.locator('#request-heading:focus').waitFor();
      await snap(page,'start','#req-form-card');
      await page.fill('#req-username',trainer);
      await page.fill('#req-note','Park meetup · Friday evening');
      await choose(page,key,'#request-google');
      await page.locator('#request-send').waitFor();
      assert.equal(await page.inputValue('#req-username'),trainer);
      await snap(page,'verified','#req-form-card');
      await page.click('#request-send');
      await page.locator('#request-withdraw').waitFor();
      await snap(page,'pending','#req-form-card');
      admin=await fresh();
      await pinLogin(admin.page,owner);
      await access(admin.page);
      const row=admin.page.locator('#join-review-list article').filter({hasText:trainer});
      await row.waitFor();
      await snap(admin.page,'queue','#join-review-list');
      await row.locator('.btn-primary').click();
      assert.ok(await row.locator('.btn-secondary').evaluate(n=>document.activeElement===n));
      await snap(admin.page,'confirm','#join-review-list');
      assert.ok(await inView(row.locator('.join-decision')),'approval consequence behind navigation');
      assert.ok(await inView(row.locator('.btn-secondary')),'cancel behind navigation');
      assert.ok(await inView(row.locator('.btn-primary')),'approve behind navigation');
      await row.locator('.btn-primary').click();
      await row.locator('.join-decision[tabindex]').waitFor();
      await page.click('#request-refresh');
      await identity(page,trainer,guest.uid);
      await page.click('#account-trigger');
      await page.click('#account-settings-action');
      await page.click('[data-settings-target="security"]');
      const security='#settings-account-security';
      await page.locator(security).waitFor();
      assert.ok(await page.locator(trigger).isHidden());
      assert.ok(await page.locator('#settings-security-pin-panel').isHidden());
      await snap(page,'google-only',security);
      await close(user,admin);
      legacy=await fresh();
      const prior=legacy.page;
      await pinLogin(prior,member);
      await prior.click('#account-trigger');
      await prior.click('#account-google-action');
      await prior.locator(trigger).waitFor();
      await snap(prior,'account',security);
      assert.ok(await inView(prior.locator(trigger)),'account shortcut must reveal Connect');
      assert.ok(await prior.locator(trigger).evaluate(el=>document.activeElement===el),'focus Connect');
      await prior.click(trigger);
      await prior.locator('[data-provider-action="continue"]').waitFor();
      await snap(prior,'connect',security);
      assert.ok(await inView(prior.locator(trigger)),'Continue must be visible');
      assert.ok(await prior.locator(trigger).evaluate(el=>document.activeElement===el),'focus Continue');
      await createIdentity(await chooser(prior,trigger),'parks'+suffix);
      await prior.locator('[data-provider-action="disconnect"]').waitFor();
      await identity(prior,member,sessions[member].uid);
      await snap(prior,'linked',security);
      assert.ok(await prior.locator('[data-provider="google"] [data-provider-status]').evaluate(el=>document.activeElement===el),'focus result');
      await close(legacy);
      const report={id,name,width,theme,lang,screens};
      fs.writeFileSync(path.join(folder,'screens.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
      for(const [label,facts] of Object.entries(screens)){
        assert.equal(facts.page,0,id+' '+label+' document scroll');
        assert.equal(facts.outside,0,id+' '+label+' controls outside viewport');
        assert.equal(facts.scope,0,id+' '+label+' region overflow');
        assert.deepEqual(facts.overflow,[],id+' '+label+' clipped content');
        assert.deepEqual(facts.small,[],id+' '+label+' small controls');
      }
    }finally{
      for(const item of [user,admin,legacy])await item?.context?.close();
    }
  }
  for(const engine of ['chromium','webkit'])for(const locale of locales)
    for(const width of (locale==='en'?sizes:[320]))for(const mode of modes){
      test('admission layouts · '+[engine,width,mode,locale].join(' '),async()=>{
        const browser=await launch(engine);
        try{await visual(browser,engine,width,mode,locale);}finally{await browser.close();}
      });
    }
}

for(const name of ['chromium','webkit'])test('approval request timeout checks the existing write, including a late refusal · '+name,async()=>{
  const member='Green'+name;
  await seed(member);
  const browser=await launch(name);
  const blocked='Reserved'+name;
  await ok(db('fixture','googleAdmission/names/'+blocked.toLowerCase(),'PUT','reserved'));
  try{
    const flow=async unavailable=>{
      const trainer=unavailable?blocked:'Clear'+name,key=trainer.toLowerCase();
      const guest=await oauth(key);
      const user=await site(browser,360,unavailable?'light':'dark');
      const {page,interrupt}=user;
      await choose(page,key);
      await page.fill('#req-username',trainer);
      await page.fill('#req-note','Walking group');
      const send=page.locator('#request-send');
      interrupt.pauseReceipt=true;
      await send.click();
      await page.locator('#req-err:not(:empty)').waitFor({timeout:21000});
      assert.equal(interrupt.delayed(),1);
      assert.equal(interrupt.applications,1);
      assert.ok(await page.locator('#req-username').isDisabled());
      assert.ok(await page.locator('#req-note').isDisabled());
      assert.equal(await page.inputValue('#req-note'),'Walking group');
      assert.equal(await send.innerText(),'Check status');
      assert.equal(await page.evaluate(()=>reloadWouldInterruptWork()),true);
      const first=await ok(db('fixture',qkey(guest)));
      if(unavailable)assert.equal(first,null);
      else assert.equal(first.status,'pending');
      await shot(page,name+'-delayed-'+(unavailable?'reserved':'sent'));
      await send.click();
      assert.ok(await send.isDisabled());
      interrupt.release();
      if(unavailable){
        await page.locator('#req-username:enabled').waitFor();
        assert.equal(await page.inputValue('#req-username'),trainer);
        assert.equal(await page.inputValue('#req-note'),'Walking group');
        assert.ok(await page.locator('#req-err:not(:empty)').isVisible());
        assert.equal(interrupt.applications,1);
        assert.equal(await ok(db('fixture',qkey(guest))),null);
        await shot(page,name+'-refused');
        await page.fill('#req-username','Oak'+name);
        await send.click();
      }
      await page.locator('#request-withdraw').waitFor();
      assert.equal(interrupt.applications,unavailable?2:1);
      const last=await ok(db('fixture',qkey(guest)));
      if(!unavailable)assert.deepEqual(last,first);
      assert.equal(last.username,unavailable?'Oak'+name:trainer);
      assert.equal(last.note,'Walking group');
      assert.equal(await ok(db('fixture','authIndex/'+guest.uid)),null);
      await close(user);
    };
    await Promise.all([flow(false),flow(true)]);
  }finally{await browser.close();}
});

for(const name of ['chromium','webkit'])test('disconnect needs confirmation, preserves PIN and never changes trainer · '+name,async()=>{
  const trainer='Cedar'+name;
  await seed(trainer);
  const uid=sessions[trainer].uid;
  const browser=await launch(name);
  try{
    const user=await site(browser,name==='webkit'?320:1440,'light');
    const {page}=user;
    await pinLogin(page,trainer);
    await enterExisting(page);
    await createIdentity(await chooser(page,trigger),'forest'+name);
    const button=page.locator('[data-provider-action="disconnect"]');
    await button.click();
    const dialog=page.locator('#confirm-disconnect');
    const locked=()=>page.evaluate(()=>[document.documentElement,document.body].map(el=>getComputedStyle(el).overflowY==='hidden'));
    const keep=dialog.getByRole('button',{name:'Cancel',exact:true});
    await keep.waitFor();
    assert.ok(await keep.evaluate(el=>document.activeElement===el));
    assert.deepEqual(await locked(),[true,true]);
    await shot(page,name+'-disconnect');
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'detached'});
    await button.waitFor();
    // The Settings sheet beneath the confirmation still owns the scroll lock.
    assert.deepEqual(await locked(),[true,true]);
    assert.ok(await page.evaluate(()=>auth.currentUser.providerData.some(d=>d.providerId==='google.com')));
    await button.click();await keep.click();
    await preserved(trainer,uid);
    await page.waitForFunction(()=>googleLinkReport?.linked===true&&!googleLinkReport.pending);
    assert.equal((await ok(db('fixture','authIndex/'+uid+'/googleLink')))?.linked,true);
    await button.click();await dialog.locator('.btn-destructive').click();
    await page.locator('[data-provider-action="connect"]').waitFor();
    assert.deepEqual(await page.evaluate(()=>auth.currentUser.providerData.map(d=>d.providerId)),['password']);
    await page.waitForFunction(()=>googleLinkReport?.linked===false&&!googleLinkReport.pending);
    assert.equal((await ok(db('fixture','authIndex/'+uid+'/googleLink')))?.linked,false);
    assert.equal(await page.locator('#google-invite').getAttribute('hidden'),null);
    await identity(page,trainer,uid);
    await page.click('#settings-logout');
    await page.locator('#login-user').waitFor();
    assert.deepEqual(await locked(),[false,false]);
    await pinLogin(page,trainer);
    await preserved(trainer,uid);
    await close(user);
  }finally{await browser.close();}
});

for(const name of ['chromium','webkit'])test('link requested while the saved list is still arriving · '+name,async()=>{
  const trainer='AshTree'+name;
  await seed(trainer);
  const browser=await launch(name);
  try{
    const user=await site(browser,390,'dark');
    const {page,interrupt}=user;
    interrupt.pauseList=true;
    await pinLogin(page,trainer);
    await page.click('#account-trigger');
    await page.click('#account-google-action');
    await page.locator(trigger).click();
    try{
      assert.ok(interrupt.delayed()>0,'must intercept a list read');
      await page.waitForFunction(()=>providerLinkingController?.snapshot()?.status==='connecting'||providerLinkingController?.snapshot()?.code);
      await shot(page,name+'-loading');
      assert.ok(await page.locator('[data-provider-action="continue"]').isHidden());
    }finally{interrupt.release();}
    await page.locator('[data-provider-action="continue"]').waitFor();
    assert.equal(await page.evaluate(()=>accountSyncProjectionReady()),true);
    await preserved(trainer,sessions[trainer].uid);
    await close(user);
  }finally{await browser.close();}
});
// End only the emulator credential. An explicit sign-out goes through a
// separate confirmation and must discard the private drafts instead.
for(const name of ['chromium','webkit'])test('interrupted Google return waits for review and restores only the same trainer draft · '+name,async()=>{
  const key=name+'resume',trainer='River'+name,member='Bay'+name;
  await seed(member);
  const guest=await oauth(key),browser=await launch(name);
  try{
    const user=await site(browser,320,'dark'),{page}=user;
    const admin=await admittedGoogleSite(browser,page,key,trainer,guest);
    await firstWant(page);
    const snap=await ok(db('fixture','accountSync/'+guest.uid));
    assert.equal(Object.keys(snap.tradeEntries).length,1);
    const text='Meet at the pine tree';
    await page.locator('#combined-list').getByText('Butterfree',{exact:true}).first().click();
    await page.locator('#combined-editor-modal').waitFor();
    const section=page.locator('#combined-preferences');
    if(!await section.evaluate(el=>el.open))await section.locator('summary').click();
    await page.locator('#combined-note').fill(text);
    assert.equal(await page.locator('#combined-note').inputValue(),text);
    assert.equal(await page.locator('#combined-editor-modal').isVisible(),true);
    await shot(page,name+'-loss-editor');
    await page.evaluate(async()=>{await firebaseSignOut(auth)});
    await page.locator('#login-pg').waitFor({timeout:7000});
    await page.waitForFunction(()=>auth.currentUser===null);
    const privateUI=await page.evaluate(t=>({
      userSelected:!!cur, textLeaked:document.body.innerText.includes(t),
      privateInput:!!document.querySelector('#combined-note').value, retained:!!sessionStorage.getItem('apri.drafts.v1'),
      banner:!!document.querySelector('#sync-banner-action').getClientRects().length
    }),text);
    assert.deepEqual(privateUI,{userSelected:false,textLeaked:false,privateInput:false,retained:false,banner:false});
    assert.equal(await page.locator('#join-existing-help').getAttribute('data-i18n'),'join.returnDraft');
    assert.equal(await page.evaluate(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true}))),false);
    await shot(page,name+'-loss-suspended');
    async function checkReturnPrompt(expected){
      const feedback=page.locator('#login-err');
      assert.equal(await feedback.getAttribute('data-i18n'),expected);
      assert.doesNotMatch(await feedback.innerText(),/\bPIN\b/);
      await page.waitForFunction(()=>!providerPendingAction);
      const layout=await page.evaluate(()=>{
        const btn=document.getElementById('google-login-button'),alert=document.getElementById('login-err');
        const top=btn.getBoundingClientRect().top,bottom=alert.getBoundingClientRect().bottom;
        return [document.activeElement===btn,btn.getAttribute('aria-describedby'),
          top>=0&&bottom<=innerHeight&&!btn.disabled];
      });
      assert.deepEqual(layout,[true,'login-err join-existing-help',true]);
    }
    const closed=await chooser(page,'#google-login-button');await closed.close();
    await page.locator('#login-err:not(:empty)').waitFor({timeout:18000});
    await checkReturnPrompt('login.googleCanceled');
    await page.waitForFunction(()=>!_authDropTimer);
    await shot(page,name+'-loss-cancelled');
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('apri.drafts.v1')),null);
    // With the authority unavailable, even the same cached account stays locked.
    await page.evaluate(()=>{
      window.openedBeforeApproval=false;
      window.watchAdmission=new MutationObserver(()=>{
        if(document.getElementById('app').getClientRects().length)window.openedBeforeApproval=true;
      });
      window.watchAdmission.observe(document.getElementById('app'),{attributes:true,attributeFilter:['style','hidden']});
    });
    await ok(db('fixture','googleAdmission/policy','PUT',null));
    await choose(page,key);
    await page.locator('#login-err:not(:empty)').waitFor({timeout:15000});
    await page.waitForFunction(()=>!providerPendingAction);
    assert.ok(await page.locator('#app').isHidden());
    assert.equal(await page.evaluate(()=>{window.watchAdmission.disconnect();return window.openedBeforeApproval}),false);
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('apri.drafts.v1')),null);
    await checkReturnPrompt('login.googleRetry');
    await shot(page,name+'-loss-held');
    await ok(db('fixture','googleAdmission/policy','PUT',{authority:policy,accepting:true}));
    await choose(page,key);
    await identity(page,trainer,guest.uid);
    await page.locator('#combined-list').getByText('Butterfree',{exact:true}).first().waitFor();
    await page.locator('[data-draft-action=resume]').first().waitFor({timeout:6500});
    assert.equal(await page.locator('#sync-banner-action').isVisible(),false);
    await shot(page,name+'-loss-back');
    await page.locator('[data-draft-action=resume]').first().click();
    await page.locator('#combined-editor-modal').waitFor();
    assert.equal(await page.locator('#combined-note').inputValue(),text);
    assert.deepEqual((await ok(db('fixture','accountSync/'+guest.uid))).tradeEntries,snap.tradeEntries);
    const note=page.locator('#combined-note');
    await note.focus();
    await page.waitForFunction(()=>{
      const rect=document.getElementById('combined-note').getBoundingClientRect();
      const target=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
      return target?.id==='combined-note';
    },null,{timeout:3500});
    await shot(page,name+'-loss-resumed');
    await page.goBack();
    await page.locator('[data-draft-action=resume]').first().waitFor();
    await page.reload();
    await identity(page,trainer,guest.uid);
    await page.locator('[data-draft-action=resume]').first().waitFor();
    await page.evaluate(async()=>{await firebaseSignOut(auth)});
    await page.locator('#login-pg').waitFor({timeout:9000});
    await pinLogin(page,member);
    await page.waitForFunction(()=>!initialListLoad&&accountSyncProjectionReady());
    assert.equal(await page.locator('[data-draft-action=resume]').count(),0);
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('apri.drafts.v1')),null);
    assert.equal(await page.evaluate(t=>document.body.textContent.includes(t),text),false);
    await shot(page,name+'-loss-other');
    await exitUser(page);
    await choose(page,key);
    await identity(page,trainer,guest.uid);
    await page.waitForFunction(()=>!initialListLoad&&accountSyncProjectionReady());
    assert.equal(await page.locator('[data-draft-action=resume]').count(),0);
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('apri.drafts.v1')),null);
    assert.equal(await page.locator('#join-existing-help').getAttribute('data-i18n'),'join.existing');
    assert.equal(await page.evaluate(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true}))),true);
    await shot(page,name+'-loss-return-after-other');
    assert.deepEqual((await ok(db('fixture','accountSync/'+guest.uid))).tradeEntries,snap.tradeEntries);
    assert.equal(await page.locator('#sync-banner-action').isVisible(),false);
    // A deliberate sign-out on another tab clears the shared session.
    // Let the Firebase SDK deliver this change to the original page.
    const peer=await user.context.newPage();
    await peer.goto(base);
    await identity(peer,trainer,guest.uid);
    await page.bringToFront();
    await page.locator('#combined-list').getByText('Butterfree',{exact:true}).first().click();
    await page.locator('#combined-editor-modal').waitFor();
    if(!await section.evaluate(el=>el.open))await section.locator('summary').click();
    await page.locator('#combined-note').fill('Different tab sign-out');
    await page.goBack();
    await page.locator('[data-draft-action=resume]').first().waitFor();
    await peer.bringToFront();
    await exitUser(peer);
    await page.bringToFront();
    await page.locator('#login-pg').waitFor({timeout:14000});
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('apri.drafts.v1')),null);
    assert.equal(await page.locator('#join-existing-help').getAttribute('data-i18n'),'join.existing');
    await peer.close();
    await choose(page,key);
    await identity(page,trainer,guest.uid);
    await page.waitForFunction(()=>!initialListLoad&&accountSyncProjectionReady());
    assert.equal(await page.locator('[data-draft-action=resume]').count(),0);
    assert.deepEqual((await ok(db('fixture','accountSync/'+guest.uid))).tradeEntries,snap.tradeEntries);
    await shot(page,name+'-loss-peer');
    await close(admin,user);
  }finally{await browser.close()}
});
