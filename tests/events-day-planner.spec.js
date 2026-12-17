const {test,expect}=require('@playwright/test');const {fixture}=require('./helpers/usability-fixture.cjs');
const events=[{eventID:'season-plan',name:'Season coverage',start:'2026-10-01T10:00:00',end:'2026-12-01T10:00:00'},{eventID:'hour-plan',name:'One-hour event',start:'2026-10-31T18:00:00',end:'2026-10-31T19:00:00'},{eventID:'night-plan',name:'Overnight event',start:'2026-10-31T23:00:00',end:'2026-11-01T01:00:00'},{eventID:'start-plan',name:'New event begins',start:'2026-11-01T10:00:00',end:'2026-11-05T10:00:00'},{eventID:'end-plan',name:'Old event ends',start:'2026-10-20T10:00:00',end:'2026-11-01T10:00:00'}];
test('planner shows timed counts, separate boundaries and ongoing coverage with mobile keyboard focus',async({page})=>{
 await fixture(page);await page.setViewportSize({width:390,height:844});await page.clock.install({time:new Date('2026-10-31T12:00:00Z')});await page.evaluate(events=>{_eventData={events,raids:[],fetchedAt:Date.now()};_eventLoadState='ready';eventCalendarDate='';switchTab('schedule');renderEventsOnly();},events);
 await page.locator('[data-event-disclosure="mobile-calendar"]>summary').click();const cal=page.locator('.event-calendar-mobile');await expect(cal.locator('.event-calendar-day[data-date="2026-10-30"] .event-calendar-count')).toHaveCount(0);const last=cal.locator('.event-calendar-day[data-date="2026-10-31"]');await expect(last.locator('.event-calendar-count')).toHaveText('2');await expect(cal.locator('[data-agenda-kind="timed"]')).toContainText('One-hour event');await expect(cal.locator('.event-day-ongoing')).not.toHaveAttribute('open','');
 await last.focus();await page.keyboard.press('ArrowRight');const next=cal.locator('.event-calendar-day[data-date="2026-11-01"]');await expect(next).toBeFocused();await expect(next).toHaveAttribute('aria-selected','true');await expect(cal.locator('[data-agenda-kind="starting"]')).toContainText('New event begins');await expect(cal.locator('[data-agenda-kind="ending"]')).toContainText('Old event ends');await expect(cal.locator('.event-day-ongoing')).toContainText('Season coverage');
 const opener=cal.locator('[data-agenda-kind="starting"] [data-event-action="details"]');await opener.click();await expect(page.locator('#event-detail-modal')).toBeVisible();await page.keyboard.press('Escape');await expect(opener).toBeFocused();await page.clock.fastForward(60001);await expect(page.locator('[data-event-disclosure="mobile-calendar"]')).toHaveAttribute('open','');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});

test('event highlights use my current wants and disappear after removal',async({page})=>{
 await fixture(page);
 await page.setViewportSize({width:390,height:844});
 await page.clock.install({time:new Date('2026-10-31T12:00:00Z')});
 await page.evaluate(()=>{
   _eventData={events:[{eventID:'max-eevee',eventType:'max-mondays',name:'Dynamax Eevee during Max Monday',start:'2026-10-31T18:00:00',end:'2026-10-31T19:00:00'}],raids:[],fetchedAt:Date.now()};
   _eventLoadState='ready';eventCalendarDate='';switchTab('schedule');renderEventsOnly();
 });
 const card=page.locator('.event-agenda-card').first();
 await expect(card.locator('button')).toHaveCount(1);
 await expect(card.locator('.event-card-cue-label')).toHaveText('Details');
 await expect(card.locator('.event-card-cue use')).toHaveAttribute('href','#ui-icon-info');
 await card.locator('.event-card-cue').click();
 await expect(page.locator('#event-detail-modal')).toBeVisible();
 await page.keyboard.press('Escape');
 await expect(card.locator('.event-card-cue')).toBeFocused();
 await expect(page.locator('.event-wanted').first()).toHaveText('On my list · Eevee');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.evaluate(()=>{delete allData.wishlist[cur].Eevee;renderEventsOnly();});
 await expect(page.locator('.event-wanted')).toHaveCount(0);
});

test('Events puts the agenda first and keeps tablet highlights in their own column after rotation',async({page})=>{
  await fixture(page);
  await page.setViewportSize({width:768,height:1024});
  await page.clock.install({time:new Date('2026-10-31T12:00:00Z')});
  await page.evaluate(events=>{
    _eventData={events,raids:[],fetchedAt:Date.now()};
    _eventLoadState='ready';
    eventCalendarDate='';
  },[...events,{eventID:'full-hours',name:'Day and evening',start:'2026-10-31T10:00:00',end:'2026-10-31T22:00:00'}]);
  await page.locator('#nav-events').click();
  await expect(page.locator('.event-agenda-card').first()).toBeVisible();
  await expect(page.locator('.events-context-rail')).toBeVisible();
  const hours=page.locator('article[data-event-id="full-hours"] .event-clock');
  await expect(hours).toBeVisible();
  await page.evaluate(()=>document.fonts.ready);
  for(const width of [768,1024,850,851,912,940,941,1080,1081,1440,601,767,600,320,768]){
    await page.setViewportSize({width,height:width<900?1024:768});
    const {main,rail,layout,overflow}=await page.locator('.events-layout').evaluate(root=>{
      const bounds=node=>node.getBoundingClientRect().toJSON();
      return {main:bounds(root.querySelector('.events-timeline')),
        rail:bounds(root.querySelector('.events-context-rail')),layout:bounds(root),
        overflow:document.documentElement.scrollWidth-innerWidth};
    });
    const at='Events at '+width+'px';
    const lines=await hours.evaluate(clock=>{
      const range=new Range();
      range.selectNodeContents(clock);
      return new Set(Array.from(range.getClientRects(),r=>Math.round(r.top))).size;
    });
    expect.soft(lines,at+' keeps the time range on one line').toBe(1);
    if(width===851){
      const card=page.locator('article[data-event-id="full-hours"]');
      const content=await card.locator('.event-card-main').boundingBox();
      const details=card.locator('.event-card-cue');
      const button=await details.boundingBox();
      expect.soft(content.width,at+' gives long names room').toBeGreaterThan(main.width*.8);
      expect.soft(content.y,at+' avoids the Details button').toBeGreaterThanOrEqual(button.y+button.height-1);
      await details.click();
      await expect(page.locator('#event-detail-modal')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(details).toBeFocused();
    }
    expect.soft(overflow,at).toBeLessThanOrEqual(0);
    expect.soft(Math.abs(main.top-layout.top),at+' starts with the agenda').toBeLessThanOrEqual(1);
    if(width<=850){
      expect.soft(rail.top,at+' stacks highlights below the agenda').toBeGreaterThanOrEqual(main.bottom);
    }else{
      expect.soft(Math.abs(rail.top-main.top),at+' aligns both columns').toBeLessThanOrEqual(1);
      expect.soft(rail.left,at+' separates the two columns').toBeGreaterThan(main.right);
      expect.soft(Math.abs(rail.right-layout.right),at+' uses the available width').toBeLessThanOrEqual(1);
    }
  }
});
