const {test,expect}=require('@playwright/test');
const {installReviewFixture,showReviewSurface}=require('./helpers/ui-review-fixture.cjs');
test.use({serviceWorkers:'block'});

async function fixture(page,width=320){
  await page.setViewportSize({width,height:740});
  await installReviewFixture(page);
  await showReviewSurface(page,'my-list');
}
async function enterCompare(page){
  await page.locator('#nav-find').click();
  await page.locator('#prep-today').click();
  await expect(page.locator('#prep-today')).toBeFocused();
  await expect(page.locator('#find-trainer-title')).toHaveText('Compare trainers');
  await expect(page.locator('.compare-segments button').first()).toHaveAttribute('aria-pressed','true');
}

test('side by side keeps both end trainers reachable at 320px and the sticky column in place',async({page})=>{
  await fixture(page);
  await enterCompare(page);
  await expect(page.locator('.compare-count')).toContainText(/5\s*\/\s*6/);
  await page.locator('.compare-segments button').last().click();
  const nav=page.locator('.matrix-nav'),scroll=page.locator('.matrix-scroll');
  const back=nav.locator('button').first(),next=nav.locator('button').last();
  const first=scroll.locator('thead th').first(),last=scroll.locator('thead th').last();
  await expect(next).toBeEnabled();
  await expect(back).toBeDisabled();
  const original=await first.boundingBox();
  await expect(nav).toContainText('1–2 / 5');
  for(let i=2;i<=4;i++){
    await next.click();
    await expect(nav).toContainText(i+'–'+(i+1)+' / 5');
  }
  await expect(next).toBeDisabled();
  await expect(back).toBeEnabled();
  expect(Math.abs((await first.boundingBox()).x-original.x)).toBeLessThan(1);
  const end=await last.boundingBox(),box=await scroll.boundingBox();
  expect(end.x+end.width).toBeLessThanOrEqual(box.x+box.width+1);
  await back.focus();await page.keyboard.press('Enter');
  await expect(nav).toContainText('3–4 / 5');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('Quick Copy priority controls have an unbroken label and fit the narrow screen',async({page})=>{
  await fixture(page);
  await page.locator('#nav-find').click();
  await page.locator('#quick-launch').click();
  const chips=page.locator('.prep-panel .prep-chip');
  await expect(chips).toHaveCount(3);
  const boxes=await chips.evaluateAll(items=>items.map(e=>{
    const t=document.createRange();t.selectNodeContents(e);
    const b=e.getBoundingClientRect();
    return{left:b.x,right:b.right,height:b.height,lines:t.getClientRects().length};
  }));
  for(const box of boxes){
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(320);
    expect(box.lines).toBe(1);
  }
  await chips.nth(1).click();
  await expect(chips.nth(1)).toHaveAttribute('aria-pressed','false');
  await expect(chips.nth(1)).toBeFocused();
});

test('an interrupted lookup cannot put its progress back over a cleared query',async({page})=>{
  await fixture(page,390);
  await enterCompare(page);
  await page.locator('#trainer-mode-pokemon').click();
  const input=page.locator('#favorite-browse-input'),output=page.locator('#favorite-browse-results');
  await expect(input).toBeFocused();
  await page.evaluate(()=>{
    const original=ensureFavoriteShareSessionCache;
    ensureFavoriteShareSessionCache=()=>({...original(),hydrate:async (_items,{onProgress})=>{
      window.progress=()=>onProgress({completed:2,total:6});
      await new Promise(resolve=>window.releaseCache=()=>{ensureFavoriteShareSessionCache=original;resolve();});
    }});
  });
  await input.fill('Pikachu');await input.press('Enter');
  await expect(output).toHaveAttribute('aria-busy','true');
  await page.locator('#favorite-browse-clear').click();
  await page.evaluate(()=>window.progress());
  await expect(output.locator('.favorite-browse-progress')).toHaveCount(0);
  expect(await output.getAttribute('aria-busy')).toBeNull();
  await page.evaluate(()=>window.releaseCache());
  await input.fill('Snom');
  // A blur from Clear must not dismiss the next query's suggestions.
  await page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,160)));
  await expect(input).toHaveAttribute('aria-expanded','true');
  await input.press('Enter');
  await expect(output.locator('.favorite-browse-row')).toHaveCount(1);
  await expect(output).toContainText('Snom');
  await expect(output).not.toContainText('Pikachu');
  await input.fill('Pi');
  await expect(input).toHaveAttribute('aria-activedescendant',/option-0/);
  await input.fill('zzzzzzz');
  expect(await input.getAttribute('aria-activedescendant')).toBeNull();
});

