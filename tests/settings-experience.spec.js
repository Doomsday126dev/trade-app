const {test,expect}=require('@playwright/test');
const {install,settled,seedDiscovery}=require('./helpers/more-application.cjs');
const {install:installEditor}=require('./helpers/want-editor-application.cjs');
const {mkdirSync,writeFileSync}=require('node:fs');
const path=require('node:path');
test.use({serviceWorkers:'block'});
test.beforeEach(async({page})=>{
  await page.route('**/*',route=>['localhost','127.0.0.1'].includes(new URL(route.request().url()).hostname)?route.continue():route.abort());
});
async function open(page,section){
  await page.locator(section==='profile'?'.more-profile':`.more-entry[onclick*="section:'${section}'"]`).click();
  // Section navigation focuses its heading on the next frame. Wait for that
  // actual keyboard destination before native WebKit text input can race it.
  await expect(page.locator(`[data-settings-section="${section}"] h2`)).toBeFocused();
}
async function pinAccount(page){await page.evaluate(()=>{auth.currentUser.providerData=[{providerId:'password'}];allData.users[cur].pin='synthetic-hash';allData.users[cur].pinHashed=true;});}
const prefs=page=>page.evaluate(()=>({preference:pokemonGoSearchLanguagePreference(),resolved:pokemonGoSearchLocale(),override:lsGet(POGO_SEARCH_LANGUAGE_OVERRIDE_KEY,false),locale:lsGet(POGO_SEARCH_LANGUAGE_KEY,null)}));
async function capture(page,name){if(!process.env.SETTINGS_REVIEW_DIR)return;mkdirSync(process.env.SETTINGS_REVIEW_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.SETTINGS_REVIEW_DIR,name+'.png'),animations:'disabled'});}

test('language confirmations stay by their controls and leave the next screen clear',async({page})=>{
  await page.setViewportSize({width:320,height:640});
  await install(page);await open(page,'language');
  const status=page.locator('#settings-language-status');
  const message=key=>page.evaluate(key=>i18nCore.t(key),key);
  const expectSaved=async key=>{
    const text=await message(key);
    await expect(status).toBeVisible();
    await expect(status).toHaveText(text);
    expect(await page.locator('#toast').isVisible()).toBe(false);
    await expect(page.locator('#feedback-status')).toHaveText(text);
  };
  await page.locator('#settings-language').selectOption('de');
  await expect(page.locator('html')).toHaveAttribute('lang','de');
  await expectSaved('settings.languageSaved');
  await page.locator('#settings-search-language-override').check();
  await expectSaved('settings.searchLanguageSaved');
  await page.locator('#settings-search-language').selectOption('ja');
  await expectSaved('settings.searchLanguageSaved');
  await page.locator('#settings-search-language-override').uncheck();
  await expectSaved('settings.searchLanguageSaved');
  await page.locator('.settings-mobile-back').click();
  await expect(page.locator('[data-settings-target="language"]')).toBeFocused();
  expect(await page.locator('#toast').isVisible()).toBe(false);
  await page.locator('[data-settings-target="language"]').click();
  await expect(status).toHaveText(await message('settings.languageDescription'));
  await page.locator('.settings-modal-close').click();
  await expect(page.locator('.more-entry[onclick*=language]')).toBeFocused();
  expect(await page.locator('#toast').isVisible()).toBe(false);
});

