'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {spawnSync}=require('node:child_process');
const {parseFiles,validateSnapshot,comparePages,ageDays,buildReport,observe,renderSummary}=require('../scripts/check-costume-sprite-freshness.cjs');
const root=path.resolve(__dirname,'..');
const read=name=>JSON.parse(fs.readFileSync(path.join(root,'data',name),'utf8'));
function inputs(){
  const data={catalog:read('costume-sprite-catalog.json'),pending:read('pending-costume-artwork.json'),releases:read('costume-release-evidence.json'),snapshot:read('costume-sprite-upstream-snapshot.json'),now:new Date('2026-09-06T23:59:59Z'),assetRoot:root};
  // Freeze fixture review dates so routine real-world review updates do not age tests.
  data.snapshot.capturedAt='2026-09-06T00:00:00Z';data.pending.lastReviewedDate='2026-09-06';data.releases.lastReviewedDate='2026-09-06';
  for(const entry of data.pending.entries)entry.lastReviewedDate='2026-09-06';
  return data;
}
function card(file='pikachu.png',label='Male'){return `<span class="sprites-table-card"><img src="https://img.pokemondb.net/sprites/go/normal/1x/${file}"><small>${label}</small></span>`;}
function onePage(){return {schemaVersion:1,capturedAt:'2026-09-06T00:00:00Z',pages:[{dex:25,species:'Pikachu',url:'https://pokemondb.net/sprites/pikachu',files:[{file:'pikachu.png',label:'Male'}]}]};}

