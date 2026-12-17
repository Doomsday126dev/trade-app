const {test,expect}=require('@playwright/test');
const {expectLocalStyles}=require('./helpers/loaded-styles.cjs');
const {installLoginTransport}=require('./helpers/login-transport.cjs');
test.use({serviceWorkers:'block'});

async function start(page,locale='en',transport){
  await installLoginTransport(page,undefined,transport);
  await page.addInitScript(lang=>localStorage.setItem('pogoUiLocale:v1',lang),locale);
  await page.goto('./?login-local');
  await page.locator('#login-user').focus();
  await page.waitForFunction(()=>typeof managedLoginDirectory!=='undefined'&&firebaseDataProtectionReady&&managedLoginDirectory.snapshot().status==='loaded');
}

test('Privacy follows the login language at startup and opens the standalone notice',async({page})=>{
  await page.setViewportSize({width:320,height:680});
  await start(page,'es');
  const link=page.locator('#app-legal-footer a');
  for(const [locale,label] of [['es','Privacidad'],['de','Datenschutz'],['ja','プライバシー'],['en','Privacy']]){
    if(locale!=='es'){
      await page.locator('#login-language-trigger').click();
      await page.locator('#settings-language').selectOption(locale);
      await expect(page.locator('html')).toHaveAttribute('lang',locale);
      await page.locator('.settings-modal-close').click();
    }
    await link.scrollIntoViewIfNeeded();
    await expect(link).toHaveAccessibleName(label);
    await expect(link).toHaveAttribute('href','?legal=privacy');
    const bounds=await link.boundingBox();
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x+bounds.width).toBeLessThanOrEqual(320);
    expect(bounds.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  }
  await link.click();
  await expect(page.locator('#privacy-title')).toHaveText('Privacy notice');
  await expect(page.locator('#login-pg')).not.toBeVisible();
});

for(const stage of ['auth','profile'])test('an interrupted '+stage+' request keeps the PIN in the form and allows one deliberate retry',async({page})=>{
  const logs=[];
  page.on('console',message=>{if(message.type()==='warning')logs.push(message.text());});
  await start(page);
  await page.locator('#login-user').fill('AuditOwner');
  await page.locator('#login-pin').fill('123456');
  // The whole SDK is local. Interrupt only the next matching transport call.
  await page.evaluate(stage=>{
    const interrupt=()=>{throw Object.assign(Error('synthetic transport detail'),{code:'auth/network-request-failed'});};
    if(stage==='auth'){
      const signIn=signInWithEmailAndPassword;
      signInWithEmailAndPassword=async()=>{signInWithEmailAndPassword=signIn;interrupt();};
    }else{
      const read=get;
      get=async reference=>{
        if(reference.path==='users/AuditOwner'){get=read;interrupt();}
        return read(reference);
      };
    }
  },stage);
  const submit=page.locator('#login-btn');
  await submit.click();
  await expect(page.locator('#login-err')).toHaveText('Couldn’t finish signing in. Check your connection and try again.');
  await expect(submit).toBeEnabled();
  await expect(submit).toHaveText('Sign in with PIN');
  await expect(page.locator('#app')).toBeHidden();
  await expect(page.locator('#login-pin')).toHaveValue('123456');
  expect(await page.evaluate(()=>[!!cur,__bootWrites.length,window.__bootSignIns||0])).toEqual([false,0,stage==='auth'?0:1]);
  expect(logs.join(' ')).not.toContain('synthetic transport detail');
  await submit.click();await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#login-pin')).toHaveValue('');
  expect(await page.evaluate(()=>cur)).toBe('AuditOwner');
  await page.reload();await expect(page.locator('#app')).toBeVisible();
  expect(await page.evaluate(()=>cur)).toBe('AuditOwner');
});

for(const [locale,label] of [['de','Gib eine sechsstellige PIN ein.'],['es','Introduce un PIN de seis dígitos.'],['ja','6桁のPINを入力してください。']])test('incomplete PIN gives localized feedback before any request in '+locale,async({page})=>{
  await start(page,locale);
  await page.locator('#login-user').fill('AuditOwner');
  await page.locator('#login-pin').fill('1');
  await page.locator('#login-btn').click();
  await expect(page.locator('#login-err')).toHaveText(label);
  await expect(page.locator('#login-pin')).toBeFocused();
  expect(await page.evaluate(()=>[window.__bootSignIns||0,__bootWrites])).toEqual([0,[]]);
});

test('a different profile owner cannot be activated or rewritten after sign-in',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('__bootMockRemote',JSON.stringify({
    loginDirectory:{AuditOwner:{authReady:true,authVersion:1}},
    authIndex:{'audit-owner-uid':{username:'AuditOwner'}},
    users:{AuditOwner:{authUid:'previous-owner-uid',authVersion:1,pinHashed:true}}
  })));
  await start(page);
  await page.locator('#login-user').fill('AuditOwner');
  await page.locator('#login-pin').fill('123456');
  await page.locator('#login-btn').click();
  await expect(page.locator('#login-err')).toContainText('couldn’t verify');
  await expect(page.locator('#app')).toBeHidden();
  expect(await page.evaluate(()=>[!!cur,!!managedAccountSyncRuntime,__bootWrites])).toEqual([false,false,[]]);
});

