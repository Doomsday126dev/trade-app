const {test,expect}=require('@playwright/test');
const {installShareApplication}=require('./helpers/share-application.cjs');
test('screenshot export incident probes', async ({page})=>{
  test.setTimeout(90000);
  await installShareApplication(page,{allowRemoteArtwork:false});
  const results=await page.evaluate(async()=>{
    loadCanvasImageWithFallback=async()=>null;
    const base=productDeclarations().entries.find(e=>e.name==='Spinda (Form 7)');
    const output=[];
    for(const count of [50,280,480]){
      const entries=Array.from({length:count},(_,i)=>({...base,name:'Spinda (Form 7) '+i,dn:'Spinda (Form 7) '+i}));
      try{const blob=await renderProductShareImage(entries,cur); const bmp=await createImageBitmap(blob);output.push({count,bytes:blob.size,w:bmp.width,h:bmp.height});bmp.close();}
      catch(err){output.push({count,error:err.message});}
    }
    try{await renderProductShareImage([{...base,isBackgroundV2:true,backgroundId:'synthetic-unavailable'}],cur);}
    catch(err){output.push({backgroundError:err.message});}
    return output;
  });
  console.log(JSON.stringify(results));
  for(const output of results.slice(0,3))expect(output.bytes,JSON.stringify(output)).toBeGreaterThan(1000);
  expect(results[3]).toEqual({backgroundError:'export.imageBackgroundUnavailable'});
});
test('large full list clicks through to a complete PNG',async({page})=>{
  await installShareApplication(page,{allowRemoteArtwork:false});
  await page.evaluate(()=>{
    loadCanvasImageWithFallback=async()=>null;
    const base=productDeclarations().entries.find(e=>e.name==='Spinda (Form 7)');
    const entries=Array.from({length:480},(_,i)=>({...base,name:'Want '+i,dn:'Want '+i}));
    productScopeEntries=()=>entries;
    window.__drawnWantRows=new Set();
    const original=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(text,...args){if(/^Want \d+$/.test(text))__drawnWantRows.add(text);return original.call(this,text,...args);};
    Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false});
    openProductShare('image');
  });
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#product-share-image').getByRole('button',{name:'Export as image'}).click()]);
  const fs=require('node:fs');
  const buf=fs.readFileSync(await download.path());
  expect(buf.subarray(1,4).toString()).toBe('PNG');
  expect(buf.readUInt32BE(16)*buf.readUInt32BE(20)).toBeLessThanOrEqual(12000000);
  expect(await page.evaluate(()=>__drawnWantRows.size)).toBe(480);
  console.log('480 rows downloaded:',buf.readUInt32BE(16),buf.readUInt32BE(20),buf.length);
});

for(const action of ['close','reopen','switch','switch back','scope back','double click']){
  test(`delayed image export handles ${action} without stale or duplicate downloads`,async({page})=>{
    await installShareApplication(page,{allowRemoteArtwork:false});
    const downloads=[];
    page.on('download',download=>downloads.push(download.suggestedFilename()));
    await page.evaluate(()=>{
      const load=loadCanvasImageWithFallback,run=exportProductShareImage;
      const held=new Promise(resolve=>{window.__releaseArt=resolve;});
      window.__shareRace={drawCalls:0,attempts:0,finished:0,deliveries:0};
      loadCanvasImageWithFallback=async(...args)=>{
        __shareRace.drawCalls++;await held;return load(...args);
      };
      exportProductShareImage=async()=>{
        __shareRace.attempts++;
        try{await run();}finally{__shareRace.finished++;}
      };
      const deliver=deliverImageBlob;
      deliverImageBlob=(...args)=>{__shareRace.deliveries++;return deliver(...args);};
      Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false});
      openProductShare('image');
    });
    const modal=page.locator('#product-share-modal'),button=modal.getByRole('button',{name:'Export as image'});
    await button.click();
    await page.waitForFunction(()=>__shareRace.drawCalls>0);
    if(action==='close'||action==='reopen'){
      await modal.getByRole('button',{name:'Close',exact:true}).click();
      if(action==='reopen')await page.locator('.wants-list-toolbar button').first().click();
      if(action==='reopen')await page.locator('#product-share-format').selectOption('image');
    }else if(action==='switch'||action==='switch back'){
      if(action==='switch'){
        expect(await page.evaluate(()=>{
          const job=productShareImageJob;
          __shareRace.oldJob=job;
          const release=job.releaseSnapshot;
          __shareRace.released=0;
          job.releaseSnapshot=()=>{
            release();
            __shareRace.released++;
          };
          return typeof release==='function'&&job.valid();
        })).toBe(true);
      }
      await page.locator('#product-share-format').selectOption('text');
      if(action==='switch'){
        expect(await page.evaluate(()=>({
          released:__shareRace.released,
          stale:!__shareRace.oldJob.valid(),
          pending:__shareRace.finished===0,
          reset:productShareImageJob===null
        }))).toEqual({released:1,stale:true,pending:true,reset:true});
      }
      if(action==='switch back')await page.locator('#product-share-format').selectOption('image');
    }else if(action==='scope back'){
      await page.locator('#product-share-scope').selectOption('top');
      await page.locator('#product-share-scope').selectOption('full');
    }else await button.click();
    await page.evaluate(()=>__releaseArt());
    await page.waitForFunction(()=>__shareRace.finished===__shareRace.attempts);
    expect(await page.evaluate(()=>__shareRace.deliveries)).toBe(action==='double click'?1:0);
    if(action!=='double click'){
      if(action==='close')await page.locator('.wants-list-toolbar button').first().click();
      await page.locator('#product-share-format').selectOption('image');
      const [result]=await Promise.all([page.waitForEvent('download'),button.click()]);
      expect(result.suggestedFilename()).toBe('pogo-localtrainer-full.png');
      if(action==='switch'){
        await page.waitForFunction(()=>__shareRace.finished===__shareRace.attempts);
        expect(await page.evaluate(()=>productShareImageJob!==__shareRace.oldJob&&
          productShareImageJob.valid()&&!__shareRace.oldJob.valid())).toBe(true);
      }
    }
    await expect.poll(()=>downloads.length).toBe(1);
  });
}

