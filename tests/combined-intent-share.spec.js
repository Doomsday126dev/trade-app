const {test,expect}=require('@playwright/test');
const {install:installWantEditor,addDialog,entities}=require('./helpers/want-editor-application.cjs');
async function fixture(page,{standard=false}={}){
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  const runtimeOrigin=new URL(process.env.PLAYWRIGHT_BASE_URL||'http://localhost:4174').origin;
  await page.route('**/*',route=>new URL(route.request().url()).origin===runtimeOrigin?route.continue():route.abort());
  await page.route('**/sw.js*',route=>route.abort());
  const module=body=>route=>route.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body});
  await page.route('https://www.gstatic.com/firebasejs/*/firebase-app.js',module('export function initializeApp(){return {}}'));
  await page.route('https://www.gstatic.com/firebasejs/*/firebase-auth.js',module(`
    const auth={currentUser:null};
    export function getAuth(){return auth}
    export function onAuthStateChanged(_auth,listen){queueMicrotask(()=>listen(null));return()=>{}}
    export async function signInWithEmailAndPassword(){}
    export async function createUserWithEmailAndPassword(){}
    export async function signOut(){}
    export async function updatePassword(){}
    export async function deleteUser(){}
  `));
  await page.route('https://www.gstatic.com/firebasejs/*/firebase-app-check.js',module(`
    export class ReCaptchaEnterpriseProvider{}
    export function initializeAppCheck(){return {}}
    export async function getToken(){return {token:'synthetic-local-fixture'}}
  `));
  await page.route('https://www.gstatic.com/firebasejs/*/firebase-database.js',module(`
    export function getDatabase(){return {}}
    export function ref(_db,path){return {path}}
    export async function get(target){
      const value=globalThis.__phase2PublishedValues?.[target.path];
      if(value){
        globalThis.__phase2ProjectionReads.push(target.path);
        return {exists:()=>true,val:()=>value};
      }
      return {exists:()=>false,val:()=>null};
    }
    export function onValue(_target,listen){queueMicrotask(()=>listen({exists:()=>false,val:()=>null}));return()=>{}}
    export async function set(){}
    export async function update(){}
    export async function runTransaction(){}
    export function serverTimestamp(){return 0}
  `));
  await page.goto('./?phase2-fixture',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__pogoShellReady===true);
  await page.evaluate(()=>__pogoEnsureFullApp('phase2-fixture'));
  await page.waitForFunction(()=>window.__pogoStartup.firebaseStartupSettledAt!==null);
  expect(await page.evaluate(()=>window.__pogoStartup.protectedReadyAt)).not.toBeNull();
  expect(errors).toEqual([]);
  await page.evaluate(standard=>{
    window.__phase2SyntheticDb=db;
    db=null;fbOn=false;managedFirebaseClient=null;managedAccountSyncRuntime=null;accountSyncUiState=null;
    cur='Phase2Fixture';auth={currentUser:{uid:'synthetic-phase2'}};
    allData=normalizeData({users:{Phase2Fixture:{authUid:'synthetic-phase2',specialTradeBoard:{lf:[],ft:[{name:'Eevee',no:133,note:'Public intent note'}]}}},wishlist:{Phase2Fixture:{Pikachu:standard?'H':'H[shiny]',Snom:'M'}},dynamax:{Phase2Fixture:{}},gmax:{Phase2Fixture:{}},costumes:{Phase2Fixture:{}}});
    _pathLoadState={wishlist:'loaded',dynamax:'loaded',gmax:'loaded',costumes:'loaded'};
    document.getElementById('login-pg').style.display='none';document.getElementById('app').style.display='flex';switchTab('mylist',{render:false});renderMyList();
    window.__before=JSON.stringify(allData);window.__copied='';copyText=async value=>{window.__copied=value;};
  },standard);
  await page.evaluate(()=>waitForMyListRender());
  await expect(page.locator('#app')).toBeVisible();
}
async function openPublishedTrainer(page,username,rows,{background=null}={}){
  const sharePath=`publicShares/${username}`,token='bgs_'+'f'.repeat(32),revision='r1';
  const backgroundPath=`backgroundStores/${token}/snapshots/${revision}`;
  await page.evaluate(({username,rows,sharePath,background,backgroundPath,token,revision})=>{
    const declarations=publicSharePublicationDomain.publicDeclarations(rows.map(row=>({intent:'lf',category:'wishlist',...row})));
    const projection={version:2,username,profile:{},lists:{wishlist:{},dynamax:{},gmax:{},costumes:{}},
      publishedListTypes:['wishlist','dynamax','gmax','costumes'],declarations,declarationCount:declarations.length};
    window.__phase2PublishedValues={[sharePath]:projection};
    if(background){
      Object.assign(projection,{version:3,backgroundRef:token,backgroundRevision:revision});
      const {catalogId,id:backgroundId}=background;
      window.__phase2PublishedValues[backgroundPath]={entriesJson:JSON.stringify([{
        catalogId,backgroundId,priority:'H',note:'',gender:'',variant:'',shiny:false,lucky:false,xxl:false,xxs:false,quantity:1
      }])};
    }
    window.__phase2ProjectionReads=[];
    db=window.__phase2SyntheticDb;
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{window.__copied=value;}}});
  },{username,rows,sharePath,background,backgroundPath,token,revision});
  await page.locator('#nav-find').click();
  const input=page.locator('#find-trainer-input');
  await input.fill(username);
  await input.press('Enter');
  await expect(page.locator('#share-view')).toBeVisible();
  await expect(page.locator('#share-hdr')).toContainText(username);
  await expect.poll(()=>page.evaluate(()=>__phase2ProjectionReads)).toEqual(background?[sharePath,backgroundPath]:[sharePath]);
}
test('share scope controls output, selection persists across filtering and no data changes',async({page})=>{
  // Shiny wants live in Special trades even when their saved priority is High.
  await fixture(page,{standard:true});
  await expect(page.locator('#combined-list .wants-row')).toHaveCount(2);
  await expect(page.locator('#combined-list')).not.toContainText('Eevee');
  await expect(page.locator('#combined-list > [data-wants-section="H"] [data-wants-copy]')).toBeVisible();
  await expect(page.locator('#wants-selection-tools')).toBeHidden();
  await page.locator('#wants-select-toggle').click();
  await page.locator('#combined-list input').first().check();
  await page.locator('#wants-list-tools > summary').click();
  await page.getByRole('button',{name:'Find in list',exact:true}).click();
  await page.locator('#combined-filter').fill('Snom');
  await expect(page.locator('#combined-list .wants-row')).toHaveCount(1);
  await expect(page.locator('#combined-list')).toContainText('Snom');
  await page.locator('#combined-filter').fill('');
  await expect(page.locator('#combined-list .wants-row')).toHaveCount(2);
  await expect(page.locator('#combined-list input').first()).toBeChecked();
  await page.locator('.wants-list-toolbar button[onclick="openProductShare()"]').click();
  await expect(page.locator('#product-share-format')).toBeVisible();
  for(const scope of ['top','selected']){
    await page.locator('#product-share-scope').selectOption(scope);
    await expect(page.locator('#share-link-action')).toBeDisabled();
    await page.locator('#product-share-format').selectOption('link');
    await expect(page.locator('#share-link-action')).toBeDisabled();
    await page.locator('#product-share-format').selectOption('text');
    await page.locator('#product-share-text button').click();
    const text=await page.evaluate(()=>__copied);
    expect(text).toContain('Pikachu');
    expect(text).not.toContain('Eevee');
    expect(text).not.toContain('Snom');
  }
  await page.locator('#product-share-scope').selectOption('full');
  await expect(page.locator('#product-share-format')).toBeVisible();
  expect(await page.evaluate(()=>JSON.stringify(allData))).toBe(await page.evaluate(()=>__before));
});
test('signed-in recipient sections preserve special wants and copy only that trainer’s complete section',async({page})=>{
  await fixture(page);
  await openPublishedTrainer(page,'RecipientFixture',[
    {name:'Pikachu',p:'H'},{name:'Gengar',p:'H',shiny:true},{name:'Eevee',p:'M'},{name:'Bulbasaur',p:'L'},
    {name:'Pikachu',lucky:true,note:'Lucky request'},{name:'Snorlax',xxl:true},{name:'Joltik',xxs:true},
    {name:'Ralts',lucky:true,shiny:true},{name:'Mewtwo'},{name:'Pidgey'},{name:'Charmander',intent:'ft'}
  ]);
  await expect(page.locator('#share-list-out .share-pcard')).toHaveCount(10);
  const before=await page.evaluate(()=>JSON.stringify(allData));
  await expect(page.locator('#share-list-out > .contextual-search')).toHaveCount(0);
  await expect(page.locator('#share-list-out')).not.toContainText(/Snom|Charmander|Other entries/);
  await expect(page.locator('#share-list-out [data-want-section="NEEDS_PRIORITY"] .share-section-title')).toContainText('Priority not set');
  await expect(page.locator('#share-list-out')).not.toContainText('Needs priority');
  await expect(page.locator('#share-list-out [data-want-section="L"] .contextual-details')).toBeHidden();
  for(const [key,numbers] of [['H',[25]],['M',[133]],['L',[1]],['LUCKY',[25]],['XXL',[143]],['XXS',[595]],['SHINY',[94,280,150]],['NEEDS_PRIORITY',[16]]]){
    const section=page.locator(`#share-list-out [data-want-section="${key}"]`);
    await expect(section.locator('.share-pcard')).toHaveCount(numbers.length);
    await section.locator('[data-contextual-copy]').click();
    const expected=await page.evaluate(({key,numbers})=>PogoDomain.searchStrings.contextualSearchPlan(numbers.map(no=>({no,shiny:no===94||no===280,lucky:no===280||key==='LUCKY',xxl:key==='XXL',xxs:key==='XXS'})),{locale:'en'}).parts[0],{key,numbers});
    expect(await page.evaluate(()=>__copied)).toBe(expected);
  }
  const high=page.locator('#share-list-out [data-want-section="H"]');
  await expect(high.locator('.share-pcard-flag.shiny')).toHaveCount(0);
  const special=page.locator('#share-list-out [data-want-section="SHINY"]');
  await expect(special.locator('.share-section-title')).toContainText('Special trades');
  for(const name of ['Gengar','Ralts'])await expect(special.locator('.share-pcard').filter({hasText:name}).locator('.share-pcard-flag.shiny')).toHaveText('Shiny only');
  await expect(special.locator('.share-pcard').filter({hasText:'Ralts'}).locator('.share-pcard-flag.lucky')).toBeVisible();
  await expect(special.locator('.share-pcard').filter({hasText:'Mewtwo'}).locator('.share-pcard-flag.shiny')).toHaveCount(0);
  await expect(page.locator('#share-list-out [data-want-section="LUCKY"] .share-pcard-flag.lucky')).toHaveCount(0);
  await high.locator('[data-recipient-section-action="toggle"]').click();
  await expect(high.locator('.share-pcard')).toHaveCount(0);
  await high.locator('[data-contextual-copy]').click();
  expect(await page.evaluate(()=>__copied)).toBe(await page.evaluate(()=>PogoDomain.searchStrings.contextualSearchPlan([{no:25}],{locale:'en'}).parts[0]));
  await expect(page.locator('#share-list-out [data-want-section="LUCKY"]')).toContainText('Lucky request');
  expect(await page.evaluate(()=>JSON.stringify(allData))).toBe(before);
});

