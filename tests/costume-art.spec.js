'use strict';

const {test,expect}=require('@playwright/test');
const pending=require('../data/pending-costume-artwork.json');

test('reviewed costume art and excluded identities stay honest across current wants surfaces',async({page})=>{
  await page.route(url=>url.hostname.endsWith('.firebaseio.com')||url.hostname.endsWith('.firebasedatabase.app')||url.hostname.endsWith('.cloudfunctions.net')||['identitytoolkit.googleapis.com','securetoken.googleapis.com','firebaseappcheck.googleapis.com'].includes(url.hostname),route=>route.abort());
  await page.goto('./?costume-freshness-contract=1',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof window.__pogoEnsureFullApp==='function');
  await page.evaluate(()=>window.__pogoEnsureFullApp('costume-freshness-contract'));
  await page.waitForFunction(()=>typeof renderMyList==='function'&&window.__pogoStartup?.authStateKnownAt!==null&&window.__pogoStartup?.firebaseStartupSettledAt!==null);
  const selectable=await page.evaluate(names=>{
    managedSubscriptions.unsubscribeByKey('public:loginDirectory');
    managedListenerLifecycle.deactivateSession('costume_fixture');
    managedListenerLifecycle.clearSelectedTrainer('costume_fixture');
    managedOwnedDataCoordinator?.reset();
    db=null;fbOn=false;managedFirebaseClient=null;
    cur='CostumeReviewFixture';auth={currentUser:{uid:'uid-costume-review-fixture'}};
    localStorage.clear();sessionStorage.clear();
    document.getElementById('login-pg').style.display='none';
    document.getElementById('app').style.display='flex';
    document.querySelectorAll('.page').forEach(node=>node.classList.remove('active'));
    document.getElementById('tab-mylist').classList.add('active');
    allData=normalizeData({users:{CostumeReviewFixture:{specialTradeBoard:{lf:[],ft:[]}}},wishlist:{CostumeReviewFixture:{}},dynamax:{},gmax:{},costumes:{CostumeReviewFixture:{'Pikachu (Worlds 2025)':'H',...Object.fromEntries(names.map(name=>[name,'M'])),'Gengar (Halloween 2024)':'L'}}});
    _pathLoadState={have:'loaded',wishlist:'loaded',dynamax:'loaded',gmax:'loaded',costumes:'loaded'};
    myListType='costumes';buildAcItems();renderMyList('');
    const picker=_specialAllItems();
    return names.map(name=>({
      name,selectable:selectableSpriteEntry({name,no:PogoDomain.costumeSpriteCatalog.resolve({name})?.no}),
      listed:picker.some(item=>item.name===name),urls:PogoDomain.costumeSpriteCatalog.resolution({name}).urls,
      shinyUrls:PogoDomain.costumeSpriteCatalog.resolution({name,shiny:true}).urls
    }));
  },pending.entries.map(entry=>entry.displayIdentity));
  expect(selectable).toHaveLength(pending.entries.length);
  for(const row of selectable){
    expect(row.selectable,row.name).toBe(false);
    expect(row.listed,row.name).toBe(false);
    expect(row.urls,row.name).toEqual([]);
    expect(row.shinyUrls,row.name).toEqual([]);
  }
  expect(await page.evaluate(()=>selectableSpriteEntry({name:'Pikachu (Worlds 2025)',no:25}))).toBe(true);
  const exact=page.locator('.wants-row').filter({hasText:'Pikachu (Worlds 2025)'}).locator('img');
  await expect(exact).toHaveAttribute('src',/assets\/sprites\/go\/pikachu-world-champs-2025\.png/);
  await exact.scrollIntoViewIfNeeded();
  // Force decoding for this art check; native lazy-load budgets have separate tests.
  await exact.evaluate(image=>{image.loading='eager';});
  await expect.poll(()=>exact.evaluate(image=>image.complete&&image.naturalWidth>1)).toBe(true);
  async function verifyUnresolved(selector){
    for(const {displayIdentity} of pending.entries){
      const card=page.locator(selector).filter({has:page.locator('.known-unavailable[aria-label="Artwork not yet available for '+displayIdentity+'"]')});
      await expect(card,displayIdentity).toHaveCount(1);
      await expect(card.locator('img'),displayIdentity).toHaveCount(0);
      await expect(card,displayIdentity).toContainText(displayIdentity);
    }
  }
  await verifyUnresolved('.wants-row');

  await page.evaluate(()=>openSpecialTradeBoard());
  await expect(page.locator('#special-ft-list .sb-row')).toHaveCount(0);
  const board=page.locator('#special-lf-list');
  await expect(board.locator('.sb-row').filter({hasText:'Pikachu (Worlds 2025)'}).locator('img')).toHaveAttribute('src',/pikachu-world-champs-2025\.png/);
  // The stored 2024 alias still identifies the same artwork under its canonical board label.
  const gengar=board.locator('.sb-row').filter({hasText:'Gengar (Spooky Hat)'});
  await expect(gengar.getByRole('checkbox')).toHaveAccessibleName('Gengar (Spooky Hat)');
  for(const {displayIdentity} of pending.entries){
    const option=board.getByRole('checkbox',{name:displayIdentity,exact:true});
    await expect(option).toBeChecked();
    await expect(board.getByRole('img',{name:'Artwork not yet available for '+displayIdentity,exact:true})).toHaveCount(1);
  }
  await expect(gengar.getByRole('img',{name:'Gengar (Halloween 2024)',exact:true})).toHaveAttribute('src',/gengar-spooky-festival\.png/);
  await verifyUnresolved('#special-lf-list .sb-row');
  const unavailable=board.locator('.sb-row').filter({hasText:'Pikachu (Gloria)'}).locator('.known-unavailable');
  await expect(unavailable).toHaveAttribute('title','Artwork not yet available for Pikachu (Gloria)');
  for(const theme of ['dark','light']){
    await page.evaluate(value=>{document.documentElement.dataset.theme=value;},theme);
    for(const width of [320,390,1440]){
      await page.setViewportSize({width,height:900});
      expect(await unavailable.evaluate(node=>({width:node.getBoundingClientRect().width,height:node.getBoundingClientRect().height,border:getComputedStyle(node).borderStyle,overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth}))).toEqual({width:34,height:34,border:'dashed',overflow:false});
    }
  }
  await page.keyboard.press('Escape');
  await page.evaluate(()=>{
    document.getElementById('app').style.display='none';
    document.getElementById('share-view').classList.add('active');
    renderShareView('CostumeReviewFixture','costumes');
  });
  await expect(page.locator('.share-pcard').filter({hasText:'Pikachu (Worlds 2025)'}).locator('img')).toHaveAttribute('src',/pikachu-world-champs-2025\.png/);
  await verifyUnresolved('.share-pcard');
});

