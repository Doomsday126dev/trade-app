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
      await page.locator('#product-share-format').selectOption('text');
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