test('offline report verifies the production inventory without claiming live freshness',()=>{
  const report=buildReport(inputs());
  assert.equal(report.status,'offline-check-passed');
  assert.deepEqual(report.counts,{canonical:403,exact:396,unsupported:7});
  assert.equal(report.candidates.length,7);
  assert.equal(report.coverage.releaseEvidenceEntries,26);
  assert.equal(report.upcomingIdentities.length,0);
  assert.match(report.coverage.releaseDiscovery,/manually reviewed/);
  assert.equal(buildReport({...inputs(),online:true}).status,'no-new-findings');
});
test('parser handles source labels, gender and entities without accepting other image hosts',()=>{
  assert.deepEqual(parseFiles(card('pikachu-world-champs-2026.png','Worlds &amp; Friends')+card('pikachu-f.png','Female')), [{file:'pikachu-f.png',label:'Female'},{file:'pikachu-world-champs-2026.png',label:'Worlds & Friends'}]);
  assert.throws(()=>parseFiles(card().replace('img.pokemondb.net','example.com')),/No GO sprite cards/);
  assert.throws(()=>parseFiles('<html>Temporary challenge</html>'),/No GO sprite cards/);
  assert.throws(()=>parseFiles(card()+card()),/Duplicate/);
  assert.throws(()=>parseFiles(card().replace('<small>Male</small>','')),/Missing source label/);
  assert.deepEqual(parseFiles('<span class="sprites-table-card"><a class="sprite-share-link"><img src="https://img.pokemondb.net/sprites/go/normal/1x/teddiursa.png" alt="Teddiursa sprite from GO" loading="lazy"></a></span>'),[{file:'teddiursa.png',label:'Teddiursa'}]);
});
test('inventory diff includes additions, removals, relabels and removed species pages',()=>{
  const before=onePage().pages;
  const after=structuredClone(before);
  after[0].files[0].label='Changed';after[0].files.push({file:'pikachu-new.png',label:'New'});
  const delta=comparePages(before,after)[0];
  assert.equal(delta.added[0].file,'pikachu-new.png');assert.equal(delta.relabeled[0].previousLabel,'Male');
  assert.equal(comparePages(after,before)[0].removed[0].file,'pikachu-new.png');
  assert.equal(comparePages(before,[])[0].removed[0].file,'pikachu.png');
});
test('new source Worlds artwork is linked to the pending identity but never promoted',()=>{
  const data=inputs();const row=data.catalog.entries.find(r=>r.names[0]==='Pikachu (Worlds 2026)');const i=data.catalog.entries.indexOf(row);data.catalog.entries[i]={no:25,names:row.names,status:'unavailable',identityStatus:'released'};data.pending.entries.push({canonicalCostumeId:row.reviewIdentityId,displayIdentity:row.names[0],species:{dex:25},searchTerms:[['world','2026']],lastReviewedDate:'2026-09-06',candidate:{reason:'Synthetic unresolved exact costume'},nextReviewAction:'Review source artwork',reviewedCandidateFiles:[]});const original=JSON.stringify(data.catalog);
  const observed=structuredClone(data.snapshot);
  observed.pages.find(page=>page.dex===25).files.push({file:'pikachu-world-champs-2026.png',label:'World Championships 2026'});
  const report=buildReport({...data,observed,online:true});
  const candidate=report.candidates.find(row=>row.identity==='Pikachu (Worlds 2026)');
  assert.equal(candidate.unreviewed[0].file,'pikachu-world-champs-2026.png');
  assert.equal(report.status,'review-required');assert.equal(report.changed.length,1);
  assert.equal(JSON.stringify(data.catalog),original);
});
test('unrecognized new filename still flags its source page even without alias matches',()=>{
  const data=inputs();const observed=structuredClone(data.snapshot);
  observed.pages[0].files.push({file:'bulbasaur-new-costume.png',label:'Unrecognized event'});
  assert.equal(buildReport({...data,observed}).changed.length,1);
});
test('already present candidate files are found even without an upstream delta',()=>{
  const data=inputs();const row=data.pending.entries.find(entry=>entry.displayIdentity==='Slakoth (Night Cap)');
  row.reviewedCandidateFiles=[];
  const report=buildReport(data);
  assert.equal(report.changed.length,0);assert.equal(report.status,'review-required');
  assert.equal(report.candidates.find(entry=>entry.identity===row.displayIdentity).unreviewed[0].file,'slakoth-visor.png');
});
test('reviewed ambiguous candidates remain visible without repeated new-candidate alerts',()=>{
  const report=buildReport(inputs());
  const row=report.candidates.find(entry=>entry.identity==='Pikachu (GO Fest 2024)');
  assert.equal(row.matches.length,4);assert.equal(row.unreviewed.length,0);assert.match(row.blocker,/does not choose/);
});
test('newly released evidence identities missing from the catalog are flagged; future entries wait',()=>{
  const data=inputs();data.releases.entries.push({id:'review:new-costume',catalogName:'Pikachu (Fixture Costume)',dex:25,releaseDate:'2026-09-05',evidenceUrl:'https://pokemongo.com/news/fixture'});
  assert.equal(buildReport(data).missingIdentities[0].id,'review:new-costume');
  data.releases.entries.at(-1).releaseDate='2026-10-01';
  assert.equal(buildReport(data).missingIdentities.length,0);
});
test('released September costumes have reviewed exact art while later announcements stay queued',()=>{
  const data=inputs();data.now=new Date('2026-09-17T00:00:00Z');
  const report=buildReport(data);
  assert.equal(report.upcomingIdentities.length,0);assert.equal(report.missingIdentities.length,0);
  for(const name of ["Charmander (Friede's Goggles)","Charmeleon (Friede's Goggles)","Charizard (Friede's Goggles)"]){
    assert.equal(data.catalog.entries.find(row=>row.names.includes(name))?.status,'exact',name);
    const pending=data.pending.entries.find(row=>row.displayIdentity===name);
    assert.equal(pending,undefined,name);
    assert.equal(data.catalog.entries.find(row=>row.names.includes(name))?.identityStatus,'released',name);
  }
});
test('current review evidence records exact retrieval times, URLs, hashes and unresolved source gaps',()=>{
  const data=inputs(),digest=/^[0-9a-f]{64}$/;
  const reviewedAt=Date.parse(data.releases.reviewEvidence.reviewedAt);
  assert.ok(Number.isFinite(reviewedAt));
  assert.equal(data.pending.reviewEvidence.reviewedAt,data.releases.reviewEvidence.reviewedAt);
  assert.match(data.releases.reviewEvidence.acceptedArtworkSnapshot.sha256,digest);
  assert.ok(Date.parse(data.releases.reviewEvidence.acceptedArtworkSnapshot.retrievedAt)<=reviewedAt);
  const sources=data.releases.reviewEvidence.sources;
  for(const source of Object.values(sources)){
    const retrievedAt=Date.parse(source.retrievedAt);
    assert.match(source.url,/^https:\/\//);assert.ok(Number.isFinite(retrievedAt));assert.ok(retrievedAt<=reviewedAt);assert.match(source.sha256,digest);
  }
  assert.equal(sources.events.result,'unresolved-sign-in-required');
  assert.match(sources.events.gap,/sign-in page/);
  assert.equal(sources.worldsRecordedUrl.result,'unresolved-bot-challenge');
  assert.match(sources.worldsRecordedUrl.gap,/challenge shell/);
  assert.equal(sources.worldsOfficial.result,'released');
  const released=data.releases.entries.filter(row=>row.lifecycleStatus==='released');
  const announced=data.releases.entries.filter(row=>row.lifecycleStatus==='announced');
  assert.equal(released.length,26);assert.equal(announced.length,0);
  assert.ok(released.every(row=>['unavailable','exact-reviewed'].includes(row.artworkStatus)));
  assert.ok(data.releases.entries.every(row=>{const supplement=data.releases.additionalReviews?.filter(review=>review.ids.includes(row.id)).sort((a,b)=>Date.parse(b.reviewedAt)-Date.parse(a.reviewedAt))[0];const reviewTime=supplement?Date.parse(supplement.reviewedAt):reviewedAt;return Date.parse(row.lastVerifiedAt)<=reviewTime&&row.evidenceRetrieval.url===row.evidenceUrl;}));

  assert.equal(released.find(row=>row.catalogName==='Pikachu (Batik Shirt)').artworkStatus,'exact-reviewed');
  assert.equal(released.find(row=>row.catalogName==='Pikachu (Astronaut)').artworkStatus,'exact-reviewed');
});
test('broken, tampered and wrong-source local asset mappings are reported',()=>{
  const missing=inputs();missing.catalog.entries.find(r=>r.names[0]==='Venusaur (Clone)').assets.default='assets/sprites/go/missing.png';
  assert.ok(buildReport(missing).problems.some(row=>row.kind==='local-integrity'&&/Missing/.test(row.message)));
  const digest=inputs();digest.catalog.entries.find(r=>r.names[0]==='Venusaur (Clone)').sha256.default='0'.repeat(64);
  assert.ok(buildReport(digest).problems.some(row=>row.kind==='local-integrity'&&/digest mismatch/.test(row.message)));
  const source=inputs();source.catalog.entries.find(r=>r.names[0]==='Venusaur (Clone)').sourceUrl='https://unapproved.invalid/a.png';
  assert.ok(buildReport(source).problems.some(row=>row.kind==='source-provenance'));
  const mapping=inputs();mapping.catalog.entries.find(r=>r.names[0]==='Venusaur (Clone)').sourceFile=mapping.catalog.entries[1].sourceFile;
  assert.ok(buildReport(mapping).problems.some(row=>row.kind==='source-provenance'));
});
test('untracked unavailable records and stale pending entries do not silently drift',()=>{
  const data=inputs();data.pending.entries.pop();
  assert.ok(buildReport(data).problems.some(row=>row.kind==='untracked-unavailable'));
  const promoted=inputs();promoted.pending.entries[0].displayIdentity=promoted.catalog.entries[0].names[0];
  assert.ok(buildReport(promoted).problems.some(row=>row.kind==='pending-catalog-drift'));
});
test('source snapshots, release-discovery reviews and per-identity reviews expire independently',()=>{
  const data=inputs();data.now=new Date('2026-10-01T00:00:00Z');
  const report=buildReport(data);
  assert.ok(report.staleReviews.some(row=>row.scope==='accepted-source snapshot'));
  assert.ok(report.staleReviews.some(row=>row.scope==='release discovery review'));
  assert.ok(report.staleReviews.some(row=>row.scope==='Pikachu (Gloria)'));
  assert.equal(ageDays('2026-09-06',new Date('2026-09-13T00:00:00Z')),7);
  assert.throws(()=>ageDays('not-a-date',data.now),/Invalid/);
  assert.throws(()=>ageDays('2030-01-01',data.now),/future/);
});
test('malformed or unsafe review registers fail closed',()=>{
  const data=inputs();data.pending.entries[0].searchTerms=[[]];assert.throws(()=>buildReport(data),/Invalid pending/);
  const release=inputs();release.releases.entries[0].evidenceUrl='https://pokemongo.com.evil.invalid/a';assert.throws(()=>buildReport(release),/Invalid release/);
  const snapshot=onePage();snapshot.pages[0].url='https://example.com/pikachu';assert.throws(()=>validateSnapshot(snapshot),/Invalid/);
  const duplicate=onePage();duplicate.pages.push(duplicate.pages[0]);assert.throws(()=>validateSnapshot(duplicate),/duplicate/);
});
test('bounded observer fetches only approved pages, captures data, and does not mutate baseline',async()=>{
  const snapshot=onePage(),before=JSON.stringify(snapshot);
  const result=await observe(snapshot,{delayMs:0,fetchImpl:async(url,options)=>{
    assert.equal(url,snapshot.pages[0].url);assert.equal(options.redirect,'error');assert.ok(options.signal instanceof AbortSignal);
    return {ok:true,text:async()=>card()};
  }});
  assert.equal(result.errors.length,0);assert.equal(result.snapshot.pages.length,1);assert.equal(JSON.stringify(snapshot),before);
});
test('observer records HTTP, parse and transport failures instead of declaring current',async()=>{
  for(const fetchImpl of [async()=>({ok:false,status:503}),async()=>({ok:true,text:async()=>'<html>challenge</html>'}),async()=>{throw new Error('network timeout');}]){
    const result=await observe(onePage(),{fetchImpl,delayMs:0});assert.equal(result.errors.length,1);assert.equal(result.snapshot.pages.length,0);
  }
  const deadline=await observe(onePage(),{deadlineMs:0,delayMs:0,fetchImpl:async()=>{throw new Error('must not fetch');}});
  assert.match(deadline.errors[0].error,/deadline/);
});
test('observer timeout covers the response body and continues to report failure',async()=>{
  const keepAlive=setTimeout(()=>{},1000);
  try{
    const result=await observe(onePage(),{timeoutMs:5,delayMs:0,fetchImpl:async(url,{signal})=>({ok:true,text:()=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}))})});
    assert.equal(result.errors.length,1);assert.equal(result.snapshot.pages.length,0);
  }finally{clearTimeout(keepAlive);}
});
test('summary contains all unsupported blockers and escapes source-controlled markup',()=>{
  const report=buildReport(inputs());report.candidates[0].blocker='<script>|`bad`';
  const summary=renderSummary(report);assert.match(summary,/Gloria/);assert.match(summary,/&#124;/);assert.doesNotMatch(summary,/<script>/);
});
test('CLI rejects accidental baseline capture and unknown flags without fetching',()=>{
  for(const args of [['--offline','--capture','/tmp/should-not-write.json'],['--unknown'],['--summary']]){
    const result=spawnSync(process.execPath,['scripts/check-costume-sprite-freshness.cjs',...args],{cwd:root,encoding:'utf8'});assert.equal(result.status,1);
  }
});
test('offline CLI writes an actionable report and does not rewrite review inputs',()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'costume-freshness-'));
  try{
    const before=fs.readFileSync(path.join(root,'data/costume-sprite-upstream-snapshot.json'),'utf8');
    const reportPath=path.join(temp,'report.json'),summaryPath=path.join(temp,'summary.md');
    const result=spawnSync(process.execPath,['scripts/check-costume-sprite-freshness.cjs','--offline','--report',reportPath,'--summary',summaryPath],{cwd:root,encoding:'utf8'});
    assert.ok([0,1].includes(result.status));
    assert.equal(JSON.parse(fs.readFileSync(reportPath,'utf8')).mode,'offline');
    assert.match(fs.readFileSync(summaryPath,'utf8'),/Costume Freshness/);
    assert.equal(fs.readFileSync(path.join(root,'data/costume-sprite-upstream-snapshot.json'),'utf8'),before);
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
});

