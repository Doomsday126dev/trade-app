'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const {inputs,audit}=require('../scripts/backgrounds/coverage.cjs');
const {metadata,minedFiles,compare}=require('../scripts/backgrounds/discovery.cjs');
const {check,summary}=require('../scripts/update-background-catalog.cjs');
const {catalogues,pinsFrom}=require('../scripts/backgrounds/accepted-observation.cjs');
const {parseEventIndex,fingerprint}=require('../scripts/backgrounds/event-index.cjs');
// A reviewed addition can land after the discovery snapshot. Exercise a
// fresh check one hour after the newer input, independent of wall time.
const pinsAt=Date.parse(require('../data/background-observation-pins.json').observedAt);
const reviewedAt=Date.parse(require('../data/background-event-qualifications.json').reviewedAt);
const now=new Date(Math.max(pinsAt,reviewedAt)+3600000);
const wait=async()=>{};
function fixture(){
 const input=inputs();
 input.snapshot.retrievedAt=input.registry.asOf='2026-12-13';
 const files=new Map(Object.entries(input.pins.art.files));
 for(const a of input.art.assets)if(new URL(a.sourceUrl).host==='raw.githubusercontent.com')files.set(a.sourceUrl.split('/').at(-1),a.sourceBlob);
 const mined=[...files].map(([name,sha])=>({name,sha,type:'file'}));
 const ids=new Set(input.runtime.records.map(r=>r.id).filter(id=>!id.includes(':')));
 for(const g of input.review.groups)ids.add(g.sourceArtGroup||g.id);
 const rows=catalogues(input.registry,input.discovery).observed.backgrounds;
 const variants=new Map();
 function index(){
  const list=[...ids].sort();
  const links=list.map(id=>'<a href="/pokemon-go/backgrounds/'+id+'"></a>').join('');
  const data=[...ids].map((slug,i)=>{
   const row={slug,title:slug,imageUrl:'/card.png',backgroundType:'LOCATION_CARD',events:[
    {id:100+i,slug:null,title:'Example',startDate:'$D2026-10-31T00:00:00.000Z',endDate:null,pokemon:[
     {goPokemonSlug:'pikachu',canBeShiny:true,manuallyEvolved:false,goPokemon:{speciesId:25,isCostume:false}}
    ]}
   ]};
   variants.get(slug)?.(row);
   return row;
  });
  // The public index is a split, quoted JSON payload beside ordinary links.
  const payload='19:'+JSON.stringify([['$',null,{data}]])+'\n';
  const middle=Math.floor(payload.length/2);
  return links+[payload.slice(0,middle),payload.slice(middle)].map(s=>
   '<script>self.__next_f.push('+JSON.stringify([1,s])+')</script>').join('');
 }
 input.pins.index=fingerprint(parseEventIndex(index(),[...ids]));
 function table(){
  return ['location','special'].map((type,i)=>{
   const group=rows.filter(b=>b.type===type);
   return (i?'List of Special Backgrounds':'List of Location Backgrounds')+group.map(b=>
    '<td class="fooevo">'+b.displayName+'</td><td class="cen"><img src="locationcard/th/'+b.source.assetKey+'.png"></td>'+
    '<td class="cen">'+b.availability+'</td><td class="fooinfo">'+b.pokemon.map(p=>'<u>'+p+'</u>').join('')+'</td>'
   ).join('');
  }).join('');
 }
 const calls=[];
 const fetchImpl=async url=>{
  calls.push(url);
  const html=body=>new Response(body,{headers:{'content-type':'text/html; charset=utf-8'}});
  if(url.includes('serebii.net'))return html(table());
  if(url.includes('dittobase.com'))return html(index());
  if(url.endsWith('/commits/master'))return Response.json({sha:'e'.repeat(40)});
  if(url.endsWith('/Images/LocationCards?ref='+'e'.repeat(40)))return Response.json(mined);
  const source=input.pins.news.find(n=>n.url===url);
  if(source)return html(source.links.map(link=>'<a href="'+link+'"></a>').join(''));
  throw Error('Unexpected source');
 };
 return {input,rows,table,mined,ids,calls,fetchImpl,now,wait,variants,index};
}

