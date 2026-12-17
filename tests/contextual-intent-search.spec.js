const {test,expect}=require('@playwright/test');
const MIXED=Object.freeze({
  en:'!4*&!traded&CP-2500&!shadow&!purified&!background&25,26',
  ja:'!4*&!こうかん&cp-2500&!しゃどう&!らいと&!はいけい&25,26',
  es:'!4*&!intercambiados&PC-2500&!oscuro&!purificado&!fondo&25,26',
  de:'!4*&!getauscht&WP-2500&!Crypto&!Erlöst&!hintergrund&25,26'
});
const SPECIAL=Object.freeze({
  en:'!4*&!traded&CP-2500&!shadow&!purified&!background&25',
  ja:'!4*&!こうかん&cp-2500&!しゃどう&!らいと&!はいけい&25',
  es:'!4*&!intercambiados&PC-2500&!oscuro&!purificado&!fondo&25',
  de:'!4*&!getauscht&WP-2500&!Crypto&!Erlöst&!hintergrund&25'
});
const HIGH=Object.freeze({
  en:'!4*&!traded&!shiny&CP-2500&!shadow&!purified&!background&26,172',
  ja:'!4*&!こうかん&!色違い&cp-2500&!しゃどう&!らいと&!はいけい&26,172',
  es:'!4*&!intercambiados&!variocolor&PC-2500&!oscuro&!purificado&!fondo&26,172',
  de:'!4*&!getauscht&!Schillernd&WP-2500&!Crypto&!Erlöst&!hintergrund&26,172'
});
const MEDIUM=Object.freeze({
  en:'!4*&!traded&!shiny&CP-2500&!shadow&!purified&!background&872',
  ja:'!4*&!こうかん&!色違い&cp-2500&!しゃどう&!らいと&!はいけい&872',
  es:'!4*&!intercambiados&!variocolor&PC-2500&!oscuro&!purificado&!fondo&872',
  de:'!4*&!getauscht&!Schillernd&WP-2500&!Crypto&!Erlöst&!hintergrund&872'
});
async function openFind(page){
  if(!await page.locator('#combined-filter').isVisible()){
    await page.locator('#wants-list-tools summary').click();
    await page.getByRole('button',{name:'Find in list'}).click();
  }
}
async function fixture(page){
  const runtimeOrigin=new URL(process.env.PLAYWRIGHT_BASE_URL||'http://localhost:4174').origin;
  await page.route('https://**/*',route=>new URL(route.request().url()).origin===runtimeOrigin?route.continue():route.abort());
  await page.route('**/sw.js*',route=>route.abort());
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.__copied=text;}}}));
  await page.goto('./?wants-search-fixture');
  await page.waitForFunction(()=>typeof __pogoEnsureFullApp==='function');
  await page.evaluate(()=>__pogoEnsureFullApp('wants-search-fixture'));
  await page.waitForFunction(()=>typeof renderMyList==='function'&&window.__pogoStartup?.firebaseStartupSettledAt!=null);
  await page.evaluate(()=>{
    db=null;fbOn=false;managedFirebaseClient=null;managedAccountSyncRuntime=null;accountSyncUiState=null;
    cur='SearchFixture';auth={currentUser:{uid:'synthetic-search-fixture'}};
    allData=normalizeData({users:{SearchFixture:{authUid:'synthetic-search-fixture',specialTradeBoard:{lf:[],ft:[{name:'Eevee',no:133}]}}},wishlist:{SearchFixture:{Pikachu:'H[shiny][bg:location-gofest2026chicago]',Raichu:'H',Pichu:'H',Snom:'M','Unmapped Fixture':'L'}},dynamax:{SearchFixture:{}},gmax:{SearchFixture:{}},costumes:{SearchFixture:{}}});
    _pathLoadState={wishlist:'loaded',dynamax:'loaded',gmax:'loaded',costumes:'loaded'};
    document.getElementById('login-pg').style.display='none';document.getElementById('app').style.display='flex';
    switchTab('mylist',{render:false});renderMyList();
    window.__before=JSON.stringify(allData);window.__copied='';copyText=async value=>{window.__copied=value;};
  });
}
test('section searches keep whole-priority scope while precision selection persists across filtering without writes',async({page})=>{
  await fixture(page);
  const high=page.locator('#combined-list > [data-wants-section="H"]');
  const medium=page.locator('#combined-list > [data-wants-section="M"]');
  const low=page.locator('#combined-list > [data-wants-section="L"]');
  const special=page.locator('#combined-list > [data-wants-section="SHINY"]');
  await expect(special.locator('[data-wants-copy]')).toHaveAttribute('data-wants-copy',SPECIAL.en);
  await expect(special.locator('.wants-row')).toHaveCount(1);
  await expect(high.locator('.wants-row')).toHaveCount(2);
  await expect(page.locator('#combined-list')).not.toContainText('Eevee');
  const selection=page.locator('#combined-search');
  const highCopy=high.locator('[data-wants-copy]');
  await expect(highCopy).toHaveCount(1);
  await expect(highCopy).toHaveAttribute('data-wants-copy',HIGH.en);
  await expect(high.locator('.contextual-details')).toBeHidden();
  await expect(medium.locator('[data-wants-copy]')).toHaveAttribute('data-wants-copy',MEDIUM.en);
  await expect(low).toContainText('Unmapped Fixture');
  await expect(low).toContainText('1 not included');
  await expect(low.locator('[data-wants-copy]')).toHaveCount(0);
  await expect(page.locator('#combined-list')).not.toContainText('Chicago');
  await expect(page.locator('#wants-search-scope')).toHaveCount(0);
  await expect(selection).toBeHidden();
  await openFind(page);
  await page.locator('#combined-filter').fill('Raichu');
  await expect(high).toContainText('Raichu');
  await expect(high.locator('.wants-row')).toHaveCount(1);
  await expect(highCopy).toHaveAttribute('data-wants-copy',HIGH.en);
  await highCopy.click();
  expect(await page.evaluate(()=>__copied)).toBe(HIGH.en);
  await page.locator('#wants-select-toggle').click();
  await openFind(page);
  await page.locator('#combined-filter').fill('Pikachu');
  const pikachu=special.locator('[data-name="Pikachu"] input.wants-select');
  await pikachu.click();
  await expect(pikachu).toBeChecked();
  await expect(selection.locator('textarea')).toHaveValue('!4*&!traded&CP-2500&!shadow&!purified&!background&25');
  await openFind(page);
  await page.locator('#combined-filter').fill('Snom');
  await expect(medium.locator('[data-wants-copy]')).toHaveAttribute('data-wants-copy',MEDIUM.en);
  await expect(selection.locator('textarea')).toHaveValue('!4*&!traded&CP-2500&!shadow&!purified&!background&25');
  await selection.locator('[data-wants-copy]').click();
  expect(await page.evaluate(()=>__copied)).toBe('!4*&!traded&CP-2500&!shadow&!purified&!background&25');
  await openFind(page);
  await page.locator('#combined-filter').fill('');
  await expect(pikachu).toBeChecked();
  const raichu=high.locator('[data-name="Raichu"] input.wants-select');
  await raichu.click();
  await expect(raichu).toBeChecked();
  await expect(selection.locator('textarea')).toHaveValue(MIXED.en);
  await selection.locator('[data-wants-copy]').click();
  expect(await page.evaluate(()=>__copied)).toBe(MIXED.en);
  await expect(highCopy).toHaveAttribute('data-wants-copy',HIGH.en);
  expect(await page.evaluate(()=>JSON.stringify(allData))).toBe(await page.evaluate(()=>__before));
});
test('wants search localizes game terms and unmatched filters retain complete section queries',async({page})=>{
  await fixture(page);
  const special=page.locator('#combined-list > [data-wants-section="SHINY"]');
  await page.locator('#wants-select-toggle').click();
  await page.locator('[data-name="Raichu"] input.wants-select').click();
  await special.locator('[data-name="Pikachu"] input.wants-select').click();
  for(const locale of ['en','ja','es','de']){
    await page.evaluate(locale=>changePokemonGoSearchLocale(locale),locale);
    await expect(page.locator('#combined-search textarea')).toHaveValue(MIXED[locale]);
  }
  await page.locator('#wants-selection-tools [onclick="clearWantsSelection()"]').click();
  for(const locale of ['en','ja','es','de']){
    await page.evaluate(locale=>changePokemonGoSearchLocale(locale),locale);
    await expect(special.locator('[data-wants-copy]')).toHaveAttribute('data-wants-copy',SPECIAL[locale]);
    const high=page.locator('#combined-list > [data-wants-section="H"]');
    await expect(high.locator('[data-wants-copy]')).toHaveAttribute('data-wants-copy',HIGH[locale]);
    await expect(page.locator('#combined-list > [data-wants-section="M"] [data-wants-copy]')).toHaveAttribute('data-wants-copy',MEDIUM[locale]);
  }
  await openFind(page);
  await page.locator('#combined-filter').fill('No matching entry');
  await expect(page.locator('#combined-list .wants-row')).toHaveCount(0);
  await expect(page.locator('#combined-list [data-wants-copy]')).toHaveCount(3);
  const high=page.locator('#combined-list > [data-wants-section="H"]');
  const medium=page.locator('#combined-list > [data-wants-section="M"] [data-wants-copy]');
  await expect(high.locator('[data-wants-copy]')).toHaveAttribute('data-wants-copy',HIGH.de);
  await expect(special.locator('[data-wants-copy]')).toHaveAttribute('data-wants-copy',SPECIAL.de);
  await expect(medium).toHaveAttribute('data-wants-copy',MEDIUM.de);
  await medium.click();expect(await page.evaluate(()=>__copied)).toBe(MEDIUM.de);
  await expect(page.locator('#combined-list > [data-wants-section="L"] [data-wants-copy]')).toHaveCount(0);
  await expect(page.locator('#combined-search')).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(allData))).toBe(await page.evaluate(()=>__before));
});