test('a missing foreground leaves the actual selected backdrop visible in the PNG',async({page})=>{
  await installShareApplication(page,{allowRemoteArtwork:false});
  const result=await page.evaluate(async()=>{
    await loadReviewedBackgroundCatalogue();
    const entry={intent:'lf',name:'Mewtwo',category:'wishlist',p:'H',catalogId:'pokemon:150:standard:legacy:Mewtwo',shiny:true,isBackgroundV2:true,backgroundId:'sb-gofest2026-mewtwo'};
    const original=CanvasRenderingContext2D.prototype.fillText,labels=[];
    CanvasRenderingContext2D.prototype.fillText=function(text,...args){labels.push(String(text));return original.call(this,text,...args);};
    const withoutSprite=document.createElement('canvas');withoutSprite.width=withoutSprite.height=76;
    async function raster(image){
      loadCanvasImageWithFallback=async()=>image;
      const bitmap=await createImageBitmap(await renderProductShareImage([entry],cur));
      const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
      const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();
      // Interior of the first artwork slot, above the missing-art caption.
      return [...ctx.getImageData(98,270,90,75).data];
    }
    try{
      const withMissing=await raster(null),backdropOnly=await raster(withoutSprite);
      let differing=0;
      for(let i=0;i<withMissing.length;i++)if(withMissing[i]!==backdropOnly[i])differing++;
      return{differing,colors:new Set(backdropOnly.filter((_,i)=>i%4!==3)).size,missingLabel:labels.includes(i18nCore.t('export.artUnavailable'))};
    }finally{CanvasRenderingContext2D.prototype.fillText=original;}
  });
  expect(result.colors).toBeGreaterThan(10);
  expect(result.missingLabel).toBe(true);
  expect(result.differing).toBe(0);
});

test('a failed native-share attempt does not download after Share is closed',async({page})=>{
  await installShareApplication(page,{allowRemoteArtwork:false});
  await page.evaluate(()=>{
    window.__nativeCheck={downloads:0,finished:0};
    shouldUseNativeImageShare=()=>true;
    loadCanvasImageWithFallback=async()=>null;
    Object.defineProperties(navigator,{
      canShare:{configurable:true,value:()=>true},
      share:{configurable:true,value:()=>new Promise((_resolve,reject)=>{window.__failNativeShare=reject;})}
    });
    downloadBlob=()=>{__nativeCheck.downloads++;};
    const run=exportProductShareImage;
    exportProductShareImage=async()=>{try{await run();}finally{__nativeCheck.finished++;}};
    openProductShare('image');
  });
  const modal=page.locator('#product-share-modal');
  const button=modal.getByRole('button',{name:'Export as image'});
  await button.click();
  await page.waitForFunction(()=>typeof __failNativeShare==='function');
  await modal.getByRole('button',{name:'Close',exact:true}).click();
  await page.evaluate(()=>{__failNativeShare(new Error('Synthetic native share rejection'));__failNativeShare=null;});
  await page.waitForFunction(()=>__nativeCheck.finished===1);
  expect(await page.evaluate(()=>__nativeCheck.downloads)).toBe(0);
  await page.evaluate(()=>openProductShare('image'));
  await button.click();
  await page.waitForFunction(()=>typeof __failNativeShare==='function');
  await page.evaluate(()=>__failNativeShare(new Error('Synthetic native share rejection')));
  await page.waitForFunction(()=>__nativeCheck.finished===2);
  expect(await page.evaluate(()=>__nativeCheck.downloads)).toBe(1);
});