test('a legacy Gigantamax name keeps its own sprite and search when opened through Trainers',async({page})=>{
  await fixture(page);
  const name='Gigantamax Charizard';
  await openPublishedTrainer(page,'EarlierTrainer',[{name:'Pikachu',p:'H'},{name,category:'gmax',p:'M'}]);
  await page.locator('#share-list-tabs [data-list-type="gmax"]').click();
  const card=page.locator('#share-list-out .share-pcard');
  await expect(card).toHaveCount(1);
  await expect(card.locator('img.share-pcard-sprite')).toHaveAttribute('src','assets/sprites/go/reviewed-charizard.png',{timeout:2500});
  await expect(page.locator('#share-list-out [data-contextual-copy]')).toHaveAttribute('data-contextual-copy',/\b6$/);
  expect(await page.evaluate(()=>productDeclarations('EarlierTrainer').entries.find(e=>e.category==='gmax').name)).toBe(name);
});

test('signed-in recipient shows exact background art and label only on its saved request',async({page})=>{
  await fixture(page);
  // The layer-order assertion requires decoded foreground pixels but does not
  // depend on the availability of a third-party sprite CDN.
  await page.route(/^https:\/\/(?:img\.pokemondb\.net\/sprites|raw\.githubusercontent\.com\/PokeAPI\/sprites)\//i,
    route=>route.fulfill({path:require('node:path').join(__dirname,'../assets/sprites/go/bulbasaur-red-party-hat.png'),
      contentType:'image/png',headers:{'access-control-allow-origin':'*'}}));

  const record=require('../data/background-runtime-catalog.json').records.find(row=>row.id==='lc-2026-jp-jetgreen'&&row.catalogId==='pokemon:1:standard:legacy:Bulbasaur'&&!row.shiny);
  expect(record).toBeTruthy();
  await openPublishedTrainer(page,'RecipientFixture',[{name:'Pikachu',p:'M'}],{background:record});
  const cards=page.locator('#share-list-out .share-pcard');await expect(cards).toHaveCount(2);
  await expect(cards.filter({hasText:'Bulbasaur'}).locator('.share-pcard-background-label')).toHaveText(record.label);
  await expect(cards.filter({hasText:'Bulbasaur'}).locator('img.share-pcard-background')).toHaveAttribute('src',record.url);
  const layering=await cards.filter({hasText:'Bulbasaur'}).evaluate(card=>({background:getComputedStyle(card.querySelector('img.share-pcard-background')).zIndex,sprite:getComputedStyle(card.querySelector('img.share-pcard-sprite')).zIndex}));
  expect(layering).toEqual({background:'0',sprite:'1'});
  await expect(cards.filter({hasText:'Pikachu'}).locator('.share-pcard-background-label, img.share-pcard-background')).toHaveCount(0);
});

