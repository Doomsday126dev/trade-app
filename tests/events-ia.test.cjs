const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');

const root=join(__dirname,'..');
const html=require('../scripts/lib/frontend-source.cjs').readFrontendSource(root);
const domainSource=readFileSync(join(root,'js/domain/eventPresentation.js'),'utf8');

function loadDomain(){
  const window={PogoDomain:{},Intl,Date,URL};
  vm.runInNewContext(domainSource,{window,Intl,Date,URL});
  return window.PogoDomain.eventPresentation;
}

test('Now Soon Later keeps the established deterministic three-day boundary',()=>{
  const events=loadDomain(),now=Date.parse('2026-08-09T12:00:00Z');
  assert.equal(events.eventGroup({start:'2026-08-09T11:00:00Z',end:'2026-08-09T13:00:00Z'},now),'now');
  assert.equal(events.eventGroup({start:'2026-08-12T12:00:00Z',end:'2026-08-12T13:00:00Z'},now),'soon');
  assert.equal(events.eventGroup({start:'2026-08-12T12:00:01Z',end:'2026-08-12T13:00:00Z'},now),'later');
  assert.equal(events.eventGroup({start:'2026-08-08T11:00:00Z',end:'2026-08-08T13:00:00Z'},now),'expired');
});

test('event timing separates scannable dates, times, relative state, and multi-day windows',()=>{
  const events=loadDomain(),now=Date.parse('2026-08-09T12:00:00Z');
  const active=events.eventTiming({start:'2026-08-09T11:00:00Z',end:'2026-08-09T13:10:00Z'},{now,locale:'en-US',timeZone:'UTC'});
  assert.equal(active.relative.kind,'ends');assert.equal(active.relative.unit,'minute');assert.equal(active.relative.value,70);
  assert.match(active.dateLabel,/2026/);assert.ok(active.timeLabel);assert.equal(active.dayOffset,0);
  const tomorrow=events.eventTiming({start:'2026-08-10T15:00:00Z',end:'2026-08-10T18:00:00Z'},{now,locale:'de-DE',timeZone:'UTC'});
  assert.equal(tomorrow.relative.kind,'starts');assert.equal(tomorrow.dayOffset,1);
  const multi=events.eventTiming({start:'2026-08-10T22:00:00Z',end:'2026-08-12T02:00:00Z'},{now,locale:'ja-JP',timeZone:'UTC'});
  assert.equal(multi.multiDay,true);assert.ok(multi.dateLabel);assert.ok(multi.timeLabel);
  const allDay=events.eventTiming({start:'2026-08-11',end:'2026-08-11',allDay:true},{now,locale:'es-ES',timeZone:'UTC'});
  assert.equal(allDay.timeLabel,'');assert.match(allDay.dateLabel,/2026/);
  const crossYear=events.eventTiming({start:'2026-12-31',end:'2027-01-02',allDay:true},{now,locale:'en-US',timeZone:'UTC'});
  assert.equal(crossYear.multiDay,true);assert.match(crossYear.dateLabel,/2026/);assert.match(crossYear.dateLabel,/2027/);
});

test('relative precision is low cost and appropriate to the remaining interval',()=>{
  const events=loadDomain();
  assert.deepEqual({...events.relativeDuration(48*60000)},{value:48,unit:'minute'});
  assert.deepEqual({...events.relativeDuration(3*3600000)},{value:3,unit:'hour'});
  assert.deepEqual({...events.relativeDuration(4*86400000)},{value:4,unit:'day'});
  assert.doesNotMatch(html,/setInterval\([^)]*event|requestAnimationFrame\([^)]*event/i);
});

test('a live countdown rounds once to the next minute, keeping whole-hour labels stable',()=>{
  const events=loadDomain(),minute=60000;
  const split=value=>({...events.relativeDuration(value)});
  assert.deepEqual(split(90*minute),{value:1,unit:'hour',minutes:30});
  assert.deepEqual(split(135*minute),{value:2,unit:'hour',minutes:15});
  assert.deepEqual(split(135*minute-1),{value:2,unit:'hour',minutes:15});
  assert.deepEqual(split(120*minute+1),{value:2,unit:'hour',minutes:1});
  assert.deepEqual(split(120*minute-1),{value:2,unit:'hour'});
  assert.deepEqual(split(36*60*minute),{value:2,unit:'day'});
});

