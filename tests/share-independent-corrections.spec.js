const {test,expect}=require('@playwright/test');
const {installShareApplication}=require('./helpers/share-application.cjs');
async function localApp(page){await installShareApplication(page,{allowRemoteArtwork:false});}
const tab=page=>page.context().browser().browserType().name()==='webkit'?'Alt+Tab':'Tab';
async function keyboardOpen(page){
  const trigger=page.locator('.wants-list-toolbar button[onclick="openProductShare()"]');
  for(let i=0;i<80&&!await trigger.evaluate(el=>el===document.activeElement);i++)await page.keyboard.press(tab(page));
  await expect(trigger).toBeFocused();await page.keyboard.press('Enter');
  await expect(page.locator('#product-share-format')).toBeFocused();
  return trigger;
}
async function geometry(page){
  return page.locator('#product-share-preview').evaluate(el=>{
    const last=el.querySelector('li:last-child'),rect=el.getBoundingClientRect(),end=last.getBoundingClientRect();
    return{focus:document.activeElement.id,scrollTop:el.scrollTop,scrollHeight:el.scrollHeight,clientHeight:el.clientHeight,
      outline:getComputedStyle(el).outlineStyle,lastVisible:end.bottom<=rect.bottom+1&&end.top>=rect.top-1,pageScroll:scrollY};
  });
}

test('keyboard alone reaches the final Link preview row and returns to its trigger',async({page,browser},testInfo)=>{
  await page.setViewportSize({width:1440,height:760});await localApp(page);
  await page.evaluate(()=>{
    allData.users[cur].intentDeclarations=Array.from({length:50},(_,i)=>({entityId:'keyboard-'+i,side:'lf',name:'Spinda (Form '+(i%8+1)+')',p:'H',mod:'Keyboard preview '+i}));
    for(const category of ['wishlist','dynamax','gmax','costumes'])allData[category][cur]={};
    renderMyList();
  });
  const trigger=await keyboardOpen(page),body=page.locator('#product-share-preview');
  const next=()=>page.keyboard.press(tab(page));
  await next();await expect(page.locator('#product-share-scope')).toBeFocused();
  await next();await expect(page.locator('#share-preview-name')).toBeFocused();await page.keyboard.press('Enter');
  await next();await expect(body).toBeFocused();
  await expect(body.locator('li')).toHaveCount(50);
  const initial=await geometry(page);
  expect(initial.outline).toBe('solid');expect(initial.scrollHeight).toBeGreaterThan(initial.clientHeight);
  expect(initial.lastVisible).toBe(false);
  await page.keyboard.press('PageDown');
  await expect.poll(async()=>(await geometry(page)).scrollTop).toBeGreaterThan(0);
  const pageDown=await geometry(page);
  // A whole page with a little overlap should be readable immediately,
  // even if the next keystroke arrives before native scrolling settles.
  expect(pageDown.scrollTop).toBeGreaterThanOrEqual(initial.clientHeight*.7);
  expect(pageDown.scrollTop).toBeLessThan(initial.clientHeight);
  await page.keyboard.press('End');
  await expect.poll(async()=>(await geometry(page)).lastVisible).toBe(true);
  const end=await geometry(page);
  expect(end.pageScroll).toBe(initial.pageScroll);
  // Immediate jumps stay inside the preview even while the previous page
  // scroll is still moving. Shift+Home must remain a native selection key.
  expect(await body.evaluate(el=>el.dispatchEvent(new KeyboardEvent('keydown',{key:'Home',shiftKey:true,cancelable:true,bubbles:true})))).toBe(true);
  for(const extra of [{shiftKey:true},{ctrlKey:true},{altKey:true},{metaKey:true}]){
    expect(await body.evaluate((el,extra)=>el.dispatchEvent(new KeyboardEvent('keydown',{key:'PageUp',...extra,cancelable:true,bubbles:true})),extra)).toBe(true);
  }
  await page.keyboard.press('PageUp');
  const pageUp=await geometry(page);
  expect(end.scrollTop-pageUp.scrollTop).toBeGreaterThanOrEqual(initial.clientHeight*.7);
  expect(end.scrollTop-pageUp.scrollTop).toBeLessThan(initial.clientHeight);
  await page.keyboard.press('Home');
  await expect.poll(async()=>(await geometry(page)).scrollTop).toBe(0);
  await body.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  expect((await geometry(page)).scrollTop).toBe(0);
  await page.keyboard.press('PageDown');
  await page.keyboard.press('End');
  await expect.poll(async()=>(await geometry(page)).lastVisible).toBe(true);
  expect((await geometry(page)).pageScroll).toBe(initial.pageScroll);
  await testInfo.attach('keyboard-sequence',{contentType:'application/json',body:Buffer.from(JSON.stringify({browser:browser.version(),initial,pageDown,end}))});
  await expect(body).toBeFocused();
  await next();await expect(page.locator('#share-link-action')).toBeFocused();
  await next();await expect(page.locator('#product-share-modal .mact button')).toBeFocused();
  await page.keyboard.press('Shift+'+tab(page));await expect(page.locator('#share-link-action')).toBeFocused();
  await page.keyboard.press('Escape');await expect(trigger).toBeFocused();
  expect(await page.locator('#app').evaluate(el=>el.inert)).toBe(false);
  expect(await page.evaluate(()=>__shareTest.writes.length)).toBe(0);
});

