const {test,expect}=require('@playwright/test');
const {installShareApplication}=require('./helpers/share-application.cjs');
const {captureImageExport}=require('./helpers/capture-image-export.cjs');
const {createHash}=require('node:crypto');

test.use({serviceWorkers:'block'});
const modal=page=>page.locator('#product-share-modal');
const trigger=page=>page.locator('.wants-list-toolbar button[onclick="openProductShare()"]');
const action=page=>page.locator('#share-link-action');
const status=page=>page.locator('#share-link-status');
const url=page=>page.locator('#share-public-url');
const preview=page=>page.locator('#product-share-preview');
const counts=page=>page.evaluate(()=>[__shareTest.writes.length,__shareTest.reads.length,__shareTest.copies.length]);
async function open(page){
  await installShareApplication(page,{allowRemoteArtwork:false});
  await trigger(page).click();
  await expect(modal(page)).toBeVisible();
  await expect(page.locator('#product-share-format')).toBeFocused();
}

test('first publication verifies readback; denied copy, retry and reopening never republish unchanged data',async({page})=>{
  await open(page);
  await expect(action(page)).toHaveText('Publish and copy link');
  await expect(page.locator('#product-share-link .share-privacy-note')).toContainText('Published profile details and want notes are visible');
  expect(await counts(page)).toEqual([0,0,0]);
  await page.evaluate(()=>__shareTest.clipboardFails=true);
  await action(page).click();
  await expect(status(page)).toHaveAttribute('data-state','product.publishedCopyFailed');
  await expect(url(page)).toHaveValue(/view=LocalTrainer/);
  await expect(url(page)).toBeFocused();
  expect(await counts(page)).toEqual([1,1,1]);
  const published=await page.evaluate(()=>JSON.stringify(__shareTest.stored));
  expect(published).not.toContain('PRIVATE_');expect(published).toContain('Saturday after 3 pm');
  await page.evaluate(()=>__shareTest.clipboardFails=false);
  await action(page).click();
  await expect(status(page)).toHaveAttribute('data-state','product.publishedCopied');
  expect(await counts(page)).toEqual([1,1,2]);
  await page.keyboard.press('Escape');await expect(trigger(page)).toBeFocused();
  await expect(url(page)).toHaveValue('');
  await trigger(page).click();
  await expect(action(page)).toHaveText('Copy link');
  await action(page).click();await expect(status(page)).toHaveText('Link copied.');
  expect(await counts(page)).toEqual([1,1,3]);
});

test('unverified readback offers no URL; a subsequent hydration failure blocks both the button and queued handler',async({page})=>{
  await open(page);
  await page.evaluate(()=>__shareTest.readbackMismatch=true);
  await action(page).click();
  await expect(status(page)).toHaveAttribute('data-state','product.publishFailed');
  await expect(url(page)).toHaveValue('');
  expect(await counts(page)).toEqual([1,1,0]);
  await page.evaluate(()=>{
    __shareTest.readbackMismatch=false;
    managedPublicSharePublication.markFailed(activePublicShareHydrationToken,'costumes');
    refreshPublicLinkAction();
  });
  await expect(action(page)).toBeDisabled();
  await page.evaluate(()=>copyShareLink());
  await expect(status(page)).toHaveAttribute('data-state','share.publicationPending');
  expect(await counts(page)).toEqual([1,1,0]);
});

async function trackPendingLinkRelease(page){
  expect(await page.evaluate(()=>{
    const busy=publicLinkBusy;
    const release=busy?.release;
    if(typeof release!=='function')return false;
    __shareTest.releases=0;
    __shareTest.pending=busy;
    busy.release=()=>{
      release();
      __shareTest.releases++;
    };
    return true;
  })).toBe(true);
}

