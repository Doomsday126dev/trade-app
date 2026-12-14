const {test,expect}=require('@playwright/test');const {fixture}=require('./helpers/usability-fixture.cjs');
const events=[{eventID:'season-plan',name:'Season coverage',start:'2026-10-01T10:00:00',end:'2026-12-01T10:00:00'},{eventID:'hour-plan',name:'One-hour event',start:'2026-10-31T18:00:00',end:'2026-10-31T19:00:00'},{eventID:'night-plan',name:'Overnight event',start:'2026-10-31T23:00:00',end:'2026-11-01T01:00:00'},{eventID:'start-plan',name:'New event begins',start:'2026-11-01T10:00:00',end:'2026-11-05T10:00:00'},{eventID:'end-plan',name:'Old event ends',start:'2026-10-20T10:00:00',end:'2026-11-01T10:00:00'}];
test('planner shows timed counts, separate boundaries and ongoing coverage with mobile keyboard focus',async({page})=>{
 await fixture(page);await page.setViewportSize({width:390,height:844});await page.clock.install({time:new Date('2026-10-31T12:00:00Z')});await page.evaluate(events=>{_eventData={events,raids:[],fetchedAt:Date.now()};_eventLoadState='ready';eventCalendarDate='';eventCalendarAnchor=new Date(2026,9,1);switchTab('schedule');renderEventsOnly();},events);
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
   _eventLoadState='ready';eventCalendarDate='';eventCalendarAnchor=new Date(2026,9,1);switchTab('schedule');renderEventsOnly();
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