test('Text and Image keep the scope and keyboard access to a refreshed preview',async({page})=>{
  await localApp(page);const trigger=await keyboardOpen(page);
  const format=page.locator('#product-share-format'),scope=page.locator('#product-share-scope');
  const preview=page.locator('#product-share-preview');
  const next=()=>page.keyboard.press(tab(page));
  for(const mode of ['text','image']){
    await format.selectOption(mode);
    await expect(format).toBeFocused();
    await next();await expect(scope).toBeFocused();
    await scope.selectOption('top');
    await next();await expect(page.locator('#share-preview-name')).toBeFocused();
    await page.keyboard.press('Enter');await next();await expect(preview).toBeFocused();
    await expect(preview.locator('li')).toHaveCount(2);
    if(mode==='image')await expect(preview.locator('img')).toBeVisible();
    else await expect(preview.locator('pre')).toContainText('Relicanth');
    await page.evaluate(()=>refreshProductShare());
    await expect(preview).toBeFocused();await expect(scope).toHaveValue('top');
    await page.keyboard.press('Escape');await expect(trigger).toBeFocused();
    if(mode==='text'){await page.keyboard.press('Enter');await expect(format).toBeFocused();}
  }
  expect(await page.evaluate(()=>__shareTest.writes.length)).toBe(0);
});

