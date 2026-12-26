const {test,expect}=require('@playwright/test');
const {installPriorityReviewFixture}=require('./helpers/my-list-priority-fixture.cjs');
test.use({serviceWorkers:'block'});
const section=(page,key)=>page.locator(`#combined-list > [data-wants-section="${key}"]`);

async function fixture(page){
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await installPriorityReviewFixture(page);
  await page.locator('#wants-layout').click(); // Exercise the original row controls.
  expect(errors).toEqual([]);
}

test('Cards, Rows and Select preserve priority headings and visible Pokémon type marks',async({page})=>{
  await installPriorityReviewFixture(page);
  const list=page.locator('#combined-list');
  const headings=()=>list.locator('.wants-section-header').evaluateAll(headers=>headers.map(header=>{
    const title=header.querySelector('.wants-section-title'),style=getComputedStyle(title);
    const rect=header.getBoundingClientRect();
    const layout=Array.from(header.querySelectorAll('.mylist-priority-toggle, .wants-section-title, .priority-count, .mylist-priority-toggle svg'),node=>{
      const box=node.getBoundingClientRect(),css=getComputedStyle(node);
      return [css.color,css.fontSize,css.fontWeight,css.lineHeight,css.clipPath,
        ...[box.left-rect.left,box.top-rect.top,box.width,box.height].map(Math.round)];
    });
    return {key:header.parentElement.dataset.wantsSection,title:title.textContent,layout,
      ink:style.color,marker:style.borderInlineStartColor,width:parseFloat(style.borderInlineStartWidth)};
  }));
  // The color variable was present even when Rows painted nothing. Check the
  // actual sprite mark and keep the special Normal tint distinct from Electric.
  const accents=()=>list.locator('.wants-row').evaluateAll(rows=>rows.map(row=>{
    const slot=row.querySelector('.myrow-sprite-wrap'),mark=getComputedStyle(slot,'::before');
    return {name:row.dataset.name,color:mark.backgroundColor,
      visible:slot.getBoundingClientRect().width>0 && !['none','normal'].includes(mark.content) &&
        mark.visibility==='visible' && mark.display!=='none' && Number(mark.opacity)>0 &&
        parseFloat(mark.width)>0 && parseFloat(mark.height)>0};
  }));
  const original=await headings(),colors=await accents();
  const ranked=original.filter(h=>['H','M','L'].includes(h.key));
  expect(new Set(ranked.map(h=>h.ink)).size).toBe(3);
  for(const h of ranked)expect([h.marker,h.width]).toEqual([h.ink,3]);
  expect(colors).toEqual(expect.arrayContaining([
    {name:'Pikachu',color:'rgb(248, 208, 48)',visible:true},
    {name:'Eevee',color:'rgb(163, 171, 182)',visible:true},
    {name:'Bulbasaur',color:'rgb(120, 200, 80)',visible:true},
  ]));
  async function verify(){
    expect(await headings()).toEqual(original);
    expect(await accents()).toEqual(colors);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  await page.locator('#wants-layout').click();
  await expect(list.locator('.myrow-edit').first()).toBeVisible();
  await verify();
  await page.locator('#wants-select-toggle').click();
  await list.locator('.wants-select').first().check();
  await expect(list.locator('.wants-selected')).toHaveCount(1);
  await verify();
  await page.locator('#wants-selection-tools [data-i18n="workflow.clear"]').click();
  await page.locator('#wants-layout').click();
  await expect(list).toHaveClass(/compact-wants/);
  await verify();
  expect(await page.evaluate(()=>JSON.stringify(allData))).toBe(await page.evaluate(()=>__priorityReviewData));
});

test('a narrow localized heading keeps the collapse arrow beside the text in both layouts',async({page})=>{
  await page.setViewportSize({width:320,height:720});
  await installPriorityReviewFixture(page,{theme:'light'});
  await page.evaluate(()=>changeInterfaceLocale('de'));
  const toggle=section(page,'LUCKY').locator('.mylist-priority-toggle');
  await expect(toggle).toContainText('Glücks-Pokémon');
  for(const cards of [true,false]){
    if(!cards)await page.locator('#wants-layout').click();
    const fits=await toggle.evaluate(button=>{
      const title=button.querySelector('.wants-section-title').getBoundingClientRect();
      const arrow=button.querySelector('.ui-icon').getBoundingClientRect();
      const box=button.getBoundingClientRect();
      return box.height>=44 && arrow.left>=title.right && arrow.right<=box.right+1 &&
        arrow.top<title.bottom && arrow.bottom>title.top && box.right<=innerWidth;
    });
    expect(fits).toBe(true);
    await toggle.focus();
    await page.keyboard.press('Space');
    await expect(toggle).toHaveAttribute('aria-expanded','false');
    await expect(toggle).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded','true');
  }
  expect(await page.evaluate(()=>JSON.stringify(allData))).toBe(await page.evaluate(()=>__priorityReviewData));
});

test('priority and special sections preserve all semantic rows, qualifiers and compact actions',async({page})=>{
  await fixture(page);
  expect(await page.locator('#combined-list > section').evaluateAll(nodes=>nodes.map(node=>node.dataset.wantsSection))).toEqual(['H','M','L','LUCKY','LUCKY+XXL','XXL','XXS','NEEDS_PRIORITY','SHINY']);
  await expect(section(page,'H').locator('[data-name="Pikachu"]')).toHaveCount(1);
  await expect(section(page,'LUCKY').locator('[data-name="Pikachu"]')).toHaveCount(1);
  await expect(section(page,'M')).toContainText('Antique');
  await expect(section(page,'NEEDS_PRIORITY')).toContainText('Psyduck');
  await expect(page.locator('#combined-list .myrow-priority-chip')).toHaveCount(0);
  await expect(page.locator('#wants-search-scope')).toHaveCount(0);
  await expect(page.locator('#intent-review')).toBeHidden();
  await expect(page.locator('#wants-selection-tools')).toBeHidden();
  await expect(page.locator('#wants-select-toggle')).toHaveText('Select');
  for(const key of ['H','M','L','LUCKY','XXL','XXS']){
    await expect(section(page,key).locator('[data-contextual-copy]')).toBeVisible();
    await expect(section(page,key).locator('textarea')).toBeHidden();
  }
  await expect(page.locator('#combined-list .myrow-edit')).toHaveCount(18);
  expect(await page.locator('#combined-list .mctrl').evaluateAll(nodes=>nodes.every(node=>node.textContent.trim()===''&&[...node.querySelectorAll('button')].every(button=>button.getAttribute('aria-label')&&button.title)))).toBe(true);
});

test('per-section Copy Search stays full-section across filtering, collapse and search locale changes',async({page})=>{
  await fixture(page);
  for(const locale of ['en','ja','es','de']){
    await page.evaluate(locale=>{i18nCore.setLocale(locale);renderMyList();},locale);
    const high=section(page,'H');
    const query=await page.evaluate(()=>PogoDomain.searchStrings.contextualSearchPlan(productDeclarations().entries.filter(entry=>entry.p==='H'&&!entry.shiny),{locale:pokemonGoSearchLocale()}).parts[0]);
    await page.evaluate(()=>setWantsFindOpen(true));
  await page.locator('#combined-filter').fill('Pikachu');
    await expect(high.locator('.myrow')).toHaveCount(2);
    const medium=section(page,'M');
    await expect(medium.locator('.myrow')).toHaveCount(0);
    await expect(medium.locator('[data-contextual-copy]')).toBeVisible();
    await medium.locator('[data-contextual-copy]').click();
    expect(await page.evaluate(()=>__priorityReviewCopied)).toBe(await page.evaluate(()=>PogoDomain.searchStrings.contextualSearchPlan(productDeclarations().entries.filter(entry=>entry.p==='M'&&!entry.shiny),{locale:pokemonGoSearchLocale()}).parts[0]));
    await high.locator('[data-contextual-copy]').click();
    expect(await page.evaluate(()=>__priorityReviewCopied)).toBe(query);
    if(locale==='en')await page.screenshot({path:test.info().outputPath(`priority-filter-copy-${test.info().project.name}.png`),animations:'disabled'});
    await high.locator('.mylist-priority-toggle').click();
    await expect(high.locator('.myrow')).toHaveCount(0);
    await high.locator('[data-contextual-copy]').click();
    expect(await page.evaluate(()=>__priorityReviewCopied)).toBe(query);
    await high.locator('.mylist-priority-toggle').click();
    await page.evaluate(()=>setWantsFindOpen(true));
  await page.locator('#combined-filter').fill('');
    await expect(page.locator('#combined-list .myrow')).toHaveCount(18);
  }
  expect(await page.evaluate(()=>JSON.stringify(allData))).toBe(await page.evaluate(()=>__priorityReviewData));
});

test('Combine searches combinations are explicit independent scopes, without repetitive variant guidance',async({page})=>{
  await fixture(page);
  await page.locator('#wants-combine > summary').click();
  await page.locator('[data-wants-scope="H"]').click();
  await page.locator('[data-wants-scope="M"]').click();
  const result=page.locator('.wants-custom-result');
  const assertScope=async keys=>{
    const expected=await page.evaluate(keys=>PogoDomain.searchStrings.contextualSearchPlan(productDeclarations().entries.filter(entry=>!entry.shiny&&keys.includes(entry.p)||(!entry.p&&keys.includes('LUCKY')&&entry.lucky)),{locale:pokemonGoSearchLocale()}).parts[0],keys);
    await result.locator('[data-contextual-copy]').click();
    expect(await page.evaluate(()=>__priorityReviewCopied)).toBe(expected);
  };
  await assertScope(['H','M']);
  await page.locator('[data-wants-scope="LUCKY"]').click();
  await assertScope(['H','M','LUCKY']);
  await page.evaluate(()=>{allData.wishlist[cur]['Unresolved fixture']='H';renderMyList();});
  await expect(result.locator('.contextual-details')).toBeVisible();
  await expect(result.locator('.contextual-details')).toContainText('not included');
  await expect(page.locator('#wants-search-scope')).toHaveCount(0);
  await expect(page.locator('[data-wants-scope="H"]')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('[data-wants-scope="LUCKY"]')).toHaveAttribute('aria-pressed','true');
});

test('keyboard selection of one want is separate from selecting all matches across pages',async({page})=>{
  await installPriorityReviewFixture(page,{large:true});
  const size=()=>page.evaluate(()=>combinedSelection.size);
  const total=await page.evaluate(()=>productDeclarations().entries.length);
  expect(total).toBeGreaterThan(1000);
  expect(await page.locator('#combined-list .wants-row').count()).toBeLessThan(total);
  const original=await page.evaluate(()=>JSON.stringify(allData));
  await page.locator('#wants-select-toggle').press('Enter');
  await expect(page.locator('#combined-list .wants-select').first()).toBeFocused();
  await page.keyboard.press('Space');
  expect(await size()).toBe(1);
  await expect(page.locator('#combined-list .wants-select:checked')).toHaveCount(1);
  await page.locator('#wants-selection-tools [data-i18n="removal.selectMatching"]').click();
  expect(await size()).toBe(total);
  await page.locator('#wants-selection-tools [data-i18n="workflow.clear"]').click();
  expect(await size()).toBe(0);
  expect(await page.evaluate(()=>JSON.stringify(allData))).toEqual(original);
});

test('tablet selection keeps the count and five actions in balanced rows across filters',async({page})=>{
  await page.setViewportSize({width:768,height:960});
  await installPriorityReviewFixture(page,{large:true});
  const original=await page.evaluate(()=>JSON.stringify(allData));
  await page.locator('#wants-select-toggle').click();
  const picks=section(page,'H').locator('.wants-select');
  await picks.first().check();
  await picks.nth(1).check();
  const tools=page.locator('#wants-selection-tools');
  const layout=()=>tools.evaluate(bar=>{
    const cells=[bar.querySelector('#combined-selected-count'),...bar.querySelectorAll('button')].filter(el=>el.getClientRects().length);
    const rows=[],blocked=[];
    for(const el of cells){
      const b=el.getBoundingClientRect(),y=b.y+b.height/2;
      const row=rows.find(r=>Math.abs(r.y-y)<3);
      if(row)row.count++;
      else rows.push({y,count:1});
      if(b.left<0||b.right>innerWidth+1||el.scrollWidth>el.clientWidth+1||
        (el.matches('button')&&(b.height<44||b.width<44||!el.contains(document.elementFromPoint(b.x+b.width/2,y))))){
        blocked.push(el.textContent);
      }
    }
    const note=bar.querySelector('#wants-selection-filter-note');
    const noteBelow=!note.hidden&&cells.every(el=>el.getBoundingClientRect().bottom<=note.getBoundingClientRect().top);
    return {rows:rows.map(r=>r.count),blocked,noteBelow};
  });
  await expect.poll(layout).toEqual({rows:[6],blocked:[],noteBelow:false});
  await page.locator('[data-wants-priority-filter="L"]').click();
  await expect(page.locator('#wants-selection-filter-note')).toBeVisible();
  await page.evaluate(()=>changeInterfaceLocale('es'));
  await expect(tools.locator('#wants-selection-share')).toHaveText('Compartir selección');
  for(const width of [600,700,701,768,920,1001,1024]){
    await page.setViewportSize({width,height:960});
    await expect.poll(layout,{message:'Selected actions at '+width+' px'}).toEqual({
      rows:width<=700?[3,3]:[6],blocked:[],noteBelow:true
    });
  }
  await tools.locator('[data-i18n="workflow.clear"]').click();
  await expect(tools).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(allData))).toEqual(original);
});

