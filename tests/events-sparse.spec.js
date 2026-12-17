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

for(const width of [320,390,768,1440])test('long events start at the title and keep Close in reach after scrolling at '+width,async({page})=>{
  await page.setViewportSize({width,height:width===320?568:800});
  await fixture(page);
  await page.clock.install({time:new Date('2026-10-25T12:00:00Z')});
  await page.evaluate(()=>{
    const windowTimes={start:'2026-10-25T06:00:00',end:'2026-10-25T21:00:00'};
    const spawns=Array.from({length:45},(_,i)=>({name:'Featured Pokémon '+(i+1)}));
    const events=[
      {...windowTimes,eventID:'long',eventType:'community-day',name:'Autumn Community Day',extraData:{communityday:{spawns}}},
      {...windowTimes,eventID:'more',eventType:'research-day',name:'Research Day',link:'https://example.org/event',
        bonuses:[{text:'Double XP'},{text:'Double Stardust'}],extraData:{communityday:{spawns}}}
    ];
    _eventData={events,raids:[],fetchedAt:Date.now()};
    _eventLoadState='ready';eventCalendarDate='2026-10-25';
  });
  await page.locator('#nav-events').click();
  const dialog=page.locator('#event-detail-modal');
  const title=dialog.locator('#event-detail-title');
  const close=dialog.getByRole('button',{name:'Close',exact:true});
  for(const id of ['long','more','long']){
    const opener=page.locator('.event-card[data-event-id="'+id+'"] .event-card-cue');
    await opener.focus();await page.keyboard.press('Enter');
    await expect(close).toBeFocused();
    await expect(title).toBeInViewport({ratio:1});
    await expect(dialog.locator('.event-detail-hours')).toBeInViewport({ratio:1});
    await expect(dialog.locator('.event-detail-section li')).toHaveCount(45);
    await expect(dialog.getByRole('link')).toHaveCount(id==='more'?1:0);
    if(id==='more')await expect(dialog.getByRole('link')).toHaveAttribute('href','https://example.org/event');
    await dialog.getByText('Featured Pokémon 45',{exact:true}).scrollIntoViewIfNeeded();
    await expect(dialog.getByText('Featured Pokémon 45',{exact:true})).toBeInViewport();
    await expect(close).toBeInViewport({ratio:1});
    if(id==='more')await page.keyboard.press('Escape');else await close.click();
    await expect(opener).toBeFocused();
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
});