test('List tools can open at tablet width after entering selection mode',async({page})=>{
  await fixture(page,768);
  await page.locator('#wants-select-toggle').click();
  await page.locator('#wants-list-tools summary').click();
  const panel=page.locator('.wants-list-menu');
  await expect(panel).toBeVisible();
  const box=await panel.boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x+box.width).toBeLessThanOrEqual(768);
  await panel.locator('[data-i18n="workflow.findInList"]').click();
  await expect(page.locator('#combined-filter')).toBeFocused();
});

test('a quiet day and a filtered day have different recovery actions that keep focus',async({page})=>{
  await fixture(page,360);
  await page.locator('#nav-events').click();
  const days=page.locator('.event-week-day'),empty=page.locator('#events-out .events-state');
  await expect(days).toHaveCount(7);
  await days.last().click();
  await expect(empty).toContainText('No events listed for this day.');
  await expect(empty.locator('button')).toHaveAttribute('data-event-action','all-schedule');
  await days.first().click();
  await page.locator('.event-filter[data-type="research"]').click();
  await expect(empty).toContainText('No events match this filter.');
  await empty.locator('button').press('Enter');
  const all=page.locator('.event-filter[data-type="all"]');
  await expect(all).toBeFocused();
  await expect(all).toHaveAttribute('aria-pressed','true');
  await expect(days.first()).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.event-agenda-card').first()).toBeVisible();
  for(const link of await page.locator('.events-credits a').all())expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44);
});

