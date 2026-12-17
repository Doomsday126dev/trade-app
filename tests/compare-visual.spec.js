const {test,expect}=require('@playwright/test');
const {normalFixture}=require('./helpers/usability-fixture.cjs');

async function openShared(page){
  await normalFixture(page);
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('Denied')}}});
    stampSession(cur);
    managedOwnedDataCoordinator={...managedOwnedDataCoordinator,isHydratedFor:(t,ident)=>_pathLoadState[t]==='loaded'&&ident.username===cur&&ident.uid===currentAuthUid};
    allData.loginDirectory={ReviewTrainerA:{ready:true},ReviewTrainerB:{ready:true}};
    loadPublicShareData=async username=>{const snapshot={version:1,username,profile:{lastUpdated:Date.now()},lists:{wishlist:{Pikachu:'H',Charmander:'M',Mew:'H'},dynamax:{},gmax:{},costumes:{'Butterfree (Bow)':'H'}},publishedListTypes:['wishlist','dynamax','gmax','costumes'],updatedAt:Date.now()-21*86400000};
    selectedTrainerData(username);
    selectedTrainerRuntime.source='provider';
    if(!applyPublicShareSnapshot(selectedTrainerData(username),snapshot))throw Error('invalid');
    allData=runtimeDataWithSelectedTrainer(allData);
    return{ok:true,username,snapshot}}
  });
  await page.locator('#nav-find').click();
  await page.locator('#find-trainer-input').fill('ReviewTrainerA');
  await page.locator('.trainer-suggestion').first().click();
  await expect(page.locator('#apri-share-compare')).toBeVisible();
  await expect(page.locator('#toast')).toBeHidden();
}

async function fitsViewport(node){
  await expect(node).toBeVisible();
  expect(await node.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return r.left>=0 && r.right<=innerWidth+0.5 && el.scrollWidth<=el.clientWidth+1;
  })).toBe(true);
}

async function manualCopy(field){
  await expect(field).toBeFocused();
  await fitsViewport(field);
  expect(await field.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return el.selectionStart===0 && el.selectionEnd===el.value.length &&
      [r.top+5,r.bottom-5].every(y=>document.elementFromPoint(r.x+r.width/2,y)===el);
  })).toBe(true);
}

test('Shared search exceptions and denied copy remain on screen above the phone dock',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await openShared(page);
  const sections=page.locator('#share-view .share-want-section .contextual-search');
  const exception=sections.first(),ordinary=sections.last();
  await exception.locator('summary').click();
  await fitsViewport(exception.locator('.contextual-search-body'));
  await expect(exception.locator('.contextual-omitted')).toContainText('Mew');
  await exception.locator('summary').click();
  await expect(ordinary.locator('details')).toBeHidden();
  await ordinary.locator('button').click();
  await manualCopy(ordinary.locator('textarea'));
});

test('Compare search details retain styled keyboard targets, empty state and exact split fallback',async({page})=>{
  await page.emulateMedia({colorScheme:'dark'});
  await openShared(page);
  await page.locator('#apri-share-compare').click();
  const lookup=page.locator('#aw-lookup'),groups=page.locator('#trade-match-modal .aw-go');
  await expect(groups).toHaveCount(2);
  const panel=groups.first(),toggle=panel.locator('summary');
  await panel.locator('button').first().focus();
  await page.keyboard.press('Tab');
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveCSS('list-style-type','none');
  await expect(toggle).toHaveCSS('outline-style','solid');
  expect(await toggle.evaluate(el=>{
    const r=el.getBoundingClientRect(),p=el.closest('.aw-go').getBoundingClientRect();
    return r.height>=44 && r.left-p.left>=4 && p.right-r.right>=4 && getComputedStyle(el.closest('.trade-match-search')).overflow==='visible';
  })).toBe(true);
  await page.keyboard.press('Enter');
  await fitsViewport(panel.locator('textarea').first());
  await page.keyboard.press('Space');
  await expect(panel.locator('textarea').first()).toBeHidden();
  await page.setViewportSize({width:320,height:844});
  await lookup.fill('zzzzz');
  await expect(page.locator('.aw-empty')).toBeVisible();
  expect(await page.locator('.aw-return').evaluate(el=>Math.abs(innerHeight-el.getBoundingClientRect().bottom))).toBeLessThan(2);
  await lookup.fill('mew');
  await expect(page.locator('#aw-results .diff-match-chip')).toHaveCount(1);
  await lookup.fill('');
  // Exercise the real split renderer without depending on a giant synthetic list.
  await panel.locator('.trade-match-search').evaluate(el=>{
    el.innerHTML=PogoUi.stringHtml.contextualSearchHtml(
      {total:2,manual:[],parts:['!traded&25','!traded&26']},
      {t:PogoI18n.core.t,title:'Split search'});
  });
  await panel.locator('button').nth(1).click();
  const second=panel.locator('textarea').nth(1);
  await expect(second).toHaveValue('!traded&26');
  await manualCopy(second);
  await fitsViewport(panel.locator('.contextual-search-body'));
});

test('shared comparison has a single reachable return, including short phones and desktop',async({page})=>{
  await page.setViewportSize({width:320,height:640});await openShared(page);
  const trigger=page.locator('#apri-share-compare');
  await trigger.click();
  const modal=page.locator('#trade-match-modal');
  const back=modal.locator('button[onclick="closeTradeMatchModal()"]:visible');
  for(const [width,height] of [[320,640],[390,844],[768,1024],[1440,900],[568,320]]){
    await page.setViewportSize({width,height});
    await expect(back).toHaveCount(1);
    await expect(back).toBeInViewport({ratio:1});
    await expect(back).toHaveAccessibleName(/Shared list/i);
    await expect(back).toBeFocused();
    await fitsViewport(back);
    await fitsViewport(modal.getByRole('button',{name:'Edit My List'}));
  }
  await back.press('Enter');
  await expect(modal).toBeHidden();await expect(trigger).toBeFocused();
});
