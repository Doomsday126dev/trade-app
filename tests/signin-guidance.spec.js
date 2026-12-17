const {test,expect}=require('@playwright/test');
test.use({serviceWorkers:'block'});
test('slow sign-in keeps the brand clear and offers a localized way back without exposing account data',async({page})=>{
  await page.setViewportSize({width:320,height:640});
  await page.emulateMedia({colorScheme:'light'});
  await page.addInitScript(()=>{
    localStorage.setItem('pogoTheme',JSON.stringify('dark'));
    localStorage.setItem('pogoUiLocale:v1','de');
  });
  await require('./helpers/login-transport.cjs').installLoginTransport(page);
  let resume;
  const release=new Promise(resolve=>{resume=resolve});
  await page.route('**/firebase-auth.js',async route=>{await release;await route.abort()});
  try{
    await page.goto('./?slow-sign-in',{waitUntil:'domcontentloaded'});
    const status=page.locator('#preauth-pg'),detail=page.locator('#preauth-detail');
    await expect(status).toBeVisible();
    await expect(page.locator('#login-user')).toBeDisabled();
    await expect(page.locator('#app')).toBeHidden();
    await expect(page.locator('#preauth-title')).toHaveText('Deine Tauschliste wird vorbereitet');
    const layout=()=>page.evaluate(()=>{
      const box=selector=>document.querySelector(selector).getBoundingClientRect();
      const wait=box('#preauth-pg');
      return {
        belowLogo:wait.top>=box('#login-pg .llogo').bottom,
        aboveForm:wait.bottom<=box('#login-pg .login-user-field').top,
        fits:wait.left>=0&&wait.right<=innerWidth&&document.documentElement.scrollWidth<=innerWidth,
        readable:parseFloat(getComputedStyle(document.querySelector('#preauth-title')).fontSize)>=12
      };
    });
    const fits={belowLogo:true,aboveForm:true,fits:true,readable:true};
    expect.soft(await layout()).toEqual(fits);
    await expect.soft(page.locator('html')).toHaveAttribute('data-theme','dark',{timeout:1000});
    await expect(status).toHaveAttribute('aria-busy','false');
    await expect.soft(detail).toContainText('neu laden',{timeout:1000});
    expect.soft((await detail.boundingBox()).height).toBeGreaterThan(12);
    expect.soft(await layout()).toEqual(fits);
    await expect(page.locator('#login-btn')).toBeDisabled();
    await expect(page.locator('#app')).toBeHidden();
  }finally{resume()}
  await expect(page.locator('#preauth-pg')).toBeHidden();
  await expect(page.locator('#login-err')).toContainText('erneut',{timeout:3000});
  await expect(page.locator('#login-btn')).toBeEnabled();
  await expect(page.locator('#app')).toBeHidden();
  expect(await page.evaluate(()=>localStorage.getItem('pogoTheme'))).toBe(JSON.stringify('dark'));
});

test('public sign-in help and request flow work with keyboard at phone width',async({page,baseURL})=>{
  await page.setViewportSize({width:390,height:844});
  // Synthetic, fully isolated browser: the app can read only this local checkout.
  const origin=new URL(baseURL).origin;
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  await page.goto('./',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof window.__pogoEnsureFullApp==='function');
  await page.evaluate(()=>window.__pogoEnsureFullApp('public-help-test'));
  await page.waitForFunction(()=>window.__pogoStartup?.firebaseStartupSettledAt!=null);
  const request=page.getByRole('button',{name:'New to Apri?',exact:true}),help=page.getByRole('button',{name:'Having trouble signing in?'});
  await expect(page.getByRole('heading',{name:'Apri',exact:true})).toBeVisible();
  await request.focus();await request.press('Enter');await expect(page.locator('#request-heading')).toBeFocused();
  await page.locator('.req-back').click();await expect(request).toBeFocused();
  await help.press('Enter');await expect(page.getByRole('dialog',{name:'Sign-in help'})).toBeVisible();await expect(page.locator('#signin-guide-title')).toBeFocused();
  await page.keyboard.press('Shift+Tab');await expect(page.getByRole('button',{name:'Technical details'})).toBeFocused();
  await page.keyboard.press('Tab');await expect(page.getByRole('button',{name:'Done',exact:true})).toBeFocused();
  await expect(page.getByText('Forgot your PIN?',{exact:true})).toBeVisible();await expect(page.locator('#login-health-modal')).toBeHidden();
  if(process.env.SIGNIN_REVIEW_DIR)await page.screenshot({path:process.env.SIGNIN_REVIEW_DIR+'/phone-help.png'});
  await page.getByRole('button',{name:'Technical details'}).click();await expect(page.locator('#login-health-title')).toBeFocused();
  await page.keyboard.press('Escape');await expect(help).toBeFocused();
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
  if(process.env.SIGNIN_REVIEW_DIR)await page.screenshot({path:process.env.SIGNIN_REVIEW_DIR+'/phone-entry.png'});
});

test('setup heading, URL input and skip stay inside the setup card after HTML parsing',async({page})=>{
  const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
  const config=source.slice(source.indexOf('<!-- CONFIG -->'),source.indexOf('<!-- LOGIN -->'));
  await page.setContent(config);
  const card=page.locator('#config-pg > .lcard');
  await expect(card).toHaveCount(1);
  await expect(card.locator('h1.llogo')).toHaveCount(1);
  await expect(card.locator('#fb-url')).toHaveCount(1);
  await expect(card.locator('.skip')).toHaveCount(1);
  await expect(card.locator('h2[data-i18n="setup.title"]')).toHaveCount(1);
});

test('a failed prerequisite does not execute the app and same-page retry initializes it',async({page,baseURL})=>{
  const origin=new URL(baseURL).origin;let failed=false,applicationRequests=0;
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    if(url.pathname.endsWith('/application.js'))applicationRequests++;
    // Abort both preload and script until the first attempt has rejected.
    if(url.pathname.endsWith('/firebaseClient.js')&&!failed)return route.abort();
    return route.continue();
  });
  await page.goto('./',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof window.__pogoEnsureFullApp==='function');
  const first=await page.evaluate(()=>window.__pogoEnsureFullApp('retry-test').then(()=>null,e=>e.code));
  expect(first).toBe('startup/script-load-failed');
  expect(await page.evaluate(()=>typeof window.__pogoAppReadyPromise)).toBe('undefined');
  failed=true;
  expect(await page.evaluate(()=>window.__pogoEnsureFullApp('retry-test'))).toBe(true);
  expect(await page.evaluate(()=>window.__pogoBootComplete)).toBe(true);
  await page.waitForFunction(()=>window.__pogoStartup?.firebaseStartupSettledAt!=null);
});