test('only one delayed publication runs; closing and reopening cannot complete the stale clipboard request',async({page})=>{
  await open(page);
  await page.evaluate(()=>{__shareTest.holdWrite=true;__shareTest.operation=Promise.all([copyShareLink(),copyShareLink()]);});
  await expect.poll(()=>counts(page)).toEqual([1,0,0]);
  await expect(action(page)).toBeDisabled();
  await trackPendingLinkRelease(page);
  await page.keyboard.press('Escape');
  expect(await page.evaluate(()=>__shareTest.releases===1&&publicLinkBusy===__shareTest.pending)).toBe(true);
  await trigger(page).click();
  await page.evaluate(async()=>{__shareTest.resolveWrite();await __shareTest.operation;});
  await expect(action(page)).toHaveText('Copy link');
  await expect(status(page)).toBeEmpty();
  await expect(url(page)).toHaveValue('');
  expect(await counts(page)).toEqual([1,1,0]);

  await page.evaluate(()=>{
    __shareTest.holdClipboard=true;
    __shareTest.proof=currentPublicLinkConfirmation();
    __shareTest.operation=copyShareLink();
  });
  await page.waitForFunction(()=>typeof __shareTest.rejectClipboard==='function');
  await trackPendingLinkRelease(page);
  await page.keyboard.press('Escape');
  expect(await page.evaluate(()=>__shareTest.releases===1&&publicLinkBusy===__shareTest.pending)).toBe(true);
  await trigger(page).click();
  await page.evaluate(async()=>{
    __shareTest.holdClipboard=false;
    __shareTest.rejectClipboard(new Error('Synthetic delayed denial'));
    await __shareTest.operation;
  });
  expect(await page.evaluate(()=>__shareTest.fallbacks===0&&currentPublicLinkConfirmation()===__shareTest.proof)).toBe(true);
  await expect(status(page)).toBeEmpty();
  await expect(url(page)).toHaveValue('');
  expect(await counts(page)).toEqual([1,1,1]);
  await action(page).click();
  await expect(status(page)).toHaveAttribute('data-state','product.publishedCopied');
  expect(await counts(page)).toEqual([1,1,2]);
});

for(const scope of ['selected','top']){
  test(scope+' export matches its visible PNG and never expands to the full list',async({page})=>{
    await installShareApplication(page,{allowRemoteArtwork:false});
    if(scope==='selected'){
      await page.locator('#wants-select-toggle').click();
      for(const name of ['Snom','Flittle'])await page.locator('.wants-row[data-name="'+name+'"] .wants-select').check();
      await page.locator('#wants-selection-share').click();
    }else{
      await trigger(page).click();
      await page.locator('#product-share-format').selectOption('image');
      await page.locator('#product-share-scope').selectOption('top');
    }
    await expect(page.locator('#product-share-scope')).toHaveValue(scope);
    await expect(preview(page).locator('li')).toHaveCount(2);
    for(const species of ['Snom','Flittle','Relicanth','Arrokuda']){
      const included=(species==='Snom'||species==='Flittle')===(scope==='selected');
      expect((await preview(page).textContent()).includes(species)).toBe(included);
    }
    await page.evaluate(()=>{
      const create=URL.createObjectURL,deliver=deliverImageBlob;
      window.__imageFiles=new Map();
      URL.createObjectURL=blob=>{const url=create(blob);__imageFiles.set(url,blob);return url;};
      deliverImageBlob=(blob,name,...rest)=>{
        const preview=document.querySelector('.share-image-preview');
        window.__delivery={same:__imageFiles.get(preview.src)===blob,name};
        return deliver(blob,name,...rest);
      };
    });
    await page.locator('#share-preview-name').click();
    const image=preview(page).locator('img.share-image-preview');
    await expect(image).toBeVisible();
    const hash=await image.evaluate(async image=>{
      await image.decode();
      const digest=await crypto.subtle.digest('SHA-256',await __imageFiles.get(image.src).arrayBuffer());
      return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
    });
    const {bytes}=await captureImageExport(page,page.locator('#product-share-image button'));
    expect(bytes.length).toBeGreaterThan(1000);
    expect(await page.evaluate(()=>__delivery)).toEqual({same:true,name:'pogo-localtrainer-'+scope+'.png'});
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(hash);
    expect(await counts(page)).toEqual([0,0,0]);
    expect(await page.evaluate(()=>JSON.stringify(allData)===__shareTest.before)).toBe(true);
  });
}

