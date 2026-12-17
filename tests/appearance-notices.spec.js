const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path');
const {install,seedDiscovery,settled}=require('./helpers/more-application.cjs');
const {install:installEditor}=require('./helpers/want-editor-application.cjs');
test.use({serviceWorkers:'block'});
const output=process.env.APPEARANCE_OUTPUT_DIR;
async function capture(page,name){if(!output)return;fs.mkdirSync(output,{recursive:true});await expect(page.locator('#toast')).toBeHidden();await page.screenshot({path:path.join(output,`${name}.png`),animations:'disabled'});}
async function localeThroughSettings(page,locale){
  await page.locator('#nav-more').click();await page.locator('.more-entry[onclick*="section:\'language\'"]').click();
  await page.locator('#settings-language').selectOption(locale);
  await page.locator('.settings-modal-close').click();
  await page.locator('#nav-mylist').click();
}
function noOverflow(page){return page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);}

test('neutral default is the coherent dark canvas and a clear Settings choice',async({page})=>{
  await page.setViewportSize({width:1440,height:900});await install(page);
  const writes=await page.evaluate(()=>[...__editorFixture.writes]);
  await page.locator('.more-entry[onclick*="section:\'appearance\'"]').click();
  await page.locator('[data-settings-theme="dark"]').click();
  expect(await page.evaluate(()=>({wallpaper:allData.users[cur].wallpaper||null,background:getComputedStyle(document.body).backgroundColor,canvas:getComputedStyle(document.documentElement).getPropertyValue('--surface-canvas').trim()}))).toMatchObject({wallpaper:null,background:'rgb(25, 27, 32)',canvas:'#191b20'});
  expect(await page.evaluate(async()=>({splash:(await(await fetch('manifest.json')).json()).background_color,chrome:document.querySelector('meta[name="theme-color"]').content}))).toEqual({splash:'#111316',chrome:'#111316'});
  await expect(page.locator('#wp-picker .mono')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#wp-picker .mono')).toHaveAttribute('aria-label','Default');
  await capture(page,'appearance-desktop-neutral');
  await page.setViewportSize({width:390,height:900});await capture(page,'appearance-mobile-neutral');
  await page.locator('.settings-modal-close').click();
  expect(await page.evaluate(()=>__editorFixture.writes)).toEqual(writes);
});

test('explicit wallpaper survives save, cancel, theme changes and a synthetic-account reload',async({page})=>{
  await install(page);await page.locator('.more-entry[onclick*="section:\'appearance\'"]').click();
  await page.locator('[data-settings-theme="dark"]').click();await page.locator('#wp-picker .ocean').click();
  await page.locator('#settings-background-group .btn-primary').click();
  await settled(page);
  expect(await page.evaluate(()=>({stored:allData.users[cur].wallpaper,applied:document.body.classList.contains('wp-ocean')}))).toEqual({stored:'ocean',applied:true});
  await page.setViewportSize({width:390,height:900});await capture(page,'appearance-mobile-saved-ocean');
  await page.locator('#wp-picker .forest').click();
  await page.locator('.settings-modal-close').click();
  await page.locator('.more-entry[onclick*="section:\'appearance\'"]').click();
  await expect(page.locator('#wp-picker .ocean')).toHaveAttribute('aria-pressed','true');
  expect(await page.evaluate(()=>allData.users[cur].wallpaper)).toBe('ocean');
  await page.locator('[data-settings-theme="light"]').click();
  expect(await page.evaluate(()=>({stored:allData.users[cur].wallpaper,neutral:document.body.classList.contains('wp-mono')}))).toEqual({stored:'ocean',neutral:true});
  await page.locator('[data-settings-theme="dark"]').click();
  await expect.poll(()=>page.evaluate(()=>document.body.classList.contains('wp-ocean'))).toBe(true);
  await page.emulateMedia({colorScheme:'dark'});await page.locator('[data-settings-theme="auto"]').click();
  await expect.poll(()=>page.evaluate(()=>document.body.classList.contains('wp-ocean'))).toBe(true);
  await page.locator('.settings-modal-close').click();
  const remote=await page.evaluate(()=>structuredClone(__editorFixture.remote));await installEditor(page,remote);await page.evaluate(seedDiscovery);
  await page.locator('.more-entry[onclick*="section:\'appearance\'"]').click();
  await expect(page.locator('#wp-picker .ocean')).toHaveAttribute('aria-pressed','true');
  expect(await page.evaluate(()=>allData.users[cur].wallpaper)).toBe('ocean');
});

test('hydrated empty My List stays concise, localized and distinct from a filtered populated list',async({page})=>{
  await install(page,{empty:true});await page.locator('#nav-mylist').click();
  const empty=page.locator('#combined-list > .empty');
  const writes=await page.evaluate(()=>[...__editorFixture.writes]);
  for(const width of [1440,390]){
    await page.setViewportSize({width,height:900});
    await expect(empty).toBeVisible();await expect(empty).toHaveText(await page.evaluate(()=>i18nCore.t('apri.firstWant')));
    await expect(page.locator('#wants-empty-import,#wants-share-guide')).toHaveCount(0);
    await expect(page.locator('#wants-add-name')).toBeVisible();
    expect(await noOverflow(page)).toBe(true);await capture(page,`first-use-${width}`);
  }
  for(const locale of ['ja','es','de']){
    await localeThroughSettings(page,locale);await expect(empty).toHaveText(await page.evaluate(()=>i18nCore.t('apri.firstWant')));
    expect(await noOverflow(page)).toBe(true);
  }
  await page.setViewportSize({width:320,height:650});await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  expect(await noOverflow(page)).toBe(true);await capture(page,'first-use-320-de-text-200');
  await page.locator('#wants-add-name').scrollIntoViewIfNeeded();await expect(page.locator('#wants-add-name')).toBeInViewport();
  await page.evaluate(()=>{document.documentElement.style.fontSize='';applyTheme('dark')});await page.setViewportSize({width:390,height:900});
  await localeThroughSettings(page,'en');
  expect(await page.evaluate(()=>__editorFixture.writes)).toEqual(writes);
  await page.locator('#wants-add-name').fill('Bulbasaur');await page.locator('#wants-add-name').press('Escape');
  await page.locator('.wants-add-form [type=submit]').click();await require('./helpers/current-want-controls.cjs').priority(page,'H');await page.locator('#combined-save').click();await settled(page);
  await expect(empty).toHaveCount(0);await expect(page.locator('#combined-list .wants-row')).toHaveCount(1);
  await page.evaluate(()=>setWantsFindOpen(true));await page.locator('#combined-filter').fill('NoMatchingSpecies');
  await expect(page.locator('#combined-list .wants-row')).toHaveCount(0);await expect(empty).toHaveCount(0);
  await expect(page.locator('#wants-empty-import,#wants-share-guide')).toHaveCount(0);
});

test('populated My List leaves Share in the toolbar without a redundant reminder or viewing writes',async({page})=>{
  await install(page);await page.locator('#nav-mylist').click();
  const before=await page.evaluate(()=>({writes:[...__editorFixture.writes],seen:localStorage.getItem('pogoWhatsNewSeen'),tour:localStorage.getItem('pogoTourSeen')}));
  for(const width of [1440,390]){
    await page.setViewportSize({width,height:900});
    await expect(page.locator('#wants-share-guide')).toHaveCount(0);await expect(page.locator('#wants-empty-import')).toBeHidden();
    await expect(page.locator('.wants-list-toolbar .btn').first()).toBeVisible();
    expect(await noOverflow(page)).toBe(true);await capture(page,`populated-no-reminder-${width}`);
  }
  for(const locale of ['ja','es','de']){
    await localeThroughSettings(page,locale);await expect(page.locator('#wants-share-guide')).toHaveCount(0);
    await expect(page.locator('.wants-list-toolbar .btn').first()).toHaveText(await page.evaluate(()=>i18nCore.t('product.share')));
    expect(await noOverflow(page)).toBe(true);
  }
  await localeThroughSettings(page,'en');
  await page.locator('.wants-list-toolbar .btn').first().focus();await page.keyboard.press('Enter');
  await expect(page.locator('#product-share-modal')).toBeVisible();await page.keyboard.press('Escape');
  await expect(page.locator('.wants-list-toolbar .btn').first()).toBeFocused();
  expect(await page.evaluate(()=>__editorFixture.writes)).toEqual(before.writes);
  expect(await page.evaluate(()=>({writes:[...__editorFixture.writes],seen:localStorage.getItem('pogoWhatsNewSeen'),tour:localStorage.getItem('pogoTourSeen')}))).toEqual(before);
  await page.evaluate(()=>setSyncStatus('localOnly'));await expect(page.locator('#sync-banner')).toBeVisible();
  await expect(page.locator('#sync-banner-action')).toBeVisible();await page.evaluate(()=>setSyncStatus('online'));
  await page.evaluate(()=>setWantsFindOpen(true));await page.locator('#combined-filter').fill('NoMatchingSpecies');
  await expect(page.locator('#combined-list .wants-row')).toHaveCount(0);await expect(page.locator('#wants-empty-import')).toBeHidden();
});

test('Updates stays quiet and read-only while operational sync alerts remain visible',async({page})=>{
  await install(page,{empty:true});await page.locator('#nav-mylist').click();
  await expect(page.locator('#bell-btn,#bell-badge,#whatsnew-modal')).toHaveCount(0);
  await expect(page.locator('#sync-banner')).toBeHidden();
  const before=await page.evaluate(()=>({writes:[...__editorFixture.writes],seen:allData.users[cur].whatsNewSeen||null,local:localStorage.getItem('pogoWhatsNewSeen')}));
  await page.locator('#nav-more').click();await page.locator('#more-updates').focus();await page.keyboard.press('Enter');
  await expect(page.locator('#tab-updates')).toBeVisible();await expect(page.locator('#updates-title')).toBeFocused();
  await expect(page.locator('#updates-list article')).toHaveCount(3);
  await expect(page.locator('#updates-list article:has(time)')).toHaveCount(2);
  await expect(page.locator('#updates-list article').first()).toContainText('Machamp');
  await expect(page.locator('#updates-list')).not.toContainText('v4.6.31');
  await capture(page,'quiet-updates');
  await page.locator('#updates-back').click();await expect(page.locator('#more-updates')).toBeFocused();
  await settled(page);
  const after=await page.evaluate(()=>({writes:[...__editorFixture.writes],seen:allData.users[cur].whatsNewSeen,local:localStorage.getItem('pogoWhatsNewSeen'),remote:structuredClone(__editorFixture.remote)}));
  expect(after.seen||null).toBe(before.seen);expect(after.writes).toEqual(before.writes);
  expect(after.local).toBe(before.local);
  after.remote.wishlist.LocalTrainer={Pikachu:'H'};
  await installEditor(page,after.remote);await page.evaluate(seedDiscovery);
  await expect(page.locator('#bell-btn,#bell-badge')).toHaveCount(0);
  await expect(page.locator('#wants-empty-import')).toBeHidden();
  await page.locator('#nav-more').click();await page.locator('#more-updates').click();
  await expect(page.locator('#tab-updates')).toBeVisible();
  await page.locator('#updates-back').click();
  await page.evaluate(()=>setSyncStatus('localOnly'));await expect(page.locator('#sync-banner')).toBeVisible();
  await expect(page.locator('#sync-banner-action')).toBeVisible();await expect(page.locator('#bell-btn,#bell-badge')).toHaveCount(0);
});

for(const journal of [false,true])test('a language change updates the save indicator, accessible name and help with '+(journal?'the account journal':'the fallback queue'),async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  if(journal)await install(page);
  else await require('./helpers/ui-review-fixture.cjs').installReviewFixture(page);
  const label=page.locator('#slbl'),pill=page.locator('#sync-pill');
  await expect(label).toHaveText('Saved');
  expect(await page.evaluate(()=>!!accountSyncPresentation())).toBe(journal);
  // The displayed species name (dn) changes with language. Compare the
  // private sources and every saved field independently of display strings.
  const snapshot=()=>page.evaluate(()=>JSON.stringify([_syncStatusCurrent,syncQueue,
    allData,accountSyncCanonicalEntities,productDeclarations().entries.map(({dn,...entry})=>entry)]));
  const names=()=>page.evaluate(()=>productDeclarations().entries.map(e=>e.dn));
  const before=await snapshot(),english=await names();
  for(const [index,lang] of ['es','ja','de','en'].entries()){
    await page.setViewportSize({width:[1440,320,390,768][index],height:850});
    await localeThroughSettings(page,lang);
    const [name,detail]=await page.evaluate(active=>active?
      [i18nCore.t('accountSync.saved'),i18nCore.t('accountSync.savedDetail')]:
      [i18nCore.t('saveStatus.saved'),i18nCore.t('saveStatus.onlineHelp')],journal);
    await expect(label).toHaveText(name,{timeout:2000});
    await expect(pill).toHaveAccessibleName(name+'. '+detail);
    await expect(pill).toHaveAttribute('title',detail);
    expect(await snapshot()).toEqual(before);
    if(lang==='ja')expect(await names()).not.toEqual(english);
    if(lang==='en')expect(await names()).toEqual(english);
  }
});

