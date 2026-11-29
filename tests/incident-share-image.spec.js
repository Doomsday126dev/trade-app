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