test('backdrop is stationary, dialog controls and preview fit in all languages and both themes',async({page,browserName},info)=>{
  test.setTimeout(120000);
  await open(page);
  const panel=modal(page).locator('.modal');
  // Mobile WebKit does not implement Playwright mouse.wheel. It still runs
  // the overflow, view size and keyboard checks at these same widths.
  if(browserName!=='webkit'||!info.project.use.isMobile){
    await page.keyboard.press('Escape');
    await page.evaluate(()=>{
      const wants=allData.users[cur].intentDeclarations;
      for(let i=0;i<90;i++)wants.push({entityId:'many'+i,name:'Synthetic '+i,p:'H',side:'lf'});
      renderMyList();
    });
    await trigger(page).click();
    const start=await page.evaluate(()=>scrollY);
    await page.mouse.move(4,80);await page.mouse.wheel(0,450);
    await expect(page.locator('html')).toHaveCSS('overflow-y','hidden');
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    expect(await page.evaluate(()=>scrollY)).toBe(start);
    await page.keyboard.press('Escape');
    await expect(page.locator('body')).not.toHaveCSS('overflow-y','hidden');
    await open(page);
  }
  for(const width of [1440,390,320])for(const locale of ['en','ja','es','de']){
    await page.setViewportSize({width,height:900});
    await page.evaluate(locale=>changeInterfaceLocale(locale),locale);
    for(const mode of ['link','image','text']){
      await page.locator('#product-share-format').selectOption(mode);
      const summary=page.locator('#share-preview-name');
      if(!await summary.evaluate(el=>el.parentElement.open))await summary.click();
      if(mode==='image')await expect(preview(page).locator('img')).toBeVisible();
      const geometry=await panel.evaluate(el=>{
        const rect=el.getBoundingClientRect(),preview=el.querySelector('#product-share-preview');
        const targets=[...el.querySelectorAll('button,select,summary')].filter(control=>control.getClientRects().length&&
          (!control.closest('details:not([open])')||control.matches('summary')));
        return{
          fits:el.scrollWidth<=el.clientWidth+1&&preview.scrollWidth<=preview.clientWidth+1&&rect.left>=0&&rect.right<=innerWidth&&rect.top>=0&&rect.bottom<=innerHeight,
          tooSmall:targets.filter(control=>control.getBoundingClientRect().height<48||control.getBoundingClientRect().width<48).map(control=>control.id||control.outerHTML.slice(0,70)),
          clipped:targets.filter(control=>control.tagName!=='SELECT'&&control.scrollWidth>control.clientWidth+1).map(control=>control.id),
          behind:getComputedStyle(document.body).overflowY
        };
      });
      expect(geometry,[width,locale,mode].join(' ')).toEqual({fits:true,tooSmall:[],clipped:[],behind:'hidden'});
      await expect(modal(page).locator('.mact button')).toBeInViewport();
    }
  }
  await page.setViewportSize({width:390,height:900});
  await page.evaluate(()=>document.documentElement.style.fontSize='32px');
  await page.locator('#product-share-format').selectOption('image');await page.locator('#share-preview-name').click();
  await expect(preview(page).locator('img')).toBeVisible();
  await expect(page.locator('html')).toHaveCSS('font-size','32px');
  await expect.poll(()=>panel.evaluate(el=>el.scrollWidth-el.clientWidth)).toBe(0);
  await page.setViewportSize({width:320,height:480});
  for(const selector of ['#share-preview-name','#product-share-image button','.mact button']){
    const target=modal(page).locator(selector);
    await target.scrollIntoViewIfNeeded();await expect(target).toBeInViewport({ratio:1});
  }
  await page.evaluate(()=>applyTheme('auto'));
  await page.emulateMedia({colorScheme:'light'});
  const bg=await panel.evaluate(el=>getComputedStyle(el).backgroundColor);
  await page.emulateMedia({colorScheme:'dark'});
  await expect.poll(()=>panel.evaluate(el=>getComputedStyle(el).backgroundColor)).not.toBe(bg);
  await page.keyboard.press('Escape');await expect(trigger(page)).toBeFocused();
  expect(await counts(page)).toEqual([0,0,0]);
});