test('queued changes keep the actual state on the compact save control and its detail',async({page})=>{
  await page.setViewportSize({width:320,height:740});
  await require('./helpers/ui-review-fixture.cjs').installReviewFixture(page);
  const pill=page.locator('#sync-pill');
  await page.evaluate(()=>{
    syncQueue={'synthetic-first':{},'synthetic-second':{}};
    setSyncStatus('online');
  });
  for(const status of ['online','syncing','offline','localOnly']){
    await page.evaluate(s=>setSyncStatus(s),status);
    const [label,detail]=await page.evaluate(s=>{
      const count=i18nCore.formatNumber(2);
      const key=s==='online'?'syncing':s;
      return [i18nCore.t('saveStatus.'+({syncing:'savingCount',offline:'offlineCount',localOnly:'localCount'}[key]),{count}),
        i18nCore.t('saveStatus.'+key+'Detail',{count})];
    },status);
    expect(detail).toContain('2');
    await expect(pill).toHaveAccessibleName(label+'. '+detail);
    await expect(pill).toHaveAttribute('title',detail);
    await pill.focus();await page.keyboard.press('Enter');
    await expect(page.locator('#toast')).toHaveText(detail);
    expect(await page.evaluate(()=>Object.keys(syncQueue))).toEqual(['synthetic-first','synthetic-second']);
  }
});