test('timeline keeps one chronological column beside the calendar and Up next overview',()=>{
  const render=html.slice(html.indexOf('function setEventTypeFilter'),html.indexOf('function renderSchedule'));
  assert.match(render,/class="events-layout"/);
  assert.match(render,/class="events-timeline"/);
  assert.match(render,/class="events-context-rail"/);
  assert.match(render,/class="event-rail-module event-calendar event-calendar-\$\{escAttr\(variant\)\}"/);
  assert.match(render,/class="event-rail-module event-up-next"/);
  assert.match(render,/class="event-calendar-legend"/);
  assert.match(render,/events\.timedLegend/);
  assert.match(render,/details class="event-calendar-disclosure"/);
  assert.match(render,/const tag='article'/);
  assert.match(render,/class="event-card card-row/);
  assert.match(render,/data-event-action="details"/);
  assert.match(render,/<button type="button" class="event-card-cue"/);
  assert.match(render,/uiIconMarkup\('chevron-right'/);
  assert.doesNotMatch(render,/event-card-bonuses|event-card-details btn/);
  assert.match(html,/\.event-card-grid\{display:grid;grid-template-columns:minmax\(0,1fr\)/);
  assert.match(html,/\.event-card\{[^}]*display:grid[^}]*grid-template-columns:minmax\(0,1fr\) 86px/);
  assert.match(html,/\.event-card-cue\{[^}]*width:86px/);
  assert.match(html,/\.event-card\{[^}]*min-height:92px/);
  // The calendar needs seven touch targets. Keep its column until the agenda stacks.
  assert.match(html,/\.events-layout\{display:grid;grid-template-columns:minmax\(0,1fr\) 336px/);
  assert.match(html,/@media\(max-width:850px\)\{\.events-layout\{grid-template-columns:minmax\(0,1fr\)\}\.events-context-rail\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(html,/@media\(max-width:767px\)\{\.events-context-rail\{grid-template-columns:minmax\(0,1fr\)/);
  assert.match(render,/class="events-layout"><div class="events-timeline">[^\n]*renderEventsRail\(events\)/);
  assert.doesNotMatch(html,/\.events-(?:timeline|context-rail)\{[^}]*grid-row:/);
  assert.match(html,/\.event-calendar-desktop\{display:none\}/);
  assert.match(html,/\.event-calendar-disclosure\{display:block/);
});

test('Up next selects the first non-expired event in each supported category',()=>{
  const events=loadDomain(),now=Date.parse('2026-08-09T12:00:00Z');
  const fixture=[
    {id:'spot-late',eventType:'pokemon-spotlight-hour',start:'2026-08-18T18:00:00Z',end:'2026-08-18T19:00:00Z'},
    {id:'max',eventType:'max-mondays',start:'2026-08-10T18:00:00Z',end:'2026-08-10T19:00:00Z'},
    {id:'raid',eventType:'raid-day',start:'2026-08-11T10:00:00Z',end:'2026-08-11T17:00:00Z'},
    {id:'community',eventType:'community-day',start:'2026-08-12T14:00:00Z',end:'2026-08-12T17:00:00Z'},
    {id:'spot-first',eventType:'pokemon-spotlight-hour',start:'2026-08-11T18:00:00Z',end:'2026-08-11T19:00:00Z'},
    {id:'expired',eventType:'raid-day',start:'2026-08-08T10:00:00Z',end:'2026-08-08T17:00:00Z'},
    {id:'other',eventType:'event',start:'2026-08-10T10:00:00Z',end:'2026-08-10T12:00:00Z'}
  ];
  assert.deepEqual(Array.from(events.upNextEvents(fixture,{now}),event=>[event.upNextCategory,event.id]),[
    ['spotlight_hour','spot-first'],['max_monday','max'],['raid_day','raid'],['community_day','community']
  ]);
  assert.deepEqual(Array.from(events.UP_NEXT_CATEGORIES),['spotlight_hour','max_monday','raid_day','community_day']);
});

test('featured event species use managed rows only when the projection is unambiguous',()=>{
  const source=html.slice(html.indexOf('function eventWantedIds('),html.indexOf('function eventWantsHtml('));
  const rows=Array.from({length:100},(_,index)=>({
    side:'lf',deleted:false,entityId:String(index),name:'Species '+index,
    catalogId:'species:'+index,no:index+1,p:'H',mod:'',gender:'',note:'',backgroundId:'',qty:1
  }));
  const profile={intentDeclarations:rows};
  let projections=0;
  const wanted=vm.runInNewContext(source+'\neventWantedIds',{
    cur:'Owner',allData:{users:{Owner:profile}},OWNED_MY_LIST_TYPES:['wishlist'],
    backgroundV2PrototypeAdapter:null,
    accountSyncCatalogEntryForName:(_lane,name)=>({no:Number(name.split(' ')[1])+1}),
    pokemonCatalogDomain:{catalogKey:name=>name==='Species 99'?'Species 0':name},
    productDeclarations(){
      projections++;
      // The full projection stringifies managed keys and deduplicates aliases.
      for(const row of rows)String(row.entityId);
      return {entries:rows.slice(0,99).map(row=>({...row,intent:'lf'}))};
    }
  });
  assert.deepEqual([...wanted()],rows.slice(0,99).map(row=>row.no));
  assert.equal(projections,1);
  rows[99]={...rows[0],entityId:'duplicate'};
  assert.deepEqual([...wanted()],rows.slice(0,99).map(row=>row.no));
  assert.equal(projections,1);
  rows[50].entityId={toString:null};
  assert.throws(wanted,TypeError);
  assert.equal(projections,2);
});

test('a malformed managed row anywhere falls back before the first event catalog lookup',()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  const row={side:'lf',deleted:false,name:'Pikachu',catalogId:'species:25',no:25,
    p:'H',mod:'',gender:'',note:'',backgroundId:'',qty:1};
  const rows=Array.from({length:100},(_,i)=>({...row,entityId:String(i)}));
  const profile={intentDeclarations:rows},data={users:{Owner:profile}};
  let lookups=0,projections=0;
  const context={
    cur:'Owner',allData:data,OWNED_MY_LIST_TYPES:['wishlist'],backgroundV2PrototypeAdapter:null,
    accountSyncCatalogEntryForName(){lookups++;return {no:25};},
    pokemonCatalogDomain:{catalogKey:name=>name},
    productDeclarations(){projections++;return {entries:[{intent:'lf',no:133},{intent:'ft',no:1}]};}
  };
  const wanted=vm.runInNewContext(appFunction('eventWantedIds')+'\neventWantedIds',context);
  for(const i of [0,49,98,99]){
    const original=rows[i];
    rows[i]={...original,entityId:null,no:0};
    assert.deepEqual([...wanted()],[133]);
    assert.equal(lookups,0);
    rows[i]=original;
  }
  for(const [obj,key,value] of [[profile,'publicDeclarations',[]],[profile,'specialTradeBoard',{lf:[row]}],
    [data,'wishlist',{Owner:{Pikachu:'H'}}],[context,'backgroundV2PrototypeAdapter',{}]]){
    const previous=obj[key];
    obj[key]=value;
    assert.deepEqual([...wanted()],[133]);
    assert.equal(lookups,0);
    if(previous===undefined)delete obj[key];else obj[key]=previous;
  }
  assert.equal(projections,8);
  assert.deepEqual([...wanted()],[25]);
  for(const i of [0,49,98,99]){
    rows[i].no=0;
    assert.deepEqual([...wanted()],[25]);
    rows[i].no=25;
  }
  rows[98].no=133;
  assert.deepEqual([...wanted()],[25]);
  rows[98].name='Custom';
  context.accountSyncCatalogEntryForName=(_type,name)=>name==='Custom'?null:{no:25};
  assert.deepEqual([...wanted()],[25,133]);
  assert.equal(projections,8);
  rows[98].no=0;
  assert.deepEqual([...wanted()],[133]);
  assert.equal(projections,9);
  context.cur='';
  assert.deepEqual([...wanted()],[]);
});

test('calendar marks meaningful starts while selected-date filtering retains multi-day occupancy',()=>{
  const events=loadDomain(),now=Date.parse('2026-08-09T12:00:00Z');
  const fixture=[
    {id:'multi',name:'Multi',start:'2026-08-10T10:00:00Z',end:'2026-08-12T18:00:00Z'},
    {id:'single',name:'Single',start:'2026-08-12T08:00:00Z',end:'2026-08-12T09:00:00Z'}
  ];
  const calendar=events.calendarMonth(fixture,{year:2026,month:7,now,timeZone:'UTC'});
  assert.equal(calendar.cells.length,42);
  assert.equal(calendar.cells.find(cell=>cell.key==='2026-08-10').markerCount,1);
  assert.equal(calendar.cells.find(cell=>cell.key==='2026-08-11').markerCount,0);
  assert.equal(calendar.cells.find(cell=>cell.key==='2026-08-12').markerCount,1);
  assert.equal(events.eventMarksDate(fixture[0],'2026-08-10',{timeZone:'UTC'}),true);
  assert.equal(events.eventMarksDate(fixture[0],'2026-08-11',{timeZone:'UTC'}),false);
  assert.equal(calendar.cells.find(cell=>cell.key==='2026-08-09').today,true);
  const filtered=events.prepareEvents(fixture,{now,date:'2026-08-11',timeZone:'UTC'}).flatMap(section=>section.events);
  assert.deepEqual(Array.from(filtered,event=>event.id),['multi']);
});

test('calendar marker and selected-date state remain visually and semantically distinct',()=>{
  const render=html.slice(html.indexOf('function renderEventCalendar'),html.indexOf('function renderEventSelectedDay'));
  assert.match(render,/cell\.timedCount\?' has-timed-events'/);
  assert.match(render,/selected\?' selected'/);
  assert.match(render,/aria-selected="\$\{selected\}"/);
  assert.match(render,/events\.plannerDate/);
  assert.match(html,/\.event-calendar-day\.selected\{background:var\(--accent\)/);
  assert.match(html,/\.event-calendar-day\.selected \.event-calendar-count/);
});

test('filters and loading empty filtered error offline states remain distinct',()=>{
  const render=html.slice(html.indexOf('function setEventTypeFilter'),html.indexOf('function renderSchedule'));
  assert.match(render,/role="group"[^>]+events\.filtersLabel/);
  assert.match(render,/\['spotlight','events\.filterSpotlight'\]/);
  assert.match(render,/aria-pressed="\$\{eventTypeFilter===type\}"/);
  assert.match(render,/data-event-action="filter" data-type="\$\{type\}"/);
  for(const value of ['events.loading','events.emptyTitle','events.filteredEmptyTitle','events.errorTitle','events.offlineTitle','events.clearFilters','events.retry'])assert.match(render,new RegExp(value.replace('.','\\.')));
  assert.match(render,/out\.setAttribute\('aria-busy'/);
  assert.match(render,/setEventTypeFilter\('all'\)/);
  assert.match(render,/eventCalendarDate/);
  assert.match(render,/events\.clearDate/);
});

test('calendar and overview interactions expose timed counts and keyboard navigation',()=>{
  const render=html.slice(html.indexOf('function setEventTypeFilter'),html.indexOf('function renderSchedule'));
  assert.match(render,/data-event-action="date" data-date="\$\{cell\.key\}"/);
  assert.match(render,/function eventsKeydown\(event\)[\s\S]*eventCalendarKeydown\(event,day\.dataset\.date/);
  assert.match(render,/\['Home','End'\]/);
  assert.match(render,/ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7/);
  assert.match(render,/pokemonNamesI18n\.speciesName\(\{no\},locale\)/);
  assert.match(render,/new Intl\.ListFormat\(locale,\{style:'short',type:'conjunction'\}\)/);
  assert.doesNotMatch(render,/event-up-next-sprite|spriteImg\(no,32/);
  assert.match(render,/cell\.timedCount\?`<small class="event-calendar-count"/);
  assert.match(render,/renderEventSelectedDay\(events\)/);
  assert.match(render,/events\.onDate/);
  assert.match(render,/events\.noTimedDay/);
  assert.match(render,/timing\.timeLabel/);
  assert.match(render,/data-event-action="jump" data-event-id=/);
  assert.match(render,/function eventsAction\(event\)[\s\S]*jumpToEvent\(control\.dataset\.eventId/);
  assert.match(render,/card\.scrollIntoView/);
  assert.match(render,/card\.querySelector\('\[data-event-action="details"\]'\)\|\|card\)\.focus\(\{preventScroll:true\}\)/);
});

test('Events dynamic controls use one stable delegated owner instead of inline handlers',()=>{
  const render=html.slice(html.indexOf('function setEventTypeFilter'),html.indexOf('function renderSchedule'));
  assert.match(render,/getElementById\('events-out'\)\?\.addEventListener\('click',eventsAction\)/);
  assert.match(render,/getElementById\('events-out'\)\?\.addEventListener\('keydown',eventsKeydown\)/);
  assert.match(render,/getElementById\('events-out'\)\?\.addEventListener\('scroll',eventsScroll,true\)/);
  assert.match(render,/data-event-action="month" data-event-month-delta="-1"/);
  assert.match(render,/data-event-action="\$\{escAttr\(action\)\}"/);
  assert.match(render,/eventStateHtml\('offline',[\s\S]*'retry'\)/);
  assert.doesNotMatch(render,/\son(?:click|keydown|scroll)="/);
});

test('event source and localization remain unchanged while Spotlight uses structured identity only',()=>{
  assert.match(html,/const SCRAPEDDUCK_BASE='https:\/\/raw\.githubusercontent\.com\/bigfoott\/ScrapedDuck\/data\/'/);
  assert.match(html,/eventLabelsI18n\.localizeEvent\(event,locale\)/);
  const events=loadDomain();
  assert.deepEqual(Array.from(events.TYPES),['all','spotlight','raids','max','gbl','research','general']);
  assert.equal(events.eventType({eventType:'pokemon-spotlight-hour',name:'Any stable title'}),'spotlight');
  assert.equal(events.eventType({eventType:'event',name:'A title containing Spotlight Hour'}),'general');
  assert.equal(events.safeHttpsUrl('https://example.com/event'),'https://example.com/event');
  assert.equal(events.safeHttpsUrl('https://sub.example.com/?q=x'),'https://sub.example.com/?q=x');
  for(const unsafe of ['javascript:alert(1)','data:text/html,x','vbscript:msgbox(1)','http://example.com','//example.com/event','/event',' javascript:alert(1)','https://example.com/event ','https://user@example.com/event','https:\\example.com','https://example.com/\njavascript:alert(1)','https://example.com/\u0000x','not a url'])assert.equal(events.safeHttpsUrl(unsafe),'',unsafe);
});

test('SEC-04 every active Events destination uses the canonical HTTPS-only policy',()=>{
  const banner=html.slice(html.indexOf('function renderEventBanner()'),html.indexOf('// Stable loading skeletons'));
  const timeline=html.slice(html.indexOf('function openEventDetails('),html.indexOf('function renderSchedule'));
  const schedule=html.slice(html.indexOf('const eventsHtml=evt.events.length'),html.indexOf('// Manual override row'));
  for(const source of [banner,timeline,schedule])assert.match(source,/eventPresentationDomain\.safeHttpsUrl/);
  assert.doesNotMatch(banner,/href="\$\{featured\.link\}/);
  assert.doesNotMatch(schedule,/href="\$\{ev\.link\}/);
  assert.match(timeline,/link=eventPresentationDomain\.safeHttpsUrl\(event\.link\)/);
});

test('Now and event type chrome uses localized text without decorative glyph duplication',()=>{
  const render=html.slice(html.indexOf('function setEventTypeFilter'),html.indexOf('function renderSchedule'));
  assert.match(render,/class="event-current-badge">\$\{escHtml\(i18nCore\.t\('events\.nowBadge'\)\)\}/);
  assert.doesNotMatch(render,/event-current-badge[^`]+●/);
  assert.doesNotMatch(render,/eventTypeIcon/);
  assert.match(html,/\.event-current-badge\{[^}]*text-transform:none/);
});

test('zero one and event-heavy fixtures stay bounded and sorted without per-card listeners',()=>{
  const events=loadDomain(),now=Date.parse('2026-08-09T12:00:00Z');
  assert.equal(events.prepareEvents([],{now}).length,0);
  assert.equal(events.prepareEvents([{name:'One',start:'2026-08-09T11:00:00Z',end:'2026-08-09T13:00:00Z'}],{now})[0].events.length,1);
  const fixture=Array.from({length:30},(_,index)=>({name:`Event ${index}`,start:new Date(now+(index+1)*3600000).toISOString(),end:new Date(now+(index+2)*3600000).toISOString()}));
  const started=performance.now(),prepared=events.prepareEvents(fixture,{now}),elapsed=performance.now()-started;
  assert.equal(prepared.reduce((sum,section)=>sum+section.events.length,0),30);
  assert.ok(elapsed<100);
  assert.doesNotMatch(html,/event-card[^\n]+addEventListener/);
});

test('event detail facts keep bonus exceptions and never infer paid/free eligibility',()=>{
 const domain=loadDomain();
 const facts=domain.eventFacts({extraData:{communityday:{bonuses:[{text:'2× Candy*'}],bonusDisclaimers:['* Trade window ends later; ticket holders only.'],spawns:[{name:'Pikachu'}],specialresearch:[{name:'Research',tasks:[{text:'Catch 3',reward:{text:'Candy'}}]}]}}});
 assert.equal(facts.bonuses[0],'2× Candy*');assert.match(facts.caveats[0],/ticket holders/);assert.equal(facts.encounters[0],'Pikachu');assert.equal(facts.research[0].tasks[0].reward,'Candy');assert.equal(facts.free,undefined);
 assert.equal(domain.timingBasis({start:'2026-10-25T14:00:00'}),'local');assert.equal(domain.timingBasis({start:'2026-10-25T14:00:00Z'}),'fixed');assert.equal(domain.timingBasis({start:'2026-10-25'}),'date-only');
});

test('venue-local feed values without an offset do not invent an exact countdown',()=>{
 const domain=loadDomain(),event={eventType:'city-safari',start:'2026-10-25T10:00:00',end:'2026-10-25T18:00:00'};
 assert.equal(domain.timingBasis(event),'venue-unknown');const timing=domain.eventTiming(event,{now:Date.parse('2026-10-25T12:00:00Z'),timeZone:'UTC'});assert.equal(timing.relative,null);assert.equal(timing.zoneUncertain,true);assert.ok(timing.timeLabel);
});

test('unknown venue times cannot be classified Now or expired in the viewer zone',()=>{
 const domain=loadDomain(),event={eventType:'city-safari',start:'2026-10-24T10:00:00',end:'2026-10-25T18:00:00'};
 for(const now of [Date.parse('2026-10-24T09:00:00Z'),Date.parse('2026-10-25T20:00:00Z'),Date.parse('2026-10-26T08:00:00Z')]){
  assert.equal(domain.eventGroup(event,now),'unconfirmed');const sections=domain.prepareEvents([event],{now});assert.equal(sections[0].group,'unconfirmed');assert.equal(sections[0].events.length,1);
 }
});

test('actual October source snapshot enriches season, pass, Halloween and raid-day cards',()=>{
 const domain=loadDomain(),feed=JSON.parse(readFileSync(join(root,'tests/fixtures/events-source/events-2026-10-25.json'),'utf8'));
 for(const id of ['season-24-twilight-trails','go-pass-october-2026','halloween-2026-part-1','chandelure-super-mega-raid-day-2026']){
  const facts=domain.eventFacts(feed.find(e=>e.eventID===id));assert.ok(facts.bonuses.length,id);assert.ok(facts.bonusSource.url.startsWith('https://pokemongo.com/'));assert.ok(facts.bonusSource.checkedAt);
 }
 const native=domain.eventFacts(feed.find(e=>e.eventID==='pokemonspotlighthour2026-10-29'));assert.ok(native.bonuses.includes('2× Evolution XP'));
 const season=domain.eventFacts(feed.find(e=>e.eventID==='season-24-twilight-trails'),{now:Date.parse('2026-11-01T00:00:00Z')});assert.equal(season.bonusSource.stale,true);assert.match(season.caveats.join(' '),/GO Pass/);
 const fallback=domain.fallbackEventData();assert.equal(fallback.stale,true);assert.equal(fallback.sourceFallback,true);assert.ok(fallback.events.length>40);
});