test('login choices commit on activation and a canceled touch never changes the account',async({page},info)=>{
  await start(page);
  const input=page.locator('#login-user');
  await input.fill('Audit');
  const option=page.locator('.login-user-option').filter({hasText:'AuditOwner'}).first();
  await expect(option).toBeVisible();
  expect((await option.boundingBox()).height).toBeGreaterThanOrEqual(48);
  expect(await option.locator('.login-user-option-status').evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(12);
  await option.dispatchEvent('pointerdown',{pointerId:13,pointerType:'touch',isPrimary:true});
  await option.dispatchEvent('pointercancel',{pointerId:13,pointerType:'touch',isPrimary:true});
  await expect(input).toHaveValue('Audit');
  await expect(input).toBeFocused();
  if(info.project.use.hasTouch)await option.tap();else await option.click();
  await expect(input).toHaveValue('AuditOwner');
  await expect(input).toHaveAttribute('aria-expanded','false');
  await expect(page.locator('#login-pin')).toBeFocused();
});

async function openDetails(page){
  await page.locator('#login-help-trigger').click();
  await page.getByRole('button',{name:'Technical details'}).click();
  await expect(page.locator('#login-health-title')).toBeFocused();
}

test('a report contains bounded operational status and no trainer, URL or transport detail',async({page})=>{
  await start(page);
  await page.locator('#login-user').fill('AuditOwner');
  await page.evaluate(()=>{
    history.replaceState(null,'','?source=private-context');
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.supportCopy=text}});
    document.getElementById('login-err').textContent='Trainer note';
    const read=get;
    get=async reference=>{
      if(reference.path==='loginDirectory/AuditOwner'){
        get=read;
        throw Object.assign(new Error('Private network detail'),{code:'internal diagnostic detail'});
      }
      return read(reference);
    };
  });
  await openDetails(page);
  const modal=page.locator('#login-health-modal');
  await expect(modal).toContainText('Blocked');
  await modal.getByRole('button',{name:'Copy report'}).click();
  const report=await page.evaluate(()=>window.supportCopy);
  expect(report).toContain('Firebase read: Blocked');
  expect(report).toContain('App version:');
  expect(report+' '+await modal.innerText()).not.toMatch(/AuditOwner|private-context|Trainer note|Private network detail|internal diagnostic detail|loginDirectory/);
});

test('closing sign-in help invalidates an unfinished read even when the dialog reopens',async({page})=>{
  await start(page);
  await page.locator('#login-user').fill('AuditOwner');
  await page.evaluate(()=>{
    const read=get;
    get=async reference=>{
      if(reference.path==='loginDirectory/AuditOwner'){
        get=read;
        return new Promise(resolve=>window.finishOldCheck=()=>resolve({exists:()=>false}));
      }
      return read(reference);
    };
  });
  await openDetails(page);
  await page.waitForFunction(()=>typeof window.finishOldCheck==='function');
  await page.keyboard.press('Escape');
  await openDetails(page);
  const grid=page.locator('#login-health-grid');
  await expect(grid).toContainText('OK');
  const current=await grid.innerText();
  await page.evaluate(async()=>{
    window.finishOldCheck();
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
  });
  expect(await grid.innerText()).toBe(current);
  await page.keyboard.press('Escape');
  await expect(grid).toBeEmpty();
});

test('App & Data checks the active owner binding only and drops identifiers from the copy',async({page})=>{
  await require('./helpers/login-transport.cjs').signInLocally(page);
  await page.locator('#nav-more').click();
  await page.locator('.more-entry[onclick*="section:\'tools\'"]').click();
  // Login publishes and verifies the owner's first share in the background.
  // The delayed login queue also checks eligibility when it drains. Wait for
  // both independent operations before counting every diagnostic read.
  await page.waitForFunction(()=>ownerPublicShareReview.status==='valid_complete_projection'&&
    accountSyncProjectionReady()&&Object.keys(syncQueue).length===0);
  await page.evaluate(()=>{
    __bootReads.length=0;
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.supportCopy=text}});
  });
  await page.locator('#settings-health').click();
  const modal=page.locator('#login-health-modal');
  await expect(modal).toContainText('Profile access');
  await modal.getByRole('button',{name:'Copy report'}).click();
  const {reads,text}=await page.evaluate(()=>({reads:__bootReads,text:window.supportCopy}));
  expect(reads).toEqual(['users/AuditOwner/authUid']);
  expect(text).toContain('Firebase read: OK');
  expect(text+' '+await modal.innerText()).not.toMatch(/AuditOwner|audit-owner-uid|users\/|authUid/);
});

test('wrong PIN feedback stays with the PIN, follows language, then clears on correction',async({page})=>{
  await start(page);
  const input=page.locator('#login-user'),pin=page.locator('#login-pin'),alert=page.locator('#login-err');
  await input.fill('AuditOwner');await pin.fill('000000');await pin.press('Enter');
  await expect(alert).toHaveText('That PIN didn’t work. Check it and try again.');
  await expect(pin).toBeFocused();
  await expect(pin).toHaveValue('000000');
  await expect(pin).toHaveAttribute('aria-invalid','true');
  await expect(pin).toHaveAccessibleDescription(await alert.innerText());
  await expect(input).not.toHaveAttribute('aria-invalid','true');
  const bounds=async()=>{
    const p=await pin.boundingBox(),a=await alert.boundingBox(),s=await page.locator('#login-btn').boundingBox();
    expect(a.y).toBeGreaterThanOrEqual(p.y+p.height);
    expect(a.y+a.height).toBeLessThanOrEqual(s.y);
    expect(Math.abs(a.x-p.x)).toBeLessThan(2);
    expect(a.width).toBeLessThanOrEqual(p.width+1);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  };
  await bounds();
  await page.locator('#login-language-trigger').click();
  await page.locator('#settings-language').selectOption('de');
  await expect(page.locator('html')).toHaveAttribute('lang','de');
  await page.locator('.settings-modal-close').click();
  await expect(alert).toHaveText('Die PIN stimmt nicht. Prüfe sie und versuche es erneut.');
  await expect(pin).toHaveAccessibleDescription(await alert.innerText());
  await expect(pin).toHaveValue('000000');
  await bounds();
  await pin.fill('123456');
  await expect(alert).toBeEmpty();
  await expect(pin).not.toHaveAttribute('aria-invalid','true');
  await expect(pin).toHaveAccessibleDescription('');
  await pin.press('Enter');
  await expect(page.locator('#app')).toBeVisible();
  expect(await page.evaluate(()=>[window.__bootSignIns,cur])).toEqual([1,'AuditOwner']);
});

