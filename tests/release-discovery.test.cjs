const {test}=require('node:test'),assert=require('node:assert/strict');
const {parseNews,parseSeason,compareDiscovery,observe}=require('../scripts/check-release-discovery.cjs');
const baseline=require('../data/release-discovery-snapshot.json');
const {loadCatalog}=require('../scripts/check-released-catalog.cjs');
const seasonModule=(heading,captions)=>'<div id="max-pokemon-debuts"><div class="_textBlock_fixture">'+heading+'</div>'+captions.map(c=>'<div class="_pokemonImageGridBlockGridPokemonCaption_fixture">'+c+'</div>').join('')+'</div>';
const now=new Date(baseline.observedAt);
test('discovery finds a newly announced identity never named in the reviewed catalog or release expectations',()=>{
 const observed=structuredClone(baseline);observed.season.entries.push({type:'dynamax',name:'Previously Unknown Species'});
 observed.news[0].links.push('https://pokemongo.com/news/new-costume-next-event');
 const report=compareDiscovery(baseline,observed,loadCatalog(),now);
 assert.ok(report.some(x=>x.kind==='announced-max-missing-catalog'&&x.name==='Previously Unknown Species'&&x.releaseStatus==='unknown'));
 assert.ok(report.some(x=>x.kind==='new-announcement-needs-review'&&x.releaseStatus==='unknown'));
});
test('season parsing extracts newly published cards independently of production inventory',()=>{
 assert.deepEqual(parseSeason(seasonModule('Max Pokémon Debuts',['Dynamax New Species'])+'<p>Dynamax Outside Species</p>'),[{type:'dynamax',name:'New Species'}]);
 for(const html of ['', '<div>Layout changed</div>','Max Pokémon Debuts'])assert.throws(()=>parseSeason(html),/unknown/);
});
test('news zero results, foreign links and layout changes cannot pass silently',()=>{
 assert.throws(()=>parseNews('<html>Captcha</html>','https://pokemongo.com/news'),/unknown/);
 const html=Array.from({length:5},(_,i)=>`<a href="/news/event-${i}">Event</a>`).join('')+'<a href="https://evil.example/news/fake">Fake</a>';
 assert.equal(parseNews(html,'https://pokemongo.com/news').length,5);
});
test('fetch failure or wrong content type reports unknown, never a successful empty observation',async()=>{
 await assert.rejects(()=>observe(baseline,async()=>({ok:false,status:403})),/HTTP 403.*unknown/);
 await assert.rejects(()=>observe(baseline,async()=>({ok:true,headers:{get:()=> 'application/json'}})),/content type/);
});
test('stale reviewed discovery and missing observed sources demand attention',()=>{
 const stale=offset=>compareDiscovery(baseline,baseline,loadCatalog(),new Date(now.getTime()+offset))
  .some(f=>f.kind==='discovery-review-stale');
 const week=7*86400000;
 assert.equal(stale(-1),true,'A future observation is invalid');
 assert.equal(stale(0),false);
 assert.equal(stale(week),false);
 assert.equal(stale(week+1),true,'The seven-day limit follows the actual snapshot');
 assert.throws(()=>compareDiscovery(baseline,{news:[],season:baseline.season},loadCatalog(),now),/missing/);
});

test('partial source outage is not accepted as a complete observation',async()=>{
 const calls=[];const html=Array.from({length:5},(_,i)=>`<a href="/news/event-${i}">Event</a>`).join('');
 await assert.rejects(()=>observe(baseline,async url=>{
  calls.push(url);
  return calls.length===1?{ok:true,headers:{get:()=> 'text/html'},text:async()=>html}:{ok:false,status:503};
 },{wait:async()=>{}}),err=>{
  assert.match(err.message,/HTTP 503.*unknown/);
  assert.equal(err.observations[0].attempts,1);
  assert.equal(err.observations[1].status,'failed');
  assert.equal(err.observations[1].attempts,2);
  return true;
 });
 assert.deepEqual(calls,[baseline.news[0].url,baseline.news[1].url,baseline.news[1].url]);
});
test('only one reviewed same-origin season redirect is followed',async()=>{
 let calls=0;const html=Array.from({length:5},(_,i)=>`<a href="/news/event-${i}">Event</a>`).join('');
 const result=await observe(baseline,async(url)=>{calls++;if(url.endsWith('/news'))return{ok:true,headers:{get:()=> 'text/html'},text:async()=>html};if(url.endsWith('/seasons'))return{status:302,headers:{get:()=>'/seasons/next-season'}};return{ok:true,headers:{get:()=> 'text/html'},text:async()=> seasonModule('Max Battles',['Dynamax Future Species'])};});
 assert.equal(calls,4);assert.equal(result.season.entries[0].name,'Future Species');
 await assert.rejects(()=>observe(baseline,async()=>({status:302,headers:{get:()=> 'https://other.example/news'}})),/Unreviewed/);
});

