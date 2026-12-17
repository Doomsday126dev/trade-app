const {test,expect}=require('@playwright/test');const {fixture}=require('./helpers/usability-fixture.cjs');
test('mobile direct Profile returns to Settings sections and browser Back/Forward remains coherent',async({page})=>{
 await page.setViewportSize({width:390,height:844});await fixture(page);await page.evaluate(()=>updateFcDisplay());await page.locator('#nav-more').click();await expect(page.locator('.more-profile strong')).toHaveText('Profile');await page.locator('.more-profile').click();await expect(page.locator('#settings-modal')).toBeVisible();await page.locator('.settings-mobile-back').click();await expect(page.locator('#settings-modal')).toBeVisible();await expect(page.locator('.settings-layout')).toHaveClass(/mobile-list/);await expect(page.locator('[data-settings-target="language"]')).toBeVisible();
 await page.locator('[data-settings-target="language"]').click();await expect(page.locator('[data-settings-section="language"]')).toBeVisible();await page.goBack();await expect(page.locator('.settings-layout')).toHaveClass(/mobile-list/);await page.goForward();await expect(page.locator('[data-settings-section="language"]')).toBeVisible();await page.keyboard.press('Escape');await expect(page.locator('.settings-layout')).toHaveClass(/mobile-list/);await page.keyboard.press('Escape');await expect(page.locator('#settings-modal')).toBeHidden();
});

test('My List opens Profile from a full-sized friend code and language changes keep unsaved contact fields private',async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await fixture(page);
  await page.evaluate(()=>{allData.users[cur].friendCode='';updateFcDisplay();});
  const chip=page.locator('#my-fc-wrap button'),input=page.locator('#fc-inp');
  await expect(chip).toContainText('Add Friend Code');
  await chip.focus();await page.keyboard.press('Enter');
  await expect(input).toBeVisible();await input.fill('111122223333');
  await page.locator('#prof-bio').fill('My private unsaved draft');
  const draft=await input.inputValue();
  await page.locator('[data-settings-target=language]').click();
  await page.locator('#settings-language').selectOption('es');
  await page.waitForFunction(()=>document.documentElement.lang==='es');
  await expect(chip).toContainText(await page.evaluate(()=>i18nCore.t('profile.addFriendCode')),{timeout:1700});
  await expect(chip).not.toContainText('1111');
  await page.locator('[data-settings-target=profile]').click();
  await expect(input).toHaveValue(draft);await expect(page.locator('#prof-bio')).toHaveValue('My private unsaved draft');
  expect(await page.evaluate(()=>allData.users[cur].friendCode)).toBe('');
  await page.locator('#profile-discard').click();
  await page.locator('.settings-modal-close').click();await expect(page.locator('#settings-modal')).toBeHidden();
  await expect(chip).toBeFocused();
  await page.evaluate(()=>{allData.users[cur].friendCode='1234 5678 9999';updateFcDisplay();});
  for(const width of [1440,768,390,320]){
    await page.setViewportSize({width,height:850});
    const rect=await chip.boundingBox();
    expect(rect.height).toBeGreaterThanOrEqual(44);
    expect(rect.x+rect.width).toBeLessThanOrEqual(width);
    await expect(chip).toHaveAccessibleName(/1234 5678 9999/);
    await expect(chip).toHaveAttribute('title',await page.evaluate(()=>i18nCore.t('app.openProfile')));
  }
  await chip.click();await expect(input).toHaveValue('1234 5678 9999');
  await page.keyboard.press('Escape');await expect(page).toHaveURL(/#settings$/);
  await expect(page.locator('.settings-layout')).toHaveClass(/mobile-list/);
  await page.keyboard.press('Escape');await expect(page.locator('#settings-modal')).toBeHidden();
  await expect(chip).toBeFocused();
});