test('language controls retain automatic and explicit equal choices across app changes and reload',async({page})=>{
  await install(page);await open(page,'language');
  await expect(page.locator('#settings-search-language-override')).not.toBeChecked();await expect(page.locator('#settings-search-language')).toBeDisabled();
  await page.locator('#settings-language').selectOption('de');await expect.poll(()=>page.evaluate(()=>i18nCore.getLocale())).toBe('de');
  await page.locator('#settings-search-language-override').check();await page.locator('#settings-search-language').selectOption('de');
  expect(await prefs(page)).toEqual({preference:'de',resolved:'de',override:true,locale:'de'});
  const remote=await page.evaluate(()=>structuredClone(__editorFixture.remote));await installEditor(page,remote);await page.evaluate(seedDiscovery);const writes=await page.evaluate(()=>[...__editorFixture.writes]);await open(page,'language');
  await expect(page.locator('#settings-search-language')).toHaveValue('de');
  await page.locator('#settings-language').selectOption('ja');await expect.poll(()=>page.evaluate(()=>i18nCore.getLocale())).toBe('ja');
  expect((await prefs(page)).resolved).toBe('de');
  await page.locator('#settings-search-language-override').uncheck();
  expect(await prefs(page)).toEqual({preference:'follow-app',resolved:'ja',override:false,locale:null});
  await page.locator('#settings-language').selectOption('es');await expect.poll(()=>page.evaluate(()=>pokemonGoSearchLocale())).toBe('es');
  expect(await page.evaluate(()=>__editorFixture.writes)).toEqual(writes);
});

test('PIN reveal, validation, reauthentication failure and cancellation use actual handlers without credential retention',async({page})=>{
  await install(page);const writes=await page.evaluate(()=>[...__editorFixture.writes]);await pinAccount(page);await open(page,'security');
  await expect(page.locator('#settings-security-pin-panel')).toBeVisible();
  for(const field of ['#np1','#np2'])await expect(page.locator(field)).toHaveAttribute('type','password');
  await page.locator('#np1').focus();await expect(page.locator('#np1')).toBeFocused();await page.locator('#np1').fill('123');await page.locator('#settings-pin-save').click();
  await expect(page.locator('#pin-err')).toContainText('6');
  await page.locator('#np1').fill('123456');await page.locator('#np2').fill('654321');await page.locator('#settings-pin-save').click();
  await expect(page.locator('#pin-err')).toHaveText(/match/i);
  await page.evaluate(()=>{window.__passwordCalls=0;updatePassword=async()=>{__passwordCalls++;throw Object.assign(Error('Synthetic recent-login requirement'),{code:'auth/requires-recent-login'});};});
  await page.locator('#np2').fill('123456');await page.locator('#settings-pin-save').click();
  await expect(page.locator('#pin-err')).toHaveText('Sign out and sign back in before changing your PIN.');expect(await page.evaluate(()=>__passwordCalls)).toBe(1);
  expect(await page.evaluate(()=>__editorFixture.writes)).toEqual(writes);
  await capture(page,'pin-reauth');
  const emptyFields=()=>page.evaluate(()=>['np1','np2'].map(id=>document.getElementById(id).value===''));
  const mobile=await page.locator('.settings-mobile-back').isVisible();
  await page.keyboard.press('Escape');
  if(mobile){
    await expect(page.locator('[data-settings-target="security"]')).toBeFocused();
    expect(await emptyFields(),'leaving the PIN section clears both fields').toEqual([true,true]);
    await page.keyboard.press('Escape');
  }
  await expect(page.locator('.more-entry[onclick*=security]')).toBeFocused();
  expect.soft(await emptyFields(),'Escape clears both fields').toEqual([true,true]);
  await open(page,'security');expect.soft(await emptyFields(),'Reopen starts empty').toEqual([true,true]);await page.locator('#np1').fill('123456');
  await page.locator('.settings-modal-close').click();await expect(page.locator('.more-entry[onclick*=security]')).toBeFocused();
  expect.soft(await emptyFields(),'Close clears both fields').toEqual([true,true]);
  await page.evaluate(()=>{firebaseSignOut=async()=>{auth.currentUser=null;};});
  await page.locator('#tab-more .signout').click();await expect(page.locator('#login-pg')).toBeVisible();
  expect(await emptyFields(),'Sign out clears both fields').toEqual([true,true]);
});