test('a stale blur cannot close a new username search or steal PIN focus',async({page})=>{
  await start(page);
  await page.clock.install();
  const user=page.locator('#login-user'),pin=page.locator('#login-pin');
  await user.fill('Audit');await pin.focus();await user.focus();
  await page.clock.fastForward(180);
  await expect(user).toHaveAttribute('aria-expanded','true');
  const row=page.getByRole('option',{name:/AuditOwner/});
  await expect(row).toHaveAttribute('aria-selected','true');
  await user.press('Enter');
  await expect(user).toHaveValue('AuditOwner');
  await expect(pin).toBeFocused();
  await user.focus();await page.clock.fastForward(180);
  await expect(user).toBeFocused();
  await user.press('Tab');
  await expect(pin).toBeFocused();
});

test('username feedback returns focus to the username without leaving a stale PIN warning or covering the fields',async({page})=>{
  await start(page);
  const user=page.locator('#login-user'),pin=page.locator('#login-pin'),alert=page.locator('#login-err');
  await user.fill('UnknownTrainer');
  await pin.fill('123456');
  await page.locator('#login-btn').click();
  await expect(alert).toContainText('not in the approved login directory');
  await expect(user).toHaveAttribute('aria-invalid','true');
  await expect(user).toHaveAccessibleDescription(await alert.innerText());
  await expect(user).toBeFocused();
  await expect(user).toHaveAttribute('aria-expanded','false');
  await expect(pin).not.toHaveAttribute('aria-invalid','true');
  const [u,a,p]=await Promise.all([user.boundingBox(),alert.boundingBox(),pin.boundingBox()]);
  expect(a.y).toBeGreaterThanOrEqual(u.y+u.height);
  expect(a.y+a.height).toBeLessThanOrEqual(p.y);
  expect(await page.evaluate(()=>[window.__bootSignIns||0,__bootWrites])).toEqual([0,[]]);
  await user.fill('Audit');
  await expect(alert).toBeEmpty();
  await user.press('Enter');
  await expect(user).toHaveValue('AuditOwner');
  await expect(pin).toBeFocused();
  await expect(pin).toHaveValue('123456');
  await expect(user).toHaveAccessibleDescription('');
});

test('a late directory clears the loading warning without submitting a PIN a second time',async({page})=>{
  await installLoginTransport(page,undefined,{holdDirectory:true});
  await page.goto('./?login-local');
  const input=page.locator('#login-user'),pin=page.locator('#login-pin'),button=page.locator('#login-btn');
  await input.fill('AuditOwner');
  await page.waitForFunction(()=>window.__pogoStartup.firebaseStartupSettledAt>0&&typeof window.__deliverNames==='function');
  await pin.fill('123456');
  await button.click();
  const status=page.locator('#login-err');
  await expect(status).toContainText('Loading approved usernames');
  await page.evaluate(()=>window.__deliverNames());
  await page.waitForFunction(()=>managedLoginDirectory.snapshot().status==='loaded');
  await expect(status).toBeEmpty();
  await expect(input).toHaveValue('AuditOwner');
  await expect(pin).toHaveValue('123456');
  expect(await page.evaluate(()=>[window.__bootSignIns||0,window.__bootWrites])).toEqual([0,[]]);
  await button.click();
  await expect(page.locator('#app')).toBeVisible();
  expect(await page.evaluate(()=>window.__bootSignIns)).toBe(1);
});

test('opening access and going back during startup cancels a waiting sign-in',async({page})=>{
  await installLoginTransport(page);
  let release;
  const blocked=new Promise(resolve=>{release=resolve});
  await page.route('https://www.gstatic.com/firebasejs/12.14.0/firebase-app-check.js',async route=>{
    await blocked;
    await route.fallback();
  });
  const input=page.locator('#login-user'),pin=page.locator('#login-pin'),button=page.locator('#login-btn');
  try{
    await page.goto('./?login-local',{waitUntil:'domcontentloaded'});
    await input.fill('AuditOwner');
    await pin.fill('123456');
    await page.waitForFunction(()=>window.__pogoStartup.appCheckStartedAt>0);
    await button.click();
    await page.waitForFunction(()=>typeof loginReadiness==='function');
    await page.locator('#login-request-trigger').click();
    await expect(page.locator('#request-heading')).toBeFocused();
    await page.locator('#request-leave').click();
    await expect(input).toHaveValue('AuditOwner');
    await expect(pin).toHaveValue('123456');
  }finally{release()}
  await page.waitForFunction(()=>window.__pogoStartup.firebaseStartupSettledAt>0&&managedLoginDirectory.snapshot().status==='loaded'&&!loginReadiness);
  await expect(page.locator('#login-request-trigger')).toBeFocused();
  expect(await page.evaluate(()=>[window.__bootSignIns||0,window.__bootWrites])).toEqual([0,[]]);
  await expect(button).toBeEnabled();
  await button.click();
  await expect(page.locator('#app')).toBeVisible();
  expect(await page.evaluate(()=>window.__bootSignIns)).toBe(1);
});

