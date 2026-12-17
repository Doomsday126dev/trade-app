const {test,expect}=require('@playwright/test');
const {normalFixture,settled}=require('./helpers/usability-fixture.cjs');
const {priority}=require('./helpers/current-want-controls.cjs');
for(const [name,filter,section] of [
  ['Cinderace','L','Low'],
  ['Cinderace (Gigantamax)','ALL','Special trades']
])test(name+' filtered save can be revealed and zero results preserve full-section copy',async({page},info)=>{
  await normalFixture(page);
  const high=page.locator('[data-wants-priority-filter=H]');
  const copy=page.locator('#combined-list [data-wants-copy]').first();
  const original=await copy.getAttribute('data-wants-copy');
  await high.click();await page.locator('#wants-list-tools summary').click();
  await page.getByRole('button',{name:'Find in list'}).click();
  await page.locator('#combined-filter').fill('pika');
  await page.locator('#wants-add-name').fill('Cinderace');
  await page.getByRole('option',{name,exact:true}).click();
  await page.keyboard.press('Escape');await page.locator('.wants-add-form [type=submit]').click();
  if(filter==='L')await priority(page,'L');
  else{
    await expect(page.locator('.combined-priority-field')).toBeHidden();
    await expect(page.locator('#combined-editor-modal')).toBeVisible();
  }
  await page.locator('#combined-save').click();await settled(page);
  await expect(page.locator('#wants-reveal')).toContainText(section);
  await page.locator('#combined-filter').fill('cinder');
  await expect(page.locator('#wants-result')).toContainText('No matches');
  await page.locator('#nav-find').click();await page.locator('#nav-mylist').click();
  await expect(page.locator('#combined-filter')).toHaveValue('cinder');
  await expect(copy).toHaveAttribute('data-wants-copy',original);
  await expect(page.locator('#combined-list')).toContainText('Copies the whole High section');
  await expect(page.locator('.priority-count').first()).toHaveText('0 / 1');
  if(process.env.APRI_REVIEW)await page.screenshot({path:process.env.APRI_REVIEW+'/filters-'+filter+'-'+info.project.name+'.png'});
  await page.locator('#wants-reveal button').click();
  await expect(page.locator('.wants-row[data-name="'+name+'"] .wants-name')).toBeFocused();
  await expect(page.locator('#wants-reveal')).toBeHidden();
  await expect(page.locator('[data-wants-priority-filter='+filter+']')).toHaveAttribute('aria-pressed','true');
  if(filter==='ALL'){
    await expect(page.locator('.wants-row[data-name="'+name+'"]')).toHaveAttribute('data-priority','');
    return;
  }
  await page.locator('.wants-row[data-name="'+name+'"] .wants-name').click();await priority(page,'M');
  await page.locator('#combined-save').click();await settled(page);
  await expect(page.locator('#wants-reveal')).toContainText('Medium');
  await page.locator('#wants-reveal button').click();
  await expect(page.locator('.wants-row[data-priority=M]')).toHaveCount(1);
});