test('long-list selection actions stay reachable and Share returns to the same position',async({page})=>{
  const width=page.viewportSize().width<=600?320:1440;
  const height=width===320?568:900;
  await page.setViewportSize({width,height});
  await installPriorityReviewFixture(page,{large:true});
  const original=await page.evaluate(()=>JSON.stringify(allData));
  await page.locator('#wants-select-toggle').click();
  const checks=page.locator('#combined-list .wants-row .wants-select');
  await checks.first().check();
  const deep=checks.nth(90);
  await deep.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await deep.check();
  await expect(page.locator('#combined-selected-count')).toHaveText('2 selected');
  const tools=page.locator('#wants-selection-tools');
  const reachable=()=>tools.locator('button:visible').evaluateAll(buttons=>buttons.filter(el=>{
    const b=el.getBoundingClientRect();
    return b.y>=0&&b.bottom<=innerHeight&&b.left>=0&&b.right<=innerWidth&&
      el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
  }).length);
  await expect.poll(reachable).toBe(5);
  const scrolled=await page.evaluate(()=>scrollY);
  expect(scrolled).toBeGreaterThan(height);
  const share=page.locator('#wants-selection-share');
  // Use the on-screen target without Playwright scrolling it into view.
  const box=await share.boundingBox();
  await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
  await expect(page.locator('#product-share-format')).toBeFocused();
  await expect(page.locator('#product-share-scope')).toHaveValue('selected');
  await expect(page.locator('#product-share-preview li')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(share).toBeFocused();
  await expect.poll(reachable).toBe(5);
  await expect(deep).toBeInViewport({ratio:1});
  expect(await page.evaluate(()=>scrollY)).toBe(scrolled);
  await page.setViewportSize({width,height:272});
  await expect(tools).not.toBeInViewport();
  await page.setViewportSize({width,height});
  await expect.poll(reachable).toBe(5);
  await tools.locator('[data-i18n="workflow.clear"]').click();
  await expect(tools).toBeHidden();
  await expect(page.locator('#wants-select-toggle')).toBeFocused();
  expect(await page.evaluate(()=>JSON.stringify(allData))).toEqual(original);
});

test('Select starts at one match and keeps it above navigation as the selection tools grow',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await installPriorityReviewFixture(page,{large:true});
  await page.locator('[data-wants-priority-filter="L"]').click();
  await page.locator('#wants-list-tools > summary').click();
  await page.locator('#wants-list-tools [data-i18n="workflow.findInList"]').click();
  const search=page.locator('#combined-filter');
  await search.fill('Lapras');
  const row=section(page,'L').locator('.wants-row[data-name="Lapras"]');
  const check=row.locator('.wants-select');
  await expect(page.locator('#combined-list .wants-row')).toHaveCount(1);
  const toggle=page.locator('#wants-select-toggle');
  await toggle.press('Enter');
  const fullyVisible=()=>row.evaluate(el=>{
    const box=el.getBoundingClientRect(),bar=document.querySelector('#app > .tabs').getBoundingClientRect();
    const bottom=bar.top>innerHeight/2?bar.top:innerHeight;
    return box.y>=0&&box.bottom<=bottom+1&&box.left>=0&&box.right<=innerWidth+1;
  });
  await expect(check).toBeFocused();
  await expect(check).not.toBeChecked();
  await expect.poll(fullyVisible).toBe(true);
  await page.keyboard.press('Space');
  await expect(check).toBeChecked();
  await expect(check).toBeFocused();
  await expect.poll(fullyVisible).toBe(true);
  await expect(page.locator('#combined-selected-count')).toHaveText('1 selected');
  const chosen=page.locator('#combined-search [data-contextual-copy]');
  const whole=section(page,'L').locator('[data-contextual-copy]').first();
  await expect(chosen).toHaveAccessibleName('Copy selected search');
  expect(await chosen.getAttribute('data-contextual-copy')).not.toEqual(await whole.getAttribute('data-contextual-copy'));
  await expect(whole).toHaveAccessibleDescription(/whole Low section/);
  await page.locator('#wants-selection-tools [data-i18n="workflow.clear"]').click();
  await expect(toggle).toBeFocused();
  await search.fill('No matching rows');
  await expect(page.locator('#combined-list .wants-row')).toHaveCount(0);
  await toggle.click();
  await expect(page.locator('#wants-selection-tools [data-i18n="workflow.clear"]')).toBeFocused();
});