const {createHash}=require('node:crypto');
const {captureImageExport}=require('./helpers/capture-image-export.cjs');

async function openImageFormat(page){
  await installShareApplication(page,{allowRemoteArtwork:false});
  // Observe the original object, including in WebKit where fetch(blob:) is
  // intentionally outside the app's network policy.
  await page.evaluate(()=>{
    const create=URL.createObjectURL,revoke=URL.revokeObjectURL;
    window.__previewFiles=new Map();window.__revoked=[];
    URL.createObjectURL=blob=>{const url=create(blob);__previewFiles.set(url,blob);return url;};
    URL.revokeObjectURL=url=>{__revoked.push(url);revoke(url);};
  });
  await page.locator('.wants-list-toolbar button[onclick="openProductShare()"]').click();
  await page.locator('#product-share-format').selectOption('image');
  await expect(page.locator('.share-image-preview')).toHaveCount(0);
}

async function previewIdentity(page){
  const preview=page.locator('#product-share-preview img.share-image-preview');
  await expect(preview).toBeVisible();
  return preview.evaluate(async img=>{
    await img.decode();
    const blob=__previewFiles.get(img.src);
    const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
    return {url:img.src,width:img.naturalWidth,height:img.naturalHeight,
      hash:Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,'0')).join('')};
  });
}

test('reopening a pending preview shares its render and still allows export',async({page})=>{
  await openImageFormat(page);
  await page.evaluate(()=>{
    const request=requestProductShareImage;
    const held=new Promise(resolve=>{window.__releasePreview=resolve;});
    window.__previewRace={toggles:[],requests:[]};
    document.getElementById('product-share-preview-wrap').addEventListener('toggle',event=>{
      __previewRace.toggles.push(event.target.open);
    });
    requestProductShareImage=deliver=>{
      __previewRace.requests.push(deliver);
      return request(deliver);
    };
    loadCanvasImageWithFallback=async()=>{await held;return null;};
    loadCanvasImage=async()=>null;
    Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false});
  });
  const disclosure=page.locator('#product-share-preview-wrap summary');
  for(const [index,opened] of [true,false,true].entries()){
    await disclosure.click();
    await page.waitForFunction(index=>__previewRace.toggles.length>index,index);
    expect(await page.evaluate(index=>__previewRace.toggles[index],index)).toBe(opened);
  }
  expect(await page.evaluate(()=>__previewRace.requests)).toEqual([false]);
  await expect(page.locator('#product-share-image button')).toHaveAttribute('aria-busy','true');
  const download=page.waitForEvent('download');
  await page.locator('#product-share-image button').click();
  expect(await page.evaluate(()=>__previewRace.requests)).toEqual([false,true]);
  await page.evaluate(()=>__releasePreview());
  expect((await download).suggestedFilename()).toBe('pogo-localtrainer-full.png');
  await expect(page.locator('#share-image-status')).toHaveText('Image exported.');
  const preview=await previewIdentity(page);
  await disclosure.click();
  await page.waitForFunction(()=>__previewRace.toggles.length===4);
  await disclosure.click();
  await page.waitForFunction(()=>__previewRace.toggles.length===5);
  expect(await page.evaluate(()=>__previewRace.requests)).toEqual([false,true,false]);
  expect((await previewIdentity(page)).url).toBe(preview.url);
});