test('October review tracks released costumes without substituting base art and queues Halloween',()=>{
  const data=inputs();
  data.now=new Date('2026-10-19T23:59:59Z');
  data.snapshot.capturedAt='2026-10-19T00:00:00Z';
  data.pending.lastReviewedDate=data.releases.lastReviewedDate='2026-10-19';
  for(const row of data.pending.entries)row.lastReviewedDate='2026-10-19';
  const report=buildReport(data);
  assert.equal(report.status,'offline-check-passed');
  assert.deepEqual(report.missingIdentities,[]);
  assert.equal(report.upcomingIdentities.length,0);
  for(const name of ['Pikachu (Astronaut)','Pikachu (PokeXciting Blue)']){
    const row=data.catalog.entries.find(entry=>entry.names.includes(name));
    assert.equal(row.status,'exact');
    assert.match(row.assets.default,/dittobase/);
    assert.match(row.assets.shiny,/-shiny/);
    assert.equal(data.pending.entries.some(entry=>entry.displayIdentity===name),false);
  }
  data.now=new Date('2026-10-27T00:00:00Z');
  assert.deepEqual(buildReport(data).missingIdentities,[]);
  assert.deepEqual(buildReport(data).problems.filter(row=>row.kind==='release-status-review').map(row=>row.identity).sort(),[]);
});

