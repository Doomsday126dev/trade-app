const {test,expect}=require('@playwright/test');
const {normalFixture}=require('./helpers/usability-fixture.cjs');

test('German More and Tools stay legible with an operable Close at 320px',async({page},info)=>{
  await page.setViewportSize({width:320,height:640});await normalFixture(page);
  const shot=async name=>{
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    if(process.env.APRI_REVIEW)await page.screenshot({path:process.env.APRI_REVIEW+'/'+name+'-'+info.project.name+'.png'});
  };
  await page.locator('#nav-more').click();await page.locator('.more-entry[onclick*=language]').click();
  await page.locator('#settings-language').selectOption('de');
  await expect(page.locator('html')).toHaveAttribute('lang','de');
  await page.locator('.settings-modal-close').click();
  await expect(page.locator('.more-intro')).toContainText('Dein Konto');
  await expect(page.locator('#toast')).toBeHidden();await shot('deMore');
  const tools=page.locator('.more-entry[onclick*=tools]');
  await tools.click();await page.locator('.settings-tool[onclick*="safe-transfer"]').click();
  const close=page.locator('#safe-transfer-modal .ov-x');
  await expect(close).toBeVisible();await close.focus();await shot('close');
  const box=await close.boundingBox();
  expect(Math.min(box.width,box.height)).toBeGreaterThanOrEqual(44);
  await close.press('Escape');await expect(tools).toBeFocused();
});
