const {test,expect}=require('@playwright/test');
const {mkdirSync,writeFileSync}=require('node:fs');
const path=require('node:path');

const baseline=process.env.MY_LIST_VISUAL_BASELINE==='89';
const visualDir=process.env.MY_LIST_VISUAL_DIR;
async function fixture(page){
  await page.route('https://**/*',route=>route.request().resourceType()==='image'?route.continue():route.abort());
  await page.route('**/sw.js*',route=>route.abort());
  await page.goto('./?my-list-visual-review');
  await page.waitForFunction(()=>typeof __pogoEnsureFullApp==='function');
  await page.evaluate(()=>__pogoEnsureFullApp('visual-review'));
  // Let the blocked SDK finish before mounting the synthetic account. The
  // historical screenshot path keeps its original readiness check.
  await page.waitForFunction(historical=>typeof renderMyList==='function'&&
    (historical||window.__pogoStartup?.firebaseStartupSettledAt>0),baseline);
  await page.evaluate(()=>{
    managedListenerLifecycle?.deactivateSession?.('visual_fixture');
    db=null;fbOn=false;managedFirebaseClient=null;managedAccountSyncRuntime=null;accountSyncUiState=null;
    cur='Avery';auth={currentUser:{uid:'synthetic-visual-avery'}};
    localStorage.clear();sessionStorage.clear();
    allData=normalizeData({users:{Avery:{authUid:'synthetic-visual-avery',specialTradeBoard:{lf:[],ft:[]}}},
      wishlist:{Avery:{Rayquaza:'H[shiny]',Pikachu:'H[shiny]',Dragonite:'H',Gengar:'M',Eevee:'M(F)',Lucario:'M',Lapras:'L[lucky]',Snorlax:'L',Bulbasaur:'L',Charmander:'L',Squirtle:'L',Gardevoir:'M[shiny]'}},
      dynamax:{Avery:{}},gmax:{Avery:{}},costumes:{Avery:{}}});
    _pathLoadState={wishlist:'loaded',dynamax:'loaded',gmax:'loaded',costumes:'loaded'};
    accountSyncCanonicalEntities=[];
    document.documentElement.dataset.theme='dark';
    document.getElementById('login-pg').style.display='none';document.getElementById('app').style.display='flex';
    document.getElementById('my-un').textContent='Avery';document.getElementById('my-av').textContent='A';
    document.getElementById('my-fc-wrap').innerHTML='';
    switchTab('mylist',{render:false});renderMyList();setSyncStatus('online');
    window.__visualBefore=JSON.stringify(allData);
    window.__visualCopied='';
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{window.__visualCopied=value;}}});
  });
  await page.evaluate(()=>waitForMyListRender());
  if(!baseline)await page.locator('#wants-layout').click();
  await expect(page.locator('#toast')).toBeHidden({timeout:8000});
}

test('desktop and mobile visual review evidence',async({page},info)=>{
  test.skip(!visualDir,'Screenshots are an explicit review artifact.');
  const screenshots=path.join(visualDir,info.project.name);
  mkdirSync(screenshots,{recursive:true});
  await fixture(page);
  const metrics=[];
  for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
    await page.setViewportSize(viewport);
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.locator('#tab-mylist img').evaluateAll(images=>images.forEach(img=>img.loading='eager'));
    await expect.poll(()=>page.locator('#tab-mylist img').evaluateAll(images=>images.every(img=>img.complete)),{timeout:20000}).toBe(true);
    const sprites=page.locator(baseline?'#mylist-out .myrow-sprite':'#combined-list .myrow-sprite');
    await expect(sprites).toHaveCount(12);
    expect(await sprites.evaluateAll(images=>images.every(img=>img.naturalWidth>0))).toBe(true);
    metrics.push(await page.locator(baseline?'#mylist-out .myrow':'#combined-list .myrow').first().evaluate(row=>{
      const name=getComputedStyle(row.querySelector('.myrow-name'));
      return{viewport:innerWidth,rowHeight:row.getBoundingClientRect().height,spriteSlot:getComputedStyle(row.querySelector('.myrow-sprite-wrap')).width,font:name.fontFamily,fontSize:name.fontSize,fontWeight:name.fontWeight,grid:getComputedStyle(row.closest('.mygrid')).gridTemplateColumns};
    }));
    await page.screenshot({path:path.join(screenshots,`${baseline?'baseline-89':'restored'}-${viewport.width}.png`),fullPage:true});
    const first=page.locator(baseline?'#mylist-out .myrow':'#combined-list .myrow').first();
    await first.scrollIntoViewIfNeeded();
    await page.screenshot({path:path.join(screenshots,`${baseline?'baseline-89':'restored'}-rows-${viewport.width}.png`)});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  writeFileSync(path.join(screenshots,`${baseline?'baseline-89':'restored'}-metrics.json`),JSON.stringify(metrics,null,2));
});