test('overdue announced identity is flagged even when a catalog record exists, without auto release',()=>{
 const data=inputs(),row=data.releases.entries.find(x=>x.catalogName==='Pikachu (Astronaut)');row.lifecycleStatus='announced';row.releaseDate='2026-10-01';data.now=new Date('2026-10-25T00:00:00Z');const before=JSON.stringify(data.releases);assert.ok(buildReport(data).problems.some(x=>x.kind==='release-status-review'&&x.identity===row.catalogName));assert.equal(JSON.stringify(data.releases),before);data.now=new Date('2026-09-30T23:59:59.999Z');assert.equal(buildReport(data).problems.some(x=>x.kind==='release-status-review'),false);data.now=new Date('2026-10-01T00:00:00.000Z');assert.equal(buildReport(data).problems.some(x=>x.kind==='release-status-review'),true);assert.equal(JSON.stringify(data.releases),before);
});

test('Thailand pinned family is reviewed separately from gallery but source variant drift stays actionable',()=>{
 const data=inputs(),row=data.catalog.entries.find(r=>r.sourceProvider==='pokeminers-thailand-reviewed');assert(row);assert.equal(buildReport(data).status,'offline-check-passed');row.sourceFiles.femaleShiny=row.sourceFiles.shiny;const report=buildReport(data);assert.equal(report.status,'review-required');assert(report.problems.some(p=>p.kind==='source-provenance'&&p.identity===row.names[0]));
});


