const {test,expect}=require('@playwright/test');
const {fixture}=require('./helpers/usability-fixture.cjs');
const events=require('./fixtures/events-source/events-2026-10-25.json');

async function start(page,width,locale='en'){
  await page.setViewportSize({width,height:width===320?568:844});
  await fixture(page);
  await page.clock.setFixedTime(new Date('2026-10-25T12:00:00Z'));
  await page.evaluate(async({events,locale})=>{
    await changeInterfaceLocale(locale);
    _eventData={events,raids:[],fetchedAt:Date.now()};
    _eventLoadState='ready';
    eventCalendarDate='2026-10-25';
    eventAllSchedule=false;
  },{events,locale});
  await page.locator('#nav-events').click();
  await expect(page.locator('.event-filter[data-type=all]')).toHaveAttribute('aria-pressed','true');
}
const visible=page=>page.locator('.event-filter-row').evaluate(el=>{
  const bounds=el.getBoundingClientRect();
  return [...el.children].filter(button=>{
    const b=button.getBoundingClientRect();
    return b.left>=bounds.left-1&&b.right<=bounds.right+1&&b.width>=44&&b.height>=44;
  }).map(b=>b.dataset.type);
});
async function focusedLabel(page){
  await expect.poll(async()=>{
    const current=await page.evaluate(()=>document.activeElement?.dataset?.type||'');
    return !!current&&(await visible(page)).includes(current);
  }).toBe(true);
}

for(const [width,locale] of [[320,'en'],[360,'ja'],[390,'es'],[430,'de']]){
  test('Events pages both ways without hiding a focused category or changing the day '+width+' '+locale,async({page})=>{
    await start(page,width,locale);
    const before=page.locator('.event-filter-before'),next=page.locator('.event-filter-more');
    const general=page.locator('.event-filter[data-type=general]'),all=page.locator('.event-filter[data-type=all]');
    const selected=page.locator('.event-week-day[aria-pressed=true]');
    await expect(before).toBeHidden();
    await expect(next).toBeVisible();
    const types=await page.locator('.event-filter').evaluateAll(nodes=>nodes.map(n=>n.dataset.type));
    const extent=()=>page.locator('.event-filter-row').evaluate(el=>el.scrollWidth-el.clientWidth);
    // Changing arrow widths mid-scroll stranded the last label in WebKit.
    const scrollRange=await extent();
    expect(scrollRange).toBeGreaterThan(0);
    const pageToEdge=async(arrow,expected)=>{
      const seen=new Set(await visible(page));
      for(let i=0;i<types.length&&await arrow.isVisible();i++){
        await arrow.click();
        await focusedLabel(page);
        expect(await extent()).toBe(scrollRange);
        await expect(expected).toHaveAttribute('aria-pressed','true');
        (await visible(page)).forEach(type=>seen.add(type));
      }
      await expect(arrow).toBeHidden();
      expect([...seen].sort()).toEqual([...types].sort());
    };
    await pageToEdge(next,all);
    await expect(before).toBeVisible();
    await general.click();
    await expect(general).toHaveAttribute('aria-pressed','true');
    await page.evaluate(()=>renderEventsOnly());
    await expect.poll(()=>visible(page)).toContain('general');
    await pageToEdge(before,general);
    await all.click();
    await expect(all).toHaveAttribute('aria-pressed','true');
    await expect(selected).toHaveAttribute('data-date','2026-10-25');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
}

test('keyboard filtering reveals the new choice after render, including the far ends and a resize',async({page})=>{
  await start(page,320);
  const active=page.locator('.event-filter[aria-pressed=true]');
  await active.focus();
  for(const [key,type] of [['End','general'],['ArrowLeft','research'],['ArrowLeft','gbl'],['ArrowLeft','max'],
    ['ArrowLeft','raids'],['ArrowLeft','spotlight'],['Home','all'],['ArrowLeft','general'],['ArrowRight','all']]){
    await page.keyboard.press(key);
    await expect(active).toHaveAttribute('data-type',type);
    await expect(active).toBeFocused();
    await focusedLabel(page);
  }
  await page.keyboard.press('End');
  await page.setViewportSize({width:1440,height:900});
  await expect(page.locator('.event-filter-more,.event-filter-before').filter({visible:true})).toHaveCount(0);
  await expect(active).toHaveAttribute('data-type','general');
  await page.setViewportSize({width:390,height:844});
  await focusedLabel(page);
  await expect(active).toHaveAttribute('data-type','general');
  await expect(page.locator('.event-filter-before')).toBeVisible();
});