test('selection is contextual, survives filters, and copies/shares only selected declarations',async({page})=>{
  await fixture(page);
  await page.locator('#wants-select-toggle').click();
  await section(page,'H').locator('[data-name="Pikachu"] input').check();
  await section(page,'LUCKY').locator('[data-name="Pikachu"] input').check();
  await expect(page.locator('#combined-selected-count')).toHaveText('2 selected');
  await page.evaluate(()=>setWantsFindOpen(true));
  await page.locator('#combined-filter').fill('Eevee');
  await expect(page.locator('#combined-list .myrow')).toHaveCount(1);
  await expect(page.locator('#combined-selected-count')).toHaveText('2 selected');
  await page.locator('#combined-search [data-contextual-copy]').click();
  expect(await page.evaluate(()=>__priorityReviewCopied)).toBe('!4*&!traded&!shiny&CP-2500&!shadow&!purified&!background&25');
  await page.locator('#wants-selection-share').click();
  await expect(page.locator('#product-share-scope')).toHaveValue('selected');
  await expect(page.locator('#product-share-preview li')).toHaveCount(2);
  await expect(page.locator('#share-link-action')).toBeDisabled();
  await page.keyboard.press('Escape');
  await page.locator('#wants-selection-tools button[onclick="clearWantsSelection()"] ').click();
  await expect(page.locator('#wants-selection-tools')).toBeHidden();
  await expect(page.locator('#wants-select-toggle')).toBeVisible();
  await page.evaluate(()=>setWantsFindOpen(true));
  await page.locator('#combined-filter').fill('');
  expect(await page.evaluate(()=>combinedSelection.size)).toBe(0);
});

