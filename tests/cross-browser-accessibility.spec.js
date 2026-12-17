const {test,expect}=require('@playwright/test');
const {mkdirSync}=require('node:fs');
const path=require('node:path');
const reviewDir=process.env.CROSS_BROWSER_REVIEW_DIR||'';
const {installLoginTransport}=require('./helpers/login-transport.cjs');

// Exercise the app's real bootstrap and auth observer with a deterministic
// signed-out provider. The history cases explicitly interrupt a later reload.
test.use({serviceWorkers:'block'});
test.beforeEach(async({page})=>{await installLoginTransport(page);});

async function captureReview(page,name){
  mkdirSync(reviewDir,{recursive:true});
  await page.screenshot({path:path.join(reviewDir,`${name}.png`),fullPage:false});
}

async function waitForApp(page){
  await page.waitForFunction(()=>typeof window.__pogoEnsureFullApp==='function');
  await page.evaluate(()=>window.__pogoEnsureFullApp('cross-browser-test'));
  await page.waitForFunction(()=>typeof openSettingsPanel==='function'&&typeof syncSettingsRoute==='function'&&window.__pogoStartup?.firebaseStartupSettledAt!==null);
}

async function establishAccount(page,name='CrossBrowserTrainer'){
  await page.waitForFunction(()=>_authStateKnown===true&&window.__pogoStartup?.firebaseStartupSettledAt!==null);
  await page.evaluate(username=>{
    managedSubscriptions?.unsubscribeByKey?.('public:loginDirectory');
    managedListenerLifecycle?.deactivateSession?.('cross_browser_fixture');
    managedListenerLifecycle?.clearSelectedTrainer?.('cross_browser_fixture');
    managedOwnedDataCoordinator?.reset?.();
    db=null;fbOn=false;managedFirebaseClient=null;
    cur=username;
    _authStateKnown=true;
    allData.users=allData.users||{};
    allData.users[username]=allData.users[username]||{};
    document.getElementById('login-pg').style.display='none';
    document.getElementById('app').style.display='flex';
    document.getElementById('top-un').textContent=username;
    document.getElementById('top-av').textContent='CB';
    syncPendingSettingsRouteAfterAuth();
  },name);
}

async function establishAccountDuringBoot(page,name='CrossBrowserTrainer'){
  await page.waitForFunction(()=>typeof window.__pogoEnsureFullApp==='function');
  await page.evaluate(()=>window.__pogoEnsureFullApp('cross-browser-boot-fixture'));
  await page.waitForFunction(()=>typeof syncSettingsRoute==='function'&&typeof syncPendingSettingsRouteAfterAuth==='function');
  await page.evaluate(username=>{
    cur=username;
    _authStateKnown=true;
    allData.users=allData.users||{};
    allData.users[username]=allData.users[username]||{};
    document.getElementById('login-pg').style.display='none';
    document.getElementById('app').style.display='flex';
    syncPendingSettingsRouteAfterAuth();
  },name);
}

async function installOrganizerFixture(page){
  await establishAccount(page,'CrossBrowserTrainer');
  await page.evaluate(()=>{
    localStorage.clear();
    auth={currentUser:{uid:'uid-cross-browser'}};
    trainerHistoryStore=PogoData.trainerHistoryStore.createTrainerHistoryStore({storage:localStorage,identity:{uid:'uid-cross-browser',username:'CrossBrowserTrainer'}});
    trainerHistoryStore.toggleFavorite('FavoriteTrainer');
    const trigger=document.createElement('button');
    trigger.id='cross-browser-organizer-trigger';
    trigger.type='button';
    trigger.textContent='Organize tags';
    document.body.appendChild(trigger);
    trigger.focus();
  });
}

async function expectContrastAtLeast(page,selector,minimum=4.5){
  const ratio=await page.locator(selector).evaluate(node=>{
    const parse=value=>{
      const parts=String(value).match(/[\d.]+/g)?.map(Number)||[];
      return parts.slice(0,3).map(channel=>channel/255);
    };
    const luminance=rgb=>rgb.map(value=>value<=.03928?value/12.92:((value+.055)/1.055)**2.4)
      .reduce((sum,value,index)=>sum+value*[.2126,.7152,.0722][index],0);
    const foreground=luminance(parse(getComputedStyle(node).color));
    let background=node;
    while(background&&getComputedStyle(background).backgroundColor==='rgba(0, 0, 0, 0)')background=background.parentElement;
    const backdrop=luminance(parse(getComputedStyle(background||document.body).backgroundColor));
    return(Math.max(foreground,backdrop)+.05)/(Math.min(foreground,backdrop)+.05);
  });
  expect(ratio,selector).toBeGreaterThanOrEqual(minimum);
}

