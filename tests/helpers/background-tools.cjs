'use strict';
const {expect}=require('@playwright/test');

async function openAppData(page){
  await page.locator('#nav-more').click();
  await page.locator('#tab-more').getByRole('button',{name:/^App & Data\b/}).click();
  await expect(page.locator('#settings-modal')).toBeVisible();
}

async function backgroundTools(page){
  await openAppData(page);
  const tools=page.locator('#background-transfer');
  await tools.locator('summary').click();
  return tools;
}

async function chooseBackup(page,tools,bytes){
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),tools.getByRole('button',{name:'Import requests',exact:true}).click()]);
  await chooser.setFiles({name:'requests.json',mimeType:'application/json',buffer:Buffer.from(bytes)});
}

async function backToList(page){
  await page.locator('.settings-modal-close').click();
  await expect(page.locator('#settings-modal')).toBeHidden();
  await expect(page.locator('#background-transfer')).toHaveCount(0);
  await page.locator('#nav-mylist').click();
}

module.exports={openAppData,backgroundTools,chooseBackup,backToList};
