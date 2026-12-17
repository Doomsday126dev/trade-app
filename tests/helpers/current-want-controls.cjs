const {expect}=require('@playwright/test');
async function priority(page,value){const select=page.locator('#combined-priority');if(await select.isVisible())await select.selectOption(value);else {const choice=page.locator('#combined-priorities input[value="'+value+'"]');await choice.focus();if(!await choice.isChecked())await choice.press('Space');}await expect(select).toHaveValue(value);}
async function genderDetails(page){if(await page.locator('#combined-gender').isVisible())return;const details=page.locator('#combined-editor-modal details').filter({has:page.locator('#combined-gender')});if(!await details.evaluate(e=>e.open))await details.locator('summary').click();}
async function close(page){const close=page.locator('#combined-close');if(await close.count())await close.click();else await page.locator('#combined-editor-modal button').filter({hasText:'Close'}).click();}
// Saved Shiny wants keep their previous priority. Only ordinary wants offer
// a priority control. Exercise both saves, including the actual restored flag.
async function changeShinyPriority(page,name,value,settled){
  const shiny=page.locator('#combined-shiny'),field=page.locator('.combined-priority-field');
  await expect(shiny).toBeChecked();
  await expect(field).toBeHidden();
  await expect(page.locator('#combined-priority')).toHaveValue('H');
  await shiny.uncheck();
  await expect(field).toBeVisible();
  await priority(page,value);
  await page.locator('#combined-save').click();
  await expect(page.locator('#combined-editor-modal')).toBeHidden();
  await settled(page);
  const row=page.locator('.wants-row[data-name='+JSON.stringify(name)+'] .myrow-name');
  await expect(row).toHaveCount(1);
  await row.click();
  await expect(shiny).not.toBeChecked();
  await expect(page.locator('#combined-priority')).toHaveValue(value);
  await shiny.check();
  await expect(field).toBeHidden();
}
async function verifySavedGenders(page,records){
  const {install,settled}=require('./normal-sync.cjs');
  const expected=records.map(r=>({name:r.name,gender:r.sourceGenders[0]==='f'?'m':'f'}));
  for(const {name,gender} of expected){
    expect(await page.evaluate(row=>addManagedIntentEntries('lf',[row]),{name,gender,shiny:true,p:'H'})).toBe(true);
    await settled(page);
    const before=await page.evaluate(()=>structuredClone(__normal.remote));
    const row=page.locator('.wants-row[data-name='+JSON.stringify(name)+'] .myrow-name');
    await row.click();
    await expect(page.locator('#combined-gender')).toHaveValue(gender);
    await expect(page.locator('#combined-gender-hint')).toContainText('unchanged');
    await close(page);
    await expect(page.locator('#combined-editor-modal')).toBeHidden();
    expect(await page.evaluate(()=>structuredClone(__normal.remote))).toEqual(before);
    await row.click();
    await changeShinyPriority(page,name,'L',settled);
    await page.locator('#combined-save').click();
    await expect(page.locator('#combined-editor-modal')).toBeHidden();
    await settled(page);
    expect(await page.evaluate(name=>productDeclarations().entries.find(e=>e.name===name),name)).toMatchObject({gender,p:'L',shiny:true});
  }
  const saved=await page.evaluate(()=>structuredClone(__normal.remote));
  await page.evaluate(()=>stopAccountSyncRuntime());
  await install(page,saved);await settled(page);
  for(const {name,gender} of expected){
    expect(await page.evaluate(name=>productDeclarations().entries.find(e=>e.name===name),name)).toMatchObject({gender,p:'L',shiny:true});
  }
  await page.evaluate(()=>stopAccountSyncRuntime());
}
module.exports={priority,genderDetails,close,changeShinyPriority,verifySavedGenders};