test('priority edit moves the canonical normal want and its exact alias without mutating Lucky',async({page})=>{
  await fixture(page);
  await page.evaluate(()=>{
    const catalog=accountSyncCatalogIdentity('wishlist','Pikachu');
    const normalIdentity={surface:'my-list',lane:'wishlist',catalogId:catalog.catalogId};
    const aliasIdentity={surface:'my-list',lane:'looking-for',catalogId:catalog.catalogId};
    const luckyIdentity={surface:'special-board',lane:'looking-for',catalogId:catalog.catalogId};
    window.__normalId=accountSyncModel.tradeEntryId(normalIdentity);
    window.__aliasId=accountSyncModel.tradeEntryId(aliasIdentity);
    window.__luckyId=accountSyncModel.tradeEntryId(luckyIdentity);
    allData.users[cur].intentDeclarations=[{name:'Pikachu',side:'lf',p:'H',entityId:__aliasId,catalogId:catalog.catalogId}];
    accountSyncCanonicalEntities=[normalIdentity,aliasIdentity,luckyIdentity].map(identity=>({entityId:accountSyncModel.tradeEntryId(identity),identity,ownerUid:currentAuthUid,generation:1,revision:1,deleted:false}));
    const entities=new Map(accountSyncCanonicalEntities.map(entry=>[entry.entityId,structuredClone(entry)]));
    accountSyncMutationAuthority=async()=>({mode:'canonical',controller:{getEntity:(type,id)=>type==='tradeEntry'?entities.get(id):null}});
    accountSyncAuthorityCurrent=()=>true;
    window.__specialBefore=JSON.stringify(allData.users[cur].specialTradeBoard);
    applyAccountSyncTradeMutations=async mutations=>{
      window.__mutations=mutations;
      for(const mutation of mutations){
        if(mutation.entityId===__normalId)allData.wishlist[cur].Pikachu=mutation.patch.priority;
        if(mutation.entityId===__aliasId)allData.users[cur].intentDeclarations[0].p=mutation.patch.priority;
      }
      return{ok:true};
    };
    renderMyList();
  });
  await section(page,'M').locator('.mylist-priority-toggle').click();
  await section(page,'H').locator('[data-name="Pikachu"] .myrow-edit').click();
  await require('./helpers/current-want-controls.cjs').priority(page,'M');
  await page.locator('#combined-save').click();
  await expect(section(page,'M').locator('[data-name="Pikachu"]')).toHaveCount(1);
  await expect(section(page,'H').locator('[data-name="Pikachu"]')).toHaveCount(0);
  await expect(section(page,'LUCKY').locator('[data-name="Pikachu"]')).toHaveCount(1);
  expect(await page.evaluate(()=>({mutations:__mutations.map(m=>({id:m.entityId,patch:m.patch})),expected:[__normalId,__aliasId].sort(),lucky:__luckyId,specialUntouched:JSON.stringify(allData.users[cur].specialTradeBoard)===__specialBefore}))).toEqual(expect.objectContaining({specialUntouched:true}));
  const audit=await page.evaluate(()=>({ids:__mutations.map(m=>m.entityId).sort(),expected:[__normalId,__aliasId].sort(),patches:__mutations.map(m=>m.patch)}));
  expect(audit.ids).toEqual(audit.expected);expect(audit.patches).toEqual([{priority:'M'},{priority:'M'}]);
});