test('large signed-in recipient sections page cards while preserving the full search',async({page})=>{
  await fixture(page);
  const species=await page.evaluate(()=>{
    const byNumber=new Map();
    for(const {no,name} of listSource('wishlist')){
      if(no>0&&no<149&&!byNumber.has(no)&&accountSyncCatalogEntryForName('wishlist',name)?.no===no)byNumber.set(no,{no,name});
    }
    return [...byNumber.values()].sort((a,b)=>a.no-b.no).slice(0,120);
  });
  expect(species).toHaveLength(120);
  await openPublishedTrainer(page,'LargeRecipient',[
    ...species.map(({name})=>({name,p:'H'})),
    ...Array.from({length:879},(_,index)=>({name:`Synthetic ${index}`,p:'H'})),
    {name:'Dragonite',p:'H'}
  ]);
  const parts=await page.evaluate(numbers=>PogoDomain.searchStrings.contextualSearchPlan(numbers.map(no=>({no})),{locale:'en'}).parts,[...species.map(item=>item.no),149]);
  const high=page.locator('#share-list-out [data-want-section="H"]');
  const renderedSearch=()=>high.locator('[data-contextual-copy]').evaluateAll(buttons=>buttons.map(button=>button.dataset.contextualCopy));
  await expect(high.locator('.share-pcard')).toHaveCount(80);
  await expect(high.getByText('Dragonite',{exact:true})).toHaveCount(0);
  expect(await renderedSearch()).toEqual(parts);
  await expect(high.locator('.share-section-toggle')).toContainText('1,000 entries');
  await high.locator('[data-recipient-section-action="more"]').click();
  await expect(high.locator('.share-pcard')).toHaveCount(160);
  await expect(high.getByText('Dragonite',{exact:true})).toBeVisible();
  expect(await renderedSearch()).toEqual(parts);
});