async function openAccountPage(page,section){
  await page.locator('#nav-more').click();
  await page.locator(`#tab-more button[onclick*="section:'${section}'"]`).click();
}
test('avatar search starts fresh after reopening, changing language or leaving Settings',async({page})=>{
  await install(page);await openAccountPage(page,'profile');
  const trigger=page.locator('#prof-av-open'),search=page.locator('#prof-av-search'),rows=page.locator('#prof-av-results [role=option]');
  await trigger.click();await search.fill('nidoran');await expect(rows).toHaveCount(2);
  await page.locator('#prof-av-dialog .btn-icon').click();
  await trigger.click();await expect(search).toBeFocused();
  expect.soft(await search.inputValue()).toBe('');
  await expect(rows).toHaveCount(24);
  await search.fill('Charizard');
  await page.locator('.settings-modal-close').click();await expect(page.locator('#settings-modal')).toBeHidden();
  await openAccountPage(page,'profile');
  expect.soft(await page.locator('#prof-av-dialog').isVisible()).toBe(false);
  expect.soft(await search.inputValue()).toBe('');
  await page.locator('.settings-modal-close').click();
  await localeThroughSettings(page,'ja');
  await openAccountPage(page,'profile');await trigger.click();
  await search.fill('フシギダネ');
  await expect(rows.first()).toContainText('フシギダネ');
  await rows.first().click();await expect(trigger).toBeFocused();
  await expect(page.locator('#prof-av-input')).toHaveValue('Bulbasaur');
  await expect(trigger).toContainText('フシギダネ');
  await page.locator('#profile-discard').click();
  await expect(page.locator('#prof-av-input')).not.toHaveValue('Bulbasaur');
  await trigger.click();await search.fill('nidoran');await expect(rows).toHaveCount(2);
  await page.evaluate(()=>resetSessionTransientUi('identity_switch'));
  await expect(search).toHaveValue('');
  await expect(rows).toHaveCount(0);await expect(page.locator('#prof-av-dialog')).toBeHidden();
  await expect(trigger).toHaveAttribute('aria-expanded','false');
});
test('avatar keyboard entry starts at the requested end and respects active composition',async({page})=>{
  await install(page);await openAccountPage(page,'profile');
  const trigger=page.locator('#prof-av-open'),search=page.locator('#prof-av-search'),rows=page.locator('#prof-av-results [role=option]');
  const saved=await page.locator('#prof-av-input').inputValue();
  for(const [key,index] of [['ArrowDown',0],['ArrowUp',1]]){
    await trigger.click();await search.fill('nidoran');await expect(rows).toHaveCount(2);
    await search.press(key);
    expect.soft(await rows.evaluateAll(list=>list.indexOf(document.activeElement))).toBe(index);
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();await expect(page.locator('#settings-modal')).toBeVisible();
  }
  await trigger.click();await search.fill('nidoran');
  await search.dispatchEvent('keydown',{key:'Enter',isComposing:true});
  await expect(search).toBeFocused();await expect(page.locator('#prof-av-input')).toHaveValue(saved);
  await search.press('ArrowDown');await page.keyboard.press('End');await expect(rows.last()).toBeFocused();
  const selection=await rows.last().getAttribute('data-catalog-id');
  await page.keyboard.press('Enter');
  const value=await page.locator('#prof-av-input').inputValue();
  expect(value).toBe(await page.evaluate(id=>avatarEntryForCatalogId(id).name,selection));
  await expect(trigger).toBeFocused();
});
test('the avatar field and first options fit a phone and common species names stay whole on tablets',async({page})=>{
  await page.setViewportSize({width:320,height:640});
  await install(page);await openAccountPage(page,'profile');
  const trigger=page.locator('#prof-av-open');
  await trigger.click();await expect(page.locator('#prof-av-search')).toBeFocused();
  const results=page.locator('#prof-av-results [role=option]');
  await expect(results.nth(2)).toBeInViewport({ratio:0.95});
  await expect(trigger).toHaveAttribute('aria-expanded','true');
  await page.setViewportSize({width:768,height:1024});
  const label=results.locator(':scope > span:last-child').filter({hasText:/^Charmander$/});
  await expect(label).toHaveCount(1);
  await label.scrollIntoViewIfNeeded();
  expect(await label.evaluate(el=>{
    const range=document.createRange();range.selectNodeContents(el);
    return new Set([...range.getClientRects()].map(r=>Math.round(r.y))).size;
  })).toBe(1);
  await label.click();await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded','false');
  await expect(page.locator('#prof-av-input')).toHaveValue('Charmander');
  expect(await noOverflow(page)).toBe(true);
});