test('an otherwise unchanged observation cannot qualify a future-dated review',async()=>{
 const f=fixture();
 const {report}=await check({...f,now:new Date(reviewedAt-1)});
 assert.deepEqual(report.issues,[]);
 assert.deepEqual(report.changes,[]);
 assert.equal(report.status,'review-required');
 assert.ok(report.stale.includes('latest supplement'));
});

test('an unchanged complete observation is independent of archived provider hashes and does not rewrite the registry',async()=>{
 const f=fixture(),before=structuredClone(f.input);
 const {report,candidate}=await check(f);
 assert.deepEqual(report.issues,[]);
 assert.deepEqual(report.changes,[]);
 assert.equal(report.status,'no-new-findings');
 assert.equal(report.sources.length,6);
 assert.equal(report.coverageComplete,false);
 assert.equal(candidate.reviewRequired,true);
 assert.match(report.candidateSha256,/^[a-f0-9]{64}$/);
 assert.equal(f.input.registry.backgrounds.length,246);
 assert.equal(candidate.metadata.backgrounds.length,279);
 assert.deepEqual(pinsFrom(candidate).index,f.input.pins.index);
 assert.deepEqual(pinsFrom(candidate).art.files,f.input.pins.art.files);
 assert.equal(report.heldVariants.length,26);
 const output=summary(report);
 assert.match(output,/Historical choices awaiting evidence/);
 for(const [count,kind] of [[9,'Gigantamax starters'],[6,'GO Fest 2024 city cards'],
  [5,'GO Fest 2024 Ultra Beasts'],[4,'GO Fest 2026 Global'],[2,'Flamigo']]){
  assert(output.includes('**'+count+'** · '+kind),kind);
 }
 assert.equal(new Set(report.heldVariants.map(r=>r.detail)).size,5);
 assert.ok(f.input.art.assets.some(a=>a.sourceBlob&&new URL(a.sourceUrl).host!=='raw.githubusercontent.com'));
 assert.deepEqual(f.input,before);
});

test('new art and changed bytes, changed forms, official news and a corrected spelling remain independent unapproved leads',async()=>{
 const f=fixture();
 const a=f.input.art.assets.find(row=>row.sourceUrl.includes('PokeMiners/'));
 f.mined.find(r=>r.name===a.sourceUrl.split('/').at(-1)).sha='9'.repeat(40);
 f.mined.push({type:'file',name:'sb_review_only.png',sha:'8'.repeat(40)});
 const old=f.rows.find(b=>b.id==='location-pokexcitingphippines');
 old.source.assetKey='pokexcitingphilippines-revised';
 old.displayName='PokeXciting Philippines';
 f.rows[1].pokemon.push('Example (Unconfirmed)');
 const extra={...old,source:{assetKey:'reviewonly'},displayName:'Unconfirmed event',availability:'January 1st 2020'};
 f.rows.push(extra,structuredClone(extra));
 f.ids.add('sb-held');
 const result=await check({...f,fetchImpl:async url=>{
  const response=await f.fetchImpl(url);
  if(url.includes('pokemongo.com'))return new Response(await response.text()+'<a href="'+url+'/new-announcement"></a>',{headers:response.headers});
  return response;
 }});
 const {report,candidate}=result;
 assert.deepEqual(report.issues,[]);
 assert.equal(report.status,'review-required');
 const kinds=report.changes.map(c=>c.kind);
 assert.deepEqual(kinds,['announcement','art-added','art-changed','index-unmapped','possible-rename','roster-added','roster-changed']);
 assert.equal(report.changes.find(c=>c.kind==='possible-rename').previousId,old.id);
 assert.equal(report.changes[0].links.length,2);
 assert.equal(report.counts.duplicateRows,1);
 assert.equal(candidate.metadata.backgrounds.find(r=>r.source.assetKey==='reviewonly').status,'candidate');
 assert.match(summary(report),/Possible ID changes/);
 assert.ok(f.input.registry.backgrounds.some(r=>r.id===old.id));
 assert.ok(!f.input.runtime.records.some(r=>r.label==='Unconfirmed event'));
});

