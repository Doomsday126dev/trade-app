const {test,expect}=require('@playwright/test');

const sprite='<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><circle cx="32" cy="32" r="24" fill="#8b7cf6"/></svg>';

async function loadExporter(page){
  const origin=new URL(process.env.PLAYWRIGHT_BASE_URL||'http://localhost:4174').origin;
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  await page.route('**/sw.js*',route=>route.abort());
  await page.route('https://raw.githubusercontent.com/PokeAPI/sprites/**',route=>route.fulfill({
    contentType:'image/svg+xml',headers:{'access-control-allow-origin':'*'},body:sprite
  }));
  await page.goto(`./?board-export=${Date.now()}`,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof window.__pogoEnsureFullApp==='function');
  await page.evaluate(()=>window.__pogoEnsureFullApp('special-board-export-test'));
  await page.waitForFunction(()=>typeof renderSpecialBoardImage==='function'&&window.__pogoStartup?.firebaseStartupSettledAt!=null);
}

test('Special Trade Board PNG is content-sized and ignores retired metadata and unavailable artwork',async({page})=>{
  await loadExporter(page);
  const fixture={
    lf:[
      {name:'Snom',dn:'Snom',no:872},
      {name:'Pikachu (Saree)',dn:'Pikachu (Saree)',no:25,shiny:true},
      {name:'Pikachu (Worlds 2026)',dn:'Pikachu (Worlds 2026)',no:25},
      {name:'Pikachu',dn:'Pikachu',no:25,backgroundId:'location-gofest2026chicago'},
      {name:'Eevee',dn:'Eevee',no:133,backgroundId:'location-gofestnewyorkcity',gender:'f'},
      {name:'Mewtwo',dn:'Mewtwo',no:150,backgroundId:'special-gofest2024wormhole',lucky:true},
      {name:'Basculin (White Stripe)',dn:'Basculin (White Stripe)',no:550,mirror:true},
      {name:'Avalugg (Hisuian Form)',dn:'Avalugg (Hisuian Form)',no:713,note:'Retired qualifier'},
      {name:'Jigglypuff (Ribbon)',dn:'Jigglypuff (Ribbon)',no:39,shiny:true,gender:'f'},
      {name:'Oricorio (Sensu)',dn:'Oricorio (Sensu Style)',no:741,gender:'m'}
    ],
    ft:[{name:'Dondozo',dn:'Dondozo',no:977,qty:2,lucky:true,backgroundId:'location-gofest2026chicago',note:'Retired metadata',mirror:true}]
  };
  const result=await page.evaluate(async board=>{
    const fallbackCalls=[],imageCalls=[];
    const originalFallback=drawSpriteFallback,originalImage=drawImageContain;
    drawSpriteFallback=(ctx,entry,...args)=>{fallbackCalls.push(entry.name);return originalFallback(ctx,entry,...args);};
    drawImageContain=(ctx,image,...args)=>{imageCalls.push(image.getAttribute('src'));return originalImage(ctx,image,...args);};
    try{
      await document.fonts.ready;
      const blob=await renderSpecialBoardImage(board,'FixtureTrainer');
      const layout=PogoDomain.specialTradeBoardExport.buildLayout(board);
      const read=async source=>{
        const bitmap=await createImageBitmap(source),canvas=document.createElement('canvas');
        canvas.width=bitmap.width;canvas.height=bitmap.height;
        const context=canvas.getContext('2d',{willReadFrequently:true});
        context.drawImage(bitmap,0,0);bitmap.close();
        const pixels=context.getImageData(0,0,canvas.width,canvas.height).data;
        return{context,pixels,width:canvas.width,height:canvas.height};
      };
      const {context,pixels,width,height}=await read(blob);
      const colors=new Set();
      for(let index=0;index<pixels.length;index+=Math.max(4,Math.floor(pixels.length/3000/4)*4))colors.add(pixels.slice(index,index+4).join(','));
      const lf=layout.sections.find(section=>section.id==='lf');
      const card=name=>lf.cards[board.lf.findIndex(entry=>entry.name===name)];
      const corner=(name,dy)=>{
        const {x,y,width}=card(name);
        return Array.from(context.getImageData(Math.round((x+width-11)*2),Math.round((y+dy)*2),1,1).data);
      };
      const badge=(name,rgb)=>{
        const {x,y,width}=card(name);
        const region=context.getImageData(Math.round((x+width/2-5)*2),Math.round((y+61-5)*2),20,20).data;
        let count=0;
        for(let i=0;i<region.length;i+=4)if(rgb.every((channel,j)=>Math.abs(region[i+j]-channel)<6))count++;
        return count;
      };
      const drawn=imageCalls.slice(),fallbacks=fallbackCalls.slice();
      const withoutRetired=entries=>entries.map(({backgroundId,mirror,note,qty,lucky,...entry})=>entry);
      const stripped=await read(await renderSpecialBoardImage({lf:withoutRetired(board.lf),ft:withoutRetired(board.ft)},'FixtureTrainer'));
      fallbackCalls.length=0;imageCalls.length=0;
      const unavailable={name:'Pikachu (Gloria)',no:25};
      const missing={lf:[unavailable],ft:[]};
      const fallback=await read(await renderSpecialBoardImage(missing,'FixtureTrainer'));
      const expectedFallback=PogoDomain.specialTradeBoardExport.buildLayout(missing);
      return{
        width,height,expectedHeight:layout.height*2,bytes:blob.size,colorCount:colors.size,fallbacks,drawn,
        pikachuCorner:corner('Pikachu (Saree)',7),jigglypuffCorner:corner('Jigglypuff (Ribbon)',2),
        female:badge('Jigglypuff (Ribbon)',[244,114,182]),male:badge('Oricorio (Sensu)',[96,165,250]),
        unchanged:pixels.length===stripped.pixels.length&&pixels.every((value,index)=>stripped.pixels[index]===value),
        missing:{fallbackCalls,imageCalls,height:fallback.height,expectedHeight:expectedFallback.height*2}
      };
    }finally{drawSpriteFallback=originalFallback;drawImageContain=originalImage;}
  },fixture);
  expect(result.width).toBe(1440);
  expect(result.height).toBe(result.expectedHeight);
  expect(result.bytes).toBeGreaterThan(20_000);
  expect(result.colorCount).toBeGreaterThan(8);
  expect(result.drawn).toHaveLength(fixture.lf.length+fixture.ft.length);
  expect(result.drawn).toEqual(expect.arrayContaining([
    'assets/sprites/go/pogorewind-pikachu-067-shiny.png',
    'assets/sprites/go/dittobase-25-pikachu-wcs-2026.png',
    'assets/sprites/go/pogorewind-costume20-0039-00-00-01-shiny.png'
  ]));
  expect(result.fallbacks).toEqual([]);
  expect(result.pikachuCorner).toEqual([15,20,25,255]);
  expect(result.jigglypuffCorner).toEqual([15,20,25,255]);
  expect(result.female).toBeGreaterThan(10);
  expect(result.male).toBeGreaterThan(10);
  expect(result.unchanged).toBe(true);
  expect(result.missing.fallbackCalls).toEqual(['Pikachu (Gloria)']);
  expect(result.missing.imageCalls).toEqual([]);
  expect(result.missing.height).toBe(result.missing.expectedHeight);
});