test('November official source review qualifies new observations without mutating eligibility',()=>{
 const {releases,pending,snapshot}=inputs(),review=releases.additionalReviews.find(r=>r.reviewedAt==='2026-11-19T19:41:55Z');
 assert.ok(review);
 assert.ok(Array.isArray(review.ids));assert.deepEqual(review.ids,[]);
 const reviewed=Date.parse(review.reviewedAt);assert.ok(Number.isFinite(reviewed));
 for(const source of review.sources){
  assert.match(source.url,/^https:\/\/pokemongo\.com\//);
  assert.match(source.finalUrl,/^https:\/\/pokemongo\.com\//);
  assert.equal(source.status,200);
  assert.ok(Number.isFinite(Date.parse(source.retrievedAt))&&Date.parse(source.retrievedAt)<=reviewed);
  assert.match(source.sha256,/^[a-f0-9]{64}$/);
 }
 const calendar=review.sources.find(r=>r.url.endsWith('/en/events'));
 assert.match(calendar.finalUrl,/\/events\/november-2026$/);
 assert.match(review.findings.join(' '),/empty|no public events/);
 assert.match(review.findings.join(' '),/Manila costume encounter from September 12, 2026/);
 const manila=releases.entries.find(r=>r.catalogName==='Pikachu (PokeXciting Philippines)');
 assert.equal(manila.supersededEvidence.releaseDate,'2027-01-23');
 assert.equal(manila.supersededEvidence.lifecycleStatus,'announced');
 assert.equal(pending.entries.length,7);assert.ok(pending.entries.every(r=>r.identityStatus==='unresolved'));
 assert.equal(snapshot.pages.length,128);
});

test('Manila normal evidence separates the regional stamp encounter from the January venue event',()=>{
 const {releases}=inputs(),row=releases.entries.find(r=>r.catalogName==='Pikachu (PokeXciting Philippines)');
 assert.equal(row.lifecycleStatus,'released');
 assert.equal(row.releaseDate,'2026-09-12');
 assert.equal(row.releaseScope.normal,'Manila regional stamp encounter only');
 assert.equal(row.releaseScope.shiny,'not established by this review');
 assert.equal(row.releaseScope.trade,'not assessed');
 assert.match(row.evidenceUrl,/event-apac-stamp-rally-2026$/);
 assert.match(row.evidenceRetrieval.sha256,/^[a-f0-9]{64}$/);
 assert.equal(row.dedicatedEvent.startDate,'2027-01-23');
 assert.equal(row.dedicatedEvent.endDate,'2027-01-24');
 assert.match(row.dedicatedEvent.evidenceUrl,/^https:\/\/ph\.portal-pokemon\.com\//);
 const hold=read('recent-release-review-holds.json').entries.find(r=>r.id==='winter-holiday-2026:costumes-and-rolycoly');
 assert.equal(hold.releaseStatus,'announced');
 assert.equal(hold.releaseOnOrAfter,'2026-12-22');
 assert.match(hold.acquisitionWindow,/10:00 a.m. event-local/);
 assert.equal(releases.entries.some(r=>['Tangela (Holiday Attire)','Tangrowth (Holiday Attire)','Wooper (Paldean Holiday Attire)','Clodsire (Holiday Attire)'].includes(r.catalogName)),false);
});