test('transient failures retry once and a persistent partial outage cannot yield an acceptable snapshot',async()=>{
 const f=fixture();
 let attempts=0;
 const recovered=await check({...f,fetchImpl:async url=>url.includes('serebii.net')&&!attempts++?new Response(null,{status:503}):f.fetchImpl(url)});
 assert.equal(recovered.report.sources[0].attempts,2);
 assert.equal(recovered.report.status,'no-new-findings');
 f.mined.splice(0,1);
 const partial=await check({...f,fetchImpl:async url=>url.includes('serebii.net')?new Response(null,{status:503}):f.fetchImpl(url)});
 assert.equal(partial.candidate,null);
 assert.equal(partial.report.candidateSha256,undefined);
 assert.equal(partial.report.status,'source-failure');
 assert.equal(partial.report.issues[0].attempts,2);
 assert.deepEqual(partial.report.changes.map(c=>c.kind),['art-removed']);
 assert.ok(!summary(partial.report).includes('no-new-findings'));
 const stale=await check({...f,now:new Date(now.getTime()+48*86400000),offline:true,fetchImpl:()=>assert.fail('offline must not fetch')});
 assert.equal(stale.report.status,'offline-integrity-only');
 assert.equal(stale.candidate,null);
 assert.deepEqual(stale.report.stale,['news','file and event index','reviewed roster','latest supplement']);
});

test('ambiguous groups, silently dropped rosters and incomplete trees are rejected before comparison',()=>{
 const {input,table,rows,mined}=fixture();
 const bytes=s=>Buffer.from(s);
 assert.throws(()=>metadata(bytes(table().replace('class="fooinfo"','class="cen"')),input.registry,now),/Malformed/);
 assert.throws(()=>metadata(bytes(table().replaceAll('<u>','<b>')),input.registry,now),/contracted/);
 rows.push({...rows[3],pokemon:['Conflicting identity']});
 assert.throws(()=>metadata(bytes(table()),input.registry,now),/Conflicting/);
 assert.throws(()=>minedFiles([...mined,mined[0]],input.snapshot),/duplicate/);
 assert.throws(()=>minedFiles(mined.slice(0,24),input.snapshot),/contracted/);
 assert.throws(()=>minedFiles(Array(1000).fill(mined[0]),input.snapshot),/Incomplete/);
 assert.deepEqual(compare(input,{news:[]}),[]);
});

test('release integrity uses selectable IDs, manifest, intrinsic form bindings and the shipping file list',()=>{
 const input=inputs(),value=audit(input);
 assert.equal(value.totals.records,value.totals.normal+value.totals.shiny);
 assert.ok(value.totals.remainingVariantClaims>0);
 assert.equal(value.evidence.slice(0,input.review.groups.length).reduce((n,g)=>n+g.mappings.length,0),input.art.reviewSupplement.recordCount);
 assert.equal(value.evidence.reduce((n,g)=>n+g.mappings.length,0),input.art.reviewSupplement.recordCount+input.art.eventReview.recordCount);
 for(const mutate of [
  f=>f.runtime.records[0].catalogId='pokemon:99999:standard:missing',
  f=>f.art.assets[1].sha256='0'.repeat(64),
  f=>f.files.splice(f.files.indexOf(f.art.assets[0].url),1),
  f=>f.holds.withdrawnShiny.push([f.runtime.records[0].id,f.runtime.records[0].catalogId,f.runtime.records[0].shiny])
 ]){
  const f=structuredClone(input);
  mutate(f);
  assert.throws(()=>audit(f));
 }
});

