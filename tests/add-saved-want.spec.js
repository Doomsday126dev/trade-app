const {test,expect}=require('@playwright/test');
const {normalFixture,settled}=require('./helpers/usability-fixture.cjs');

const add=async(page,name)=>{
  await page.locator('#wants-add-name').fill(name);
  await page.locator('.wants-add-form [type=submit]').click();
  await expect(page.locator('#combined-identity-name')).toBeVisible();
};
const snapshot=page=>page.evaluate(()=>JSON.stringify(accountSyncCanonicalEntities));
const save=async page=>{
  await page.locator('#combined-save').click();
  await expect(page.locator('#combined-editor-modal')).toBeHidden();
  await settled(page);
};
const chooseSize=(page,size)=>page.locator('[name=combined-size][value="'+size+'"]').check();
const resume=page=>page.locator('[data-draft-action=resume]');

test('adding an identical migrated want cannot create a second saved record behind the same row',async({page})=>{
  await normalFixture(page);
  await page.setViewportSize({width:320,height:568});
  const before=await snapshot(page);
  const writes=await page.evaluate(()=>__normal.writes.length);
  await add(page,'Pikachu');
  const link=page.locator('#combined-open-saved');
  await expect(link).toBeVisible();
  await page.locator('#combined-save').click();
  await expect(page.locator('#combined-error')).toBeFocused();
  await expect(page.locator('#combined-error')).toContainText('already on your list');
  await settled(page);
  expect(await snapshot(page)).toBe(before);
  expect(await page.evaluate(()=>__normal.writes.length)).toBe(writes);
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.editing-existing #combined-identity-name')).toHaveText('Pikachu');
  await expect(link).toBeHidden();
  await expect(page.locator('#combined-error')).toBeEmpty();
  await page.locator('[name=combined-priority-choice][value=M]').check();
  await save(page);
  expect(await page.evaluate(()=>accountSyncCanonicalEntities.filter(e=>!e.deleted&&e.identity?.catalogId===accountSyncCatalogIdentity('wishlist','Pikachu').catalogId)
    .map(e=>[e.identity.lane,e.values.priority]))).toEqual([['wishlist','M']]);
  await expect(resume(page)).toHaveCount(0);
});

test('the saved entry opens unmodified and an attempted new request resumes with its own choices',async({page})=>{
  await normalFixture(page);
  await add(page,'Squirtle');
  await page.locator('#combined-preferences summary').click();
  await page.locator('#combined-note').fill('Original request');
  await save(page);
  const before=await snapshot(page);
  await page.locator('#wants-add-name').fill('Squir');
  await page.locator('#wants-add-name-suggestions [role=option]').first().click();
  await expect(page.locator('#combined-open-saved')).toBeVisible();
  await chooseSize(page,'xxs');
  await page.locator('#combined-preferences summary').click();
  await page.locator('#combined-note').fill('Unfinished addition');
  await page.locator('#combined-save').click();
  await expect(page.locator('#combined-error')).toBeFocused();
  await page.locator('#combined-open-saved').click();
  await expect(page.locator('#combined-error')).toContainText('draft');
  await expect(page.locator('#combined-note')).toHaveValue('Original request');
  await expect(page.locator('[name=combined-size][value=""]')).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(page.locator('#combined-editor-modal')).toBeHidden();
  await expect(resume(page)).toHaveCount(1);
  await resume(page).click();
  await expect(page.locator('#combined-name')).toHaveValue('Squirtle');
  await expect(page.locator('#combined-note')).toHaveValue('Unfinished addition');
  await expect(page.locator('[name=combined-size][value=xxs]')).toBeChecked();
  await expect(page.locator('#wants-remove')).toBeHidden();
  await expect(page.locator('#combined-open-saved')).toBeVisible();
  expect(await snapshot(page)).toBe(before);
});

test('a distinct migrated variant, a different form and an old offer remain eligible for Add',async({page})=>{
  await normalFixture(page);
  await add(page,'Pikachu');
  await chooseSize(page,'xxs');
  await save(page);
  expect(await page.evaluate(()=>productDeclarations().entries.filter(e=>e.name==='Pikachu').map(e=>!!e.xxs).sort())).toEqual([false,true]);
  await add(page,'Pikachu (Worlds 2025)');
  await expect(page.locator('#combined-existing')).toBeHidden();
  await page.locator('#combined-close').click();
  await add(page,'Eevee');
  await expect(page.locator('#combined-existing')).toBeHidden();
  await save(page);
  expect(await page.evaluate(()=>productDeclarations().entries.filter(e=>e.name==='Eevee').map(e=>e.intent))).toEqual(['lf']);
});

test('the shortcut follows the reviewed choice and refuses a stale owner session',async({page})=>{
  await normalFixture(page);
  const before=await snapshot(page);
  await add(page,'Pikachu');
  await page.locator('#combined-change').click();
  await expect(page.locator('#combined-existing')).toBeHidden();
  await page.locator('#combined-name').fill('Squirtle');
  await page.locator('#combined-name').press('Enter');
  await expect(page.locator('#combined-identity-name')).toHaveText('Squirtle');
  await expect(page.locator('#combined-existing')).toBeHidden();
  await page.locator('#combined-change').click();
  await page.locator('#combined-name').fill('Pikachu');
  await page.locator('#combined-name').press('Enter');
  await expect(page.locator('#combined-existing')).toBeVisible();
  await page.evaluate(()=>{_sessionTransientGeneration++;});
  await page.locator('#combined-open-saved').click();
  await expect(page.locator('#combined-error')).toHaveText(await page.evaluate(()=>i18nCore.t('phase2.changed')));
  await expect(page.locator('#wants-remove')).toBeHidden();
  expect(await snapshot(page)).toBe(before);
});