test('a pending background survives theme previews and cancel restores the saved wallpaper immediately',async({page})=>{
  await install(page);await openAccountPage(page,'appearance');
  const theme=value=>page.locator('[data-settings-theme="'+value+'"]').click();
  const save=page.locator('#settings-background-group .btn-primary');
  await theme('dark');await page.locator('#wp-picker .ocean').click();await save.click();await settled(page);
  await expect.poll(()=>page.evaluate(()=>allData.users[cur].wallpaper)).toBe('ocean');
  const writes=await page.evaluate(()=>[...__editorFixture.writes]);
  await page.locator('#wp-picker .forest').click();
  await page.emulateMedia({colorScheme:'dark'});await theme('auto');
  await page.emulateMedia({colorScheme:'light'});await expect(page.locator('#wp-picker .forest')).toBeDisabled();
  expect.soft(await page.locator('#prof-wallpaper').inputValue()).toBe('forest');
  await expect(page.locator('body')).toHaveClass(/wp-mono/);
  await page.emulateMedia({colorScheme:'dark'});await expect(page.locator('#wp-picker .forest')).toBeEnabled();
  expect.soft(await page.locator('#wp-picker .forest').getAttribute('aria-pressed')).toBe('true');
  expect.soft(await page.locator('body').evaluate(b=>b.classList.contains('wp-forest'))).toBe(true);
  await page.locator('#wp-picker .mist').click();
  await page.locator('.settings-modal-close').click();await expect(page.locator('#settings-modal')).toBeHidden();
  await expect(page.locator('body')).toHaveClass(/wp-ocean/);
  expect(await page.evaluate(()=>__editorFixture.writes)).toEqual(writes);
  await openAccountPage(page,'appearance');
  await expect(page.locator('#wp-picker .ocean')).toHaveAttribute('aria-pressed','true');
});

