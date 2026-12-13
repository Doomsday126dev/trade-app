const {test,expect}=require('@playwright/test');
const {fixture}=require('./helpers/usability-fixture.cjs');
test('sparse event has one gap notice, date basis, ticket caveat and safe source',async({page},info)=>{
  await fixture(page);await page.setViewportSize({width:390,height:844});
  await page.clock.install({time:new Date('2026-10-25T12:00:00Z')});
  await page.evaluate(()=>{
    _eventData={events:[{eventID:'synthetic-clock',name:'Community Day',eventType:'community-day',start:'2026-10-25T14:00:00',end:'2026-10-25T17:00:00',link:'https://example.org/event'}],raids:[],fetchedAt:Date.now()};
    _eventLoadState='ready';eventCalendarDate='2026-10-25';switchTab('schedule');renderEventsOnly();
  });
  const open=page.locator('.event-card [data-event-action=details]').first();
  await open.click();const body=page.locator('#event-detail-body');
  await expect(body.locator('.event-unknown')).toHaveCount(1);
  await expect(body.locator('.event-time-basis')).toBeVisible();
  await expect(body).toContainText(await page.evaluate(()=>i18nCore.t('events.ticketUnknown')));
  await expect(body.locator('a.btn-primary')).toHaveAttribute('href','https://example.org/event');
  if(process.env.APRI_REVIEW)await page.screenshot({path:process.env.APRI_REVIEW+'/event-'+info.project.name+'.png'});
  await page.keyboard.press('Escape');await expect(open).toBeFocused();
});
