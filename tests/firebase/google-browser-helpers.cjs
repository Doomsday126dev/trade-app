'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const {base,popupOrigin,artifact,transport}=require('./google-admission-transport.cjs');
const build=artifact(process.env.APRI_ADMISSION_BUILD);
const shots=process.env.APRI_ADMISSION_PROOF;
async function shot(page,id){
  if(!shots)return;
  await page.evaluate(()=>document.fonts.ready);
  // Capture only synthetic data. Never record a filled password control.
  if(await page.locator('input[type=password]:visible').evaluateAll(inputs=>inputs.some(el=>el.value)))return;
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),id+' page overflow');
  await page.screenshot({path:path.join(shots,id+'.png'),animations:'disabled',scale:'css'});
}
async function site(browser,width=390,colorScheme='light',locale='en',release=build){
  const mobile=width<768;
  const phone=browser.browserType().name()==='webkit'?'iPhone 13':'Pixel 5';
  const height=width===320?568:width===360?740:width===430?932:mobile?844:960;
  const session=await transport(browser,release,{...mobile?devices[phone]:{},
    viewport:{width,height},screen:{width,height},hasTouch:mobile,isMobile:mobile,colorScheme,locale});
  const page=await session.context.newPage();
  await page.goto(base);
  assert.equal(page.url().split(/[?#]/)[0],base);
  if(mobile)assert.match(await page.evaluate(()=>navigator.userAgent),/iPhone|Android/);
  await page.locator('#google-login-button').waitFor();
  return {page,...session};
}
async function identity(page,name,uid){
  await page.locator('#app').waitFor();
  assert.ok(await page.evaluate(({uid,name})=>cur===name&&auth.currentUser.uid===uid&&currentAuthUid===uid&&managedSessionCache.snapshot().activeOwner?.uid===uid,{uid,name}),'must use the same trainer and active session');
}
async function chooser(page,sel){
  const next=page.context().waitForEvent('page',{timeout:15500});
  if(await page.evaluate(()=>navigator.maxTouchPoints>0))await page.locator(sel).tap();else await page.locator(sel).click();
  const popup=await next;
  await popup.waitForLoadState('domcontentloaded');await popup.waitForLoadState('load');
  assert.equal(new URL(popup.url()).origin,popupOrigin);
  return popup;
}
async function choose(page,key,sel='#google-login-button'){
  const win=await chooser(page,sel);
  const choice=win.getByText(key+'@example.test',{exact:true});
  await win.locator('body').waitFor();
  await choice.click();
  if(!win.isClosed())await win.waitForEvent('close',{timeout:12000});
}
async function createIdentity(win,key){
  await win.getByRole('button',{name:/Add new account/}).click();
  await win.fill('#email-input',key+'@example.test');await win.fill('#display-name-input','Friday friend');
  await win.click('#sign-in');
  if(!win.isClosed())await win.waitForEvent('close',{timeout:12000});
}
async function access(page){
  if(await page.locator('#admin-tab').isVisible())await page.click('#admin-tab');
  else {await page.click('[data-tab="more"]');await page.click('#more-admin-link');}
  await page.click('[data-admin-target="access"]');
}
async function close(...items){
  for(const s of items){
    if(!s)continue;
    assert.ok(s.requests.db>0&&s.requests.build>0);
    assert.deepEqual(s.errors,[]);assert.deepEqual(s.unexpected,[]);
    await s.context.close();
  }
}
async function launch(name){
  return ({chromium,webkit})[name].launch({headless:true,...(name==='chromium'?{channel:'chromium'}:{})});
}
async function approveOrDeny(member,trainer,deny=false,name){
  const row=member.locator('#join-review-list article').filter({hasText:trainer});
  await row.waitFor();
  await row.getByRole('button',{name:deny?'Deny':'Approve',exact:true}).click();
  const safe=row.getByRole('button',{name:'Cancel',exact:true});
  assert.ok(await safe.evaluate(node=>node===document.activeElement));
  if(name)await shot(member,name+'-confirm');
  await safe.click();
  await row.getByRole('button',{name:deny?'Deny':'Approve',exact:true}).click();
  await row.locator(deny?'.btn-destructive':'.btn-primary').click();
  await row.locator('.join-decision[tabindex]').waitFor();
}
module.exports={build,shots,shot,site,identity,chooser,choose,createIdentity,access,close,launch,approveOrDeny};