test('Special Trade Board editor stays compact and touch-safe without retired controls',async({page})=>{
  await loadExporter(page);
  await page.evaluate(()=>{
    cur='BoardTester';auth={currentUser:{uid:'synthetic-board'}};
    db=null;fbOn=false;managedFirebaseClient=null;managedAccountSyncRuntime=null;accountSyncUiState=null;
    allData=normalizeData({users:{},wishlist:{},gmax:{},costumes:{},dynamax:{}});
    allData.users[cur]={specialTradeBoard:{
      lf:[{name:'Eevee',dn:'Eevee',no:133,gender:'f',shiny:true,backgroundId:'location-gofest2026chicago',mirror:true,note:'Retired note'},
        {name:'Pikachu',dn:'Pikachu',no:25,gender:'m'}],
      ft:[{name:'Mewtwo',dn:'Mewtwo',no:150,gender:'m',qty:12,lucky:true}]
    }};
    window.__boardBefore=JSON.stringify(allData);
    openSpecialTradeBoard();
  });
  const dialog=page.locator('#special-board-modal'),preview=dialog.locator('#board-preview-action');
  const eevee=dialog.getByRole('checkbox',{name:/Eevee.*Shiny only.*Female/});
  const pikachu=dialog.getByRole('checkbox',{name:/Pikachu.*Male/});
  await expect(dialog).not.toContainText(/Mewtwo|Retired note|For Trade/);
  await expect(eevee).toBeChecked();
  await expect(pikachu).toBeChecked();
  expect(await page.evaluate(()=>getSpecialBoard().lf.map(e=>[e.name,e.gender]))).toEqual([['Eevee','f'],['Pikachu','m']]);
  expect(await page.evaluate(()=>getSpecialBoard().ft)).toEqual([]);
  for(const viewport of [{width:1440,height:900},{width:430,height:932},{width:390,height:844},{width:375,height:812},{width:360,height:780},{width:320,height:568}]){
    await page.setViewportSize(viewport);
    const modal=page.locator('#special-board-modal .special-board-modal');
    await expect(modal).toBeVisible();
    await expect(page.locator('#special-board-modal .sb-row')).toHaveCount(2);
    await expect(dialog.locator('.sb-row-gender,.sb-row-rm,.sb-row-flag,.special-board-add-row')).toHaveCount(0);
    await expect(page.locator('#special-board-modal .sb-row-background,#special-board-modal .sb-row-note,#special-board-modal .sb-row-qty')).toHaveCount(0);
    await expect(page.locator('#special-board-modal [title*="Mirror"]')).toHaveCount(0);
    const geometry=await page.evaluate(()=>{
      const modal=document.querySelector('#special-board-modal .special-board-modal'),bounds=modal.getBoundingClientRect();
      const targets=[...modal.querySelectorAll('.sb-row,.mact button,[data-contextual-copy]')].map(node=>{
        const box=node.getBoundingClientRect();return{width:box.width,height:box.height};
      });
      return{left:bounds.left,right:bounds.right,top:bounds.top,bottom:bounds.bottom,targets,overflow:[document.documentElement,modal,...modal.querySelectorAll('.mact,.special-board-list,.sb-row,.sb-row-name')].some(node=>node.scrollWidth>node.clientWidth+1)};
    });
    expect(geometry.overflow).toBe(false);
    expect(geometry.left).toBeGreaterThanOrEqual(0);
    expect(geometry.right).toBeLessThanOrEqual(viewport.width+1);
    expect(geometry.top).toBeGreaterThanOrEqual(0);
    expect(geometry.bottom).toBeLessThanOrEqual(viewport.height+1);
    expect(geometry.targets).toHaveLength(6);
    expect(geometry.targets.every(target=>target.width>=44&&target.height>=44)).toBe(true);
  }
  await eevee.focus();
  await page.keyboard.press('Space');
  await expect(eevee).not.toBeChecked();
  await expect(eevee).toBeFocused();
  await expect(dialog.locator('#board-selected-count')).toHaveText('Included wants · 1');
  await expect(dialog.locator('[data-contextual-copy]')).toHaveAttribute('data-contextual-copy','!4*&!traded&!shiny&CP-2500&!shadow&!purified&!background&25');
  await dialog.getByText('Pikachu',{exact:false}).first().click();
  await expect(pikachu).not.toBeChecked();
  await expect(preview).toBeDisabled();
  await expect(dialog.locator('[data-contextual-copy]')).toHaveCount(0);
  await eevee.click();
  await expect(eevee).toBeChecked();
  await expect(preview).toBeEnabled();
  await preview.click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('#product-share-modal')).toBeVisible();
  await expect(page.locator('#product-share-scope')).toHaveValue('selected');
  await expect(page.locator('#product-share-format')).toHaveValue('image');
  expect(await page.evaluate(()=>productShareSnapshot.map(e=>[e.name,e.gender,e.shiny]))).toEqual([['Eevee','f',true]]);
  await page.keyboard.press('Escape');
  await expect(page.locator('#product-share-modal')).toBeHidden();

  // The dialog also opens from an initialized session with an unrelated selection.
  await page.evaluate(()=>{
    document.getElementById('login-pg').style.display='none';
    document.getElementById('app').style.display='flex';
    switchTab('mylist',{render:false});renderMyList();
  });
  await page.locator('#wants-select-toggle').click();
  const listPikachu=page.locator('#combined-list [data-name="Pikachu"] input.wants-select');
  await listPikachu.click();
  await expect(listPikachu).toBeChecked();
  await page.evaluate(()=>openSpecialTradeBoard());
  await expect(eevee).toBeChecked();
  await expect(pikachu).not.toBeChecked();
  await preview.click();
  await expect(page.locator('#product-share-modal')).toBeVisible();
  expect(await page.evaluate(()=>productShareSnapshot.map(e=>e.name))).toEqual(['Eevee']);
  await page.keyboard.press('Escape');
  await expect(page.locator('#product-share-modal')).toBeHidden();
  await expect(listPikachu).toBeChecked();
  expect(await page.evaluate(()=>productScopeEntries('selected').map(e=>e.name))).toEqual(['Pikachu']);
  expect(await page.evaluate(()=>JSON.stringify(allData)===__boardBefore)).toBe(true);
  await page.evaluate(()=>resetSessionTransientUi('identity_switch'));
  await expect(dialog.locator('#special-lf-list')).toBeEmpty();
  await expect(dialog.locator('#board-selected-count')).toBeEmpty();
  expect(await page.evaluate(()=>[boardHiddenKeys.size,boardCurationOwner,productShareSelection])).toEqual([0,'',null]);
});