test('theme controls fit a single row and a declined background save stays recoverable',async({page})=>{
  await install(page);
  for(const locale of ['es','ja','de','en']){
    await localeThroughSettings(page,locale);
    await openAccountPage(page,'appearance');
    await page.locator('[data-settings-theme="light"]').click();
    for(const width of [320,360,390,430,768,1440]){
      await page.setViewportSize({width,height:760});
      const metrics=await page.evaluate(()=>{
        const buttons=[...document.querySelectorAll('[data-settings-theme],#wp-picker .wp-swatch')];
        return {rows:new Set(buttons.filter(b=>b.dataset.settingsTheme).map(b=>Math.round(b.getBoundingClientRect().top))).size,
          issues:buttons.filter(b=>b.clientHeight<44||b.clientWidth<44||b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1).map(b=>b.textContent),
          disabled:buttons.filter(b=>b.disabled).length};
      });
      expect(metrics,locale+' '+width).toEqual({rows:1,issues:[],disabled:6});
      expect(await noOverflow(page)).toBe(true);
    }
    await page.locator('.settings-modal-close').click();
  }
  await page.setViewportSize({width:320,height:700});await openAccountPage(page,'appearance');
  await page.locator('[data-settings-theme="dark"]').click();
  const save=page.locator('#settings-background-group .btn-primary'),cancel=page.locator('#cancel-wallpaper');
  await expect(save).toBeDisabled();
  await page.locator('#wp-picker .aurora').click();
  await expect(save).toBeEnabled();
  await expect(page.locator('#settings-background-status')).toContainText('preview');
  await page.evaluate(()=>{window.__writeBefore=writeUser;writeUser=async()=>false;});
  await save.click();
  await expect(page.locator('#toast')).toHaveText(await page.evaluate(()=>i18nCore.t('profile.saveUnconfirmed')));
  await expect(save).toBeEnabled();
  await expect(page.locator('#wp-picker .aurora')).toHaveAttribute('aria-pressed','true');
  await cancel.click();await expect(page.locator('#wp-picker .mono')).toBeFocused();
  await expect(save).toBeDisabled();await expect(page.locator('body')).toHaveClass(/wp-mono/);
  await page.evaluate(()=>{writeUser=window.__writeBefore;});
  await page.locator('#wp-picker .aurora').click();await save.click();await settled(page);
  await expect.poll(()=>page.evaluate(()=>allData.users[cur].wallpaper)).toBe('aurora');
  await expect(save).toBeDisabled();
});