test('precise alternatives to the legacy costume holds open separate normal and Shiny artwork without adding anything on cancel',async({page})=>{
  test.setTimeout(90000);
  const {install,addDialog}=require('./helpers/want-editor-application.cjs');
  await install(page);
  // These independent expected filenames keep the picker and renderer from
  // silently agreeing on the wrong crown, balloon, outfit or festival size.
  const crowns={Amethyst:'047',Aquamarine:'049',Malachite:'050',Pyrite:'051',Quartz:'052',Moon:'065',Sun:'064'};
  const sizes={
    Average:['83246e0dfc5ec80df66d','f9e0a71bcc59db817746'],
    Large:['871c9028e362be219620','0ea656db59fb5f4ac640'],
    Small:['ce2a105467a2cf679c09','203143e845ef92c88917'],
    Super:['920b258086e22801bbae','a0d494895ecf7208cdef']
  };
  const fixtures=[
    ...Object.entries(crowns).map(([crown,id])=>['Pikachu ('+crown+')','pikachu-'+crown.toLowerCase()+'-crown','pogorewind-pikachu-'+id+'-shiny']),
    ['Pikachu (Blue Shirt (Citrus))','reviewed-pikachu-citrus-shirt','reviewed-pikachu-citrus-shirt-shiny'],
    ['Pikachu Flying 03','pikachu-orange-balloons','pogorewind-pikachu-045-shiny'],
    ['Slakoth Visor','slakoth-visor','pogorewind-consolidated-0287-00-00-01-shiny'],
    ...Object.entries(sizes).map(([size,[normal,shiny]])=>['Pumpkaboo (Spooky Festival, '+size+' Size)','catalogue-'+normal,'catalogue-'+shiny])
  ];
  const unchanged=()=>page.evaluate(()=>[allData.wishlist,allData.costumes,allData.users[cur].specialTradeBoard]);
  const before=await unchanged();
  for(const [name,normal,shiny] of fixtures)await test.step(name,async()=>{
    await addDialog(page,name);
    for(const [file,isShiny] of [[normal,false],[shiny,true]]){
      await page.locator('#combined-shiny').setChecked(isShiny);
      const art=page.locator('#combined-identity-art img').first();
      await expect(art).toBeVisible();
      const expected=await page.evaluate(file=>new URL('assets/sprites/go/'+file+'.png',document.baseURI).href,file);
      await expect.poll(()=>art.evaluate(img=>img.src)).toBe(expected);
      expect(await art.evaluate(async img=>{await img.decode();return img.naturalWidth;})).toBeGreaterThan(1);
    }
    await page.locator('#combined-close').click();
    await expect(page.locator('#combined-editor-modal')).toBeHidden();
  });
  expect(await unchanged()).toEqual(before);
});