test.describe('audit cross-browser contracts',()=>{
  test('BROWSER-01 Settings history traverses sections and closes consistently',async({page})=>{
    await page.setViewportSize({width:1024,height:800});
    await page.goto(`./?browser-01=${Date.now()}`,{waitUntil:'domcontentloaded'});
    await waitForApp(page);
    await establishAccount(page);
    await page.evaluate(()=>openSettingsPanel('account'));
    await expect(page).toHaveURL(/#settings\/profile$/);
    await page.locator('[data-settings-target="appearance"]').click();
    await expect(page).toHaveURL(/#settings\/appearance$/);
    await page.goBack();
    await expect(page).toHaveURL(/#settings\/profile$/);
    await expect(page.locator('[data-settings-section="profile"]')).toBeVisible();
    await page.goBack();
    await expect(page.locator('#settings-modal')).toBeHidden();
    await page.goForward();
    await expect(page.locator('[data-settings-section="profile"]')).toBeVisible();
    await page.goForward();
    await expect(page.locator('[data-settings-section="appearance"]')).toBeVisible();
    for(const section of ['security','tools','data']){
      await page.locator(`[data-settings-target="${section}"]`).click();
      await expect(page).toHaveURL(new RegExp(`#settings/${section}$`));
      await expect(page.locator(`[data-settings-section="${section}"]`)).toBeVisible();
    }
    await page.goBack();
    await expect(page.locator('[data-settings-section="tools"]')).toBeVisible();
    await page.goForward();
    await expect(page.locator('[data-settings-section="data"]')).toBeVisible();
    await page.locator('.settings-modal-close').click();
    await expect(page.locator('#settings-modal')).toBeHidden();
    await page.evaluate(()=>openSettingsPanel('account'));
    await expect(page.locator('[data-settings-section="data"]')).toBeVisible();
    await page.route('https://www.gstatic.com/firebasejs/**',route=>route.abort());
    await page.reload({waitUntil:'domcontentloaded'});
    await establishAccountDuringBoot(page);
    await expect(page).toHaveURL(/#settings\/data$/);
    await expect(page.locator('[data-settings-section="data"]')).toBeVisible();
    await page.goto(`./?browser-01-direct-close=${Date.now()}#settings/tools`,{waitUntil:'domcontentloaded'});
    await establishAccountDuringBoot(page);
    await expect(page.locator('[data-settings-section="tools"]')).toBeVisible();
    await page.locator('[data-settings-target="language"]').click();
    await page.locator('.settings-modal-close').click();
    await expect(page.locator('#settings-modal')).toBeHidden();
    await expect(page).not.toHaveURL(/#settings/);
  });

  test('BROWSER-01 mobile history returns to the Settings landing before leaving',async({page})=>{
    await page.setViewportSize({width:390,height:700});
    await page.goto(`./?browser-01-mobile=${Date.now()}`,{waitUntil:'domcontentloaded'});
    await waitForApp(page);
    await establishAccount(page);
    await page.evaluate(()=>openSettingsPanel('account'));
    await expect(page).toHaveURL(/#settings$/);
    await page.locator('[data-settings-target="appearance"]').click();
    await expect(page).toHaveURL(/#settings\/appearance$/);
    await expect(page.locator('[data-settings-section="appearance"]')).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/#settings$/);
    await expect(page.locator('.settings-nav')).toBeVisible();
    await page.goForward();
    await expect(page.locator('[data-settings-section="appearance"]')).toBeVisible();
    await page.locator('.settings-mobile-back').click();
    await expect(page).toHaveURL(/#settings$/);
    await expect(page.locator('.settings-nav')).toBeVisible();
    await page.goForward();
    await expect(page.locator('[data-settings-section="appearance"]')).toBeVisible();
    await page.route('https://www.gstatic.com/firebasejs/**',route=>route.abort());
    await page.reload({waitUntil:'domcontentloaded'});
    await establishAccountDuringBoot(page);
    await expect(page.locator('[data-settings-section="appearance"]')).toBeVisible();
  });

  test('BROWSER-02 signed-out Settings restores the concrete opener on Escape',async({page})=>{
    await page.goto(`./?browser-02=${Date.now()}`,{waitUntil:'domcontentloaded'});
    await waitForApp(page);
    const trigger=page.locator('#login-language-trigger');
    await trigger.focus();
    await trigger.press('Enter');
    await expect(page.locator('#settings-modal')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#settings-modal')).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('A11Y-02 public Settings controls render 48px targets and visible keyboard focus',async({page})=>{
    for(const width of [375,390,430]){
      await page.setViewportSize({width,height:844});
      await page.goto(`./?a11y-02=${width}-${Date.now()}`,{waitUntil:'domcontentloaded'});
      await waitForApp(page);
      await page.locator('#login-language-trigger').click();
      const select=page.locator('#settings-language');
      await page.locator('.settings-modal-close').focus();
      await page.keyboard.press('Tab');
      const geometry=await select.evaluate(node=>{
        const rect=node.getBoundingClientRect();
        const style=getComputedStyle(node);
        return{width:rect.width,height:rect.height,outlineStyle:style.outlineStyle,outlineWidth:parseFloat(style.outlineWidth),outlineOffset:parseFloat(style.outlineOffset)};
      });
      expect(geometry.height).toBeGreaterThanOrEqual(47.5);
      expect(geometry.outlineStyle).not.toBe('none');
      expect(geometry.outlineWidth).toBe(2);
      expect(geometry.outlineOffset).toBe(-1);
      await page.locator('#settings-search-language-override').check();
      expect((await page.locator('#settings-search-language').boundingBox())?.height).toBeGreaterThanOrEqual(47.5);
      for(const selector of ['.settings-modal-close','.language-override-toggle','.settings-mobile-back']){
        const box=await page.locator(selector).boundingBox();
        if(box){expect(box.width,selector).toBeGreaterThanOrEqual(47.5);expect(box.height,selector).toBeGreaterThanOrEqual(47.5);}
      }
    }
  });

  test('BROWSER-02 keyboard focus order stays on visible shell and Settings controls',async({page})=>{
    await page.setViewportSize({width:390,height:760});
    await page.goto(`./?browser-02-order=${Date.now()}`,{waitUntil:'domcontentloaded'});
    await waitForApp(page);
    await establishAccount(page);
    await page.locator('#account-trigger').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#account-settings-action')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-settings-target="profile"]')).toBeFocused();
    await page.locator('[data-settings-target="language"]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#settings-language-heading')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-settings-target="language"]')).toBeFocused();
  });

  test('BROWSER-02 representative navigation, autocomplete, and Admin focus stays visible',async({page,browserName})=>{
    await page.setViewportSize({width:1024,height:800});
    await page.goto(`./?browser-02-surfaces=${Date.now()}`,{waitUntil:'domcontentloaded'});
    await waitForApp(page);
    await establishAccount(page);
    await page.evaluate(()=>{
      allData.admins={CrossBrowserTrainer:true};
      document.getElementById('admin-tab').style.display='';
      switchTab('find');
      setTrainerDiscoveryMode('trainers');
    });
    const transitions=[
      ['#nav-mylist','#nav-find'],
      ['#nav-find','#nav-events'],
      ['#nav-events','#nav-more'],
      ['#nav-more','#trainer-mode-trainers'],
      ['#trainer-mode-trainers','#find-trainer-input']
    ];
    const keyboardTab=browserName==='webkit'?'Alt+Tab':'Tab';
    for(const [before,selector] of transitions){
      await page.locator(before).focus();
      await page.keyboard.press(keyboardTab);
      const control=page.locator(selector);
      await expect(control).toBeFocused();
      const focus=await control.evaluate(node=>{const style=getComputedStyle(node);return{visible:node.matches(':focus-visible'),outline:style.outlineStyle,width:parseFloat(style.outlineWidth),boxShadow:style.boxShadow};});
      expect(focus.visible,selector).toBe(true);
      expect(focus.outline!=='none'&&focus.width>=2||focus.boxShadow!=='none',selector).toBe(true);
    }
    await page.evaluate(()=>{cur=OWNER;auth={currentUser:{uid:'synthetic-focus-owner'}};allData.users[OWNER]={authUid:'synthetic-focus-owner',isOwner:true};switchTab('more');});
    const admin=page.locator('#more-admin-link');
    await expect(admin).toBeVisible();await admin.focus();await page.keyboard.press('Enter');
    await expect(page.locator('#tab-admin')).toHaveClass(/active/);
  });

  test('MOBILE-01 compact top bar keeps long account access in bounds',async({page})=>{
    for(const width of [320,360,375,390,393,412,430]){
      await page.setViewportSize({width,height:844});
      await page.goto(`./?mobile-01=${width}-${Date.now()}`,{waitUntil:'domcontentloaded'});
      await waitForApp(page);
      await establishAccount(page,'SehrLangerTrainernameMitUnicode日本語');
      await page.evaluate(()=>{
        allData.admins={SehrLangerTrainernameMitUnicode日本語:true};
        document.getElementById('admin-tab').style.display='';
        document.getElementById('sync-pill').classList.add('local-only');
        document.getElementById('slbl').textContent='Local only';
        document.getElementById('sync-pill').setAttribute('aria-label','Local only. Open save status details');
        document.documentElement.dataset.theme=innerWidth===390?'dark':'light';
      });
      const geometry=await page.evaluate(()=>{
        const bar=document.querySelector('.topbar').getBoundingClientRect();
        const logo=document.querySelector('.logo').getBoundingClientRect();
        const trigger=document.getElementById('account-trigger').getBoundingClientRect();
        const controls=[...document.querySelectorAll('.topbar-r button:not([hidden]),.topbar-r [role="button"]')]
          .filter(node=>getComputedStyle(node).display!=='none')
          .map(node=>({id:node.id,width:node.getBoundingClientRect().width,height:node.getBoundingClientRect().height,left:node.getBoundingClientRect().left,right:node.getBoundingClientRect().right}));
        return{viewport:innerWidth,bar:{left:bar.left,right:bar.right},logo:{left:logo.left,right:logo.right},trigger:{left:trigger.left,right:trigger.right,width:trigger.width,height:trigger.height},controls};
      });
      expect(geometry.bar.left).toBeGreaterThanOrEqual(-.5);
      expect(geometry.bar.right).toBeLessThanOrEqual(width+.5);
      expect(geometry.logo.right).toBeLessThanOrEqual(geometry.trigger.left+.5);
      expect(geometry.trigger.left).toBeGreaterThanOrEqual(-.5);
      expect(geometry.trigger.right).toBeLessThanOrEqual(width+.5);
      expect(geometry.trigger.width).toBeGreaterThanOrEqual(47.5);
      expect(geometry.trigger.height).toBeGreaterThanOrEqual(47.5);
      for(const control of geometry.controls.filter(control=>['sync-pill','bell-btn','theme-toggle','account-trigger'].includes(control.id))){
        expect(control.left,control.id).toBeGreaterThanOrEqual(-.5);
        expect(control.right,control.id).toBeLessThanOrEqual(width+.5);
        expect(control.width,control.id).toBeGreaterThanOrEqual(47.5);
        expect(control.height,control.id).toBeGreaterThanOrEqual(47.5);
      }
      if(reviewDir&&width===375)await captureReview(page,'mobile-375-header-corrected');
      await page.evaluate(()=>openAccountMenu());
      await expect(page.locator('#account-popover')).toBeVisible();
      const menu=await page.locator('#account-popover').boundingBox();
      expect(menu).not.toBeNull();
      expect(menu.x).toBeGreaterThanOrEqual(-.5);
      expect(menu.x+menu.width).toBeLessThanOrEqual(width+.5);
      await expect(page.locator('#account-settings-action')).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(page.locator('#account-trigger')).toBeFocused();
      if(width===390){
        await page.evaluate(()=>{cur='SehrLangerTrainernameMitUnicode日本語';openAccountMenu();});
        await page.mouse.click(2,400);
        await expect(page.locator('#account-popover')).toBeHidden();
        await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));
        await page.evaluate(()=>{cur='SehrLangerTrainernameMitUnicode日本語';openAccountMenu();});
        await expect(page.locator('#account-popover')).toBeVisible();
        const scrolledMenu=await page.locator('#account-popover').boundingBox();
        expect(scrolledMenu).not.toBeNull();
        expect(scrolledMenu.y).toBeGreaterThanOrEqual(-.5);
        expect(scrolledMenu.y+scrolledMenu.height).toBeLessThanOrEqual(844+.5);
        await page.keyboard.press('Escape');
      }
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  });

  test('A11Y-01 zoom-enabled effective narrow width keeps shell and Admin navigation operable',async({page})=>{
    await page.setViewportSize({width:360,height:900});
    await page.goto(`./?a11y-01-zoom=${Date.now()}`,{waitUntil:'domcontentloaded'});
    await waitForApp(page);
    await establishAccount(page,'ZoomedOwnerTrainerName');
    await page.evaluate(()=>{
      allData.admins={ZoomedOwnerTrainerName:true};
      document.getElementById('admin-tab').style.display='';
    });
    const shell=await page.evaluate(()=>({
      scrollWidth:document.documentElement.scrollWidth,
      clientWidth:document.documentElement.clientWidth,
      viewportMeta:document.querySelector('meta[name="viewport"]')?.content||'',
      trigger:document.getElementById('account-trigger').getBoundingClientRect().toJSON(),
      brand:document.querySelector('.logo').getBoundingClientRect().toJSON()
    }));
    expect(shell.scrollWidth).toBeLessThanOrEqual(shell.clientWidth);
    expect(shell.viewportMeta).not.toMatch(/user-scalable\s*=\s*no|maximum-scale\s*=\s*1/i);
    expect(shell.trigger.right).toBeLessThanOrEqual(shell.clientWidth+.5);
    expect(shell.brand.right).toBeLessThanOrEqual(shell.trigger.left+.5);
    await page.locator('#account-trigger').click({force:true});
    await expect(page.locator('#account-settings-action')).toBeFocused();
    await page.keyboard.press('Escape');
    await page.evaluate(()=>{
      document.querySelectorAll('.page').forEach(node=>node.classList.remove('active'));
      document.getElementById('tab-admin').classList.add('active');
      setAdminSection('overview');
    });
    await expect(page.locator('[data-admin-section="overview"]')).toBeVisible();
    await page.locator('[data-admin-target="members"]').click();
    await expect(page.locator('[data-admin-section="members"]')).toBeVisible();
  });

  test('A11Y-03 feedback stays bounded, polite, focus-safe, and operable',async({page,browserName})=>{
    const sizes=[[320,568],[360,640],[375,667],[390,844],[430,932]];
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      await page.goto(`./?feedback=${width}-${height}-${Date.now()}`,{waitUntil:'domcontentloaded'});
      await waitForApp(page);
      await establishAccount(page);
      const hiddenState=await page.locator('#undo-toast').evaluate(node=>({display:getComputedStyle(node).display,buttonTabIndex:node.querySelector('button').tabIndex}));
      expect(hiddenState.display).toBe('none');
      expect(hiddenState.buttonTabIndex).toBe(0);
      await page.evaluate(()=>{switchTab('mylist');setWantsFindOpen(true);});
      const filter=page.locator('#combined-filter');
      await filter.focus();
      await page.evaluate(()=>showUndo('Pikachu'));
      await expect(filter).toBeFocused();
      const undo=page.locator('.undo-btn');
      const undoBox=await undo.boundingBox();
      expect(undoBox?.width).toBeGreaterThanOrEqual(47.5);
      expect(undoBox?.height).toBeGreaterThanOrEqual(47.5);
      const geometry=await page.locator('#undo-toast').evaluate(node=>{
        const rect=node.getBoundingClientRect(),style=getComputedStyle(node);
        return{left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom,pointerEvents:style.pointerEvents};
      });
      expect(geometry.left).toBeGreaterThanOrEqual(11.5);
      expect(geometry.right).toBeLessThanOrEqual(width-11.5);
      expect(geometry.top).toBeGreaterThanOrEqual(-.5);
      expect(geometry.bottom).toBeLessThanOrEqual(height+.5);
      expect(geometry.pointerEvents).toBe('none');
      expect(await undo.evaluate(node=>getComputedStyle(node).pointerEvents)).toBe('auto');
      await undo.focus();
      await page.evaluate(()=>hideUndo({restoreFocus:true}));
      await page.waitForTimeout(40);
      await expect(filter).toBeFocused();
      await expect(page.locator('#undo-toast')).toBeHidden();

      await page.evaluate(async()=>{
        const button=document.createElement('button');
        button.id='copy-feedback-fixture';button.type='button';button.textContent='Copy';button.setAttribute('aria-label','Copy search');
        document.body.appendChild(button);button.focus();
        copyText=async()=>{};
        await copyStr('1,2,3',button);
        await copyStr('1,2,3',button);
      });
      await expect(page.locator('#copy-feedback-fixture')).toBeFocused();
      await expect(page.locator('#feedback-status')).not.toBeEmpty();
      await expect(page.locator('#toast')).toBeVisible();
      expect(await page.locator('#toast').getAttribute('role')).toBeNull();
      expect(await page.locator('#copy-feedback-fixture').getAttribute('aria-label')).toBe('Copy search');
      await page.evaluate(()=>{showUndo('Stacked feedback');showUpdateBanner();document.getElementById('sync-banner').hidden=false;});
      for(const selector of ['.update-banner-btn','.update-banner-dismiss','.sync-banner-btn','.sync-banner-dismiss']){
        const box=await page.locator(selector).boundingBox();
        expect(box?.width,selector).toBeGreaterThanOrEqual(47.5);
        expect(box?.height,selector).toBeGreaterThanOrEqual(47.5);
      }
      const feedbackGeometry=await page.locator('#feedback-stack').evaluate(stack=>{
        const stackRect=stack.getBoundingClientRect();
        const surfaces=[...stack.children].filter(node=>!node.hidden).map(node=>{
          const rect=node.getBoundingClientRect();
          return{id:node.id,top:rect.top,bottom:rect.bottom,left:rect.left,right:rect.right};
        }).sort((a,b)=>a.top-b.top);
        return{stack:{top:stackRect.top,bottom:stackRect.bottom,left:stackRect.left,right:stackRect.right},surfaces};
      });
      expect(feedbackGeometry.stack.left).toBeGreaterThanOrEqual(11.5);
      expect(feedbackGeometry.stack.right).toBeLessThanOrEqual(width-11.5);
      for(let index=1;index<feedbackGeometry.surfaces.length;index++){
        expect(feedbackGeometry.surfaces[index].top-feedbackGeometry.surfaces[index-1].bottom).toBeGreaterThanOrEqual(7.5);
      }
      if(reviewDir)await captureReview(page,`feedback-stack-${width}x${height}`);
    }
  });

  test('A11Y-04 and A11Y-06 Login, skip navigation, and request access are keyboard semantic',async({page})=>{
    await page.setViewportSize({width:320,height:568});
    await page.goto(`./?login-semantics=${Date.now()}`,{waitUntil:'domcontentloaded'});
    await waitForApp(page);
    const loginGeometry=await page.evaluate(()=>{
      const language=document.getElementById('login-language-trigger').getBoundingClientRect();
      const card=document.querySelector('#login-pg .lcard').getBoundingClientRect();
      return{language:language.toJSON(),card:card.toJSON(),overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth};
    });
    expect(loginGeometry.overflow).toBe(false);
    expect(loginGeometry.language.right).toBeLessThanOrEqual(310.5);
    expect(loginGeometry.card.left).toBeGreaterThanOrEqual(9.5);
    expect(loginGeometry.card.right).toBeLessThanOrEqual(310.5);
    expect(loginGeometry.card.top-loginGeometry.language.bottom).toBeGreaterThanOrEqual(9.5);
    if(reviewDir)await captureReview(page,'login-composition-320x568');
    const username=page.getByRole('combobox',{name:'Username',exact:true});
    await expect(username).toHaveAttribute('id','login-user');
    await username.fill('Cross');
    const hint=page.locator('#login-user-hint');
    await expect(hint).toBeVisible();
    await expect(hint).toContainText('No matching approved usernames');
    await expect(username).toHaveAttribute('aria-expanded','false');
    await expect(page.locator('#login-user-suggestions [role=option]')).toHaveCount(0);
    await username.fill('Audit');
    await expect(hint).toBeHidden();
    await expect(username).toHaveAttribute('aria-expanded','true');
    await expect(page.getByRole('option',{name:/AuditOwner/,selected:true})).toBeVisible();
    await username.press('Escape');
    await expect(username).toHaveAttribute('aria-expanded','false');
    await expect(page.locator('#login-user-suggestions')).toBeHidden();
    await expect(page.getByLabel('PIN',{exact:true})).toHaveAttribute('autocomplete','current-password');
    const request=page.getByRole('button',{name:'New to Apri?',exact:true});
    const requestBox=await request.boundingBox();
    expect(requestBox?.height).toBeGreaterThanOrEqual(47.5);
    await request.focus();
    await request.press('Enter');
    await expect(page.locator('#req-form-card')).toBeVisible();
    await expect(page.locator('#request-heading')).toHaveText('Requests paused');
    await expect(page.locator('#req-username')).toBeHidden();
    await expect(page.locator('#request-google')).toBeHidden();
    await expect(page.locator('#request-refresh')).toBeHidden();
    await expect(page.locator('#request-send')).toBeHidden();
    await page.locator('.req-back').click();
    await expect(request).toBeFocused();
    // Exercise the separate approval fixture without enabling enrollment on the release page.
    await page.route('**/application.js*',async route=>{
      const response=await route.fetch();
      const source=await response.text();
      const declaration='const googleAdmission=window.PogoDomain.googleAdmission;';
      expect(source).toContain(declaration);
      await route.fulfill({response,body:source.replace(declaration,declaration+"window.__APRI_SIGN_IN_AUTHORITY__='google-reviewed-rtdb-v1';")});
    });
    await page.reload();
    await request.press('Enter');
    await expect(page.locator('#req-form-card')).toBeVisible();
    await expect(page.locator('#request-google')).toHaveAccessibleName('Continue with Google');
    await expect(page.locator('#request-send')).toBeHidden();
    await expect(page.getByLabel('Your Pok\u00e9mon GO trainer name')).toBeVisible();
    await expect(page.locator('#login-err')).toHaveAttribute('role','alert');
    await expect(page.locator('#req-err')).toHaveAttribute('role','alert');
    await page.locator('.req-back').click();
    const skip=page.locator('.skip-link');
    await skip.focus();
    await skip.press('Enter');
    await expect(page.locator('#main-content')).toBeFocused();
  });

  test('A11Y-05 confirmed light-theme metadata meets text contrast',async({page})=>{
    await page.goto(`./?contrast=${Date.now()}`,{waitUntil:'domcontentloaded'});
    await waitForApp(page);
    await page.evaluate(()=>{
      document.documentElement.dataset.theme='light';
      for(const trait of ['xxl','xxs']){
        const node=document.createElement('span');node.id=`contrast-${trait}`;node.className=`myrow-trait ${trait}`;node.textContent=trait.toUpperCase();
        node.style.cssText='display:inline-block;background:var(--card);font-size:10px;padding:4px';document.body.appendChild(node);
      }
    });
    await expectContrastAtLeast(page,'#login-pg .brand-disclaimer');
    await expectContrastAtLeast(page,'#contrast-xxl');
    await expectContrastAtLeast(page,'#contrast-xxs');
  });

  test('A11Y-06 both Pok\u00e9mon comboboxes expose and clear active options with keyboard input',async({page})=>{
    await page.setViewportSize({width:390,height:844});
    await page.goto(`./?autocomplete-a11y=${Date.now()}`,{waitUntil:'domcontentloaded'});
    await waitForApp(page);
    await establishAccount(page);
    await page.evaluate(()=>{allData.wishlist.CrossBrowserTrainer={};myListType='wishlist';buildAcItems();switchTab('mylist');});
    const add=page.locator('#wants-add-name');
    await add.fill('pika');
    await expect(add).toHaveAttribute('aria-expanded','true');
    await add.press('ArrowDown');
    const activeId=await add.getAttribute('aria-activedescendant');
    expect(activeId).toMatch(/^wants-add-name-suggestions-\d+$/);
    await expect(page.locator(`#${activeId}`)).toHaveAttribute('aria-selected','true');
    await add.press('Enter');
    await expect(add).toHaveAttribute('aria-expanded','false');
    await expect(add).not.toHaveAttribute('aria-activedescendant',/.+/);
    await expect(add).not.toHaveValue('');
    await expect(page.locator('#combined-editor-modal')).toBeVisible();
    await expect(page.locator('#combined-priorities input:checked')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('#combined-editor-modal')).toBeHidden();
    await expect(add).toBeFocused();

    const legacyRoundTrip=await page.evaluate(()=>{
      allData.costumes.CrossBrowserTrainer={'Pikachu Varsity Jacket':'H'};
      myListType='costumes';buildAcItems();
      const entry=currentListEntries('costumes')[0];
      return{
        displayName:entry?.dn,
        duplicateSelectable:acItems.filter(item=>item.catalogId==='pokemon:25:costume:PIKACHU_WCS_2025').length,
        storedKeys:Object.keys(allData.costumes.CrossBrowserTrainer)
      };
    });
    expect(legacyRoundTrip).toEqual({displayName:'Pikachu (Worlds 2025)',duplicateSelectable:0,storedKeys:['Pikachu Varsity Jacket']});

    await page.evaluate(()=>{switchTab('find');setTrainerDiscoveryMode('pokemon');});
    const browse=page.locator('#favorite-browse-input');
    const catalogContract=await page.evaluate(()=>{
      const items=favoriteBrowseCatalog(),byId=id=>items.filter(item=>item.catalogId===id);
      const flying=['PIKACHU_COSTUME_2020','PIKACHU_FLYING_5TH_ANNIV','PIKACHU_FLYING_OKINAWA','PIKACHU_FLYING_01','PIKACHU_FLYING_02','PIKACHU_FLYING_03','PIKACHU_FLYING_04'];
      return{
        wcs2025:byId('pokemon:25:costume:PIKACHU_WCS_2025').length,
        willow:byId('pokemon:25:costume:PIKACHU_ANNIVERSARY_2026').length,
        flying:flying.map(id=>byId(`pokemon:25:costume:${id}`).length)
      };
    });
    expect(catalogContract).toEqual({wcs2025:1,willow:1,flying:[1,1,1,1,1,1,1]});
    await browse.fill('Varsity Jacket');
    await expect(page.locator('#favorite-browse-suggestions .ac-item')).toHaveCount(1);
    await expect(page.locator('#favorite-browse-suggestions .ac-item')).toContainText('Worlds 2025');
    await browse.fill('pika');
    await expect(browse).toHaveAttribute('aria-expanded','true');
    const browseOptions=page.locator('#favorite-browse-suggestions .ac-item');
    expect(await browseOptions.count()).toBeGreaterThan(8);
    for(let index=0;index<9;index++)await browse.press('ArrowDown');
    await expect(browse).toHaveAttribute('aria-activedescendant','favorite-browse-option-9');
    const activeBox=await page.locator('#favorite-browse-option-9').boundingBox();
    const listBox=await page.locator('#favorite-browse-suggestions').boundingBox();
    expect(activeBox.y).toBeGreaterThanOrEqual(listBox.y-1);
    expect(activeBox.y+activeBox.height).toBeLessThanOrEqual(listBox.y+listBox.height+1);
    await browse.press('Enter');
    await expect(browse).toHaveAttribute('aria-expanded','false');
    await expect(page.locator('#favorite-browse-clear')).toBeVisible();
    const clearBox=await page.locator('#favorite-browse-clear').boundingBox();
    expect(clearBox?.width).toBeGreaterThanOrEqual(47.5);
    expect(clearBox?.height).toBeGreaterThanOrEqual(47.5);
    await browse.press('Escape');
    await expect(browse).toBeFocused();
  });

  test('dialog and account surfaces contain focus and restore their concrete opener',async({page})=>{
    await page.setViewportSize({width:390,height:700});
    await page.goto(`./?dialog-focus=${Date.now()}`,{waitUntil:'domcontentloaded'});
    await waitForApp(page);
    await installOrganizerFixture(page);
    await page.evaluate(()=>openTrainerOrganizer('FavoriteTrainer',document.getElementById('cross-browser-organizer-trigger')));
    await expect(page.locator('#trainer-organizer-modal')).toBeVisible();
    await expect(page.locator('.organizer-close')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('.organizer-actions .bpri')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('#trainer-organizer-modal')).toBeHidden();
    await expect(page.locator('#cross-browser-organizer-trigger')).toBeFocused();
    await page.locator('#account-trigger').click();
    await expect(page.locator('#account-settings-action')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('#account-trigger')).toBeFocused();
  });

  test('account sync recovery is keyboard operable and exposes only a bounded mobile diagnostic',async({page})=>{
    await page.setViewportSize({width:1024,height:760});
    await page.goto(`./?sync-recovery-a11y=${Date.now()}`,{waitUntil:'domcontentloaded'});
    await waitForApp(page);await establishAccount(page,'DiagnosticOwner');
    const initial=await page.evaluate(()=>{
      auth={currentUser:{uid:'uid-sync-diagnostic'}};accountSyncEligibleUid='uid-sync-diagnostic';
      managedAccountSyncRuntime={ownerUid:'uid-sync-diagnostic',projectionReady:false};
      accountSyncUiState=Object.freeze({state:'sync-error',eligible:true,active:true,listenerState:'failed',listenerHealthy:false,controllerHealthy:false,pendingCount:0,blockedCount:0,conflictCount:0,recoveryCandidateCount:0,lastError:'account-sync/listener-failed',lastErrorCategory:'listener'});
      accountSyncRecoveryState=Object.freeze({status:'idle',attempt:0,code:'account-sync/none'});_syncStatusCurrent='online';refreshSyncUi();
      return{diagnostic:document.getElementById('trainer-sync-diagnostic').textContent,diagnosticHidden:document.getElementById('trainer-sync-diagnostic').hidden,recoveryHidden:document.getElementById('trainer-sync-recovery').hidden,recoveryLabel:document.getElementById('trainer-sync-recovery-label').textContent};
    });
    expect(initial.diagnosticHidden).toBe(false);expect(initial.recoveryHidden).toBe(false);expect(initial.recoveryLabel).toBe('Restart sync');expect(initial.diagnostic).toContain('account-sync/listener-failed');expect(initial.diagnostic).toContain(await page.evaluate(()=>clientReleaseDomain.RELEASE_ID));expect(initial.diagnostic).not.toContain('DiagnosticOwner');expect(initial.diagnostic).not.toContain('uid-sync-diagnostic');
    const pill=page.locator('#sync-pill');await pill.focus();await expect(pill).toBeFocused();
    await page.evaluate(()=>{window.__syncActivationCount=0;openSyncDetail=()=>{window.__syncActivationCount++;};});
    await page.keyboard.press('Enter');await page.keyboard.press('Space');expect(await page.evaluate(()=>window.__syncActivationCount)).toBe(2);
    await page.setViewportSize({width:390,height:844});
    const mobile=await page.evaluate(()=>{
      getAccountSyncRecoveryCoordinator();
      accountSyncRecoveryState=Object.freeze({status:'running',attempt:1,code:'account-sync/recovery-running'});
      accountSyncRecoveryStateBinding=accountSyncRecoveryPresentationBinding(accountSyncRecoverySessionBinding);refreshSyncUi();
      const bound={buttonDisabled:document.getElementById('trainer-sync-recovery').disabled,busy:document.getElementById('sync-pill').getAttribute('aria-busy'),status:accountSyncEffectiveRecoveryState().status};
      accountSyncRuntimeGeneration++;refreshSyncUi();
      return{overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,pill:document.getElementById('sync-pill').getBoundingClientRect().toJSON(),bound,afterRuntimeReplacement:{buttonDisabled:document.getElementById('trainer-sync-recovery').disabled,busy:document.getElementById('sync-pill').getAttribute('aria-busy'),status:accountSyncEffectiveRecoveryState().status}};
    });
    expect(mobile.overflow).toBe(false);expect(mobile.pill.width).toBeGreaterThanOrEqual(44);expect(mobile.pill.height).toBeGreaterThanOrEqual(44);expect(mobile.bound).toEqual({buttonDisabled:true,busy:'true',status:'running'});expect(mobile.afterRuntimeReplacement).toEqual({buttonDisabled:false,busy:'false',status:'idle'});
    const staleRuntimeProgress=await page.evaluate(async()=>{
      let releaseRetry,retryStarted=false,replacementStops=0;
      const retryGate=new Promise(resolve=>{releaseRetry=resolve;});
      auth={currentUser:{uid:'uid-runtime-race'}};cur='RuntimeRace';accountSyncEligibleUid='uid-runtime-race';
      const retained=Object.freeze({state:'sync-error',eligible:true,active:true,listenerState:'healthy',listenerHealthy:true,controllerHealthy:true,pendingCount:0,blockedCount:1,recoverableBlockedCount:1,unsafeBlockedCount:0,blockedCategories:['historical-acknowledgement'],blockedErrorCode:'account-sync/committed-entity-invalid',conflictCount:0,recoveryCandidateCount:0,lastError:'account-sync/committed-entity-invalid',lastErrorCategory:'blocked-operation'});
      managedAccountSyncRuntime={ownerUid:'uid-runtime-race',projectionReady:true,async snapshot(){return retained;},async retryBlocked(){retryStarted=true;await retryGate;return{ok:true,retried:1};}};
      accountSyncUiState=retained;invalidateAccountSyncRecovery('runtime_race_setup');
      const pending=performAccountSyncRecovery();while(!retryStarted)await Promise.resolve();
      const runningBinding=accountSyncRecoveryStateBinding;
      accountSyncRuntimeGeneration++;
      managedAccountSyncRuntime={ownerUid:'uid-runtime-race',projectionReady:true,async snapshot(){return{...retained,state:'saved',blockedCount:0,recoverableBlockedCount:0,blockedErrorCode:'',lastError:'',lastErrorCategory:''};},async stop(){replacementStops++;}};
      accountSyncUiState=await managedAccountSyncRuntime.snapshot();releaseRetry();
      const result=await pending;
      return{resultCode:result.code,rawStatus:accountSyncRecoveryState.status,effectiveStatus:accountSyncEffectiveRecoveryState().status,bindingUnchanged:accountSyncRecoveryStateBinding===runningBinding,replacementStops};
    });
    expect(staleRuntimeProgress).toEqual({resultCode:'account-sync/session-changed',rawStatus:'running',effectiveStatus:'idle',bindingUnchanged:true,replacementStops:0});
    const switched=await page.evaluate(async()=>{
      let releaseSnapshot,snapshotRequested=false,oldStops=0,replacementStops=0;
      const snapshotGate=new Promise(resolve=>{releaseSnapshot=resolve;});
      auth={currentUser:{uid:'uid-old-session'}};cur='OldSession';accountSyncEligibleUid='uid-old-session';
      accountSyncUiState=Object.freeze({state:'sync-error',eligible:true,active:true,listenerState:'failed',listenerHealthy:false,controllerHealthy:false,pendingCount:0,blockedCount:0,conflictCount:0,recoveryCandidateCount:0,lastError:'account-sync/listener-failed',lastErrorCategory:'listener'});
      managedAccountSyncRuntime={ownerUid:'uid-old-session',projectionReady:false,async snapshot(){snapshotRequested=true;await snapshotGate;return accountSyncUiState;},async stop(){oldStops++;}};
      invalidateAccountSyncRecovery('browser_race_setup');
      const pending=performAccountSyncRecovery();while(!snapshotRequested)await Promise.resolve();
      resetSessionTransientUi('browser_account_switch');auth={currentUser:{uid:'uid-new-session'}};cur='NewSession';accountSyncEligibleUid='uid-new-session';
      managedAccountSyncRuntime={ownerUid:'uid-new-session',projectionReady:true,async snapshot(){return{state:'saved',eligible:true,active:true,listenerState:'healthy',listenerHealthy:true,controllerHealthy:true,pendingCount:0,blockedCount:0,conflictCount:0,recoveryCandidateCount:0};},async stop(){replacementStops++;}};
      accountSyncUiState=await managedAccountSyncRuntime.snapshot();releaseSnapshot();
      const result=await pending;
      return{resultCode:result.code,recoveryStatus:accountSyncEffectiveRecoveryState().status,rawRecoveryStatus:accountSyncRecoveryState.status,oldStops,replacementStops,owner:managedAccountSyncRuntime.ownerUid};
    });
    expect(switched).toEqual({resultCode:'account-sync/session-changed',recoveryStatus:'idle',rawRecoveryStatus:'idle',oldStops:0,replacementStops:0,owner:'uid-new-session'});
  });

  test('projection-incomplete preserved review exposes restart before saved-copy review',async({page})=>{
    await page.setViewportSize({width:390,height:844});
    await page.goto(`./?preserved-review-restart=${Date.now()}`,{waitUntil:'domcontentloaded'});
    await waitForApp(page);await establishAccount(page,'StandaloneOwner');
    const before=await page.evaluate(async()=>{
      auth={currentUser:{uid:'uid-standalone-review'}};cur='StandaloneOwner';accountSyncEligibleUid='uid-standalone-review';
      managedAccountSyncRuntime={ownerUid:'uid-standalone-review',projectionReady:false};
      accountSyncUiState=Object.freeze({state:'review-required',eligible:true,active:true,listenerState:'healthy',listenerHealthy:true,controllerHealthy:true,pendingCount:0,blockedCount:0,conflictCount:0,recoveryCandidateCount:66,lastError:'',lastErrorCategory:''});
      invalidateAccountSyncRecovery('standalone_review_setup');refreshSyncUi();
      const plan=accountSyncCurrentRecoveryPlan();
      window.__standaloneRecoveryRoute=[];requestAccountSyncRecovery=async()=>window.__standaloneRecoveryRoute.push('recover');openAccountSettingsSection=section=>window.__standaloneRecoveryRoute.push(`settings:${section}`);await openSyncDetail();
      return{action:plan.action,category:plan.category,code:plan.code,recoveryHidden:document.getElementById('trainer-sync-recovery').hidden,recoveryLabel:document.getElementById('trainer-sync-recovery-label').textContent,reviewHidden:document.getElementById('trainer-sync-preserved-review').hidden,route:window.__standaloneRecoveryRoute};
    });
    expect(before).toEqual({action:'restart-runtime',category:'projection',code:'account-sync/review-not-ready',recoveryHidden:false,recoveryLabel:'Restart sync',reviewHidden:true,route:['recover']});

    const after=await page.evaluate(async()=>{
      managedAccountSyncRuntime.projectionReady=true;refreshSyncUi();await openSyncDetail();
      const plan=accountSyncCurrentRecoveryPlan();
      return{action:plan.action,category:plan.category,recoveryHidden:document.getElementById('trainer-sync-recovery').hidden,reviewHidden:document.getElementById('trainer-sync-preserved-review').hidden,reviewText:document.getElementById('trainer-sync-preserved-review-count').textContent,ready:accountSyncPreservedReviewReady(),route:window.__standaloneRecoveryRoute};
    });
    expect(after.action).toBe('none');expect(after.category).toBe('review-required');expect(after.recoveryHidden).toBe(true);expect(after.reviewHidden).toBe(false);expect(after.reviewText).toContain('66');expect(after.ready).toBe(true);expect(after.route).toEqual(['recover','settings:data']);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth)).toBe(false);
  });

  test('preserved review names real differences before offering the saved-copy action',async({page})=>{
    await page.setViewportSize({width:390,height:844});
    await page.goto(`./?preserved-review-details=${Date.now()}`,{waitUntil:'domcontentloaded'});
    await waitForApp(page);
    const result=await page.evaluate(async()=>{
      const identity={surface:'my-list',lane:'wishlist',catalogId:'pokemon:150:standard:legacy:Mewtwo'};
      let current={identity,values:{priority:'H',sortOrder:2,note:'current note',backgroundId:''}};
      const candidates=[
        {candidateId:'candidate_order',entityType:'tradeEntry',entityId:'same',identity,values:{...current.values,sortOrder:100000},source:'legacy-remote'},
        {candidateId:'candidate_note',entityType:'tradeEntry',entityId:'same',identity,values:{...current.values,note:'older note'},source:'legacy-remote'},
        {candidateId:'candidate_delete',entityType:'tradeEntry',entityId:'same',identity,values:current.values,source:'legacy-queue',reason:'queued-delete-requires-review'},
        {candidateId:'candidate_removed',entityType:'tradeEntry',entityId:'removed',identity,values:current.values,source:'legacy-remote'}
      ];
      let writes=0;
      const runtime={ownerUid:'synthetic-owner',async listRecoveryCandidates(){return candidates;},async completeRecoveryReviews(){writes++;return{ok:true};}};
      const authority={mode:'canonical-review',uid:'synthetic-owner',runtime,controller:{getEntity(type,id){return id==='same'?current:{deleted:true};}},candidateIds:candidates.map(item=>item.candidateId).sort()};
      accountSyncPreservedReviewAuthority=async()=>authority;
      accountSyncPreservedReviewAuthorityCurrent=()=>true;
      const details=document.getElementById('trainer-sync-preserved-review-details');
      details.open=false;
      await useSavedAccountCopyForPreservedReview();
      const first=document.getElementById('trainer-sync-preserved-review-items').textContent;
      current={...current,values:{...current.values,note:'newer note'}};
      await useSavedAccountCopyForPreservedReview();
      return{open:details.open,first,text:document.getElementById('trainer-sync-preserved-review-items').textContent,writes};
    });
    expect(result.open).toBe(true);
    expect(result.first).toContain('1 older records match current content');
    expect(result.first).toContain('3 need individual review');
    expect(result.first).toContain('older note');
    expect(result.first).toContain('current note');
    expect(result.first).toContain('earlier device requested deleting');
    expect(result.text).toContain('newer note');
    expect(result.text).toContain('removed from the current saved list');
    expect(result.writes).toBe(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth)).toBe(false);
  });

  test('standalone-style browser contexts keep compatibility storage isolated',async({browser,page})=>{
    await page.goto(`./?container-storage-a=${Date.now()}`,{waitUntil:'domcontentloaded'});
    const absoluteUrl=page.url(),databaseName=`pogo_context_isolation_${Date.now()}`;
    await page.evaluate(async databaseName=>{
      localStorage.setItem('pogo-standalone-context','safari');
      await new Promise((resolve,reject)=>{const request=indexedDB.open(databaseName,1);request.onupgradeneeded=()=>request.result.createObjectStore('state');request.onsuccess=()=>{const db=request.result,tx=db.transaction('state','readwrite');tx.objectStore('state').put('safari','owner');tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);};request.onerror=()=>reject(request.error);});
    },databaseName);
    const standalone=await browser.newContext({serviceWorkers:'block'});
    try{
      const standalonePage=await standalone.newPage();await installLoginTransport(standalonePage);await standalonePage.goto(absoluteUrl,{waitUntil:'domcontentloaded'});
      const isolated=await standalonePage.evaluate(async databaseName=>{
        const localBefore=localStorage.getItem('pogo-standalone-context'),databases=typeof indexedDB.databases==='function'?await indexedDB.databases():[];
        localStorage.setItem('pogo-standalone-context','installed-app');
        return{localBefore,databaseVisible:databases.some(item=>item.name===databaseName),localAfter:localStorage.getItem('pogo-standalone-context')};
      },databaseName);
      expect(isolated).toEqual({localBefore:null,databaseVisible:false,localAfter:'installed-app'});
      expect(await page.evaluate(()=>localStorage.getItem('pogo-standalone-context'))).toBe('safari');
    }finally{await standalone.close();}
  });

  test('fieldless sync conflicts expose only canonical saved-copy acceptance',async({page,browserName})=>{
    await page.setViewportSize({width:390,height:844});
    await page.goto(`./?fieldless-sync-conflict=${Date.now()}`,{waitUntil:'domcontentloaded'});
    await waitForApp(page);
    await page.evaluate(()=>{
      window.__fieldlessConflictActions=[];
      const trigger=document.createElement('button');
      trigger.id='fieldless-conflict-trigger';trigger.textContent='Review sync';document.body.appendChild(trigger);trigger.focus();
      showConflictModal([{key:'Wiglett · Item state',local:'Earlier action on this device',remote:'Current saved item'}],null,()=>{window.__fieldlessConflictActions.push('saved');},{savedOnly:true});
    });
    const dialog=page.locator('.conflict-notice');
    await expect(dialog).toHaveAttribute('role','alertdialog');
    await expect(dialog.locator('.conflict-actions button')).toHaveCount(2);
    await expect(dialog.locator('.conflict-actions .bsave')).toHaveCount(0);
    await expect(dialog.locator('p')).toHaveText(await page.evaluate(()=>i18nCore.t('accountSync.savedOnlyConflictHelp')));
    await expect(dialog.locator('.conflict-actions button').first()).toBeFocused();
    await page.keyboard.press(browserName==='webkit'?'Alt+Tab':'Tab');
    await page.keyboard.press('Enter');
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('#fieldless-conflict-trigger')).toBeFocused();
    expect(await page.evaluate(()=>window.__fieldlessConflictActions)).toEqual(['saved']);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth)).toBe(false);
  });

  test('review screenshots capture only the high-value corrected states',async({page,browserName})=>{
    test.skip(!reviewDir,'Set CROSS_BROWSER_REVIEW_DIR to capture review evidence.');
    if(browserName==='chromium'){
      for(const [width,name,theme,username] of [
        [320,'chromium-320-authenticated-topbar','light','CompactOwner'],
        [375,'chromium-375-admin-long-username','light','SehrLangerTrainernameMitUnicode日本語'],
        [390,'chromium-390-dark-shell','dark','DunklerLangerTrainername'],
        [360,'chromium-effective-200-percent-zoom-shell','light','ZoomedOwnerTrainerName']
      ]){
        await page.setViewportSize({width,height:760});
        await page.goto(`./?review=${name}-${Date.now()}`,{waitUntil:'domcontentloaded'});
        await waitForApp(page);
        await establishAccount(page,username);
        await page.evaluate(({theme,username})=>{
          allData.admins={[username]:true};
          document.getElementById('admin-tab').style.display='';
          document.documentElement.dataset.theme=theme;
          document.getElementById('sync-pill').classList.add('local-only');
          document.getElementById('slbl').textContent='Local only';
        },{theme,username});
        await captureReview(page,name);
      }
      await page.setViewportSize({width:390,height:844});
      await page.goto(`./?review=feedback-${Date.now()}`,{waitUntil:'domcontentloaded'});
      await waitForApp(page);await establishAccount(page);
      await page.evaluate(()=>toast('Search copied'));
      await captureReview(page,'chromium-390-mobile-copy-toast');
      await page.evaluate(()=>{document.getElementById('toast').hidden=true;document.getElementById('toast').classList.remove('show');showUndo('Pikachu');});
      await captureReview(page,'chromium-390-mobile-undo-toast');
      await page.setViewportSize({width:320,height:568});
      await page.evaluate(()=>{hideUndo();toast('Your changes were saved on this device.');});
      await captureReview(page,'chromium-320-short-viewport-toast');
      await page.setViewportSize({width:390,height:844});
      await page.evaluate(()=>{document.documentElement.dataset.theme='dark';toast('Search copied');});
      await captureReview(page,'chromium-390-dark-theme-toast');
      return;
    }
    if(browserName==='firefox'){
      await page.setViewportSize({width:1024,height:760});
      await page.goto(`./?review=firefox-settings-${Date.now()}`,{waitUntil:'domcontentloaded'});
      await waitForApp(page);await establishAccount(page);
      await page.evaluate(()=>openSettingsPanel('account'));
      await page.locator('[data-settings-target="appearance"]').click();
      await page.goBack();await page.goForward();
      await expect(page.locator('[data-settings-section="appearance"]')).toBeVisible();
      await captureReview(page,'firefox-settings-history-forward-restored');
      return;
    }
    await page.setViewportSize({width:390,height:760});
    await page.goto(`./?review=webkit-focus-${Date.now()}`,{waitUntil:'domcontentloaded'});
    await waitForApp(page);
    await page.locator('#login-language-trigger').click();
    await page.locator('.settings-modal-close').focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('#settings-language')).toBeFocused();
    await captureReview(page,'webkit-settings-select-focus-48px');
  });
});