test('a form change behind unchanged links is visible and incomplete form data cannot clear a hold',async()=>{
 const f=fixture(),[one,two,three,four]=f.ids;
 f.variants.set(one,r=>r.events[0].pokemon[0].canBeShiny=false);
 f.variants.set(two,r=>r.events[0].pokemon[0].goPokemon.isCostume=true);
 f.variants.set(three,r=>r.events[0].startDate='$D2026-11-12T00:00:00.000Z');
 f.variants.set(four,r=>r.events[0].pokemon[0].goPokemonSlug='pikachu-tshirt-03');
 const {report,candidate}=await check(f);
 assert.deepEqual(report.changes.map(c=>c.kind),Array(4).fill('event-changed'));
 assert.deepEqual(new Set(report.changes.map(c=>c.key)),new Set([one,two,three,four]));
 assert.equal(report.status,'review-required');
 assert.equal(report.changes.find(c=>c.key===one).events[0].pokemon[0][2],false);
 assert.equal(candidate.reviewRequired,true);
 assert.match(summary(report),/Event, form, Shiny/);
 assert.notEqual(f.input.pins.index.rows[one],pinsFrom(candidate).index.rows[one]);
 f.variants.set(one,r=>delete r.events[0].pokemon[0].canBeShiny);
 const partial=await check(f);
 assert.equal(partial.candidate,null);
 assert.equal(partial.report.status,'source-failure');
 assert.match(partial.report.issues[0].error,/malformed background form/);
 f.variants.clear();
 assert.equal((await check(f)).report.status,'no-new-findings');
});

test('link-only, ambiguous, mismatched, empty and contracted source rosters fail closed',()=>{
 const f=fixture(),ids=[...f.ids],html=f.index();
 assert.throws(()=>parseEventIndex(html.split('<script>')[0],ids),/Missing/);
 assert.throws(()=>parseEventIndex(html+html,ids),/ambiguous/);
 assert.throws(()=>parseEventIndex(html,ids.slice(1)),/disagree/);
 assert.throws(()=>parseEventIndex(html,ids,{events:ids.length,claims:ids.length*2}),/contracted/);
 f.variants.set(ids[0],r=>r.events[0].pokemon=[]);
 assert.throws(()=>parseEventIndex(f.index(),ids),/incomplete/);
 f.variants.set(ids[0],r=>r.events[0].pokemon.push(r.events[0].pokemon[0]));
 assert.throws(()=>parseEventIndex(f.index(),ids),/Duplicate/);
});

test('accepted provider corrections retain both spellings, original IDs, source dates and explicit city overrides',()=>{
 const {registry,discovery}=inputs(),{observed,reviewed}=catalogues(registry,discovery);
 const row=id=>reviewed.backgrounds.find(r=>r.id===id);
 const old='location-pokexcitingphippines';
 assert.equal(row(old).source.assetKey,'pokexcitingphilippines');
 assert.equal(row(old).runtimeId,'lc-tpc30th-philippines');
 assert(row(old).aliases.includes('pokexcitingphippines')&&row(old).aliases.includes('pokexcitingphilippines'));
 assert(!row('location-pokexcitingphilippines'));
 for(const r of registry.backgrounds)assert(row(r.id));
 assert.equal(row(old).availability,'2026-09-12 to 2029-09-11');
 assert.equal(row('location-pokemonjetgreen').availability,'2026-09-18 to 2027-08-31');
 assert.equal(row('location-pokemonjetred').year,2026);
 assert.equal(row('location-pokemonjetblue').year,2026);
 assert.equal(row('special-festivaloflights').availability,'2026-11-01 to 2026-11-08');
 assert.equal(row('special-patternofthewild').availability,'2026-09-28 to 2026-10-10');
 assert.equal(row('special-duolingo').availability,'2026-11-17 to 2026-12-31');
 for(const [city,yes,no] of [['mexicocity','Hawlucha','Lapras'],['sendaitohoku','Lapras','Hawlucha']]){
  const id='location-gowildarea2026'+city;
  assert(row(id).pokemon.includes(yes)&&!row(id).pokemon.includes(no));
  assert(observed.backgrounds.find(r=>r.id===id).pokemon.includes(no));
 }
 assert(row('special-darkskies').pokemon.includes('Toxtricity (Amped Form)'));
 assert(!row('special-diademuertos2026').pokemon.some(p=>p.includes('Duskull')));
 assert(row('location-citysafarimexicocity').pokemon.includes('Gengar (Gigantamax)'));
 assert.equal(row('location-philipsstadion').status,'candidate');
});