test('known unresolved recent releases stay actionable even when no new announcement arrives',()=>{
 const holds=[{id:'fixture-unresolved',name:'Unreviewed form',source:'https://example.test/release',action:'Verify exact identity'}];
 const findings=compareDiscovery(baseline,baseline,loadCatalog(),now,holds);
 assert.equal(findings.filter(row=>row.kind==='known-release-review-hold').length,1);
 for(const hold of holds)assert.ok(findings.some(row=>row.id===hold.id&&row.source&&row.action));
});

test('the eight new January URLs stay reviewed together and the Shiny debut remains a separate hold',()=>{
 const {readHolds}=require('../scripts/check-release-discovery.cjs');
 const {sources,decision,holdId}=baseline.followUp.reviewed.find(row=>row.topic==='winter-marathon-warming-up-2027');
 const updates=baseline.followUp.reviewed;
 assert.deepEqual(updates.map(row=>row.topic),[
  'communityday-january-2027-charcadet','communitydayclassic-treecko-jan-2027',
  'monthly-content-update-jan2027','winter-marathon-warming-up-2027'
 ]);
 const urls=new Set();
 for(const item of updates){
  assert.equal(item.sources.length,2);
  assert(item.decision.trim());
  for(const [i,source] of item.sources.entries()){
   const news=baseline.news[i];
   assert.equal(source.url,news.url+'/'+item.topic);
   assert(news.links.includes(source.url));
   assert.match(source.sha256,/^[a-f0-9]{64}$/);
   assert(Date.parse(source.at)>Date.parse(baseline.followUp.previousObservation));
   assert(Date.parse(source.at)<=Date.parse(baseline.observedAt));
   urls.add(source.url);
  }
 }
 assert.equal(urls.size,8);
 assert.match(decision,/marathon visor/i);
 const holds=readHolds(require('../data/recent-release-review-holds.json'));
 const db=loadCatalog(),report=compareDiscovery(baseline,baseline,db,now,holds);
 assert.equal(report.some(row=>row.kind==='new-announcement-needs-review'),false);
 const reviewed=report.filter(row=>row.id===holdId);
 assert.equal(reviewed.length,1);
 const [entry]=reviewed;
 assert.deepEqual([entry.no,entry.releaseStatus,entry.releaseOnOrAfter,entry.source,entry.evidenceRetrieval.sha256],
  [852,'announced','2027-01-05',sources[0].url,sources[0].sha256]);
 assert.deepEqual(db.wishlist.filter(row=>row.no===852).map(row=>row.name),['Clobbopus']);
 const costume=db.costumes.filter(row=>row.name.includes('Marathon'));
 assert.deepEqual(costume.map(row=>[row.no,row.name]),[[25,'Pikachu (Marathon)']]);
 const art=require('../data/costume-sprite-catalog.json').entries.filter(row=>row.names.includes(costume[0].name));
 assert.equal(art.length,1);
 assert.equal(art[0].status,'exact');
 assert.deepEqual(Object.keys(art[0].assets).sort(),['default','female','femaleShiny','shiny']);
 assert.equal(new Set(Object.values(art[0].sha256)).size,4);
});

test('an impossible or ambiguous review date fails before it can hide an upcoming recheck',()=>{
 const {readHolds}=require('../scripts/check-release-discovery.cjs');
 const row={id:'notice',source:'https://example.test/event',name:'Future form',action:'Check the exact art',releaseStatus:'announced'};
 const read=releaseOnOrAfter=>readHolds({schemaVersion:1,entries:[{...row,releaseOnOrAfter}]});
 for(const bad of ['2027-02-29','next month','2027-1-05',null,20270105])assert.throws(()=>read(bad),/review date/);
 assert.equal(read('2028-02-29')[0].releaseOnOrAfter,'2028-02-29');
});

test('malformed review-hold input cannot silently erase unresolved gaps',()=>{
 const {readHolds}=require('../scripts/check-release-discovery.cjs');
 for(const value of [{},{schemaVersion:1},{schemaVersion:1,entries:[{}]}])assert.throws(()=>readHolds(value),/unknown/);
});


test('current season module reads captions only and retains compound form evidence',()=>{
 const outside='<div class="_pokemonImageGridBlockGridPokemonCaption_fixture">Gigantamax Outside Species</div>';
 const html=seasonModule('Max Battles',['Dynamax Alolan Sandshrew','Gigantamax Inteleon','Gigantamax Toxtricity (Amped Form and Low Key Form)']);
 assert.deepEqual(parseSeason(outside+html+outside),[{type:'dynamax',name:'Alolan Sandshrew'},{type:'gmax',name:'Inteleon'},{type:'gmax',name:'Toxtricity',sourceCaption:'Gigantamax Toxtricity (Amped Form and Low Key Form)'}]);
 for(const markup of [html+html, html.replace('id=', 'data-id='), seasonModule('Max Battles',[]),seasonModule('Max Battles',['Gigantamax Unknown (New Form)'])])assert.throws(()=>parseSeason(markup),/unknown/);
});