test('image preview is opt-in, is the delivered PNG and expires on scope, format and session changes',async({page})=>{
  await openImageFormat(page);
  const disclosure=page.locator('#product-share-preview-wrap summary');
  await disclosure.click();
  const full=await previewIdentity(page);
  expect(full.width).toBe(944);expect(full.height).toBeGreaterThan(1000);
  const button=page.locator('#product-share-image button');
  const {bytes}=await captureImageExport(page,button);
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(full.hash);
  await page.locator('#product-share-scope').selectOption('top');
  const top=await previewIdentity(page);
  expect(top.hash).not.toEqual(full.hash);
  expect(top.height).toBeLessThan(full.height);
  await expect(page.locator('#product-share-preview li')).toHaveCount(2);
  await expect(page.locator('#product-share-preview')).not.toContainText('Pikachu');
  await page.locator('#product-share-format').selectOption('text');
  await expect(page.locator('.share-image-preview')).toHaveCount(0);
  await expect.poll(()=>page.evaluate(()=>__revoked)).toEqual(expect.arrayContaining([full.url,top.url]));
  await page.locator('#product-share-format').selectOption('image');
  await disclosure.click();const next=await previewIdentity(page);
  await page.evaluate(()=>resetSessionTransientUi());
  await expect(page.locator('#product-share-preview')).toBeEmpty();
  await expect(page.locator('#share-background-choices')).toBeEmpty();
  expect(await page.evaluate(()=>__revoked)).toContain(next.url);
  expect(await page.evaluate(()=>__shareTest.writes.length)).toBe(0);
});

test('a replacement preview promotes its shared queued artwork without displaying an expired preview',async({page})=>{
  await openImageFormat(page);
  const result=await page.evaluate(async()=>{
    await backgroundCatalogueLoading;
    await backgroundRuntimeLoading;
    const NativeImage=window.Image,original=loadCanvasImageWithFallback;
    const src=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
    const held=[],started=[],requested=[];
    let replacing=false;
    const target='queue-fixture-7';
    // Synthetic failures exercise the real queue and PNG rendering without
    // relying on sprite servers. Keep only the first wave in flight.
    window.Image=function(){
      const image=new NativeImage();
      Object.defineProperty(image,'src',{get(){return src.get.call(image);},set(url){
        if(url.startsWith('blob:'))return src.set.call(image,url);
        started.push(url);
        if(held.length<6)held.push(image);
        else queueMicrotask(()=>image.onerror?.());
      }});
      return image;
    };
    loadCanvasImageWithFallback=urls=>{
      const url=replacing?target:'queue-fixture-'+requested.length;
      requested.push(url);
      return original([url]);
    };
    try{
      document.getElementById('product-share-preview-wrap').open=true;
      const full=requestProductShareImage(false);
      const firstCount=requested.length;
      const before=started.length;
      replacing=true;
      productShareSelection=new Set([productSelectionKey(productShareSnapshot[0])]);
      document.getElementById('product-share-scope').value='selected';
      refreshProductShare();
      const replacement=requestProductShareImage(false);
      held[0].onerror();
      const promoted=started[6];
      for(const image of held.slice(1))image.onerror();
      await Promise.all([full,replacement]);
      return {firstCount,before,promoted,shared:started.filter(url=>url===target).length,
        previewCount:__previewFiles.size,selected:productShareSnapshot.length};
    }finally{
      window.Image=NativeImage;
      loadCanvasImageWithFallback=original;
    }
  });
  expect(result).toEqual({firstCount:9,before:6,promoted:'queue-fixture-7',shared:1,previewCount:1,selected:1});
  await expect(page.locator('#product-share-image button')).toHaveAttribute('aria-busy','false');
  await expect(page.locator('.share-image-preview')).toHaveCount(1);
  await previewIdentity(page);
});

test('a failed preview explains the failure and a fresh user action retries the same wants',async({page})=>{
  await openImageFormat(page);
  await page.evaluate(()=>{
    const render=renderProductShareImage;
    window.__renderCounts=[];
    renderProductShareImage=async(...args)=>{
      __renderCounts.push(args[0].length);
      if(__renderCounts.length===1)throw Error('export.imageBackgroundUnavailable');
      return render(...args);
    };
  });
  await page.locator('#product-share-preview-wrap summary').click();
  await expect(page.locator('#share-image-status')).toContainText('A background could not be loaded');
  await expect(page.locator('.share-image-preview')).toHaveCount(0);
  const button=page.locator('#product-share-image button');
  await expect(button).toHaveAttribute('aria-busy','false');
  const {bytes}=await captureImageExport(page,button);
  expect(createHash('sha256').update(bytes).digest('hex')).toBe((await previewIdentity(page)).hash);
  expect(await page.evaluate(()=>__renderCounts)).toEqual([9,9]);
  await expect(page.locator('#share-image-status')).toHaveText('Image exported.');
});