test('provider-only account cannot reveal PIN; capability and collision presentation stay authoritative',async({page})=>{
  await install(page);const writes=await page.evaluate(()=>[...__editorFixture.writes]);await page.evaluate(()=>{auth.currentUser.providerData=[{providerId:'google.com'}];});await open(page,'security');
  for(const selector of ['#settings-security-pin-panel','#np1','#np2','#settings-pin-save'])await expect(page.locator(selector)).toBeHidden();
  await page.evaluate(()=>renderConnectedAccounts());
  await expect(page.locator('#settings-security-pin-panel')).toHaveJSProperty('hidden',true);
  await expect(page.locator('[data-provider="google"] [data-provider-action]')).toBeHidden();
  const {linked,unlinked,unresolved}=await page.evaluate(()=>{
    const collision={providerKey:'google',code:'provider-link/collision',status:'needs-attention'};
    return {
      linked:googleProviderPresentation({state:'connected',linked:true},collision),
      unlinked:googleProviderPresentation({state:'not-connected',linked:false},collision),
      unresolved:googleProviderPresentation({state:'collision',linked:false},null)
    };
  });
  expect(linked).toMatchObject({disabled:true,state:'needs-attention',labelKey:'security.googleCollision'});
  expect(unresolved).toMatchObject({disabled:true,state:'collision'});
  // Only an unlinked trainer with a recognized conflict can choose another
  // account. This action does not mutate or transfer the conflicting identity.
  expect(unlinked).toMatchObject({disabled:false,state:'needs-attention',labelKey:'security.googleCollision',
    detailKey:'security.googleCollisionHelp',action:'choose',actionKey:'join.useDifferent'});
  expect(await page.evaluate(()=>__editorFixture.writes)).toEqual(writes);
});

test('sync status follows real runtime pending, offline and recovered saved states; tools remain on their owning paths',async({page})=>{
  await install(page);await open(page,'data');await expect(page.locator('#trainer-sync-local-status')).toContainText('Saved');
  await page.locator('.settings-modal-close').click();await page.locator('#nav-mylist').click();
  await page.evaluate(()=>{__editorFixture.offline=true;});
  await page.locator('#wants-add-name').fill('Bulbasaur');await page.locator('.wants-add-form [type=submit]').click();await require('./helpers/current-want-controls.cjs').priority(page,'H');await page.locator('#combined-save').click();
  await page.locator('#nav-more').click();await open(page,'data');
  await expect.poll(()=>page.evaluate(()=>accountSyncUiState.state)).not.toBe('saved');
  await expect(page.locator('#trainer-sync-local-status')).not.toContainText('No changes waiting');
  await capture(page,'sync-pending');
  await page.evaluate(()=>{__editorFixture.offline=false;__editorFixture.failListeners();});
  await expect(page.locator('#trainer-sync-recovery')).toBeVisible();page.once('dialog',dialog=>dialog.accept());await page.locator('#trainer-sync-recovery').click();await settled(page);
  await expect(page.locator('#trainer-sync-local-status')).toContainText('Saved');
  await page.locator('.settings-modal-close').click();await open(page,'tools');
  await expect(page.locator('#settings-health')).toBeVisible();await page.locator('#settings-health').click();await expect(page.locator('#login-health-modal')).toBeVisible();
  await page.keyboard.press('Escape');await expect(page.locator('.more-entry[onclick*=tools]')).toBeFocused();
  await open(page,'tools');await expect(page.locator('.settings-tool[onclick*=backup]')).toBeHidden();
  expect(await page.evaluate(()=>protectedOwnerSession())).toBe(false);
  expect(await page.evaluate(async()=>{
    let invoked=false;const original=exportData;
    try{exportData=()=>{invoked=true;};openSettingsTool('backup');await new Promise(resolve=>setTimeout(resolve,0));return invoked;}
    finally{exportData=original;}
  })).toBe(false);
});

