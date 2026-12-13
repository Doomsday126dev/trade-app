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
  await page.locator(`.more-entry[onclick*="section:'${section}'"]`).click();
  // Section navigation focuses its heading on the next frame. Wait for that
  // actual keyboard destination before native WebKit text input can race it.
  await expect(page.locator(`[data-settings-section="${section}"] h2`)).toBeFocused();
}
async function pinAccount(page){await page.evaluate(()=>{auth.currentUser.providerData=[{providerId:'password'}];allData.users[cur].pin='synthetic-hash';allData.users[cur].pinHashed=true;});}
const prefs=page=>page.evaluate(()=>({preference:pokemonGoSearchLanguagePreference(),resolved:pokemonGoSearchLocale(),override:lsGet(POGO_SEARCH_LANGUAGE_OVERRIDE_KEY,false),locale:lsGet(POGO_SEARCH_LANGUAGE_KEY,null)}));
async function capture(page,name){if(!process.env.SETTINGS_REVIEW_DIR)return;mkdirSync(process.env.SETTINGS_REVIEW_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.SETTINGS_REVIEW_DIR,name+'.png'),animations:'disabled'});}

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
  await expect(page.locator('#settings-pin-form')).toBeHidden();
  await page.locator('#settings-pin-toggle').focus();await page.keyboard.press('Enter');
  await expect(page.locator('#np1')).toBeFocused();await page.locator('#np1').fill('123');await page.locator('#settings-pin-form [type=submit]').click();
  await expect(page.locator('#pin-err')).toContainText('6');
  await page.locator('#np1').fill('123456');await page.locator('#np2').fill('654321');await page.locator('#settings-pin-form [type=submit]').click();
  await expect(page.locator('#pin-err')).toHaveText(/match/i);
  await page.evaluate(()=>{window.__passwordCalls=0;updatePassword=async()=>{__passwordCalls++;throw Object.assign(Error('Synthetic recent-login requirement'),{code:'auth/requires-recent-login'});};});
  await page.locator('#np2').fill('123456');await page.locator('#settings-pin-form [type=submit]').click();
  await expect(page.locator('#pin-err')).toHaveText('Sign out and sign back in before changing your PIN.');expect(await page.evaluate(()=>__passwordCalls)).toBe(1);
  expect(await page.evaluate(()=>__editorFixture.writes)).toEqual(writes);
  await capture(page,'pin-reauth');
  await page.locator('#settings-pin-form [type=button]').click();await expect(page.locator('#settings-pin-toggle')).toBeFocused();
  await expect(page.locator('#np1')).toHaveValue('');await expect(page.locator('#np2')).toHaveValue('');
  await page.locator('#settings-pin-toggle').click();await page.locator('#np1').fill('123456');
  await page.locator('.settings-modal-close').click();await expect(page.locator('#more-settings')).toBeFocused();
  await expect(page.locator('#np1')).toHaveValue('');
});

test('provider-only account cannot reveal PIN; capability and collision presentation stay authoritative',async({page})=>{
  await install(page);const writes=await page.evaluate(()=>[...__editorFixture.writes]);await page.evaluate(()=>{auth.currentUser.providerData=[{providerId:'google.com'}];});await open(page,'security');
  await expect(page.locator('#settings-pin-toggle')).toBeHidden();await expect(page.locator('#settings-pin-form')).toBeHidden();
  expect(await page.evaluate(()=>{toggleSettingsPinForm(true);return document.getElementById('settings-pin-form').hidden;})).toBe(true);
  const collision=await page.evaluate(()=>googleProviderPresentation({state:'not-connected',linked:false},{providerKey:'google',code:'provider-link/collision',status:'needs-attention'}));
  expect(collision.disabled).toBe(true);expect(collision.state).toBe('needs-attention');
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
  await install(page);await page.locator('#more-help').click();await page.locator('#help-install summary').click();
  await expect(page.locator('#settings-install')).toBeHidden();await expect(page.locator('#help-install-status')).toContainText('hasn’t offered');
  await page.evaluate(()=>{window.__promptCalls=0;const event=new Event('beforeinstallprompt',{cancelable:true});event.prompt=async()=>{__promptCalls++;};event.userChoice=Promise.resolve({outcome:'dismissed'});dispatchEvent(event);});
  await expect(page.locator('#settings-install')).toBeVisible();await page.locator('#settings-install').click();expect(await page.evaluate(()=>__promptCalls)).toBe(1);
  await expect(page.locator('#settings-install')).toBeHidden();await expect(page.locator('#toast')).not.toContainText('Installing');
  await page.evaluate(()=>{const original=matchMedia;window.matchMedia=query=>query==='(display-mode: standalone)'?{matches:true}:original(query);renderHelpAppInformation();});
  await expect(page.locator('#help-install-status')).toContainText('standalone');await expect(page.locator('#settings-install')).toBeHidden();
  await page.locator('#help-about summary').click();await expect(page.locator('#settings-release-id')).toContainText('2026-09-23.123');
  await expect(page.locator('#help-about a')).toHaveAttribute('href','?legal=privacy');
  const legal=page.locator('#help-about button');await legal.click();await expect(page.locator('#legal-dialog')).toBeVisible();
  await page.keyboard.press('Tab');expect(await page.evaluate(()=>!!document.activeElement.closest('#legal-dialog'))).toBe(true);
  await page.keyboard.press('Escape');await expect(page.locator('#legal-dialog')).toBeHidden();await expect(page.locator('#shortcuts-modal')).toBeVisible();await expect(legal).toBeFocused();
  await page.keyboard.press('Escape');await expect(page.locator('#more-help')).toBeFocused();
});

