const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
function domain(){const window={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/domain/eventPresentation.js'),'utf8'),{window,Intl,Date,URL});return window.PogoDomain.eventPresentation;}
const rows=[{eventID:'season',start:'2026-10-01T10:00:00Z',end:'2026-12-01T10:00:00Z'},{eventID:'hour',start:'2026-10-31T18:00:00Z',end:'2026-10-31T19:00:00Z'},{eventID:'overnight',start:'2026-10-31T23:00:00Z',end:'2026-11-01T01:00:00Z'},{eventID:'start',start:'2026-11-01T10:00:00Z',end:'2026-11-05T10:00:00Z'},{eventID:'end',start:'2026-10-20T10:00:00Z',end:'2026-11-01T10:00:00Z'}];
test('timed counts ignore always-on coverage and handle month-boundary overlap',()=>{const d=domain(),m=d.calendarMonth(rows,{year:2026,month:9,timeZone:'UTC'});assert.equal(m.cells.find(c=>c.key==='2026-10-30').timedCount,0);assert.equal(m.cells.find(c=>c.key==='2026-10-31').timedCount,2);assert.equal(m.cells.find(c=>c.key==='2026-11-01').timedCount,1);});
test('selected-day plan separates timed, starts, endings and ongoing coverage',()=>{const p=domain().dayAgenda(rows,'2026-11-01',{timeZone:'UTC'});assert.deepEqual(Array.from(p.timed,e=>e.eventID),['overnight']);assert.deepEqual(Array.from(p.starting,e=>e.eventID),['start']);assert.deepEqual(Array.from(p.ending,e=>e.eventID),['end']);assert.deepEqual(Array.from(p.ongoing,e=>e.eventID),['season']);});
test('exact-midnight end does not create a timed badge on the following day',()=>{const d=domain(),events=[{start:'2026-10-31T22:00:00Z',end:'2026-11-01T00:00:00Z'}];assert.equal(d.dayAgenda(events,'2026-11-01',{timeZone:'UTC'}).timed.length,0);});
test('fixed worldwide windows use the selected viewer timezone',()=>{const p=domain().dayAgenda([{eventID:'global',start:'2026-11-01T02:00:00Z',end:'2026-11-01T03:00:00Z'}],'2026-10-31',{timeZone:'America/Los_Angeles'});assert.equal(p.timed.length,1);});
test('unknown venue timezone and date-only events never masquerade as confirmed timed windows',()=>{const d=domain(),events=[{eventID:'venue',eventType:'city-safari',start:'2026-11-01T10:00:00',end:'2026-11-01T18:00:00'},{eventID:'date',start:'2026-11-01',end:'2026-11-01'}];assert.equal(d.shortTimedEvent(events[0]),false);assert.equal(d.shortTimedEvent(events[1]),false);assert.equal(d.dayAgenda(events,'2026-11-01').uncertain.length,1);});
test('authored benefit sentences capitalize only their prose and retain acronyms and original review dates',()=>{const d=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/event-details.json'),'utf8'));const text=d.events['season-24-twilight-trails'].bonuses.join(' ');assert.match(text,/Rank 25: Increased Gift/);assert.match(text,/Rank 50: Double Daily Adventure Incense/);assert.match(text,/Candy XL/);for(const record of Object.values(d.events))assert.equal(record.checkedAt,'2026-10-25T12:25:43.295763+00:00');});

test('verified GBL gap is filled once and the next season takes over at exactly 21:00 UTC',()=>{
 const p=domain();
 const next={eventID:'december-gbl',name:'Next season',eventType:'go-battle-league',start:'2026-12-01T21:00:00Z',end:'2026-12-08T21:00:00Z'};
 const live=[next],merged=p.reconcileVerifiedEventCoverage(live);
 const old=merged.find(row=>row!==next);
 assert.match(old.name,/Master League and Mega Catch Cup/);
 assert.equal(live.length,1);
 assert.equal(p.dayAgenda(merged,'2026-11-29',{timeZone:'America/New_York'}).ongoing[0],old);
 assert.equal(p.eventGroup(old,Date.parse('2026-12-01T20:59:59.999Z')),'now');
 assert.equal(p.eventGroup(old,Date.parse('2026-12-01T21:00:00.000Z')),'expired');
 assert.equal(p.eventGroup(next,Date.parse('2026-12-01T21:00:00.000Z')),'now');
 const restored=[next,{...old,eventID:'renamed-by-feed',start:'2026-11-24T13:00:00-08:00'}];
 assert.equal(p.reconcileVerifiedEventCoverage(restored),restored);
 assert.equal(p.reconcileVerifiedEventCoverage(merged),merged);
});

test('weekly markers count each valid start day once and follow the viewer zone',()=>{
 const d=domain(),events=[null,{}, {start:'invalid'},rows[2],rows[1],rows[3]];
 const options={timeZone:'UTC'};
 assert.deepEqual([...d.markerDates(events,options)],['2026-10-31','2026-11-01']);
 assert.deepEqual(Array.from(d.markerEventsOnDate(events,'2026-10-31',options),e=>e.eventID),['overnight','hour']);
 assert.deepEqual([...d.markerDates(events,{timeZone:'Asia/Tokyo'})],['2026-11-01']);
 assert.deepEqual([...d.markerDates([{start:'2026-11-02'}])],['2026-11-02']);
 assert.equal(d.markerDates([]).size,0);
});
test('calendar labels, keys and markers agree when the viewer and host have different dates',()=>{
 const d=domain(),now=Date.parse('2026-11-01T02:00:00Z');
 for(const [timeZone,expected,year,month,day] of [
   ['America/New_York','2026-10-31',2026,9,31],
   ['Asia/Tokyo','2026-11-01',2026,10,1],
   ['Pacific/Kiritimati','2026-11-01',2026,10,1]
 ]){
   const m=d.calendarMonth([{eventID:'a',start:new Date(now).toISOString(),end:new Date(now+3600000).toISOString()}],{now,timeZone,weekStartsOn:1});
   assert.equal(m.month,month);assert.equal(m.year,year);
   assert.equal(m.cells.length,42);
   assert.equal(new Date(m.cells[0].key+'T12:00:00Z').getUTCDay(),1);
   const today=m.cells.filter(c=>c.today);
   assert.equal(today.length,1);
   assert.deepEqual([today[0].key,today[0].day,today[0].inMonth,today[0].timedCount],[expected,day,true,1]);
   for(const c of m.cells)assert.equal(Number(c.key.slice(-2)),c.day);
 }
 assert.equal(d.calendarMonth([],{year:2026,month:10}).cells[0].key,'2026-11-01');
 assert.equal(d.calendarMonth([],{year:2026,month:10,weekStartsOn:1}).cells[0].key,'2026-10-26');
});
