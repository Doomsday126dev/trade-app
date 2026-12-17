const {test,expect}=require('@playwright/test');
const {installPublicFirebase,publicProjection,assertPublicPrivacy}=require('./helpers/anonymous-reader.cjs');

test('a visitor can see and use the Language close icon without loading the signed-in app',async({page})=>{
  await installPublicFirebase(page,{projection:publicProjection});
  await page.goto('./?view=PublicTrainer&list=wishlist');
  await expect(page.locator('#share-view .share-pcard').first()).toBeVisible();
  const opener=page.locator('#share-language-trigger');
  const panel=page.locator('#settings-modal'),close=panel.locator('.settings-modal-close');
  for(const width of [320,1440]){
    await page.setViewportSize({width,height:width===320?640:900});
    await opener.click();
    await expect(panel.locator('#settings-language')).toBeFocused();
    await expect(close).toBeVisible();
    await expect(close).toHaveAccessibleName(/.+/);
    const icon=close.locator('svg');
    await expect(icon).toBeVisible();
    // An empty SVG viewport still passes toBeVisible and receives clicks.
    // Check the drawn geometry in the actual public document.
    const ink=await icon.evaluate(svg=>{
      const box=svg.getBBox();
      return {width:box.width,height:box.height,stroke:getComputedStyle(svg).stroke};
    });
    expect(ink.width).toBeGreaterThan(0);
    expect(ink.height).toBeGreaterThan(0);
    expect(ink.stroke).not.toBe('none');
    await close.click();
    await expect(panel).toBeHidden();
    await expect(opener).toBeFocused();
  }
  await assertPublicPrivacy(page);
});
