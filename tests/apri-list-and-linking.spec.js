const {test,expect}=require('@playwright/test');
const {installLoginTransport}=require('./helpers/login-transport.cjs');
const {publicProjection,installPublicFirebase,assertPublicPrivacy}=require('./helpers/anonymous-reader.cjs');
const {enableLocalBackgrounds}=require('./helpers/background-local.cjs');

const {settled}=require('./helpers/want-editor-application.cjs');
const owner={uid:'audit-owner-uid',username:'LunaTrail'};
const wishlist={Indeedee:'H(M)',Salandit:'H(F)',Snom:'H','Rotom (Heat)':'H','Tatsugiri (Curly)':'H',
  Mewtwo:'H','Mewtwo (Armored)':'H',Latias:'H[shiny]',Latios:'H[shiny]','Giratina (Origin)':'H[shiny]',
  Nihilego:'H[shiny]',Buzzwole:'H[shiny]',Stakataka:'H[shiny]',Blacephalon:'H[shiny]',Meltan:'H[shiny]'};
const other='RiverScout';
async function enter(page){
  const share={...publicProjection,username:other,lists:{...publicProjection.lists,wishlist}};
  await installLoginTransport(page,owner,{lists:{wishlist},publicShares:{[other]:share},googlePopupErrors:['auth/popup-closed-by-user']});
  await page.goto('./?trainer-layout-local');
  await expect(page.locator('.login-welcome')).not.toContainText(/NYC/);
  await expect(page.locator('#google-invite')).toBeHidden();
  await page.locator('#login-user').focus();
  await page.waitForFunction(()=>typeof managedLoginDirectory!=='undefined'&&firebaseDataProtectionReady&&managedLoginDirectory.snapshot().status==='loaded');
  await page.locator('#login-user').fill(owner.username);
  await page.locator('#login-pin').fill('123456');
  await page.locator('#login-btn').click();
  await expect(page.locator('#combined-list .wants-row').first()).toBeVisible();
}
async function oneSymbol(page,name,symbol,label){
  const card=page.locator('#share-list-out .share-pcard').filter({hasText:name});
  await expect(card).toHaveCount(1);
  await expect(card.getByRole('img',{name:label,exact:true})).toBeVisible();
  expect((await card.innerText()).match(/[♀♂]/g)).toEqual([symbol]);
  await expect(card.locator('.share-pcard-sprite-wrap')).not.toContainText(/[♀♂]/);
}

test('an unlinked trainer can snooze for a week across reloads without losing the account action',async({page})=>{
  await enter(page);
  const dismiss=page.locator('#google-invite-dismiss');
  await expect(dismiss).toBeVisible();
  await expect(dismiss).toHaveText('Remind in a week');
  await expect(page.locator('#google-invite')).toContainText('PIN sign-in will be retired');
  await expect(page.locator('#google-invite')).toContainText('Your PIN still works for now.');
  // Complete the login's regular sync and presence writes before observing dismissal.
  await settled(page);
  await page.waitForFunction(()=>__bootWrites.includes('users/LunaTrail/lastSeen'));
  const writes=await page.evaluate(()=>__bootWrites.slice());
  const start=await page.evaluate(()=>Date.now());
  await dismiss.click();
  const {end,until}=await page.evaluate(uid=>({end:Date.now(),until:Number(localStorage.getItem('apri:google-invite:'+uid))}),owner.uid);
  expect(until).toBeGreaterThanOrEqual(start+7*86400000);
  expect(until).toBeLessThanOrEqual(end+7*86400000);
  await expect(page.locator('#google-invite')).toBeHidden();
  await expect(page.locator('#account-trigger')).toBeFocused();
  expect(await page.evaluate(()=>__bootWrites)).toEqual(writes);
  await page.reload();
  await expect(page.locator('#combined-list .wants-row').first()).toBeVisible();
  await expect(page.locator('#google-invite')).toBeHidden();
  await page.locator('#account-trigger').click();
  await expect(page.locator('#account-google-action')).toHaveText('Connect Google');
  await page.locator('#account-google-action').click();
  await expect(page.locator('#settings-account-security')).toBeVisible();
});

