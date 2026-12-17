const {test,expect}=require('@playwright/test');
const {fixture}=require('./helpers/usability-fixture.cjs');
const events=require('./fixtures/events-source/events-2026-10-25.json');
for(const width of [390,1440])for(const locale of ['en','ja'])test(`GO Pass ranks share benefit rows at ${width}px (${locale})`,async({page})=>{
 await page.setViewportSize({width,height:900});
 // The app initializes the calendar month during boot.
 await page.clock.install({time:new Date('2026-10-25T12:00:00Z')});
 await fixture(page);
 await page.evaluate(async({events,locale})=>{await changeInterfaceLocale(locale);_eventData={events,raids:[],fetchedAt:Date.now()};_eventLoadState='ready';switchTab('schedule');renderEventsOnly();},{events,locale});
 const card=page.locator('.event-card[data-event-id="season-24-twilight-trails"]');
 await expect(card.locator('.event-benefit-list>li')).toHaveCount(3);
 for(const rank of ['1','25','50']){
  const row=card.locator('.event-benefit-list>li').filter({has:page.locator('.event-benefit-scope',{hasText:new RegExp(`Rank ${rank}:$`)})});
  await expect(row).toHaveCount(1);await expect(row.locator('.event-benefit-text')).not.toBeEmpty();
  expect(await row.evaluate(el=>{const a=el.querySelector('.event-benefit-scope').getClientRects()[0],b=el.querySelector('.event-benefit-text').getClientRects()[0];return Math.abs(a.top-b.top)})).toBeLessThan(3);
 }
 await card.locator('[data-event-action="details"]').first().click();const detail=page.locator('#event-detail-body');await expect(detail).toContainText('Rank 75');await expect(detail.locator('.event-benefit-list>li')).toHaveCount(4);await expect(detail).toContainText('not unconditional');await page.keyboard.press('Escape');
 const october=page.locator('.event-card[data-event-id="go-pass-october-2026"]');await october.locator('[data-event-action="details"]').first().click();await expect(detail).toContainText('Deluxe');await expect(detail).toContainText('Trainers level 31');
 await expect(detail.locator('p.event-benefit-scope')).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});

test('multi-day start and end times stay separate and verified limits remain legible at 320',async({page})=>{
  await page.setViewportSize({width:320,height:680});
  await page.clock.setFixedTime(new Date('2026-10-25T12:00:00Z'));
  await fixture(page);
  await page.evaluate(events=>{
    _eventData={events,raids:[],fetchedAt:Date.now()};_eventLoadState='ready';
    eventCalendarDate='2026-10-25';
  },events);
  await page.locator('#nav-events').click();
  const card=page.locator('.event-card[data-event-id=season-24-twilight-trails]');
  const more=card.locator('.event-benefits > button');
  const time=page.locator('#event-detail-body .event-detail-hours'),terms=page.locator('#event-detail-body [role=note]');
  // Navigation queues the first agenda render. Changing locale earlier can
  // render a temporary button that the navigation frame then replaces.
  await expect(more).toBeVisible();
  for(const locale of ['en','es','de','ja']){
    await page.evaluate(lang=>changeInterfaceLocale(lang),locale);
    await expect(page.locator('html')).toHaveAttribute('lang',locale);
    await expect(more).toBeVisible();
    expect((await more.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await more.click();
    const times=await page.evaluate(locale=>{
      const event=_eventData.events.find(entry=>entry.eventID==='season-24-twilight-trails');
      const t=eventPresentationDomain.eventTiming(event,{locale});
      return [t.startTimeLabel,t.endTimeLabel];
    },locale);
    await expect(time).toBeInViewport({ratio:1});
    await expect(time.locator('span')).toHaveCount(2);
    const labels=await time.locator('small').allInnerTexts();
    expect(labels).toHaveLength(2);
    expect(labels[0]).not.toBe(labels[1]);
    for(const [i,expected] of times.entries()){
      const boundary=time.locator('span').nth(i);
      expect(expected).toBeTruthy();
      await expect(boundary).toContainText(expected);
      expect(await boundary.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
    }
    await expect(terms).toContainText('not unconditional');
    expect(await terms.evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(13);
    expect(await time.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
    await page.keyboard.press('Escape');await expect(more).toBeFocused();
  }
});