test('new special wants save without priority; new normal wants require classification and existing legacy is preserved',async({page})=>{
  await fixture(page);
  await page.evaluate(()=>{
    accountSyncCanonicalEntities=[];
    const entities=new Map(accountSyncCanonicalEntities.map(entry=>[entry.entityId,structuredClone(entry)]));
    accountSyncMutationAuthority=async()=>({mode:'canonical',controller:{getEntity:(type,id)=>type==='tradeEntry'?entities.get(id):null}});
    accountSyncAuthorityCurrent=()=>true;
    window.__mutations=[];applyAccountSyncTradeMutations=async mutations=>{window.__mutations=mutations;return{ok:false};};
    openCombinedEditor();
  });
  await page.locator('#combined-name').fill('Charmander');
  await page.locator('#combined-name-suggestions [role=option]').filter({hasText:/^Charmander$/}).click();
  // The current picker defaults ordinary additions to High. Exercise the
  // invalid draft guard explicitly, including restored legacy drafts.
  await page.evaluate(()=>setCombinedPriority(''));
  await page.locator('#combined-save').click();
  await expect(page.locator('#combined-error')).toHaveText('Choose a priority or a special requirement.');
  expect(await page.evaluate(()=>__mutations)).toEqual([]);
  for(const flag of ['lucky','xxl','xxs','shiny']){
    await page.evaluate(()=>openCombinedEditor());
    await page.locator('#combined-name').fill('Charmander');
  await page.locator('#combined-name-suggestions [role=option]').filter({hasText:/^Charmander$/}).click();
    if(flag==='lucky')await require('./helpers/current-want-controls.cjs').genderDetails(page);
    if(flag==='xxl'||flag==='xxs')await page.locator('input[name=combined-size][value='+flag+']').press('Space');
    else await page.locator('#combined-'+flag).check();
    await page.evaluate(()=>setCombinedPriority(''));
    await page.locator('#combined-save').click();
    const mutation=await page.evaluate(()=>__mutations[0]);
    expect(mutation.values.priority).toBe('');expect(mutation.values[flag]).toBe(true);
    expect(mutation.identity.lane).toBe('looking-for');
  }
  await page.keyboard.press('Escape');
  await section(page,'NEEDS_PRIORITY').locator('.myrow-edit').click();
  await expect(page.locator('#combined-priority')).toHaveValue('');
  await expect(page.locator('#combined-name')).toHaveValue('Psyduck');
});