test('the reminder respects other tabs, ignores a different trainer and returns when due',async({page})=>{
  await enter(page);
  const notice=page.locator('#google-invite');
  await expect(notice).toBeVisible();
  const otherTab=await page.context().newPage();
  const url=new URL('./snooze-test',page.url()).href;
  await otherTab.route(url,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Other tab</title>'}));
  await otherTab.goto(url);
  const snooze=(uid,ms)=>otherTab.evaluate(({uid,ms})=>{
    localStorage.setItem('apri:google-invite:'+uid,String(Date.now()+ms));
  },{uid,ms});
  await snooze(owner.uid,86400000);
  await expect(notice).toBeHidden();
  await snooze('other-test-uid',-1);
  await snooze(owner.uid,800);
  await expect(notice).toBeHidden();
  await expect(notice).toBeVisible();
  await snooze('other-test-uid',86400000);
  await page.reload();
  await expect(page.locator('#combined-list .wants-row').first()).toBeVisible();
  await expect(notice).toBeVisible();
  await otherTab.close();
});

test('only a bound trainer can report Google status and an interrupted write cannot affect the list',async({page})=>{
  await enter(page);await settled(page);
  const report=await page.evaluate(uid=>JSON.parse(localStorage.getItem('__bootMockRemote')).authIndex[uid].googleLink,owner.uid);
  expect(report).toEqual({linked:false,checkedAt:expect.any(Number)});
  const results=await page.evaluate(async()=>{
    const user=auth.currentUser,prior=update,session=_sessionTransientGeneration;
    const writes=[],reloads=[];
    update=async({path},body)=>{
      writes.push({path,body});
      if(writes.length===1)throw new Error('Interrupted report');
    };
    try{
      user.reload=async()=>{reloads.push(true);};
      reportGoogleLink();reportGoogleLink({refresh:true});
      const deduplicated=!writes.length&&!reloads.length;
      user.providerData.push({providerId:'google.com',email:'test@example.invalid'});
      reportGoogleLink();await Promise.resolve();
      const failed=googleLinkReport.failed;
      reportGoogleLink();
      const throttled=writes.length===1;
      googleLinkReport.at-=61000;
      reportGoogleLink();await Promise.resolve();
      const recovered=!googleLinkReport.failed&&!googleLinkReport.pending;
      user.providerData=[];
      reportGoogleLink();
      let finish;
      user.reload=()=>new Promise(resolve=>{finish=resolve;});
      user.providerData=[{providerId:'password'}];
      reportGoogleLink({refresh:true});
      _sessionTransientGeneration++;
      finish();await Promise.resolve();
      return {deduplicated,failed,throttled,recovered,writes};
    }finally{
      _sessionTransientGeneration=session;
      update=prior;delete user.reload;
    }
  });
  const call={path:'authIndex/'+owner.uid,body:{googleLink:{linked:true,checkedAt:expect.any(Number)}}};
  expect(results).toEqual({deduplicated:true,failed:true,throttled:true,recovered:true,writes:[call,call]});
  await expect(page.locator('#combined-list .wants-row').first()).toBeVisible();
  await expect(page.locator('#google-invite')).toBeVisible();
});

test('Rows omit completion shortcuts and a trainer’s share shows just one gender symbol',async({page})=>{
  await enter(page);
  await page.locator('#trade-scope').selectOption('H');
  await page.locator('#wants-layout').click();
  const row=page.locator('.wants-row[data-name=Indeedee]');
  await expect(row.locator('.myrow-edit')).toBeVisible();
  for(const layout of ['rows','cards','rows']){
    await expect(page.locator('#combined-list .prep-done, #prep-pending')).toHaveCount(0);
    await expect(row.getByRole('button',{name:/mark done|^done$/i})).toHaveCount(0);
    expect(await row.evaluate(el=>[...el.querySelectorAll('button')].some(button=>
      [button.innerText,...['::before','::after'].map(p=>getComputedStyle(button,p).content)]
      .some(label=>/[✔✓☑]/.test(label))))).toBe(false);
    await expect(row.locator('.mctrl button')).toHaveCount(layout==='rows'?2:0);
    await page.locator('#wants-layout').click();
  }
  await page.locator('#nav-find').click();
  await page.locator('[data-discovery-mode=trainers]').click();
  await page.locator('#find-trainer-input').fill(other);
  await page.locator('#find-trainer-input').press('Enter');
  await oneSymbol(page,'Indeedee','♂','Male');
  await oneSymbol(page,'Salandit','♀','Female');
});

test('direct share reader has one label per gender without loading the private app',async({page})=>{
  const declarations=[['Indeedee','M','m'],['Salandit','female','f']].map(([name,mod,gender])=>({
    intent:'lf',name,category:'wishlist',p:'H',mod,gender,backgroundId:'',note:'',lucky:false,shiny:false,xxl:false,xxs:false
  }));
  await installPublicFirebase(page,{projection:{...publicProjection,version:2,declarations,declarationCount:declarations.length}});
  await page.goto('./?view=PublicTrainer&list=wishlist');
  await oneSymbol(page,'Indeedee','♂','Male');
  await oneSymbol(page,'Salandit','♀','Female');
  await assertPublicPrivacy(page);
});

test('a Special background does not change the height of only one grid row',async({page})=>{
  await enter(page);
  await enableLocalBackgrounds(page);
  await page.evaluate(async()=>{
    const {catalogId}=accountSyncCatalogIdentity('wishlist','Buzzwole');
    await backgroundV2PrototypeAdapter.addMany(auth.currentUser.uid,[{catalogId,backgroundId:'lc-go-fest-2024-new-york',shiny:true}]);
    renderMyList();
  });
  await page.locator('#trade-scope').selectOption('SHINY');
  const cards=page.locator('#combined-list section[data-wants-section=SHINY] .wants-row');
  await expect(cards).toHaveCount(11);
  await expect(cards.filter({hasText:'GO Fest 2024 New York'})).toHaveCount(1);
  await page.evaluate(()=>document.fonts.ready);
  const geometry=await cards.evaluateAll(els=>els.map(card=>{
    const bounds=card.getBoundingClientRect();
    return {height:bounds.height,y:bounds.y,inside:bounds.x>=0&&bounds.right<=innerWidth+1&&card.scrollHeight<=card.clientHeight+1};
  }));
  expect(new Set(geometry.map(r=>r.y)).size).toBeGreaterThan(1);
  expect(geometry.every(r=>r.inside&&Math.abs(r.height-geometry[0].height)<1)).toBe(true);
});

test('exact HOME artwork wins over a stored pixel sprite, including regional and named forms',async({page})=>{
  await enter(page);
  const models=[['Rotom (Heat)',479,10008],['Rotom (Mow)',479,10012],['Basculin (White Stripe)',550,10247],
    ['H-Braviary',628,10240],['H-Avalugg',713,10243],['H-Decidueye',724,10244],['Toxtricity (Amped)',849,849],
    ['Tatsugiri (Curly)',978,978],['Tatsugiri (Droopy)',978,10258],['Tatsugiri (Stretchy)',978,10259]];
  const results=await page.evaluate(models=>models.map(([name,no,id])=>{
    const spriteUrl='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/'+id+'.png';
    const src=entrySpriteUrl({name,no,spriteUrl});
    const chain=spriteFallbackChain(no,name);
    return {src,chain,unique:chain.length===new Set(chain).size};
  }),models);
  results.forEach(({src,chain,unique},i)=>{
    const [name,,id]=models[i];
    expect(src,name).toContain('/other/home/'+id+'.png');
    expect(chain[0],name).toBe(src);
    expect(unique,name).toBe(true);
  });
});

test('female HOME choices match the public list and export without changing the shiny route',async({page})=>{
  await enter(page);
  const routes=await page.evaluate(()=>[['Pikachu',25],['Wobbuffet',202],['Indeedee',876]].map(([name,no])=>{
    const spriteUrl='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/female/'+no+'.png';
    const entry={name,no,gender:'f',spriteUrl};
    return {name,no,owner:entrySpriteUrl(entry,name,'f'),shared:publicSpriteUrls(name,'f',no)[0],
      image:exportSpriteUrl(entry),chain:spriteFallbackChain(no,name,'f'),
      shiny:entrySpriteUrl({...entry,shiny:true},name,'f'),publicShiny:publicSpriteUrls(name,'f',no,true)[0]};
  }));
  for(const {name,no,owner,shared,image,chain,shiny,publicShiny} of routes){
    expect(owner,name).toContain('/other/home/female/'+no+'.png');
    expect([owner,image,chain[0]],name).toEqual([shared,shared,shared]);
    expect(shiny,name).toBe(publicShiny);
    expect(shiny,name).toContain('/shiny/female/'+no+'.png');
  }
});