for(const width of [1440,390,320])for(const locale of ['en','ja','es','de'])test(`Settings actual controls ${locale} ${width}px reflow and keyboard`,async({page})=>{
  await page.setViewportSize({width,height:900});await install(page);await pinAccount(page);await open(page,'language');
  await page.locator('#settings-language').selectOption(locale);await expect.poll(()=>page.evaluate(()=>i18nCore.getLocale())).toBe(locale);
  await expect(page.locator('.settings-modal-close')).toHaveAccessibleName(await page.evaluate(()=>i18nCore.t('account.closeSettings')));
  await expect(page.locator('.settings-modal-close svg path')).toHaveAttribute('d','m6 6 12 12M18 6 6 18');
  for(const section of ['language','security','data']){
    if(width<768&&section!=='language')await page.locator('.settings-mobile-back').click();
    if(section!=='language'){await page.locator(`[data-settings-target="${section}"]`).click();await expect(page.locator(`[data-settings-section="${section}"] h2`)).toBeFocused();}
    if(section==='security'){
      const copy={en:'Sign in with your trainer name and PIN.',ja:'トレーナー名とPINでログインします。',es:'Inicia sesión con tu nombre de Entrenador y PIN.',de:'Melde dich mit deinem Trainernamen und deiner PIN an.'};
      await expect(page.locator('[data-provider="username-pin"] [data-provider-detail]')).toHaveText(copy[locale]);
    }
    const measurements=await page.locator(`[data-settings-section="${section}"]`).evaluate(panel=>({width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,controls:[...panel.querySelectorAll('button,select,input')].filter(el=>el.getClientRects().length&&!el.hidden).map(el=>({id:el.id,width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height,inside:el.getBoundingClientRect().left>=0&&el.getBoundingClientRect().right<=innerWidth+1,contentFits:el.scrollWidth<=el.clientWidth+1}))}));
    expect(measurements.overflow).toBe(false);expect(measurements.controls.every(c=>c.inside&&c.contentFits&&c.height>=44)).toBe(true);
    await capture(page,`${section}-${locale}-${width}`);
    if(process.env.SETTINGS_REVIEW_DIR)writeFileSync(path.join(process.env.SETTINGS_REVIEW_DIR,`${section}-${locale}-${width}.json`),JSON.stringify(measurements,null,2));
  }
  await page.locator('.settings-modal-close').focus();await page.keyboard.press('Shift+Tab');expect(await page.evaluate(()=>!!document.activeElement.closest('#settings-modal'))).toBe(true);
  await page.locator('.settings-modal-close').click();await expect(page.locator('#more-settings')).toBeFocused();
  await page.locator('#more-help').click();await page.locator('#help-install summary').click();await page.locator('#help-about summary').click();
  await page.locator('#help-about summary').focus();await page.keyboard.press('Tab');await expect(page.locator('#help-about button')).toBeFocused();
  await page.keyboard.press('Tab');await expect(page.locator('#help-about a')).toBeFocused();await page.keyboard.press('Tab');
  await expect(page.locator('#shortcuts-modal .mact button')).toBeFocused();await expect(page.locator('#shortcuts-modal .mact button')).toBeInViewport();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('legacy Tools route normalizes the remembered mobile section before close and reopen',async({page})=>{
  await page.setViewportSize({width:390,height:700});await install(page);await page.locator('#more-settings').click();
  await page.goto(page.url().split('#')[0]+'#settings/tools');await expect(page.locator('[data-settings-section="tools"]')).toBeVisible();
  await page.locator('.settings-mobile-back').focus();await page.keyboard.press('Enter');await expect(page).toHaveURL(/#settings$/);
  await expect(page.locator('[data-settings-target="profile"]')).toBeFocused();
  expect(await page.evaluate(()=>_settingsSection)).toBe('profile');
  await expect(page.locator('[data-settings-target="profile"]')).toHaveAttribute('aria-current','page');
  await expect(page.locator('[data-settings-section="profile"]')).not.toHaveAttribute('hidden');
  await page.goForward();await expect(page).toHaveURL(/#settings\/tools$/);
  await expect(page.locator('[data-settings-section="tools"]')).toBeVisible();
  expect(await page.evaluate(()=>_settingsSection)).toBe('tools');
  await page.goBack();await expect(page).toHaveURL(/#settings$/);
  expect(await page.evaluate(()=>_settingsSection)).toBe('profile');
  await expect(page.locator('[data-settings-target="profile"]')).toHaveAttribute('aria-current','page');
  await page.locator('.settings-modal-close').click();await expect(page.locator('#settings-modal')).toBeHidden();await expect(page.locator('#more-settings')).toBeFocused();
  await page.locator('#more-settings').click();await expect(page.locator('#settings-layout')).toHaveClass(/mobile-list/);
  expect(await page.evaluate(()=>_settingsSection)).toBe('profile');
  await expect(page.locator('[data-settings-target="profile"]')).toBeFocused();
  await page.keyboard.press('Enter');await expect(page.locator('[data-settings-section="profile"]')).toBeVisible();
  await page.locator('.settings-mobile-back').click();await page.setViewportSize({width:1440,height:900});
  await expect(page.locator('[data-settings-section="profile"]')).toBeVisible();
  await expect(page.locator('[data-settings-target="profile"]')).toHaveAttribute('aria-current','page');
  expect(await page.evaluate(()=>_settingsSection)).toBe('profile');
  await page.locator('.settings-modal-close').click();await expect(page.locator('#more-settings')).toBeFocused();
  await page.locator('#more-settings').click();await expect(page.locator('[data-settings-section="profile"]')).toBeVisible();
  await expect(page.locator('[data-settings-target="profile"]')).toHaveAttribute('aria-current','page');
});

test('ordinary remembered section and unsaved Profile draft survive mobile list returns',async({page})=>{
  await page.setViewportSize({width:390,height:700});await install(page);const writes=await page.evaluate(()=>[...__editorFixture.writes]);
  await open(page,'language');await page.locator('.settings-mobile-back').click();
  expect(await page.evaluate(()=>_settingsSection)).toBe('language');
  await expect(page.locator('[data-settings-target="language"]')).toHaveAttribute('aria-current','page');
  await expect(page.locator('[data-settings-target="language"]')).toBeFocused();
  await page.locator('.settings-modal-close').click();await page.locator('#more-settings').click();
  await expect(page.locator('[data-settings-target="language"]')).toBeFocused();
  await page.locator('[data-settings-target="profile"]').click();await page.locator('#prof-bio').fill('Unsaved synthetic draft');
  await expect(page.locator('#profile-err')).toHaveText('Unsaved changes');
  await page.locator('.settings-mobile-back').click();await page.locator('.settings-modal-close').click();
  await expect(page.locator('#more-settings')).toBeFocused();await page.locator('#more-settings').click();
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
  await page.keyboard.press('Escape');await expect(page.locator('#settings-modal')).toBeHidden();await expect(page.locator('#more-settings')).toBeFocused();
  await open(page,'profile');await expect(page.locator('#prof-bio')).toHaveValue('Keep this unsaved synthetic draft');
  await close.click();await expect(page.locator('#settings-modal')).toBeHidden();await expect(page.locator('#more-settings')).toBeFocused();
  expect(await page.evaluate(()=>allData.users[cur].bio||'')).toBe('');
});

test('German enlarged text and short mobile viewport retain PIN actions and one scrolling detail',async({page})=>{
  await page.setViewportSize({width:320,height:500});await install(page);await pinAccount(page);await open(page,'language');await page.locator('#settings-language').selectOption('de');
  await page.addStyleTag({content:'#settings-modal{font-size:200%}#settings-modal button,#settings-modal input,#settings-modal select,#settings-modal label,#settings-modal p,#settings-modal strong,#settings-modal span{font-size:inherit}'});
  await page.locator('.settings-mobile-back').click();await page.locator('[data-settings-target="security"]').click();await page.locator('#settings-pin-toggle').click();
  await page.locator('#np1').press('Tab');await expect(page.locator('#np2')).toBeFocused();await page.keyboard.press('Tab');await page.keyboard.press('Tab');
  await expect(page.locator('#settings-pin-form [type=submit]')).toBeFocused();await expect(page.locator('#settings-pin-form [type=submit]')).toBeInViewport();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await capture(page,'security-de-320-enlarged-short');
});