for(const [lang,medium,day,lastUpdate] of [
  ['de','Mittel','Gewählter Tag','Zuletzt aktualisiert'],
  ['es','Media','Día elegido','Última actualización'],
  ['ja','中','選択した日','最終更新'],
])test('narrow '+lang+' settings, comparison, calendar and import review use the chosen language',async({page})=>{
  await page.setViewportSize({width:320,height:640});
  await installReviewFixture(page);
  await page.locator('#nav-more').click();
  await page.locator('#tab-more [onclick*="\'language\'"]').click();
  await page.locator('#settings-language').selectOption(lang);
  await expect(page.locator('html')).toHaveAttribute('lang',lang);
  await page.locator('.settings-modal-close').click();
  await page.locator('#nav-find').click();
  const lines=selector=>page.locator(selector).evaluate(el=>{
    const range=document.createRange();
    range.selectNodeContents(el.firstChild);
    return new Set([...range.getClientRects()].map(r=>Math.round(r.top))).size;
  });
  expect(await lines('#nav-find .tab-label')).toBe(1);
  await page.locator('#prep-today').click();
  await expect(page.locator('.compare-count')).toHaveAccessibleName(/5\s*\/\s*.*6/);
  await expect(page.locator('.compare-numbers')).toHaveText('5/6');
  expect(await lines('.compare-today')).toBe(1);
  await page.locator('#trainer-mode-favorites').click();
  await expect(page.locator('.favorite-publication').first()).toContainText(lastUpdate);
  await page.locator('#nav-events').click();
  await expect(page.locator('[data-event-action=day-view]')).toHaveText(day);
  await page.locator('#nav-mylist').click();
  await page.locator('#wants-list-tools summary').click();
  await page.locator('[data-i18n="myList.importAction"]').click();
  await page.locator('#import-str-input').fill('25,133,143,9999');
  await page.locator('#import-step1 .bpri').click();
  await expect(page.locator('#import-summary')).toContainText(medium);
  const confirm=page.locator('#import-confirm-btn');
  await expect(confirm).toBeInViewport({ratio:1});
  await expect(confirm).toBeDisabled();
  await page.locator('#import-preview-list .import-preview-row:not(.skip)').first().click();
  await expect(page.locator('#import-summary')).toContainText(medium);
  await expect(confirm).toBeEnabled();
  await expect(confirm).toBeInViewport({ratio:1});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('week, month and keyboard share Monday boundaries and usable day targets',async({page})=>{
  await fixture(page,320);
  await page.locator('#nav-events').click();
  for(const width of [320,340,360,390,430,768,851,930,1080,1440]){
    await page.setViewportSize({width,height:844});
    const week=page.locator('.event-week-day');
    await expect(week.first()).toHaveAttribute('data-date','2026-09-07');
    if(width===320)await page.locator('[data-event-disclosure="mobile-calendar"]>summary').click();
    const calendar=page.locator('.event-calendar:visible');
    await expect(calendar).toBeVisible();
    const agenda=calendar.locator('.event-selected-day-row:visible').first();
    if(width===320)await expect(agenda).toBeVisible();
    const small=await calendar.locator('h4:visible,.event-selected-day-row:visible :is(strong,span),summary:visible,.event-calendar-clear:visible').evaluateAll(nodes=>
      nodes.filter(el=>parseFloat(getComputedStyle(el).fontSize)<12||(el.matches('button,summary')&&el.getBoundingClientRect().height<44))
        .map(el=>el.outerHTML.slice(0,100)));
    expect(small,width+'px calendar').toEqual([]);
    await expect(calendar.getByRole('row')).toHaveCount(7);
    await expect(calendar.getByRole('columnheader')).toHaveText(['Mon','Tue','Wed','Thu','Fri','Sat','Sun']);
    const days=calendar.getByRole('gridcell');
    await expect(days).toHaveCount(42);
    await expect(days.first()).toHaveAttribute('data-date','2026-08-31');
    for(const list of [days,week]){
      const invalid=await list.evaluateAll(rows=>rows.flatMap(d=>{
        const r=d.getBoundingClientRect();
        return r.width<43.99||r.height<44||r.left<0||r.right>innerWidth||d.scrollWidth>d.clientWidth+1?
          [[d.dataset.date,r.x,r.width,r.height,d.scrollWidth,d.clientWidth]]:[];
      }));
      expect(invalid,width+'px').toEqual([]);
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
    if(width===320||width===1440){
      const toggle=calendar.locator('[data-date="2026-09-10"]');
      await toggle.focus();await page.keyboard.press('Home');
      const selected=calendar.locator('[aria-selected="true"]');
      await expect(selected).toHaveAttribute('data-date','2026-09-07');await expect(selected).toBeFocused();
      await page.keyboard.press('End');
      await expect(selected).toHaveAttribute('data-date','2026-09-13');await expect(selected).toBeFocused();
      await expect(week.last()).toHaveAttribute('aria-pressed','true');
      await week.last().press('Home');
      await expect(week.first()).toHaveAttribute('aria-pressed','true');await expect(week.first()).toBeFocused();
    }
  }
});

test('Rows wrap the trait group before splitting a short Pokémon name on a phone',async({page})=>{
  await fixture(page,390);
  await page.locator('#trade-scope').selectOption('SPARKLE');
  await page.locator('#wants-layout').click();
  const row=page.locator('#combined-list .wants-row[data-name="Pikachu"]').filter({hasText:'♀'}).first();
  await expect(row).toBeVisible();
  for(const width of [390,385,400,430,320,360,768,1440]){
    await page.setViewportSize({width,height:760});
    const fit=await row.evaluate(el=>{
      const name=el.querySelector('.wants-name'),badges=el.querySelector('.myrow-active-traits'),box=name.getBoundingClientRect(),traits=badges.getBoundingClientRect();
      const range=document.createRange();range.selectNodeContents(name.firstChild);
      return {nameLines:range.getClientRects().length,showAll:badges.scrollWidth<=badges.clientWidth+1,
        separate:box.right<=traits.left+1||box.bottom<=traits.top+1,
        inside:el.scrollWidth<=el.clientWidth+1&&traits.right<=el.querySelector('.mctrl').getBoundingClientRect().left+1};
    });
    expect(fit,width+'px').toEqual({nameLines:1,showAll:true,separate:true,inside:true});
  }
});

test('Events and its siblings keep visible translated names at the phone and tablet navigation boundaries',async({page})=>{
  await fixture(page,701);
  const nav=page.locator('#app > .tabs');
  for(const [width,locale] of [[701,'es'],[732,'de'],[767,'ja'],[768,'en'],[700,'es'],[320,'es']]){
    await page.setViewportSize({width,height:680});
    await page.evaluate(l=>changeInterfaceLocale(l),locale);
    const labels=await nav.locator('button:visible .tab-label').evaluateAll(nodes=>nodes.map(node=>{
      const r=node.getBoundingClientRect(),styles=getComputedStyle(node),box=node.parentElement.getBoundingClientRect();
      return {name:node.textContent.trim(),readable:r.width>16&&r.height>=12&&styles.clip==='auto'&&Number.parseFloat(styles.fontSize)>=12,
        contained:r.left>=box.left-1&&r.right<=box.right+1&&r.bottom<=box.bottom+1&&r.top>=box.top-1};
    }));
    expect(labels.map(l=>l.name)).toEqual(await page.evaluate(()=>['nav.myList','trainer.modeTrainers','nav.events','product.more'].map(k=>i18nCore.t(k))));
    expect(labels.filter(l=>!l.contained||!l.readable),width+'px').toEqual([]);
    expect(await nav.evaluate(n=>n.scrollWidth<=n.clientWidth)).toBe(true);
    await nav.locator('#nav-events').click();await expect(page.locator('#tab-schedule')).toBeVisible();
    await nav.locator('#nav-mylist').click();await expect(page.locator('#tab-mylist')).toBeVisible();
  }
});