test('wants-only add is one canonical batch, failed save retains the draft',async({page})=>{
  await installWantEditor(page);
  const before=await entities(page);
  await addDialog(page,'Charmander');
  await expect(page.locator('#combined-ft')).toHaveCount(0);
  await expect(page.locator('#combined-backgroundId')).toHaveCount(0);
  await page.locator('#combined-shiny').check();
  await page.evaluate(()=>{
    const apply=applyAccountSyncTradeMutations;
    window.__mutations=[];
    applyAccountSyncTradeMutations=(batch,...args)=>{window.__mutations.push(structuredClone(batch));return apply(batch,...args);};
    const put=IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put=function(...args){
      if(this.name==='operations'){
        IDBObjectStore.prototype.put=put;
        throw new DOMException('Synthetic journal full','QuotaExceededError');
      }
      return put.apply(this,args);
    };
  });
  await page.locator('#combined-save').click();
  await expect(page.locator('#combined-error')).not.toBeEmpty();
  await expect(page.locator('#combined-editor-modal')).toBeVisible();
  await expect(page.locator('#combined-name')).toHaveValue('Charmander');
  await expect(page.locator('#combined-shiny')).toBeChecked();
  await expect(page.locator('#combined-save')).toBeEnabled();
  const batches=await page.evaluate(()=>__mutations);
  expect(batches).toHaveLength(1);
  expect(batches[0]).toHaveLength(1);
  expect(batches[0][0]).toMatchObject({kind:'add',identity:{lane:'looking-for'},values:{shiny:true}});
  expect(await entities(page)).toEqual(before);
});
test('unchanged rows retain keyboard focus and an open selection search stays scoped',async({page})=>{
  await fixture(page);
  const result=await page.evaluate(()=>{
    const row=document.querySelector('#combined-list .wants-row'),button=row.querySelector('button');
    button.focus();renderMyList();
    const stable=document.querySelector('#combined-list .wants-row')===row&&document.activeElement===button;
    selectCombinedGroup(0,true);
    const before=document.querySelector('#combined-search [data-wants-copy]')?.dataset.wantsCopy;
    selectCombinedGroup(0,false);
    return{stable,before,after:document.querySelector('#combined-search [data-wants-copy]')?.dataset.wantsCopy,hidden:document.getElementById('combined-search').hidden};
  });
  expect(result.stable).toBe(true);expect(result.before).toBe(await page.evaluate(()=>PogoDomain.searchStrings.contextualSearchPlan([{no:25,shiny:true}],{locale:'en'}).parts[0]));expect(result.after).toBeUndefined();expect(result.hidden).toBe(true);
});
test('a remotely changed declaration blocks a stale editor without submitting mutations',async({page})=>{
  await fixture(page);
  await page.evaluate(()=>{
    accountSyncCanonicalEntities=[];accountSyncMutationAuthority=async()=>({mode:'canonical',controller:{}});accountSyncAuthorityCurrent=()=>true;
    window.__writes=0;applyAccountSyncTradeMutations=async()=>{__writes++;return{ok:true};};openCombinedEditor();
  });
  await page.locator('#combined-name').fill('Charmander');await page.locator('#combined-name').press('Escape');
  await page.evaluate(()=>{allData.wishlist[cur].Snom='H';});
  await page.locator('#combined-save').click();
  await expect(page.locator('#combined-editor-modal')).toBeVisible();
  expect(await page.evaluate(()=>__writes)).toBe(0);
  await expect(page.locator('#combined-error')).not.toBeEmpty();
});
test('responsive navigation and editor fit',async({page})=>{
  await fixture(page);
  for(const width of [320,390,1440]){
    await page.setViewportSize({width,height:900});
    await expect(page.locator('#nav-events')).toBeVisible();await expect(page.locator('#nav-more')).toBeVisible();await expect(page.locator('.tabs .tab:visible')).toHaveCount(4);
    await page.evaluate(()=>openCombinedEditor());
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.keyboard.press('Escape');
    if(process.env.PHASE2_SCREENSHOTS)await page.screenshot({path:`${process.env.PHASE2_SCREENSHOTS}/combined-${width}.png`});
  }
});
test('every reviewed unavailable costume is absent from both active selectors',async({page})=>{
  await fixture(page);
  const audit=await page.evaluate(()=>{
    const entries=listSource('wishlist'),active=new Set(_specialAllItems().map(e=>e.name));
    myListType='wishlist';buildAcItems();const legacy=new Set(acItems.map(e=>e.name));
    const unavailable=entries.filter(e=>spriteCatalogContext(e.no,e.name,e.displayName||e.name,e.catalogId).unresolved);
    return{unavailable:unavailable.map(e=>e.name),leaked:unavailable.filter(e=>active.has(e.name)||legacy.has(e.name)).map(e=>e.name),base:active.has('Pikachu'),exact:active.has('Pikachu (Worlds 2025)')};
  });
  expect(audit.unavailable).toContain('Pikachu (Gloria)');
  expect(audit.leaked).toEqual([]);expect(audit.base).toBe(true);expect(audit.exact).toBe(true);
});
test('image keeps missing art and long exact details without mutating selection',async({page})=>{
  await fixture(page);
  const result=await page.evaluate(async()=>{
    loadCanvasImageWithFallback=async()=>null;
    const entries=[{name:'Unmapped costume',dn:'Unmapped costume',intent:'lf',backgroundId:'unknown-exact-background',mod:'Long exact qualifier '.repeat(8),note:'Published note',shiny:true}];
    const paint=CanvasRenderingContext2D.prototype.fillText,drawn=[];
    CanvasRenderingContext2D.prototype.fillText=function(text){drawn.push(text);return paint.apply(this,arguments);};
    try{
      const blob=await renderProductShareImage(entries,cur),bitmap=await createImageBitmap(blob);
      const value={size:blob.size,width:bitmap.width,height:bitmap.height,unchanged:JSON.stringify(allData)===__before,
        text:drawn.join(' ').replace(/\s+/g,' '),unavailable:i18nCore.t('export.artUnavailable')};
      bitmap.close();return value;
    }finally{CanvasRenderingContext2D.prototype.fillText=paint;}
  });
  expect(result.size).toBeGreaterThan(1000);expect(result.unchanged).toBe(true);
  expect(result.text).toContain(result.unavailable);
  expect(result.text).toContain('Unmapped costume');
  expect(result.text).toContain('Long exact qualifier '.repeat(8).trim());
  expect(result.text).toContain('Published note');
  // The compact single-item canvas has a two-times backing store.
  expect([result.width,result.height]).toEqual([944,502]);
});