test('editor cancellation preserves the list and clipboard failure opens only that section for manual recovery',async({page})=>{
  await fixture(page);
  await section(page,'H').locator('.myrow-edit').first().click();
  await expect(page.locator('#wants-remove')).toBeVisible();await page.keyboard.press('Escape');await expect(page.locator('#combined-list .myrow')).toHaveCount(18);
  await page.evaluate(()=>{navigator.clipboard.writeText=async()=>{throw new Error('denied');};});
  await section(page,'H').locator('[data-contextual-copy]').click();
  await expect(section(page,'H').locator('textarea')).toBeFocused();
  await expect(section(page,'M').locator('textarea')).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(allData))).toBe(await page.evaluate(()=>__priorityReviewData));
});

test('responsive rows, selection and Combine searches tools fit 1440, 390 and 320 in both themes',async({page})=>{
  await fixture(page);
  for(const theme of ['dark','light'])for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:900});await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
    // Measure resting hit areas after the existing row entrance translation ends.
    // Resizing may cancel an entrance animation. Wait for resting rows,
    // including any new rows that replaced them on reflow.
    await expect.poll(()=>page.locator('#combined-list .myrow').evaluateAll(rows=>
      rows.length>0&&rows.every(row=>!row.getAnimations().some(a=>a.pending||a.playState==='running')))).toBe(true);
    const geometry=await page.locator('#combined-list .myrow').evaluateAll(rows=>rows.map(row=>({width:row.getBoundingClientRect().width,scroll:row.scrollWidth,height:row.getBoundingClientRect().height,
      hits:[...row.querySelectorAll('.mctrl button')].map(button=>({width:button.getBoundingClientRect().width,height:button.getBoundingClientRect().height}))})));
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    expect(geometry.length).toBeGreaterThan(0);
    expect(geometry.every(row=>row.hits.length>=2)).toBe(true);
    expect(geometry.every(row=>row.scroll<=Math.ceil(row.width))).toBe(true);
    expect(geometry.every(row=>row.hits.every(hit=>hit.height>=44&&hit.width>=(width<601?44:40))),JSON.stringify({theme,width,geometry})).toBe(true);
    await page.evaluate(()=>startWantsSelection());
    await section(page,'H').locator('input').first().check();
    await page.locator('#wants-combine > summary').click();
    await page.locator('[data-wants-scope="H"]').click();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.evaluate(()=>{clearWantsSelection();document.getElementById('wants-combine').open=false;});
  }
});