test('the 474 historical claims and 50 source leads have distinct, exhaustive and non-additive outcomes',()=>{
 const input=inputs(),{history,totals}=audit(input);
 assert.equal(history.decisions.length,474);
 const original=input.discovery.decisions.slice(0,50);
 const {sha256}=require('../scripts/backgrounds/background-catalog-lib.cjs');
 assert.equal(sha256(JSON.stringify(original.map(({key,kind})=>[key,kind]))),
  '2b24d461027d5d3a323061ecc7f80f549323cf9fe07d7aa0e0cdaf9ba7edff34');
 const counts=original.reduce((out,d)=>{out[d.status]=(out[d.status]||0)+1;return out;},{});
 assert.deepEqual(counts,{added:13,corrected:11,held:3,'already-present':21,'no-qualification':2});
 assert.deepEqual(history.counts,{'needs-evidence':26,'already-present':22,added:258,ineligible:158,superseded:10});
 assert.deepEqual(totals.currentReview,{added:13,corrected:11,held:4,'already-present':21,'no-qualification':3});
 const ids=history.decisions.filter(r=>r.status==='added').map(r=>r.target.record).concat(history.otherAdditions.map(r=>r.record));
 assert.deepEqual(ids.sort((a,b)=>a-b),Array.from({length:275},(_,i)=>3750+i));
 const held=history.decisions.filter(r=>r.status==='needs-evidence');
 for(const row of held){
  assert.equal(row.reason,'no_positive_shiny_claim_in_captured_events');
  assert.equal(row.variant,'shiny');
  assert(row.detail.length>30);
  assert(!input.runtime.records.some(r=>r.id===row.id&&r.catalogId===row.catalogId&&r.shiny===(row.variant==='shiny')));
 }
 for(const r of history.decisions.filter(r=>r.target)){
  const {id,catalogId,shiny,record}=r.target;
  const target=input.runtime.records[record-1];
  assert.deepEqual([target.id,target.catalogId,target.shiny],[id,catalogId,shiny]);
 }
});

test('the next English and Korean news links give one Charcadet announcement hold without a released reward',()=>{
 const {discovery,pins,runtime}=inputs();
 const key='communityday-january-2027-charcadet';
 assert.deepEqual(discovery.decisions.slice(50).map(d=>[d.kind,d.key,d.status,d.citations]),
  [['announcement',key,'held',['charcadet']],
   ['announcement','winter-marathon-warming-up-2027','no-qualification',['marathon','marathonKo']]]);
 const links=pins.news.flatMap(n=>n.links.filter(url=>url.endsWith('/'+key)));
 assert.deepEqual(links.sort(),['https://pokemongo.com/ko/news/'+key,'https://pokemongo.com/news/'+key]);
 assert.equal(discovery.corroboration.charcadet.url,'https://pokemongo.com/news/'+key);
 const existing=runtime.records.filter(r=>r.catalogId==='pokemon:935:standard:legacy:Charcadet');
 assert.deepEqual(existing.map(r=>[r.id,r.shiny]),[
  ['sb-season-18-might-and-mastery',false],['sb-season-18-might-and-mastery',true]
 ]);
});