for(const locale of ['en','ja','es','de'])test(`Share and both category export styles keep complete localized headings and captions (${locale})`,async({page},info)=>{
  test.setTimeout(60000);
  await localApp(page);
  await page.evaluate(async locale=>{
    await changeInterfaceLocale(locale);
    window.__headingSeed=structuredClone(allData);
    const fill=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(text,x,y,maxWidth){
      const m=this.measureText(text),scale=this.getTransform().a;
      const width=m.width,offset=this.textAlign==='center'?width/2:this.textAlign==='right'?width:0;
      __drawn.push({text:String(text),left:x-offset,right:x-offset+width,baseline:y,
        top:y-m.actualBoundingBoxAscent,bottom:y+m.actualBoundingBoxDescent,
        frameWidth:this.canvas.width/scale,frameHeight:this.canvas.height/scale,maxWidth});
      return fill.apply(this,arguments);
    };
    // Stop at the OS boundary and observe the real PNG bytes and name.
    window.__drawn=[];
    deliverImageBlob=async(blob,filename)=>{
      const bytes=new Uint8Array(await blob.arrayBuffer());
      window.__file={name:filename,type:blob.type,size:blob.size,signature:[...bytes.slice(0,8)]};
      return'downloaded';
    };
  },locale);
  const results=[];
  for(const owner of ['LocalTrainer','Trainer'+'LongExactIdentity'.repeat(3)+'123456']){
    await page.evaluate(owner=>{
      allData=structuredClone(__headingSeed);
      for(const surface of ['users','wishlist','dynamax','gmax','costumes']){allData[surface][owner]=allData[surface].LocalTrainer;if(owner!=='LocalTrainer')delete allData[surface].LocalTrainer;}
      if(owner!=='LocalTrainer'){
        const entry=allData.users[owner].intentDeclarations.find(e=>e.name==='Spinda (Form 7)');
        entry.mod='Exact form seven — '+'長い条件を省略しない'.repeat(10);
        entry.note=('First public line\n\n'+'N'.repeat(110)+'\nFinal public note THE END.').slice(0,160);
      }
      cur=owner;myListType='wishlist';myListIntent='lf';renderMyList();
      activePublicShareHydrationToken=managedPublicSharePublication.activate({uid:auth.currentUser.uid,username:cur}).token;
      for(const surface of ['profile','wishlist','dynamax','gmax','costumes'])managedPublicSharePublication.markLoaded(activePublicShareHydrationToken,surface);
    },owner);
    for(const style of ['share','classic','cards']){
      await page.evaluate(()=>{__drawn=[];window.__file=null;});
      if(style==='share'){
        await page.locator('.wants-list-toolbar button[onclick="openProductShare()"]').click();
        await page.locator('#product-share-format').selectOption('image');
        await page.locator('#product-share-image button').click();
      }else await page.evaluate(style=>exportMyListImage(style),style);
      await page.waitForFunction(()=>window.__file);
      const record=await page.evaluate(style=>{
        const declarations=productDeclarations().entries.filter(e=>style==='share'||e.category==='wishlist');
        return{file:__file,drawn:__drawn,wants:i18nCore.t('wants.title'),category:i18nCore.t('list.wishlist'),
          names:declarations.map(e=>maxPresentationName(e.dn||e.name)),
          traits:declarations.flatMap(e=>[e.mod,e.note]).filter(Boolean),writes:__shareTest.writes.length};
      },style);
      expect(record.file.type).toBe('image/png');
      expect(record.file.signature).toEqual([137,80,78,71,13,10,26,10]);
      expect(record.file.size).toBeGreaterThan(3000);
      if(style==='share')expect(record.file.name).toMatch(/-full\.png$/);
      else expect(record.file.name).toMatch(style==='cards'?/-trades-darkcards-\d{4}-\d{2}-\d{2}\.png$/ : /-trades-\d{4}-\d{2}-\d{2}\.png$/);
      const clean=s=>s.replace(/\s/gu,'');
      const rendered=record.drawn.map(row=>row.text).join('');
      expect(clean(rendered)).toContain(clean(owner+' · '+record.wants));
      if(style!=='share')expect(rendered).toContain(record.category+' · ');
      for(const text of [...record.names,...record.traits,'XXL','XXS','♀'])expect(clean(rendered)).toContain(clean(text));
      if(owner!=='LocalTrainer')expect(clean(rendered)).toContain('THEEND.');
      expect(rendered).not.toContain('PRIVATE_');
      expect(record.writes).toBe(0);
      expect(record.drawn.filter(row=>row.left<-.5||row.top<-.5||row.right>row.frameWidth+.5||row.bottom>row.frameHeight+.5)).toEqual([]);
      results.push({style,owner,file:record.file,textLines:record.drawn.length});
      if(style==='share')await page.keyboard.press('Escape');
    }
  }
  const categories=await page.evaluate(async()=>{
    const result=[];
    for(const type of ['dynamax','gmax','costumes'])for(const style of ['classic','cards']){
      __drawn=[];
      const blob=await renderListImage([],type,cur,style);
      result.push({type,style,label:publicShareListLabel(type),size:blob.size,drawn:__drawn});
    }
    return result;
  });
  for(const record of categories){
    expect(record.size).toBeGreaterThan(1000);
    expect(record.drawn.some(line=>line.text.startsWith(record.label+' · '))).toBe(true);
    expect(record.drawn.every(line=>line.right<=line.frameWidth+.5&&line.bottom<=line.frameHeight+.5)).toBe(true);
  }
  await info.attach('rendered-headings',{contentType:'application/json',body:Buffer.from(JSON.stringify({locale,results,categories}))});
});