test('classified wants cannot become legacy; genuine legacy edits persist and classification removes the maintenance section',async({page})=>{
  await fixture(page);
  await page.evaluate(()=>{
    accountSyncCanonicalEntities=[];window.__writes=[];
    for(const name of ['Pikachu','Bulbasaur','Psyduck']){
      const catalog=accountSyncCatalogIdentity('wishlist',name),identity={surface:'my-list',lane:'wishlist',catalogId:catalog.catalogId};
      accountSyncCanonicalEntities.push({entityId:accountSyncModel.tradeEntryId(identity),identity,ownerUid:currentAuthUid,generation:1,revision:1,deleted:false});
    }
    const entities=new Map(accountSyncCanonicalEntities.map(entry=>[entry.entityId,structuredClone(entry)]));
    accountSyncMutationAuthority=async()=>({mode:'canonical',controller:{getEntity:(type,id)=>type==='tradeEntry'?entities.get(id):null}});
    accountSyncAuthorityCurrent=()=>true;
    applyAccountSyncTradeMutations=async mutations=>{
      __writes.push(...mutations);
      for(const mutation of mutations)if(mutation.patch?.priority)allData.wishlist[cur].Psyduck=mutation.patch.priority;
      return{ok:true};
    };
  });
  await section(page,'H').locator('[data-name="Pikachu"] .myrow-edit').click();
  await require('./helpers/current-want-controls.cjs').priority(page,'');await page.locator('#combined-save').click();
  await expect(page.locator('#combined-error')).toContainText('Choose a priority');
  expect(await page.evaluate(()=>__writes.length)).toBe(0);await page.keyboard.press('Escape');
  await section(page,'LUCKY').locator('[data-name="Bulbasaur"] .myrow-edit').click();
  await require('./helpers/current-want-controls.cjs').genderDetails(page);
  await page.locator('#combined-lucky').uncheck();await page.locator('#combined-save').click();
  await expect(page.locator('#combined-error')).toContainText('Choose a priority');
  expect(await page.evaluate(()=>__writes.length)).toBe(0);await page.keyboard.press('Escape');
  await section(page,'NEEDS_PRIORITY').locator('.myrow-edit').click();
  await page.locator('#combined-editor-modal details > summary').click();
  await page.locator('#combined-note').fill('Keep until classified');await page.locator('#combined-save').click();
  expect(await page.evaluate(()=>__writes.at(-1).patch)).toEqual({note:'Keep until classified'});
  await expect(section(page,'NEEDS_PRIORITY')).toHaveCount(1);
  await section(page,'NEEDS_PRIORITY').locator('.myrow-edit').click();await require('./helpers/current-want-controls.cjs').priority(page,'L');await page.locator('#combined-save').click();
  await expect(section(page,'NEEDS_PRIORITY')).toHaveCount(0);await expect(section(page,'L').locator('[data-name="Psyduck"]')).toHaveCount(1);
});

test('unresolved-only wants cannot imply an empty list or a match-all query',async({page})=>{
  await fixture(page);
  await page.evaluate(()=>{allData=normalizeData({users:{Avery:{}},wishlist:{Avery:{'Unresolved exact Pokémon':'[xxs]'}}});renderMyList();});
  await expect(section(page,'XXS')).toContainText('Unresolved exact Pokémon');
  await expect(section(page,'XXS')).toContainText('No species could be included');
  await expect(section(page,'XXS').locator('[data-contextual-copy]')).toHaveCount(0);
  await expect(section(page,'XXS')).not.toContainText('No entries in this scope');
});