test('directory Retry keeps its keyboard focus, repeated interruptions and the typed name separate from sign-in',async({page,browserName})=>{
  await page.setViewportSize({width:320,height:450});
  await installLoginTransport(page,undefined,{directoryFailures:2});
  await page.goto('./?login-local');
  const input=page.locator('#login-user'),retry=page.locator('.login-user-retry');
  await input.fill('Audit');
  await expect(retry).toBeVisible();
  await page.keyboard.press(browserName==='webkit'?'Alt+Tab':'Tab');
  // Once the listbox has closed, a slow keyboard user must still have a target.
  await expect(input).toHaveAttribute('aria-expanded','false');
  await expect(retry).toBeFocused();
  await expect(retry).toBeInViewport({ratio:1});
  expect((await retry.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await page.keyboard.press('Enter');
  await expect.poll(()=>page.evaluate(()=>window.__directoryRequests)).toBe(2);
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('Audit');
  await expect(retry).toBeVisible();
  await expect(retry).toBeInViewport({ratio:1});
  await retry.click();
  await expect(retry).toBeHidden();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('Audit');
  const choice=page.locator('#login-user-suggestions [role="option"]');
  await expect(choice).toHaveCount(1);
  await expect(choice).toContainText('AuditOwner');
  await expect(choice).toBeInViewport({ratio:1});
  await input.press('Enter');
  await expect(input).toHaveValue('AuditOwner');
  await expect(page.locator('#login-pin')).toBeFocused();
  expect(await page.evaluate(()=>[window.__directoryRequests,window.__bootSignIns||0,window.__bootWrites])).toEqual([3,0,[]]);
});

test('an interrupted directory sends a completed existing sign-in to Retry without replaying its PIN',async({page},info)=>{
  await page.setViewportSize({width:320,height:360});
  await page.addInitScript(()=>localStorage.setItem('pogoUiLocale:v1','de'));
  await installLoginTransport(page,undefined,{directoryFailures:1});
  await page.goto('./?login-local');
  const input=page.locator('#login-user'),pin=page.locator('#login-pin'),button=page.locator('#login-btn');
  const retry=page.getByRole('button',{name:'Erneut versuchen',exact:true});
  await input.fill('AuditOwner');
  await expect(retry).toBeVisible();
  await pin.fill('123456');
  await button.click();
  await expect(retry).toBeFocused();
  await expect(retry).toBeInViewport({ratio:1});
  await expect(retry).toHaveAccessibleDescription('Freigegebene Trainernamen konnten nicht geladen werden.');
  if(info.project.use.hasTouch)await retry.tap();else await retry.click();
  await expect(input).toBeFocused();
  await expect(input).toBeInViewport({ratio:1});
  await expect(page.locator('#login-user-suggestions [role="option"]')).toContainText('AuditOwner');
  await expect(pin).toHaveValue('123456');
  await expect(page.locator('#login-err')).toBeEmpty();
  expect(await page.evaluate(()=>[window.__directoryRequests,window.__bootSignIns||0,window.__bootWrites])).toEqual([2,0,[]]);
  await input.press('Escape');
  await button.click();
  await expect(page.locator('#app')).toBeVisible();
  expect(await page.evaluate(()=>window.__bootSignIns)).toBe(1);
});

test('a long pending directory entry and an empty search stay readable in German',async({page},info)=>{
  const name='WeekendGatheringWestSideTrainer';
  await page.setViewportSize({width:320,height:308});
  await page.addInitScript(record=>localStorage.setItem('__bootMockRemote',JSON.stringify(record)),{
    loginDirectory:{[name]:{authReady:false,authVersion:1}}
  });
  await start(page,'de');
  const input=page.locator('#login-user'),choice=page.locator('.login-user-option');
  await input.fill('No trainer here');
  const hint=page.locator('#login-user-hint');
  await expect(input).toHaveAttribute('aria-expanded','false');
  await expect(hint).toHaveText(/Keine passenden/);
  await expect(hint).toBeInViewport({ratio:1});
  const pin=page.locator('#login-pin');
  expect(await hint.evaluate(el=>el.getBoundingClientRect().bottom<=document.querySelector('label[for=login-pin]').getBoundingClientRect().top)).toBe(true);
  if(info.project.use.hasTouch)await pin.tap();else await pin.click();
  await expect(pin).toBeFocused();
  await expect(hint).toBeVisible();
  await input.fill('Weekend');
  await expect(hint).toBeHidden();
  await expect(choice).toBeInViewport({ratio:1});
  await expect(choice).toContainText(name);
  await expect(choice).toContainText('Einrichtung ausstehend');
  for(const part of [choice,choice.locator('.login-user-option-name'),choice.locator('.login-user-option-status')]){
    expect(await part.evaluate(el=>el.scrollWidth<=el.clientWidth&&el.scrollHeight<=el.clientHeight)).toBe(true);
  }
  if(info.project.use.hasTouch)await choice.tap();else await choice.click();
  await expect(input).toHaveValue(name);
  await expect(page.locator('#login-pin')).toBeFocused();
  expect(await page.evaluate(()=>[window.__bootSignIns||0,window.__bootWrites])).toEqual([0,[]]);
});

test('the focused login field stays in view when the available height shrinks before typing',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await start(page);
  const input=page.locator('#login-user');
  await page.keyboard.press('Escape');
  await input.click();
  await page.setViewportSize({width:320,height:308});
  await expect(input).toBeFocused();
  await expect(input).toBeInViewport({ratio:1});
  await input.pressSequentially('Audit');
  await expect(input).toHaveValue('Audit');
  await expect(page.locator('#login-user-suggestions [aria-selected="true"]')).toBeInViewport({ratio:1});
  await input.press('Enter');
  const pin=page.locator('#login-pin');
  await expect(pin).toBeFocused();
  await expect(pin).toBeInViewport({ratio:1});
  await page.setViewportSize({width:320,height:568});
  await expect(pin).toBeFocused();
  await expect(input).toHaveValue('AuditOwner');
});

test('keyboard selection reveals the highlighted login suggestion without losing the query',async({page})=>{
  const directory=Array.from({length:12},(_,i)=>'WeekendTeamCommunityNorthPark'+String(i+1).padStart(2,'0'));
  await page.setViewportSize({width:320,height:308});
  await start(page,'en',{directory});
  const input=page.locator('#login-user'),options=page.locator('#login-user-suggestions [role="option"]');
  await input.fill('Weekend');
  await expect(options).toHaveCount(12);
  for(let i=1;i<12;i++)await input.press('ArrowDown');
  const last=options.nth(11);
  await expect(input).toHaveAttribute('aria-activedescendant',await last.getAttribute('id'));
  await expect(last).toHaveAttribute('aria-selected','true');
  const label=last.locator('.login-user-option-name');
  await expect(label).toHaveText(directory[11]);
  expect(await label.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await expect(last).toBeInViewport({ratio:1});
  await expect(input).toBeInViewport({ratio:1});
  await expect(input).toHaveValue('Weekend');
  for(let i=11;i>0;i--)await input.press('ArrowUp');
  await expect(options.first()).toHaveAttribute('aria-selected','true');
  await expect(options.first()).toBeInViewport({ratio:1});
  await expect(input).toBeFocused();
  await input.press('Enter');
  await expect(input).toHaveValue(directory[0]);
  await expect(page.locator('#login-pin')).toBeFocused();
});

test('Spanish request access keeps Back above the heading and restores the incomplete PIN on narrow screens',async({page,browserName})=>{
  await page.setViewportSize({width:320,height:640});
  await start(page,'es');
  const pin=page.locator('#login-pin'),request=page.locator('#login-request-trigger');
  await page.locator('#login-user').fill('AuditOwner');
  await pin.fill('123');
  await page.locator('#login-btn').click();
  await expect(pin).toHaveAttribute('aria-invalid','true');
  await expect(pin).toBeFocused();
  await request.click();
  const heading=page.locator('#request-heading'),back=page.locator('#request-leave');
  await expect(heading).toBeFocused();
  // Assert both controls before interacting. A click alone scrolls the target into view.
  await expect(back).toBeInViewport({ratio:1});
  await expect(heading).toBeInViewport({ratio:1});
  expect(await back.evaluate(el=>{
    const box=el.getBoundingClientRect();
    return box.bottom<=document.getElementById('request-heading').getBoundingClientRect().top&&
      el.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
  })).toBe(true);
  // WebKit uses Option-Tab to include buttons in the tab order.
  await page.keyboard.press(browserName==='webkit'?'Alt+Shift+Tab':'Shift+Tab');
  await expect(back).toBeFocused();
  await back.press('Enter');
  await expect(request).toBeFocused();
  await expect(request).toBeInViewport({ratio:1});
  await expect(page.locator('#login-user')).toHaveValue('AuditOwner');
  await expect(pin).toHaveValue('123');
  await expect(page.locator('#login-err')).toBeEmpty();
});

test('switching to access help or provider sign-in clears field errors without losing typed credentials',async({page})=>{
  await start(page);
  const input=page.locator('#login-user'),pin=page.locator('#login-pin'),alert=page.locator('#login-err');
  await input.fill('AuditOwner');await pin.fill('123');
  await page.locator('#login-btn').click();
  await expect(pin).toHaveAttribute('aria-invalid','true');
  await page.locator('#login-request-trigger').click();
  await expect(page.locator('#request-heading')).toBeFocused();
  await page.locator('.req-back').click();
  await expect(alert).toBeEmpty();
  await expect(pin).toHaveValue('123');
  await page.locator('#login-btn').click();
  await expect(pin).toHaveAttribute('aria-invalid','true');
  // The isolated SDK deliberately has no Google popup capability.
  const google=page.locator('#google-login-button');
  await google.click();
  await expect(alert).toBeVisible();
  await expect(alert).toHaveText('Couldn’t sign in with Google. Try again.');
  await expect(alert).toHaveText(await page.evaluate(()=>i18nCore.t('login.googleRetry')));
  await expect(pin).toHaveAccessibleDescription('');
  await expect(pin).not.toHaveAttribute('aria-invalid','true');
  await expect(pin).toHaveValue('123');
  await expect(input).toHaveValue('AuditOwner');
  const [b,a]=await Promise.all([google.boundingBox(),alert.boundingBox()]);
  expect(a.y).toBeGreaterThanOrEqual(b.y+b.height);
  expect(await page.evaluate(()=>[window.__bootSignIns||0,__bootWrites])).toEqual([0,[]]);
});

for(const locale of ['en','de','es','ja'])test('an interrupted Google sign-in explains the next step and leaves the PIN path usable in '+locale,async({page})=>{
  const codes=['auth/popup-blocked','auth/popup-closed-by-user','auth/network-request-failed','auth/operation-not-allowed'];
  const keys=['login.googlePopup','login.googleCanceled','login.googleNetwork','login.googleRetry'];
  await page.setViewportSize({width:320,height:568});
  await start(page,locale,{googlePopupErrors:codes});
  const google=page.locator('#google-login-button'),feedback=page.locator('#login-err'),pin=page.locator('#login-pin');
  await page.locator('#login-user').fill('AuditOwner');await pin.fill('123');
  const labels=await page.evaluate(({locale,keys})=>keys.map(key=>window.PogoLocales[locale][key]),{locale,keys});
  expect(new Set(labels).size).toBe(keys.length);
  for(const [i,label] of labels.entries()){
    expect(label).toEqual(expect.stringMatching(/\S/));
    expect(label).not.toMatch(/^(?:login\.|security\.)/);
    await google.click();
    await expect(google).toBeEnabled();
    await expect(feedback).toHaveText(label);
    // An interrupted Google-only trainer may have no PIN to fall back to.
    if(i===1||i===3)expect(label).not.toMatch(/\bPIN\b/);
    await expect(google).toBeFocused();
    await expect(feedback).toBeInViewport({ratio:1});
    await expect(google).toHaveAccessibleDescription(label);
    await expect(pin).toHaveValue('123');
    await expect(pin).not.toHaveAttribute('aria-invalid','true');
    expect(await page.evaluate(()=>[window.__bootPopupCount,window.__bootSignIns||0,__bootWrites])).toEqual([i+1,0,[]]);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
  }
  await pin.fill('123456');
  await expect(feedback).toBeEmpty();
  await expect(google).toHaveAccessibleDescription(await page.evaluate(()=>i18nCore.t('join.existing')));
  await pin.press('Enter');
  await expect(page.locator('#app')).toBeVisible();
  await expect(pin).toHaveValue('');
  expect(await page.evaluate(()=>[cur,__bootSignIns])).toEqual(['AuditOwner',1]);
});

test('saved legacy shortcut and Add both render wants on the first visible My List frame',async({page})=>{
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const wants={Pikachu:'H',Dragonite:'H',Lapras:'M',Snom:'L'};
  await start(page,'en',{lists:{wishlist:wants}});
  await page.locator('#login-user').fill('AuditOwner');
  await page.locator('#login-pin').fill('123456');
  await page.locator('#login-btn').click();
  const rows=page.locator('#combined-list .wants-row');
  await expect(rows).toHaveCount(4);

  // Capture the first visible frame inside the document. A later account refresh
  // can fill an unrendered list before a locator in the test process sees it.
  await page.addInitScript(()=>{
    window.firstListFrame=new Promise(resolve=>{
      function sample(){
        const list=document.querySelector('#tab-mylist.active #combined-list');
        if(!list||!list.closest('.page').getBoundingClientRect().height)return requestAnimationFrame(sample);
        resolve([...list.querySelectorAll('.wants-row')].map(row=>row.innerText));
      }
      requestAnimationFrame(sample);
    });
  });
  for(const action of ['have','add']){
    await page.goto('./?action='+action);
    await expect(page.locator('#tab-mylist')).toBeVisible();
    const first=await page.evaluate(()=>window.firstListFrame);
    expect(first,action).toHaveLength(4);
    for(const name of Object.keys(wants))expect(first.some(text=>text.includes(name)),name).toBe(true);
    await expect(rows).toHaveCount(4);
    expect(new URL(page.url()).search).toBe('');
    if(action==='add')await expect(page.locator('#wants-add-name')).toBeFocused();
  }
  expect(errors).toEqual([]);
});

test('sign-in help and Legal release document scrolling before Privacy opens',async({page})=>{
  await page.setViewportSize({width:320,height:640});
  await start(page);
  const locked=()=>page.evaluate(()=>[document.documentElement,document.body].map(el=>getComputedStyle(el).overflowY==='hidden'));
  const state=value=>expect.poll(locked).toEqual([value,value]);
  await state(false);
  await openDetails(page);
  await state(true);
  await page.keyboard.press('Escape');
  await expect(page.locator('#login-health-modal')).toBeHidden();
  await state(false);
  const legal=page.locator('#app-legal-footer button');
  await legal.click();
  await expect(page.locator('#legal-dialog')).toBeVisible();
  await state(true);
  await page.locator('#legal-dialog').getByRole('button',{name:'Done',exact:true}).click();
  await expect(legal).toBeFocused();
  await state(false);
  await page.locator('#app-legal-footer a').click();
  await expect(page.locator('#privacy-title')).toHaveText('Privacy notice');
  await state(false);
  await expectLocalStyles(page);
});

test('published shortcuts and the retired have shortcut can load in sequence without relational style invalidation',async({page})=>{
  await page.setViewportSize({width:430,height:932});
  await start(page);
  await page.locator('#login-user').fill('AuditOwner');
  await page.locator('#login-pin').fill('123456');
  await page.locator('#login-btn').click();
  await expect(page.locator('#app')).toBeVisible();
  const urls=await page.evaluate(async()=>(await (await fetch('./manifest.json')).json()).shortcuts.map(s=>s.url));
  expect(urls).toEqual(['./?action=add','./?action=strings','./?action=browse','./?action=schedule']);
  const screens=['tab-mylist','tab-mylist','tab-find','tab-schedule','tab-mylist'];
  for(const [i,url] of [...urls,'./?action=have'].entries()){
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await expect(page.locator('#app')).toBeVisible();
    await expect(page.locator('#'+screens[i])).toBeVisible();
    await expect.poll(()=>new URL(page.url()).search).toBe('');
    if(url.endsWith('add')){
      await expect(page.locator('#wants-add-name')).toBeFocused();
      await page.keyboard.type('Lapras');
      await expect(page.locator('#wants-add-name')).toHaveValue('Lapras');
    }
    if(url.endsWith('strings')){
      await expect(page.locator('#product-share-search')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('#product-share-modal')).toBeHidden();
    }
  }
  await expectLocalStyles(page,'.wants-selection-context','.aw-dock');
});

async function openTrainerSearch(page,locale='en',transport){
  await start(page,locale,transport);
  await page.locator('#login-user').fill('AuditOwner');
  await page.locator('#login-pin').fill('123456');
  await page.locator('#login-btn').click();
  await page.locator('#nav-find').click();
  const field=page.locator('#find-trainer-input');
  await expect(field).toBeVisible();
  return field;
}

async function expectTrainerPrompt(field){
  await expect(field).toBeVisible();
  const layout=await field.evaluate(async input=>{
    await document.fonts.ready;
    const style=getComputedStyle(input);
    const hint=getComputedStyle(input,'::placeholder');
    const canvas=document.createElement('canvas').getContext('2d');
    canvas.font=['fontStyle','fontWeight','fontSize','fontFamily'].map(k=>hint[k]||style[k]).join(' ');
    const spacing=hint.letterSpacing||style.letterSpacing;
    canvas.letterSpacing=spacing==='normal'?'0px':spacing;
    return {
      shown:input.matches(':placeholder-shown')&&!!input.placeholder,
      needed:canvas.measureText(input.placeholder).width,
      available:input.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight),
      fits:document.documentElement.scrollWidth<=innerWidth
    };
  });
  expect(layout.shown).toBe(true);
  expect(layout.fits).toBe(true);
  expect.soft(layout.available,await field.getAttribute('placeholder')).toBeGreaterThanOrEqual(layout.needed);
}

for(const locale of ['en','de','es','ja']){
  test('trainer search hints fit alongside the live Favorite picker in '+locale,async({page})=>{
    await page.setViewportSize({width:320,height:640});
    const find=await openTrainerSearch(page,locale);
    const add=page.locator('#trainer-picker-controls [data-add-trainers]');
    await expect(add).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang',locale);
    for(const width of [320,360,390,430,480,481,768]){
      await page.setViewportSize({width,height:740});
      await expectTrainerPrompt(find);
      const a=await find.boundingBox(),b=await add.boundingBox();
      expect(b.y>=a.y+a.height||b.x>=a.x+a.width).toBe(true);
      expect(b.x+b.width).toBeLessThanOrEqual(width);
    }
    await page.setViewportSize({width:320,height:640});
    await add.click();
    await expect(page.locator('#favorite-picker')).toBeVisible();
    await expectTrainerPrompt(page.locator('#favorite-picker-search'));
    await page.locator('#favorite-picker [data-picker-close]').first().click();
    await expect(page.locator('#favorite-picker')).toHaveCount(0);
    await page.locator('#trainer-mode-favorites').click();
    const favorites=page.locator('#favorite-trainer-search');
    await expectTrainerPrompt(favorites);
    await favorites.fill('SomeoneWithALongTrainerName');
    const clear=page.locator('#favorite-trainer-search-clear');
    await expect(clear).toBeVisible();
    const rightPadding=await favorites.evaluate(el=>parseFloat(getComputedStyle(el).paddingRight));
    expect.soft(rightPadding).toBeGreaterThanOrEqual((await clear.boundingBox()).width);
    await clear.click();
    await expect(favorites).toHaveValue('');
    await expectTrainerPrompt(favorites);
  });
}

function selectedShares(page){
  return page.evaluate(()=>__bootReads.filter(key=>/^publicShares\/(Maple|MapleLeaf|Birch)$/.test(key)));
}

async function holdTrainerDirectory(page){
  const publicShares={};
  for(const [username,name] of [['Maple','Eevee'],['MapleLeaf','Snom'],['Birch','Lapras']]){
    publicShares[username]={version:1,username,profile:{},updatedAt:Date.now(),
      publishedListTypes:['wishlist','dynamax','gmax','costumes'],
      lists:{wishlist:{[name]:'H'},dynamax:{},gmax:{},costumes:{}}};
  }
  const input=await openTrainerSearch(page,'en',{publicShares});
  // Control only the remote data. Keep the app’s cache, debouncing,
  // first/partial match logic, keyboard events and navigation intact.
  await page.evaluate(()=>{
    const gate=new Promise(resolve=>window.__releaseLookup=resolve);
    providerTrainerDirectorySession=()=>'fixture:held';
    ensureProviderPublicShareClient=()=>({
      async read(){return {ok:false,status:'disabled'};},
      async listDirectory({query}){
        if(window.__retryDirectory)return {ok:true,handles:['Maple','MapleLeaf']};
        if(query==='maple')window.__lookingUpMaple=true;
        if(!query||query==='ma'||query==='maple'){
          if(await gate==='deny')throw Error('Synthetic directory unavailable');
        }
        return {ok:true,handles:['Maple','Birch']};
      }
    });
  });
  await input.fill('Maple');
  await page.waitForFunction(()=>window.__lookingUpMaple);
  return input;
}

for(const action of ['Clear','Escape','Enter then edit','Enter then switch tabs','Enter then clear on error','Enter']){
  test('delayed trainer directory respects '+action,async({page})=>{
    const input=await holdTrainerDirectory(page);
    const reset=page.locator('#find-trainer-clear');
    const stillOpen=action==='Enter';
    const directoryError=action.endsWith('error');
    const share=page.locator('#share-view');
    if(action.startsWith('Enter'))await input.press('Enter');
    if(action==='Clear'||directoryError)await reset.click();
    if(action==='Escape')await input.press('Escape');
    if(action==='Enter then edit')await input.fill('Birch');
    if(action==='Enter then switch tabs')await page.locator('#trainer-mode-favorites').click();
    await page.evaluate(async outcome=>{
      window.__releaseLookup(outcome);
      // Let the pending provider callbacks and the first paint settle.
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
    },directoryError?'deny':'ok');
    if(stillOpen){
      await expect(share).toHaveClass(/\bactive\b/);
      await expect(input).toHaveValue('Maple');
      await expect(page.locator('#share-list-out .share-pcard')).toContainText('Eevee');
      expect(await selectedShares(page)).toEqual(['publicShares/Maple']);
      return;
    }
    await expect(share).not.toHaveClass(/\bactive\b/);
    expect(await selectedShares(page)).toEqual([]);
    if(action==='Enter then switch tabs'){
      await expect(page.locator('#trainer-mode-favorites')).toHaveAttribute('aria-selected','true');
      await expect(page.locator('#favorite-trainer-search')).toBeVisible();
    }else{
      await expect(input).toBeFocused();
    }
    if(action==='Enter then edit'){
      await expect(input).toHaveValue('Birch');
      await expect(page.locator('#find-trainer-suggestions')).toContainText('Birch');
      return;
    }
    await expect(input).toHaveAttribute('aria-expanded','false');
    await expect(input).not.toHaveAttribute('aria-activedescendant',/.+/);
    if(action==='Clear'||directoryError){
      await expect(input).toHaveValue('');
      await expect(reset).toBeHidden();
      await expect(page.locator('#find-trainer-recovery')).toBeHidden();
      await expect(page.locator('#find-trainer-status')).toHaveText('');
    }
  });
}

test('Retry search returns to the trainer field and opens the chosen suggestion',async({page})=>{
  const input=await holdTrainerDirectory(page);
  await input.press('Enter');
  await page.evaluate(()=>window.__releaseLookup('deny'));
  const retry=page.getByRole('button',{name:'Retry search',exact:true});
  await expect(retry).toBeVisible();
  await expect(input).toHaveValue('Maple');
  await page.evaluate(()=>{window.__retryDirectory=true;});
  await retry.click();
  await expect(input).toBeFocused();
  await expect(retry).toBeHidden();
  const options=page.locator('#find-trainer-suggestions [role="option"]');
  await expect(options).toHaveCount(2);
  await options.filter({hasText:'MapleLeaf'}).click();
  await expect(page.locator('#share-view')).toHaveClass(/\bactive\b/);
  await expect(input).toHaveValue('MapleLeaf');
  await expect(page.locator('#share-list-out .share-pcard')).toContainText('Snom');
  expect(await selectedShares(page)).toEqual(['publicShares/MapleLeaf']);
});

test('trainer results keep the selected option, navigation and Add favorites clear',async({page})=>{
  const field=await openTrainerSearch(page,'en',{directory:['Maple','MapleLeaf','MapleSeed','MapleWood','MapleGlade','MapleWinds','MapleGrove','MapleRiver','Birch']});
  const nav=page.locator('#nav-find'),list=page.locator('#find-trainer-suggestions');
  const add=page.locator('#trainer-picker-controls [data-add-trainers]');
  const check=async()=>{
    const [menu,button,bar,header]=await Promise.all([list,add,nav,page.locator('#app>.topbar')].map(el=>el.boundingBox()));
    expect(menu.y).toBeGreaterThanOrEqual(header.y+header.height);
    expect(menu.y+menu.height).toBeLessThanOrEqual(bar.y);
    expect(button.y>=menu.y+menu.height||button.y+button.height<=menu.y||button.x>=menu.x+menu.width).toBe(true);
    await expect(field).toBeFocused();
    await expect(list.locator('[aria-selected="true"]')).toBeInViewport({ratio:0.98});
  };
  for(const height of [480,335,640]){
    await page.setViewportSize({width:320,height});
    await field.fill('Maple');
    await expect(list.getByRole('option')).toHaveCount(8);
    await expect(list).toHaveAttribute('data-placement',height===335?'above':'below');
    await check();
    await field.press('ArrowUp');
    await expect(list.getByRole('option').last()).toHaveAttribute('aria-selected','true');
    await check();
    await field.press('Escape');
    await expect(list).toBeHidden();
    await field.fill('Birch');
    await expect(list.getByRole('option')).toHaveCount(1);
    await check();
    await field.press('Escape');
  }
});

for(const [mode,query] of [['find-trainer','Maple'],['favorite-browse','Pika']]){
  test(mode+' keeps the active result visible after refocus, edits and keyboard resize',async({page})=>{
    await page.setViewportSize({width:320,height:568});
    const directory=['Maple','MapleLeaf','MapleSeed','MapleWood','MapleGlade','MapleWinds','MapleGrove','MapleRiver'];
    const publicShares={Maple:{version:1,username:'Maple',profile:{},updatedAt:Date.now(),
      publishedListTypes:['wishlist'],lists:{wishlist:{Eevee:'H'}}}};
    await openTrainerSearch(page,'en',{directory,publicShares});
    if(mode==='favorite-browse')await page.locator('#trainer-mode-pokemon').click();
    const input=page.locator('#'+mode+'-input'),menu=page.locator('#'+mode+'-suggestions');
    const rows=menu.getByRole('option');
    const expectActive=async index=>{
      await expect(input).toBeFocused();
      await expect(rows.nth(index)).toHaveAttribute('aria-selected','true');
      await expect(input).toHaveAttribute('aria-activedescendant',await rows.nth(index).getAttribute('id'));
      await expect.poll(()=>input.evaluate(el=>{
        const box=document.getElementById(el.getAttribute('aria-controls'));
        const selected=document.getElementById(el.getAttribute('aria-activedescendant'));
        const shown=node=>{
          if(!node)return false;
          const rect=node.getBoundingClientRect();
          return [rect.top+2,rect.bottom-2].every(y=>node.contains(document.elementFromPoint(rect.left+rect.width/2,y)));
        };
        return [el,box,selected,document.getElementById('nav-find')].every(shown);
      })).toBe(true);
    };
    await input.fill(query);
    await expect(rows.nth(7)).toBeAttached();
    await expectActive(0);
    await input.press('ArrowUp');
    await expectActive(-1);
    await input.press('Tab');
    await expect(menu).toBeHidden();
    await page.keyboard.press('Shift+Tab');
    await expectActive(0);
    await input.press('ArrowUp');
    await expectActive(-1);
    await input.fill(query.slice(0,-1));
    await expectActive(0);
    await input.press('ArrowDown');
    await input.press('ArrowDown');
    await expectActive(2);
    await page.setViewportSize({width:320,height:308});
    await expectActive(2);
    await input.fill(query);
    await expectActive(0);
    await input.press('ArrowUp');
    await expectActive(-1);
    await page.setViewportSize({width:320,height:568});
    await expectActive(-1);
    await input.press('ArrowDown');
    await expectActive(0);
    await input.press('Enter');
    await expect(menu).toBeHidden();
    if(mode==='find-trainer'){
      await expect(page.locator('#share-list-out .share-pcard')).toContainText('Eevee');
      expect(await selectedShares(page)).toEqual(['publicShares/Maple']);
    }else await expect(input).toHaveValue('Pikachu');
  });
}
