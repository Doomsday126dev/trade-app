const {test,expect}=require('@playwright/test');
const {normalFixture,settled}=require('./helpers/usability-fixture.cjs');
const {priority}=require('./helpers/current-want-controls.cjs');

async function versionChange(page,event='focus'){
  let revision='first';
  await page.route('**/*_v=*',route=>route.fulfill({status:200,headers:{etag:revision}}));
  await page.evaluate(()=>{_appVersion=null;return checkForUpdate();});
  revision='second';
  const request=page.waitForResponse(r=>r.url().includes('_v='));
  await page.evaluate(event=>{
    toast('Another ordinary message',4000);
    (event==='focus'?window:document).dispatchEvent(new Event(event));
  },event);
  await request;
  await page.waitForFunction(()=>_updateBannerShown);
}
async function add(page){
  await page.locator('#wants-add-name').fill('Squirtle');
  await page.locator('.wants-add-form [type=submit]').click();
  await priority(page,'L');
  await page.locator('#combined-shiny').check();
  const section=page.locator('#combined-editor-modal details').filter({has:page.locator('#combined-note')});
  if(!await section.evaluate(el=>el.open))await section.locator('summary').click();
  await page.locator('#combined-note').fill('Keep my exact note');
  await page.locator('#combined-save').focus();
}
for(const [width,height] of [[320,640],[390,640],[430,740],[820,900],[1440,900]]){
  test('update preserves the real Add target '+width,async({page},info)=>{
    await page.setViewportSize({width,height});
    await normalFixture(page);
    await add(page);
    const button=page.locator('#combined-save');
    const box=await button.boundingBox();
    await versionChange(page,width===390?'visibilitychange':'focus');
    await expect(button).toBeFocused();
    await expect(page.locator('#combined-note')).toHaveValue('Keep my exact note');
    await expect(page.locator('#combined-priority')).toHaveValue('L');
    await expect(page.locator('#combined-shiny')).toBeChecked();
    await expect(page.locator('#toast')).toHaveCSS('pointer-events','none');
    await expect(page.locator('#update-banner')).toBeHidden();
    if(process.env.APRI_REVIEW)await page.screenshot({path:process.env.APRI_REVIEW+'/draft-'+info.project.name+'-'+width+'.png'});
    const point={x:box.x+box.width/2,y:box.y+box.height/2};
    expect(await page.evaluate(({x,y})=>document.elementFromPoint(x,y).closest('button')?.id,point)).toBe('combined-save');
    if(await page.evaluate(()=>navigator.maxTouchPoints>0))await page.touchscreen.tap(point.x,point.y);
    else await page.mouse.click(point.x,point.y);
    await settled(page);
    await expect(page.locator('#combined-editor-modal')).toBeHidden();
    const rows=await page.evaluate(()=>productDeclarations().entries.filter(e=>e.name==='Squirtle'));
    expect(rows).toMatchObject([{p:'L',shiny:true,note:'Keep my exact note'}]);
    await expect(page.locator('.update-banner-btn')).toBeVisible();
    await page.locator('.wants-row[data-name=Squirtle] .myrow-edit').click();
    await expect(page.locator('.update-banner-btn')).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(page.locator('.update-banner-btn')).toBeVisible();
    await Promise.all([page.waitForEvent('framenavigated'),page.locator('.update-banner-btn').click()]);
  });
}
test('profile and pending intents suppress an existing update and guard activation',async({page})=>{
  await normalFixture(page);await page.evaluate(()=>updateFcDisplay());await versionChange(page);
  await expect(page.locator('.update-banner-btn')).toBeVisible();
  await page.locator('#nav-more').click();await page.locator('.more-profile').click();
  await page.locator('#prof-bio').fill('A newer unsaved draft');
  await page.evaluate(()=>reloadForUpdate());
  await expect(page.locator('#prof-bio')).toHaveValue('A newer unsaved draft');
  await expect(page.locator('.update-banner-btn')).toBeHidden();
  await page.locator('#profile-discard').click();
  await page.goBack();
  await expect(page.locator('.update-banner-btn')).toBeVisible();
  await page.evaluate(()=>{window.savedState=accountSyncUiState;accountSyncUiState={...accountSyncUiState,state:'offline',pendingCount:1};refreshSyncUi();reloadForUpdate();});
  await expect(page.locator('.update-banner-btn')).toBeHidden();
  await page.evaluate(()=>{accountSyncUiState=window.savedState;refreshSyncUi();});
  await expect(page.locator('.update-banner-btn')).toBeVisible();
});

test('offline journal keeps refresh deferred until retry drains',async({page})=>{
  const editor=require('./helpers/want-editor-application.cjs');
  await editor.install(page);
  await editor.addDialog(page,'Squirtle');await priority(page,'H');
  await versionChange(page);
  await page.evaluate(()=>{__editorFixture.offline=true;});
  await page.locator('#combined-save').click();
  await expect(page.locator('#combined-editor-modal')).toBeHidden();
  await expect.poll(()=>page.evaluate(async()=>(await managedAccountSyncRuntime.snapshot()).pendingCount)).toBeGreaterThan(0);
  await page.evaluate(()=>reloadForUpdate());
  await expect(page.locator('#update-banner')).toBeHidden();
  await page.evaluate(()=>{__editorFixture.offline=false;});
  await editor.settled(page);
  await expect(page.locator('.update-banner-btn')).toBeVisible();
  await expect(page.locator('.wants-row[data-name=Squirtle]')).toHaveCount(1);
});