test('the two Winter Marathon announcements add no background and no duplicate costume',()=>{
 const {discovery,pins,runtime}=inputs();
 const key='winter-marathon-warming-up-2027';
 const links=pins.news.flatMap(row=>row.links.filter(url=>url.endsWith('/'+key))).sort();
 assert.deepEqual(links,['https://pokemongo.com/ko/news/'+key,'https://pokemongo.com/news/'+key]);
 const decision=discovery.decisions.filter(entry=>entry.key===key);
 assert.equal(decision.length,1);
 assert.equal(decision[0].kind,'announcement');
 assert.equal(decision[0].status,'no-qualification');
 assert.deepEqual(decision[0].citations.map(id=>discovery.corroboration[id].url).sort(),links);
 assert.equal(decision[0].runtimeId,undefined);
 assert.equal(runtime.records.some(row=>row.id===key||row.catalogId.endsWith(':Pikachu%20(Marathon)')),false);
 const index=structuredClone(pins.news);
 const previous=structuredClone(pins);
 for(const feed of previous.news)feed.links=feed.links.filter(url=>!links.includes(url));
 assert.deepEqual(compare({pins:previous},{news:index}),
  [{kind:'announcement',key,source:links[1],links:[links[1],links[0]]}]);
 assert.deepEqual(compare({pins},{news:index}),[]);
});

test('manual pin handoff checks report digest, source receipts, reviewed decisions and every selected form before any write',async()=>{
 const {verifyCandidate}=require('../scripts/backgrounds/review-observation.cjs');
 const {sha256}=require('../scripts/backgrounds/background-catalog-lib.cjs');
 const f=fixture(),{input}=f;
 const {report,candidate}=await check(f);
 const index=new Map(candidate.events.entries.map(r=>[r.id,r]));
 for(const g of input.events.groups){
  const row=index.get(g.id);
  assert(row,g.id);
  const claims=new Map(g.entries.map(e=>[e.replacesSourceForm||e.slug,[e.speciesId,!!e.providerShiny,!!e.providerEvolved,e.costume]]));
  for(const {parent} of g.entries)if(parent&&!claims.has(parent))claims.set(parent,[+input.events.forms[parent].split(':')[1],true,false,false]);
  const pokemon=[...claims].map(([slug,flags])=>[slug,...flags]);
  row.events.push({id:g.event,title:g.eventName,start:g.sourceDate+'T00:00:00.000Z',end:null,pokemon});
  candidate.events.events++;
  candidate.events.claims+=pokemon.length;
 }
 input.discovery.observedAt=report.checkedAt;
 input.discovery.sources=report.sources.map(({url,sha256})=>({url,sha256}));
 const bytes=JSON.stringify(candidate);
 report.candidateSha256=sha256(bytes);
 const pins=verifyCandidate(report,bytes,input);
 assert.deepEqual(pins,pinsFrom(candidate));
 assert.throws(()=>verifyCandidate({...report,status:'source-failure'},bytes,input),/Incomplete/);
 assert.throws(()=>verifyCandidate({...report,sources:[]},bytes,input),/receipts/);
 assert.throws(()=>verifyCandidate({...report,changes:[{key:'unreviewed'}]},bytes,input),/Unreviewed/);
 assert.throws(()=>verifyCandidate(report,bytes+' ',input),/do not match/);
 assert.throws(()=>verifyCandidate({...report,checkedAt:'2000-01-01'},bytes,input),/time/);
 index.get(input.events.groups[0].id).events.find(e=>e.id===4337).pokemon[0][2]=false;
 const edited=JSON.stringify(candidate);
 assert.throws(()=>verifyCandidate({...report,candidateSha256:sha256(edited)},edited,input),/mexico-city/);
});
