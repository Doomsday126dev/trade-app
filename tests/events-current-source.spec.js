const {test,expect}=require('@playwright/test');
const {fixture}=require('./helpers/usability-fixture.cjs');
const events=require('./fixtures/events-source/events-2026-10-25.json');
for(const locale of ['en','ja'])test(`current public event source snapshot shows useful bonuses (${locale})`,async({page})=>{
 await fixture(page);await page.clock.install({time:new Date('2026-10-25T12:00:00Z')});
 await page.evaluate(async({events,locale})=>{await changeInterfaceLocale(locale);_eventData={events,raids:[],fetchedAt:Date.now()};_eventLoadState='ready';eventCalendarDate='';switchTab('schedule');renderEventsOnly();},{events,locale});
 await page.locator('[data-event-action="all-schedule"]').first().click();
 const season=page.locator('.event-card[data-event-id="season-24-twilight-trails"]');
 await expect(season).toContainText('GO Pass Rank 1');await expect(season).toContainText('31+');
 await expect(page.locator('.event-card[data-event-id="pokemonspotlighthour2026-10-29"]')).toContainText('2× Evolution XP');
 await expect(page.locator('.event-card[data-event-id="palkia-in-5-star-raid-battles-october-2026"]')).toContainText('Palkia');
 await expect(page.locator('.event-card .event-unknown')).toHaveCount(0);
 const pawniard=page.locator('.event-card[data-event-id="november-communityday2026"]');
 await expect(pawniard).toContainText('3-hour Incense');await expect(pawniard).toContainText('excludes Daily Adventure Incense');
 await expect(pawniard).toContainText('excludes Golden Lure Modules');
 await expect(pawniard.locator('.event-time-basis')).toHaveText(locale==='ja'?'現地時間':'Local time');
 await expect(page.locator('.events-credits')).toContainText('ScrapedDuck');await expect(page.locator('.events-credits')).toContainText('LeekDuck');
 await expect(page.locator('[data-event-disclosure="sources"]')).toHaveCount(0);
 await season.locator('[data-event-action="details"]').first().click();await expect(page.locator('#event-detail-body')).toContainText('Rank 75');await expect(page.locator('#event-detail-body .event-bonus-source a')).toHaveAttribute('href','https://pokemongo.com/seasons/twilight-trails');if(locale==='ja')await expect(page.locator('#event-detail-body')).toContainText('情報元の詳細は英語です');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});
test('cold start source outage keeps dated bundled facts and a stale status',async({page})=>{
 await fixture(page);await page.clock.install({time:new Date('2026-10-25T12:00:00Z')});
 await page.evaluate(()=>{localStorage.removeItem('pogoEventCache_v1');_eventData=null;_eventLoadState='idle';eventLastAttemptAt=0;switchTab('schedule');});
 await expect(page.locator('.event-card[data-event-id="season-24-twilight-trails"]')).toContainText('GO Pass Rank 1');
 await expect(page.locator('.events-source')).toHaveClass(/is-stale/);
 await expect.poll(()=>page.evaluate(()=>_eventData?.sourceFallback)).toBe(true);
});

test('refresh fills the verified ongoing GBL rotation missing from a successful live feed',async({page})=>{
 const oldId='gbl-twilight-trails_master-league_mega-catch-cup-great-league-edition';
 const next={eventID:'december-gbl',name:'New GBL season',eventType:'go-battle-league',heading:'GO Battle League',start:'2026-12-01T21:00:00Z',end:'2026-12-08T21:00:00Z'};
 let rows=[next];
 await fixture(page);
 await page.route('https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/*.min.json',route=>route.fulfill({json:route.request().url().endsWith('/events.min.json')?rows:[]}));
 await page.clock.install({time:new Date('2026-11-30T02:03:00Z')});
 await page.evaluate(async()=>{
  await changeInterfaceLocale('en');
  localStorage.removeItem('pogoEventCache_v1');_eventData=null;_eventLoadState='idle';
  await fetchPogoEvents(true);
  switchTab('schedule');eventAllSchedule=false;eventCalendarDate='2026-11-29';renderEventsOnly();
 });
 await page.locator('[data-event-action="filter"][data-type="gbl"]').click();
 await expect(page.locator('.event-card[data-event-id="'+oldId+'"]')).toBeVisible();
 await expect(page.locator('.events-source')).not.toHaveClass(/is-stale/);
 rows.push({eventID:oldId,name:'Feed-restored rotation',eventType:'go-battle-league',heading:'GO Battle League',start:'2026-11-24T21:00:00Z',end:'2026-12-01T21:00:00Z'});
 await page.locator('.events-source [data-event-action="retry"]').click();
 await expect.poll(()=>page.evaluate(id=>_eventData.events.filter(x=>x.eventID===id).map(x=>x.name),oldId)).toEqual(['Feed-restored rotation']);
 await expect(page.locator('.event-card[data-event-id="'+oldId+'"]')).toHaveCount(1);
});
