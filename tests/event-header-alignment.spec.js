const{test,expect}=require('@playwright/test');const{fixture}=require('./helpers/usability-fixture.cjs');const events=require('./fixtures/events-source/events-2026-10-25.json');require('node:fs').mkdirSync('/tmp/trade-event-header-review',{recursive:true});
for(const width of [390,820,1440])for(const theme of ['light','dark'])test(`daily headers align and remain usable at ${width}px in ${theme}`,async({page},info)=>{
 await page.setViewportSize({width,height:900});await fixture(page);await page.clock.install({time:new Date('2026-10-25T12:00:00Z')});await page.evaluate(({events,theme})=>{applyTheme(theme);_eventData={events,raids:[],fetchedAt:Date.now()};_eventLoadState='ready';eventAllSchedule=false;eventCalendarDate='2026-10-25';switchTab('schedule');renderEventsOnly();},{events,theme});
 const sparse=page.locator('.event-agenda-card').first();
 await expect(sparse.locator('button')).toHaveCount(1);
 await expect(sparse.locator('.event-card-cue')).toBeVisible();
 // An expandable timed card needs actual inline content, just like the ongoing season.
 await page.evaluate(()=>{
  _eventData.events.unshift({
   eventID:'timed-with-bonus',name:'Timed bonus',eventType:'community-day',
   start:'2026-10-25T10:00:00',end:'2026-10-25T18:00:00',
   extraData:{communityday:{bonuses:[{text:'Double experience'}]}}
  });
  renderEventsOnly();
 });
 const timed=page.locator('.event-agenda-card[data-event-id="timed-with-bonus"]');
 const ongoing=page.locator('.event-agenda-card[data-event-id="season-24-twilight-trails"]');
 await expect(timed.locator('.event-benefit-list')).toContainText('Double experience');
 await expect(ongoing).toBeVisible();
 for(const card of [timed,ongoing]){
  const button=card.locator('.event-collapse-toggle'),metrics=await card.evaluate(el=>{const btn=el.querySelector('.event-collapse-toggle'),title=btn.querySelector('span'),icon=btn.querySelector('svg'),hours=el.querySelector('.event-agenda-hours');const textRect=node=>{const r=document.createRange();r.selectNodeContents(node);return r.getClientRects()[0];};const t=textRect(title),h=textRect(hours),i=icon.getBoundingClientRect(),b=btn.getBoundingClientRect(),detail=el.querySelector('.event-card-cue').getBoundingClientRect();return{titleTop:t.top,hoursTop:h.top,titleRight:title.getBoundingClientRect().right,iconLeft:i.left,iconRight:i.right,buttonHeight:b.height,detailLeft:detail.left};});expect(metrics.buttonHeight).toBeGreaterThanOrEqual(44);expect(metrics.iconRight).toBeLessThanOrEqual(metrics.detailLeft);expect(metrics.iconLeft-metrics.titleRight).toBeGreaterThanOrEqual(7);expect(metrics.iconLeft-metrics.titleRight).toBeLessThanOrEqual(9);if(width>=601)expect(Math.abs(metrics.titleTop-metrics.hoursTop)).toBeLessThan(4);
  await button.click();await expect(button).toHaveAttribute('aria-expanded','false');await expect(card.locator('.event-collapsible-body')).toBeHidden();await expect(card.locator('.event-agenda-hours')).toBeVisible();
 }
 await page.screenshot({path:`/tmp/trade-event-header-review/${info.project.name}-${width}-${theme}-collapsed.png`,animations:'disabled'});await timed.locator('.event-collapse-toggle').focus();await page.keyboard.press('Enter');await expect(timed.locator('.event-collapse-toggle')).toHaveAttribute('aria-expanded','true');await page.screenshot({path:`/tmp/trade-event-header-review/${info.project.name}-${width}-${theme}-expanded.png`,animations:'disabled'});expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});
for(const width of [390,1440])test(`long event title wraps without overlap at ${width}`,async({page},info)=>{
 await page.setViewportSize({width,height:900});await fixture(page);await page.clock.install({time:new Date('2026-10-25T12:00:00Z')});const events=[{eventID:'long-title-check',name:'A very long event title with multiple words and uncommon form descriptions for several featured Pokémon',eventType:'raid-battles',heading:'Raids',start:'2026-10-25T10:00:00',end:'2026-10-25T18:00:00',extraData:{raidbattles:{bosses:[{name:'Mewtwo'},{name:'Giratina (Origin)'}]}}}];await page.evaluate(events=>{_eventData={events,raids:[],fetchedAt:Date.now()};_eventLoadState='ready';eventCalendarDate='2026-10-25';eventAllSchedule=false;switchTab('schedule');renderEventsOnly();},events);const card=page.locator('.event-card[data-event-id="long-title-check"]'),button=card.locator('.event-collapse-toggle');await expect(button).toContainText('uncommon form descriptions');const m=await card.evaluate(el=>{const b=el.querySelector('.event-collapse-toggle').getBoundingClientRect(),svg=el.querySelector('.event-collapse-chevron').getBoundingClientRect(),d=el.querySelector('.event-card-cue').getBoundingClientRect();return{left:b.left,right:b.right,iconRight:svg.right,detailLeft:d.left};});expect(m.right).toBeLessThanOrEqual(m.detailLeft);expect(m.iconRight).toBeLessThanOrEqual(m.detailLeft);await button.click();await expect(card.locator('.event-collapsed-highlights')).toContainText('Giratina (Origin)');await expect(button).toHaveAttribute('aria-expanded','false');await page.screenshot({path:`/tmp/trade-event-header-review/${info.project.name}-${width}-long-title.png`,animations:'disabled'});expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});
