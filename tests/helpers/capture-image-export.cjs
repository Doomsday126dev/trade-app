'use strict';

const fs=require('node:fs');
const {expect}=require('@playwright/test');

// Exercise the real renderer and delivery decision. Only the final OS share
// handoff is replaced. Never open a share sheet or send the fixture anywhere.
async function captureImageExport(page,button){
 const native=await page.evaluate(()=>{
  if(!shouldUseNativeImageShare()||!navigator.canShare||
    !navigator.canShare({files:[new File(['fixture'],'review.png',{type:'image/png'})]}))return false;
  window.__reviewImageFile=null;
  Object.defineProperty(navigator,'share',{configurable:true,value:async({files})=>{
   if(files?.length!==1||files[0].type!=='image/png')throw Error('Expected one PNG');
   window.__reviewImageFile=files[0];
  }});
  return true;
 });
 let bytes;
 if(native){
  try{
   await button.click();
   await page.waitForFunction(()=>window.__reviewImageFile instanceof File,null,{timeout:30000});
   const file=await page.evaluate(async()=>{
    const file=window.__reviewImageFile,reader=new FileReader();
    const result=await new Promise((resolve,reject)=>{
     reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);
     reader.readAsDataURL(file);
    });
    return {data:result.split(',')[1],name:file.name,size:file.size};
   });
   bytes=Buffer.from(file.data,'base64');
   expect(bytes.length).toBe(file.size);
   expect(file.name).toMatch(/\.png$/);
  }finally{
   await page.evaluate(()=>{delete navigator.share;delete window.__reviewImageFile});
  }
 }else{
  const [download]=await Promise.all([page.waitForEvent('download',{timeout:30000}),button.click()]);
  bytes=fs.readFileSync(await download.path());
 }
 expect(bytes.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');
 expect(bytes.readUInt32BE(16)).toBeGreaterThan(100);
 expect(bytes.readUInt32BE(20)).toBeGreaterThan(100);
 return {bytes,delivery:native?'share-file':'download'};
}
module.exports={captureImageExport};