test('Help installation reflects unavailable, browser-offered and standalone capabilities; cancellation does not claim success',async({page})=>{
  await install(page);await open(page,'data');
  const installAction=page.locator('#settings-install');
  await expect(installAction).toBeVisible();await installAction.click();
  await expect(page.locator('#toast')).toContainText(await page.evaluate(()=>i18nCore.t('install.unavailable')));
  await page.evaluate(()=>{window.__promptCalls=0;const event=new Event('beforeinstallprompt',{cancelable:true});event.prompt=async()=>{__promptCalls++;};event.userChoice=Promise.resolve({outcome:'dismissed'});dispatchEvent(event);});
  await expect(page.locator('#settings-install')).toBeVisible();await page.locator('#settings-install').click();expect(await page.evaluate(()=>__promptCalls)).toBe(1);
  await expect.poll(()=>page.evaluate(()=>_deferredInstallPrompt===null)).toBe(true);
  await expect(page.locator('#toast')).not.toContainText('Installing');
  await page.evaluate(()=>{const original=matchMedia;window.matchMedia=query=>query==='(display-mode: standalone)'?{matches:true}:original(query);});
  await installAction.click();expect(await page.evaluate(()=>__promptCalls)).toBe(1);
  await expect(page.locator('#toast')).toContainText(await page.evaluate(()=>i18nCore.t('install.unavailable')));
  const release=await page.evaluate(()=>window.__POGO_RELEASE_ID);expect(release).toMatch(/^20\d\d-\d\d-\d\d\.\d+$/);
  await expect(page.locator('#settings-release-id')).toContainText(release);
  await page.locator('.settings-modal-close').click();
  await expect(page.locator('a.more-entry')).toHaveAttribute('href','?legal=privacy');
  const legal=page.locator('.more-entry[onclick*=openLegalAcknowledgements]');await legal.click();await expect(page.locator('#legal-dialog')).toBeVisible();
  await page.keyboard.press('Tab');expect(await page.evaluate(()=>!!document.activeElement.closest('#legal-dialog'))).toBe(true);
  await page.keyboard.press('Escape');await expect(page.locator('#legal-dialog')).toBeHidden();await expect(legal).toBeFocused();
});