test('type accents and the editor fit compact cards without splitting the removal action',async({page})=>{
  await installPriorityReviewFixture(page);
  const cards=page.locator('#combined-list.compact-wants');
  const border=name=>cards.locator('[data-name="'+name+'"]').first().evaluate(el=>getComputedStyle(el).borderTopColor);
  expect(await border('Bulbasaur')).not.toBe(await border('Snorlax'));
  const worlds=cards.locator('[data-name="Pikachu (Worlds 2025)"] .wants-name');
  await expect(worlds.locator('.wants-form')).toHaveCSS('display','block');
  await expect(worlds).toHaveAccessibleName('Pikachu Worlds 2025');
  await worlds.click();
  const editor=page.locator('#combined-editor-modal');
  const remove=editor.locator('#wants-remove');
  await expect(remove).toHaveAccessibleName('Remove Pikachu (Worlds 2025)');
  for(const width of [320,390,520,521,1280]){
    await page.setViewportSize({width,height:720});
    await expect(remove.locator('svg')).toBeVisible();
    await expect(remove.locator('span')).toBeVisible({visible:width>520});
    // A Range over the whole button also counts the SVG and the span box.
    // Check the actual text line and its placement beside the icon.
    const content=await remove.evaluate(button=>{
      const range=document.createRange();range.selectNodeContents(button.querySelector('span'));
      const lines=range.getClientRects(),icon=button.querySelector('svg').getBoundingClientRect();
      const rect=button.getBoundingClientRect();
      const inside=r=>r.left>=rect.left&&r.right<=rect.right&&r.top>=rect.top&&r.bottom<=rect.bottom;
      const aligned=lines.length===0||lines[0].left>=icon.right&&Math.abs(lines[0].y+lines[0].height/2-icon.y-icon.height/2)<2;
      return {lines:lines.length,aligned,contained:inside(icon)&&[...lines].every(inside)};
    });
    expect(content).toEqual({lines:width>520?1:0,aligned:true,contained:true});
    const fit=await editor.evaluate(el=>{
      const modal=el.querySelector('form').getBoundingClientRect();
      return [...el.querySelectorAll('form > .mact button')].every(button=>{
        const r=button.getBoundingClientRect();
        return r.left>=modal.left&&r.right<=modal.right&&r.top>=modal.top&&r.bottom<=modal.bottom&&
          r.width>=44&&r.height>=44&&button.scrollWidth<=button.clientWidth+1;
      });
    });
    expect(fit).toBe(true);
  }
  const shiny=editor.locator('#combined-shiny');
  await expect(shiny).toHaveCSS('appearance','none');
  await shiny.focus();await page.keyboard.press('Space');await expect(shiny).toBeChecked();
  await page.keyboard.press('Space');await expect(shiny).not.toBeChecked();
  await editor.locator('#combined-close').click();
  // WebKit can target the common card when a press crosses its two edit controls.
  const card=cards.locator('[data-name="Pikachu (Worlds 2025)"]').first();
  await card.dispatchEvent('click');
  await expect(editor).toBeVisible();
  await expect(editor.locator('#combined-name')).toHaveValue('Pikachu (Worlds 2025)');
  await editor.locator('#combined-close').click();
  await expect(card.locator('.wants-name')).toBeFocused();
  await page.locator('#wants-layout').click();
  await page.locator('#combined-list .wants-row').first().dispatchEvent('click');
  await expect(editor).toBeHidden();
  expect(await page.evaluate(()=>JSON.stringify(allData))).toBe(await page.evaluate(()=>__priorityReviewData));
});

for(const [layout,width,large] of [['rows',1440,false],['rows',390,true],['cards',390,true],['cards',1440,true]]){
  test('scrolling a distant '+layout+' target into view keeps its hit area still at '+width,async({page})=>{
    await page.setViewportSize({width,height:width===390?720:900});
    await installPriorityReviewFixture(page,{large});
    if(layout==='rows')await page.locator('#wants-layout').click();
    const row=large?page.locator('#combined-list .wants-row').nth(115):section(page,'NEEDS_PRIORITY').locator('[data-name="Psyduck"]');
    const position=await row.evaluate(async el=>{
      const settle=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const bounds=()=>{const r=el.getBoundingClientRect();return{top:r.y+scrollY,height:r.height};};
      await document.fonts.ready;await settle();
      const before=bounds();
      scrollTo(0,before.top-innerHeight+75);
      await settle();await settle();
      return{before,after:bounds(),start:before.top>innerHeight};
    });
    expect(position.start).toBe(true);
    expect(Math.abs(position.after.top-position.before.top)).toBeLessThanOrEqual(1);
    expect(Math.abs(position.after.height-position.before.height)).toBeLessThanOrEqual(1);
    const name=await row.getAttribute('data-name');
    await row.locator(layout==='rows'?'.myrow-edit':'.wants-name').click();
    await expect(page.locator('#combined-editor-modal')).toBeVisible();
    await expect(page.locator('#combined-name')).toHaveValue(name);
  });
}