test('a temporarily missing profile keeps only its own last loaded background',async({page})=>{
  await install(page);await openAccountPage(page,'appearance');
  const theme=value=>page.locator('[data-settings-theme="'+value+'"]').click();
  const selected=key=>expect(page.locator('#wp-picker .'+key)).toHaveAttribute('aria-pressed','true');
  await theme('dark');await page.locator('#wp-picker .ocean').click();
  await page.locator('#settings-background-group .btn-primary').click();await settled(page);
  await expect.poll(()=>page.evaluate(()=>allData.users[cur].wallpaper)).toBe('ocean');
  const original=await page.evaluate(()=>structuredClone(allData.users[cur]));
  const writes=await page.evaluate(()=>__editorFixture.writes.length);
  // Between a local refresh and the next account snapshot, the profile
  // may be absent. It is not a request to reset the saved preference.
  await page.evaluate(()=>{delete allData.users[cur];});
  await theme('light');await selected('ocean');await expect(page.locator('body')).toHaveClass(/wp-mono/);
  await theme('dark');await expect(page.locator('body')).toHaveClass(/wp-ocean/);
  await page.evaluate(profile=>{allData.users[cur]=profile;delete allData.users[cur].wallpaper;},original);
  await theme('light');await theme('dark');await selected('mono');
  await page.evaluate(profile=>{allData.users[cur]=profile;},original);
  await theme('light');await theme('dark');await selected('ocean');
  await page.locator('#wp-picker .forest').click();
  await page.evaluate(()=>{delete allData.users[cur];auth={currentUser:{uid:'different-uid'}};});
  await theme('light');await theme('dark');await selected('mono');
  await expect(page.locator('body')).toHaveClass(/wp-mono/);
  await expect(page.locator('#settings-background-group .btn-primary')).toBeDisabled();
  expect(await page.evaluate(()=>__editorFixture.writes.length)).toBe(writes);
});