for(const width of [1440,390,320])for(const locale of ['en','ja','es','de'])test(`Settings actual controls ${locale} ${width}px reflow and keyboard`,async({page,browserName})=>{
  await page.setViewportSize({width,height:900});await install(page);await pinAccount(page);await open(page,'language');
  await page.locator('#settings-language').selectOption(locale);await expect.poll(()=>page.evaluate(()=>i18nCore.getLocale())).toBe(locale);
  await expect(page.locator('.settings-modal-close')).toHaveAccessibleName(await page.evaluate(()=>i18nCore.t('account.closeSettings')));
  await expect(page.locator('.settings-modal-close svg use')).toHaveAttribute('href','#ui-icon-close');
  const back=page.locator('.settings-mobile-back');
  if(width<768){
    await expect(back).toBeVisible();
    await expect(back).toHaveAccessibleName(await page.evaluate(()=>i18nCore.t('settings.backToSections')));
  }else await expect(back).toBeHidden();
  for(const section of ['language','security','data']){
    if(width<768&&section!=='language')await page.locator('.settings-mobile-back').click();
    if(section!=='language'){await page.locator(`[data-settings-target="${section}"]`).click();await expect(page.locator(`[data-settings-section="${section}"] h2`)).toBeFocused();}
    if(section==='security'){
      const copy={
        en:'Existing trainers can keep using their PIN.',
        ja:'引き続き PIN でログインできます。',
        es:'Si ya tienes PIN, puedes seguir usándolo.',
        de:'Deine bisherige PIN bleibt gültig.'
      };
      await expect(page.locator('[data-provider="username-pin"] [data-provider-detail]')).toHaveText(copy[locale]);
    }
    if(section==='language'){
      const toggle=page.locator('#settings-search-language-override'),label=page.locator('label[for=settings-search-language-override] span');
      await label.click();await expect(toggle).toBeChecked();
      await label.click();await expect(toggle).not.toBeChecked();
    }
    const measurements=await page.locator(`[data-settings-section="${section}"]`).evaluate(panel=>({width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,controls:[...panel.querySelectorAll('button,select,input')].filter(el=>el.getClientRects().length&&!el.hidden).map(el=>({id:el.id,width:el.getBoundingClientRect().width,height:(el.type==='checkbox'?el.labels[0]:el).getBoundingClientRect().height,inside:el.getBoundingClientRect().left>=0&&el.getBoundingClientRect().right<=innerWidth+1,contentFits:el.scrollWidth<=el.clientWidth+1}))}));
    expect(measurements.overflow).toBe(false);expect(measurements.controls.filter(c=>!c.inside||!c.contentFits||c.height<44)).toEqual([]);
    await capture(page,`${section}-${locale}-${width}`);
    if(process.env.SETTINGS_REVIEW_DIR)writeFileSync(path.join(process.env.SETTINGS_REVIEW_DIR,`${section}-${locale}-${width}.json`),JSON.stringify(measurements,null,2));
  }
  await page.locator('.settings-modal-close').focus();await page.keyboard.press('Shift+Tab');expect(await page.evaluate(()=>!!document.activeElement.closest('#settings-modal'))).toBe(true);
  await page.locator('.settings-modal-close').click();await expect(page.locator('.more-entry[onclick*=language]')).toBeFocused();
  await page.locator('.more-entry[onclick*=openLegalAcknowledgements]').focus();
  // Use WebKit's all-controls traversal so native links participate on macOS.
  await page.keyboard.press(browserName==='webkit'?'Alt+Tab':'Tab');
  await expect(page.locator('a.more-entry')).toBeFocused();
  await open(page,'tools');await page.locator('#settings-shortcuts').press('Enter');
  await expect(page.locator('#shortcuts-modal .mact button')).toBeFocused();await expect(page.locator('#shortcuts-modal .mact button')).toBeInViewport();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('legacy Tools route normalizes the remembered mobile section before close and reopen',async({page})=>{
  await page.setViewportSize({width:390,height:700});await install(page);await open(page,'tools');
  await expect(page).toHaveURL(/#settings\/tools$/);
  await page.locator('.settings-mobile-back').press('Enter');await expect(page).toHaveURL(/#settings$/);
  await expect(page.locator('[data-settings-target="tools"]')).toBeFocused();
  expect(await page.evaluate(()=>_settingsSection)).toBe('tools');
  await expect(page.locator('[data-settings-target="tools"]')).toHaveAttribute('aria-current','page');
  await expect(page.locator('[data-settings-section="tools"]')).not.toHaveAttribute('hidden');
  await page.keyboard.press('Enter');await expect(page).toHaveURL(/#settings\/tools$/);
  await page.goBack();await expect(page).toHaveURL(/#settings$/);
  await page.goForward();await expect(page).toHaveURL(/#settings\/tools$/);
  await expect(page.locator('[data-settings-section="tools"]')).toBeVisible();
  expect(await page.evaluate(()=>_settingsSection)).toBe('tools');
  await page.goBack();await expect(page).toHaveURL(/#settings$/);
  expect(await page.evaluate(()=>_settingsSection)).toBe('tools');
  await expect(page.locator('[data-settings-target="tools"]')).toHaveAttribute('aria-current','page');
  await page.locator('.settings-modal-close').click();await expect(page.locator('#settings-modal')).toBeHidden();await expect(page.locator('.more-entry[onclick*=tools]')).toBeFocused();
  await open(page,'profile');await page.locator('.settings-mobile-back').click();await expect(page.locator('#settings-layout')).toHaveClass(/mobile-list/);
  expect(await page.evaluate(()=>_settingsSection)).toBe('profile');
  await expect(page.locator('[data-settings-target="profile"]')).toBeFocused();
  await page.keyboard.press('Enter');await expect(page.locator('[data-settings-section="profile"]')).toBeVisible();
  await page.locator('.settings-mobile-back').click();await page.setViewportSize({width:1440,height:900});
  await expect(page.locator('[data-settings-section="profile"]')).toBeVisible();
  await expect(page.locator('[data-settings-target="profile"]')).toHaveAttribute('aria-current','page');
  expect(await page.evaluate(()=>_settingsSection)).toBe('profile');
  await page.locator('.settings-modal-close').click();await expect(page.locator('.more-profile')).toBeFocused();
  await page.locator('.more-profile').click();await expect(page.locator('[data-settings-section="profile"]')).toBeVisible();
  await expect(page.locator('[data-settings-target="profile"]')).toHaveAttribute('aria-current','page');
});

test('ordinary remembered section and unsaved Profile draft survive mobile list returns',async({page})=>{
  await page.setViewportSize({width:390,height:700});await install(page);const writes=await page.evaluate(()=>[...__editorFixture.writes]);
  await open(page,'language');await page.locator('.settings-mobile-back').click();
  expect(await page.evaluate(()=>_settingsSection)).toBe('language');
  await expect(page.locator('[data-settings-target="language"]')).toHaveAttribute('aria-current','page');
  await expect(page.locator('[data-settings-target="language"]')).toBeFocused();
  await page.locator('.settings-modal-close').click();await open(page,'language');await page.locator('.settings-mobile-back').click();
  await expect(page.locator('[data-settings-target="language"]')).toBeFocused();
  await page.locator('[data-settings-target="profile"]').click();await page.locator('#prof-bio').fill('Unsaved synthetic draft');
  await expect(page.locator('#profile-err')).toHaveText('Unsaved changes');
  await page.locator('.settings-mobile-back').click();await page.locator('.settings-modal-close').click();
  await expect(page.locator('.more-entry[onclick*=language]')).toBeFocused();await open(page,'profile');await page.locator('.settings-mobile-back').click();
  await expect(page.locator('[data-settings-target="profile"]')).toBeFocused();await page.keyboard.press('Enter');
  await expect(page.locator('#prof-bio')).toHaveValue('Unsaved synthetic draft');
  expect(await page.evaluate(()=>__editorFixture.writes)).toEqual(writes);
});

test('mobile detail Back and Close settings have distinct labels, history and draft-safe outcomes',async({page})=>{
  await page.setViewportSize({width:390,height:700});await install(page);await open(page,'profile');
  await page.locator('#prof-bio').fill('Keep this unsaved synthetic draft');
  await expect(page.locator('#prof-bio')).toHaveValue('Keep this unsaved synthetic draft');
  await expect(page.locator('#profile-err')).toHaveText('Unsaved changes');
  const back=page.getByRole('button',{name:'Back to Settings',exact:true});
  const close=page.getByRole('button',{name:'Close settings',exact:true});
  await expect(back).toBeVisible();await expect(close).toBeVisible();
  await back.click();await expect(page).toHaveURL(/#settings$/);await expect(page.locator('[data-settings-target="profile"]')).toBeFocused();
  await page.keyboard.press('Enter');await expect(page.locator('#prof-bio')).toHaveValue('Keep this unsaved synthetic draft');
  await page.keyboard.press('Escape');await expect(page).toHaveURL(/#settings$/);
  await page.keyboard.press('Escape');await expect(page.locator('#settings-modal')).toBeHidden();await expect(page.locator('.more-profile')).toBeFocused();
  await open(page,'profile');await expect(page.locator('#prof-bio')).toHaveValue('Keep this unsaved synthetic draft');
  await close.click();await expect(page.locator('#settings-modal')).toBeHidden();await expect(page.locator('.more-profile')).toBeFocused();
  expect(await page.evaluate(()=>allData.users[cur].bio||'')).toBe('');
});

for(const [section,id] of [['security','np1'],['profile','prof-discord']]){
  test(`a shorter viewport keeps the focused ${section} field inside Settings before typing`,async({page,hasTouch})=>{
    await page.setViewportSize({width:320,height:640});await install(page);await pinAccount(page);
    await open(page,section);
    const field=page.locator('#'+id);
    const visible=()=>field.evaluate(input=>{
      const box=input.getBoundingClientRect(),panel=input.closest('#settings-detail').getBoundingClientRect();
      const x=box.left+box.width/2;
      return document.activeElement===input&&box.top>=Math.max(0,panel.top)&&box.bottom<=Math.min(innerHeight,panel.bottom)
        &&[box.top+2,box.bottom-2].every(y=>document.elementFromPoint(x,y)===input);
    });
    if(hasTouch)await field.tap();
    else await field.click();
    await expect(field).toBeFocused();
    await page.setViewportSize({width:320,height:308});
    await expect.poll(visible).toBe(true);
    await expect(field).toHaveValue('');
    await page.keyboard.type(id==='np1'?'12':'a');
    await expect(field).toHaveValue(id==='np1'?'12':'a');
    if(id==='np1'){
      await page.keyboard.press('Tab');
      await expect(page.locator('#np2')).toBeFocused();
      await expect(page.locator('#np2')).toBeInViewport({ratio:1});
    }
    await expect(page.locator('.settings-modal-close')).toBeInViewport({ratio:1});
    await page.locator('.settings-modal-close').click();
    await expect(page.locator('#settings-modal')).toBeHidden();
  });
}

test('Settings never moves focus back to a heading after the user reaches its fields',async({page})=>{
  await page.setViewportSize({width:320,height:500});
  await install(page);await pinAccount(page);await open(page,'language');
  await page.locator('.settings-mobile-back').click();
  await expect(page.locator('[data-settings-target="language"]')).toBeFocused();
  const security=page.locator('[data-settings-target="security"]');
  // Simulate focus entering the form before the next animation frame.
  // Navigation still runs the real section handler and its deferred focus.
  await security.evaluate(button=>button.addEventListener('click',()=>{
    document.getElementById('np1').focus();
  },{once:true}));
  await security.click();
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())));
  await expect(page.locator('#np1')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#np2')).toBeFocused();
});

test('German enlarged text and short mobile viewport retain PIN actions and one scrolling detail',async({page,browserName})=>{
  await page.setViewportSize({width:320,height:500});await install(page);await pinAccount(page);await open(page,'language');await page.locator('#settings-language').selectOption('de');
  await page.addStyleTag({content:'#settings-modal{font-size:200%}#settings-modal button,#settings-modal input,#settings-modal select,#settings-modal label,#settings-modal p,#settings-modal strong,#settings-modal span{font-size:inherit}'});
  await page.locator('.settings-mobile-back').click();await page.locator('[data-settings-target="security"]').click();await expect(page.locator('#settings-security-pin-panel')).toBeVisible();
  await page.locator('#np1').press('Tab');await expect(page.locator('#np2')).toBeFocused();await page.keyboard.press(browserName==='webkit'?'Alt+Tab':'Tab');
  await expect(page.locator('#settings-pin-save')).toBeFocused();await expect(page.locator('#settings-pin-save')).toBeInViewport();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await capture(page,'security-de-320-enlarged-short');
});

for(const width of [320,1440])test(`leaving the security panel clears both PINs immediately at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:720});await install(page);await pinAccount(page);await open(page,'security');
  const fields=page.locator('#np1,#np2');
  for(const field of await fields.all())await field.fill('345');
  const before=await page.evaluate(()=>__editorFixture.writes);
  if(width===320){
    await page.locator('.settings-mobile-back').click();
    await expect(page.locator('[data-settings-target="security"]')).toBeFocused();
  }else{
    await page.locator('[data-settings-target="language"]').click();
    await expect(page.locator('[data-settings-section="language"] h2')).toBeFocused();
  }
  expect(await fields.evaluateAll(inputs=>inputs.map(i=>i.value.length))).toEqual([0,0]);
  await page.locator('[data-settings-target="security"]').click();
  await expect(page.locator('#np1')).toHaveValue('');
  await expect(page.locator('#np2')).toHaveValue('');
  expect(await page.evaluate(()=>__editorFixture.writes)).toEqual(before);
});

test('narrow Profile reopens at its focused heading after reaching the last field',async({page})=>{
  await page.setViewportSize({width:320,height:640});await install(page);
  await open(page,'profile');
  await page.locator('#prof-discord').click();
  await expect(page.locator('#settings-profile-heading')).not.toBeInViewport();
  await page.locator('.settings-modal-close').click();
  await expect(page.locator('#settings-modal')).toBeHidden();
  await open(page,'profile');
  await expect(page.locator('#settings-profile-heading')).toBeInViewport({ratio:1});
  await expect(page.locator('.settings-mobile-back')).toBeInViewport({ratio:1});
});

test('shortcut help shows the start and dismiss action together, with keyboard access to the end',async({page})=>{
  await page.setViewportSize({width:320,height:568});await install(page);
  await page.locator('#nav-mylist').click();await page.keyboard.press('?');
  const close=page.locator('#shortcuts-modal .bpri');
  await expect(close).toBeFocused();
  await expect(close).toBeInViewport({ratio:1});
  await expect(page.locator('#shortcuts-title')).toBeInViewport({ratio:1});
  const first=page.locator('.shortcut-row').first();
  await expect(first).toBeInViewport({ratio:1});
  await page.keyboard.press('Tab');
  await expect(page.locator('.shortcut-grid')).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.locator('.shortcut-row').last()).toBeInViewport({ratio:1});
  await page.keyboard.press('Escape');await expect(close).toBeHidden();
  await page.keyboard.press('?');await expect(close).toBeFocused();
  await expect(first).toBeInViewport({ratio:1});
});

test('connection recovery belongs to the current trainer session',async({page})=>{
  await install(page);
  const actual=await page.evaluate(()=>{
    const read=()=>document.getElementById('toast')?.textContent;
    const recovery=i18nCore.t('saveStatus.backOnline');
    setSyncStatus('offline');
    resetSessionTransientUi('session_boundary');
    setSyncStatus('online');
    const crossed=read()===recovery;
    setSyncStatus('localOnly');setSyncStatus('syncing');
    return {crossed,recovered:read()===recovery};
  });
  expect(actual).toEqual({crossed:false,recovered:true});
});

test('More and Settings preference labels agree after a theme or language change',async({page})=>{
  await page.setViewportSize({width:1024,height:768});await install(page);
  const values=key=>page.locator('[data-preference-value="'+key+'"]');
  const initial=await page.evaluate(()=>({trainer:cur,writes:[...__editorFixture.writes]}));
  await expect(values('profile')).toHaveText([initial.trainer,initial.trainer]);
  await open(page,'appearance');
  await page.locator('[data-settings-theme="dark"]').click();
  await expect(values('appearance')).toHaveText(['Dark','Dark']);
  await page.locator('[data-settings-target="language"]').click();
  await page.locator('#settings-language').selectOption('de');
  await expect.poll(()=>page.evaluate(()=>i18nCore.getLocale())).toBe('de');
  const dark=await page.evaluate(()=>i18nCore.t('settings.themeDark'));
  await expect(values('language')).toHaveText(['Deutsch','Deutsch']);
  await expect(values('appearance')).toHaveText([dark,dark]);
  await page.locator('.settings-modal-close').click();
  await expect(page.locator('#tab-more [data-preference-value="language"]')).toBeVisible();
  await expect(page.locator('#tab-more [data-preference-value="appearance"]')).toBeVisible();
  expect(await page.evaluate(()=>__editorFixture.writes)).toEqual(initial.writes);
});

test('mobile detail keeps both exits in one row and returns focus to a visible last section',async({page})=>{
  await page.setViewportSize({width:320,height:440});await install(page);await open(page,'data');
  const back=page.locator('.settings-mobile-back'),close=page.locator('.settings-modal-close');
  const detail=page.locator('#settings-detail');
  const assertExits=async()=>{
    const a=await back.boundingBox(),b=await close.boundingBox();
    expect(a.height).toBeGreaterThanOrEqual(44);expect(b.height).toBeGreaterThanOrEqual(44);
    expect(a.x+a.width).toBeLessThanOrEqual(b.x);
    expect(Math.abs((a.y+a.height/2)-(b.y+b.height/2))).toBeLessThanOrEqual(2);
    await expect(back).toBeInViewport({ratio:1});await expect(close).toBeInViewport({ratio:1});
  };
  await assertExits();
  await detail.evaluate(el=>{el.scrollTop=el.scrollHeight;});
  expect(await detail.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
  await assertExits();
  await page.keyboard.press('Escape');
  const last=page.locator('[data-settings-target="data"]');
  await expect(last).toBeFocused();await expect(last).toBeInViewport({ratio:1});
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-settings-section="data"] h2')).toBeFocused();
  await expect(page.locator('[data-settings-section="data"] h2')).toBeInViewport({ratio:1});
  await close.click();await expect(page.locator('.more-entry[onclick*=data]')).toBeFocused();
});