test('restored rows remain bounded and details stay optional',async({page})=>{
  test.skip(baseline);
  await fixture(page);
  await expect(page.locator('.combined-row')).toHaveCount(0);
  await expect(page.locator('#combined-list .myrow')).toHaveCount(12);
  const high=page.locator('#combined-list > [data-wants-section="H"]');
  await expect(high.locator('textarea')).toBeHidden();
  await expect(high.getByRole('button',{name:'Copy search string',exact:true})).toBeVisible();
  await expect(high.locator('.wants-search-details')).toBeHidden();
  const query=await high.locator('[data-contextual-copy]').getAttribute('data-contextual-copy');
  // The three known High species all resolve. Include a legacy omission
  // to exercise the actual disclosure, keeping the copied IDs identical.
  const data=await page.evaluate(()=>{
    allData.users[cur].specialTradeBoard.lf.push({name:'Missing legacy variant',no:null,p:'H'});
    renderMyList();return JSON.stringify(allData);
  });
  await expect(high.locator('.wants-search-details summary')).toHaveText('1 not included');
  await expect(high.locator('[data-contextual-copy]')).toHaveAttribute('data-contextual-copy',query);
  for(const width of [320,390,768,1440]){
    await page.setViewportSize({width,height:900});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    const geometry=await page.locator('#combined-list .myrow').first().evaluate(row=>{
      const box=row.getBoundingClientRect(),sprite=row.querySelector('img').getBoundingClientRect(),name=row.querySelector('.wants-name').getBoundingClientRect(),controls=row.querySelector('.mctrl').getBoundingClientRect();
      return{height:box.height,spriteWidth:parseFloat(getComputedStyle(row.querySelector('.myrow-sprite-wrap')).width),ordered:sprite.right<=name.left&&name.right<=controls.left};
    });
    expect(geometry.height).toBeLessThanOrEqual(64);
    expect(geometry.spriteWidth).toBe(48);
    expect(geometry.ordered).toBe(true);
  }
  await high.locator('.wants-search-details > summary').click();
  await expect(high.locator('textarea')).toBeVisible();
  await expect(high.locator('.contextual-search-body')).toContainText('These species could not be resolved and are not included in copied searches.');
  await expect(high.locator('.contextual-manual')).toHaveCount(0);
  await expect(high.locator('.contextual-omitted')).toHaveText('Missing legacy variant');
  await expect(high.locator('textarea')).toHaveValue(query);
  expect(await page.evaluate(()=>JSON.stringify(allData))).toBe(data);
});

test('copy failure expands the raw string for manual recovery',async({page})=>{
  test.skip(baseline);
  await fixture(page);
  await page.evaluate(()=>{navigator.clipboard.writeText=async()=>{throw new Error('denied');};});
  const high=page.locator('#combined-list > [data-wants-section="H"]');
  await high.getByRole('button',{name:'Copy search string',exact:true}).click();
  await expect(high.locator('textarea')).toBeVisible();
  await expect(high.locator('textarea')).toBeFocused();
  await expect(high.locator('.contextual-copy-status')).not.toBeEmpty();
});

test('restored add draft clears across an identity boundary',async({page})=>{
  test.skip(baseline);
  await fixture(page);
  await page.locator('#wants-add-name').fill('Charmander');
  await page.locator('.wants-add-form [type=submit]').click();
  await expect(page.locator('#combined-name')).toHaveValue('Charmander');
  await page.locator('#combined-priorities input[value=H]').check();
  await page.locator('#combined-shiny').check();
  await page.locator('input[name=combined-size][value=xxs]').check();
  await expect(page.locator('#combined-priority')).toHaveValue('H');
  await page.evaluate(()=>resetSessionTransientUi('visual_identity_boundary'));
  await expect(page.locator('#wants-add-name')).toHaveValue('');
  await expect(page.locator('#combined-editor-modal')).toBeHidden();
  await expect(page.locator('#combined-name')).toHaveValue('');
  await expect(page.locator('#combined-priority')).toHaveValue('');
  await expect(page.locator('#wants-add-name-suggestions')).toBeEmpty();
  await expect(page.locator('#combined-name-suggestions')).toBeEmpty();
  await expect(page.locator('#combined-priorities input[value=H]')).not.toBeChecked();
  await expect(page.locator('#combined-shiny')).not.toBeChecked();
  await expect(page.locator('input[name=combined-size][value=xxs]')).not.toBeChecked();
  await expect(page.locator('#combined-xxs')).not.toBeChecked();
  await expect(page.locator('#combined-list')).toBeEmpty();
});

test('a finishing add cannot clear a new account draft',async({page})=>{
  test.skip(baseline);
  const {install,priority}=require('./helpers/want-editor-application.cjs');
  await install(page);
  await page.locator('#wants-add-name').fill('Charmander');
  await page.locator('.wants-add-form [type=submit]').click();
  await priority(page,'H');
  await page.evaluate(()=>{
    // Keep the real save and delay its local authority read until the new
    // account has already entered a draft.
    const save=saveCombinedEditor;
    saveCombinedEditor=(...args)=>window.__pendingAdd=save(...args);
    __editorFixture.holdReads=true;
  });
  await page.locator('#combined-save').click();
  await expect.poll(()=>page.evaluate(()=>__editorFixture.readWaiters.length)).toBeGreaterThan(0);
  await expect(page.locator('#combined-save')).toBeDisabled();
  await page.evaluate(()=>{
    cur='OtherFixture';auth={currentUser:{uid:'other-fixture'}};
    activateOwnedSession(auth.currentUser.uid,cur);
  });
  await expect(page.locator('#combined-editor-modal')).toBeHidden();
  await expect(page.locator('#wants-add-name')).toHaveValue('');
  await page.locator('#wants-add-name').fill('Eevee');
  await page.evaluate(async()=>{
    __editorFixture.holdReads=false;
    __editorFixture.readWaiters.splice(0).forEach(resolve=>resolve());
    await window.__pendingAdd;
  });
  await expect(page.locator('#wants-add-name')).toHaveValue('Eevee');
  expect(await page.evaluate(()=>__editorFixture.writes.some(path=>path.includes('other-fixture')))).toBe(false);
});
