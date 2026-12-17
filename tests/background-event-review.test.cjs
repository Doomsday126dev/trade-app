'use strict';

const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const {outputs}=require('../scripts/backgrounds/december-2026-supplement.cjs');
const {additions,verifyObservation}=require('../scripts/backgrounds/reviewed-additions.cjs');
const {sha256}=require('../scripts/backgrounds/background-catalog-lib.cjs');
const {records}=require('../data/background-runtime-catalog.json');
const {eventReview}=require('../data/background-art-manifest.json');
const review=require('../data/background-event-qualifications.json');
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file));
const prefix=records.slice(0,3749),newRows=records.slice(3749,3929);
const k=r=>[r.id,r.catalogId,r.shiny].join('|');

test('the original 3,749 approvals remain byte-stable and 180 reviewed additions reuse exact registered art',()=>{
 assert.equal(sha256(JSON.stringify(prefix)),'197607577938f096d6b6c82a70dbc4a7403d36ba254fa989999f58befe572135');
 assert.equal(sha256(JSON.stringify(newRows)),'79b40a164f91686f9be7dfd733c0fd43738988a14f72ee90d9aa07b0ac5ba017');
 assert.equal(newRows.length,180);
 assert.equal(newRows.filter(r=>r.shiny).length,109);
 assert.equal(newRows.filter(r=>r.evidenceTier==='reviewed-same-event-evolution').length,80);
 assert.equal(new Set(records.slice(0,3929).map(k)).size,3929);
 assert.equal(new Set(records.slice(0,3933).map(k)).size,3933);
 assert.equal(new Set(records.slice(0,3934).map(k)).size,3934);
 assert.equal(new Set(records.slice(0,3935).map(k)).size,3935);
 assert.equal(new Set(records.slice(0,3936).map(k)).size,3936);
 assert.equal(new Set(records.slice(0,3942).map(k)).size,3942);
 assert.equal(new Set(records.slice(0,3945).map(k)).size,3945);
 assert.equal(new Set(records.map(k)).size,4024);
 assert.equal(new Set(newRows.map(r=>r.id)).size,37);
 assert.equal(new Set(newRows.map(r=>r.catalogId)).size,70);
 assert.equal(new Set(newRows.map(r=>r.id+'|'+r.catalogId)).size,116);
 const pins=new Map(prefix.map(r=>[r.id,r]));
 const normals=new Set(records.filter(r=>!r.shiny).map(k));
 for(const r of newRows){
  const {url,label,sha256:hash}=pins.get(r.id);
  assert.deepEqual([r.url,r.label,r.sha256],[url,label,hash]);
  assert(normals.has(k({...r,shiny:false})));
 }
 assert.equal(eventReview.sha256,sha256(read(eventReview.path)));
 const saved={'data/background-runtime-catalog.json':{...require('../data/background-runtime-catalog.json'),records:prefix},
  'data/background-art-manifest.json':{...require('../data/background-art-manifest.json'),recordCount:3749,assetCount:274,assets:require('../data/background-art-manifest.json').assets.slice(0,274)}};
 delete saved['data/background-art-manifest.json'].eventReview;
 const built=outputs(f=>saved[f]?Buffer.from(JSON.stringify(saved[f])):read(f));
 for(const [file,bytes] of built)assert.equal(bytes,read(file).toString());
});

test('version, form, edition and event restrictions survive the review',()=>{
 const find=(id,form)=>records.filter(r=>r.id===id&&r.catalogId===form).map(r=>r.shiny);
 const jacket=review.forms['machamp-modern-jacket'];
 for(const id of ['lc-wild-area-mexico-city-2026','lc-wild-area-sendai-2026','sb-wild-area-global-2026']){
  assert.deepEqual(find(id,jacket),[false,true]);
  assert.deepEqual(find(id,'pokemon:68:standard:legacy:Machamp'),[]);
 }
 const mexico='lc-city-safari-2023-mexico-city';
 assert.deepEqual(find(mexico,jacket),[]);
 assert.deepEqual(find(mexico,review.forms['gengar-gigantamax']),[false,true]);
 assert.deepEqual(find('lc-wild-area-mexico-city-2026',review.forms['gengar-gigantamax']),[]);
 for(const version of ['x','y','mega']){
  for(const dex of [650,651,652,653,654,655,656,657,658]){
   const id='sb-go-tour-2026-'+version;
   const rows=records.filter(r=>r.id===id&&r.catalogId.startsWith('pokemon:'+dex+':'));
   assert.deepEqual(rows.map(r=>r.shiny),[false,true]);
  }
 }
 assert.deepEqual(find('lc-gowildarea-2025-nagasaki',review.forms['ninetales-alola']),[false]);
 assert.deepEqual(find('lc-gowildarea-2025-nagasaki','pokemon:38:standard:legacy:Ninetales'),[]);
 for(const form of ['pikachu','raichu'])assert.deepEqual(find('lc-mlb-tampabayrays2',review.forms[form]),[false,true]);
 assert.deepEqual(find('lc-pokecenter-kyoto',review.forms.raichu),[false,true]);
 assert.deepEqual(find('lc-stamp-rally-2026-tokyo-minato',review.forms['lapras-spring-2023-mystic']),[]);
});

test('generation refuses unmapped forms, duplicate choices, unverified art, unsupported variants and mismatched parents',()=>{
 for(const mutate of [
  q=>q.forms['machamp-modern-jacket']='pokemon:68:standard:legacy:Machamp',
  q=>q.groups[0].entries.push({...q.groups[0].entries[0]}),
  q=>q.groups[0].artSha256='0'.repeat(64),
  q=>q.groups[0].sources=[],
  q=>q.groups[0].entries[0].providerShiny=false,
  q=>q.groups[0].sourceDate='2027-12-01',
  q=>q.groups.find(g=>g.id==='lc-gowildarea-2025-nagasaki').entries.at(-1).variant='both',
  q=>q.publisherGroups[0].firstRecord=3749,
  q=>q.publisherGroups[0].firstRecord=3932,
  q=>q.groups.flatMap(g=>g.entries).find(e=>e.parent).parent='pikachu',
  q=>q.groups.find(g=>g.event===2366).entries.reverse()
 ]){
  const q=structuredClone(review);
  mutate(q);
  assert.throws(()=>additions(file=>file===eventReview.path?Buffer.from(JSON.stringify(q)):read(file),prefix,new Set()));
 }
 const row=newRows[0];
 assert.throws(()=>additions(read,prefix,new Set([JSON.stringify([row.id,row.catalogId,row.shiny])])),/withdrawn/);
 const changed=structuredClone(require('../data/background-runtime-catalog.json'));
 changed.records.at(-1).label='Wrong artwork';
 assert.throws(()=>outputs(file=>file==='data/background-runtime-catalog.json'?Buffer.from(JSON.stringify(changed)):read(file)),/approvals changed/);
});

test('fresh public evidence must agree on the event, species, costume, evolution and joint Shiny flags',()=>{
 const group=review.groups[0];
 const observation={entries:[{id:group.id,events:[{id:4337,title:group.eventName,start:'2026-11-06',pokemon:[['machamp-modern-jacket',68,true,false,true]]}]}]};
 const q={groups:[group]};
 verifyObservation(q,observation);
 for(const i of [1,2,3,4]){
  const altered=structuredClone(observation);
  const tuple=altered.entries[0].events[0].pokemon[0];
  tuple[i]=i===1?67:!tuple[i];
  assert.throws(()=>verifyObservation(q,altered));
 }
});

test('November partner research has its own design and both exact costumes in both variants',()=>{
 const light=records.slice(3929,3933);
 assert.equal(light.length,4);
 const hash='48906c26ec4b3f6ac9f50f9c2ce2d6971e83342cc8d6eca7f4615bf71cbccdc1';
 const expected=['Kurta','Saree'].flatMap(name=>[false,true].map(shiny=>['pokemon:25:standard:legacy:Pikachu%20('+name+')',shiny]));
 assert.deepEqual(light.map(r=>[r.catalogId,r.shiny]),expected);
 for(const r of light){
  assert.equal(r.sha256,hash);
  assert.equal(r.id,'serebii:festivaloflights');
  assert.equal(sha256(read(r.url)),hash);
  const march=prefix.find(t=>t.id==='sb-festivalofcolors-2026'&&t.catalogId===r.catalogId&&t.shiny===r.shiny);
  assert.notEqual(march.sha256,r.sha256);
 }
 assert.throws(()=>outputs(f=>f===light[0].url?Buffer.from('truncated'):read(f)));
 for(const mutate of [
  g=>g.entries[0].jointShiny=null,
  g=>g.sources=['spec','serebii'],
  g=>g.asset.sourceUrl=g.asset.sourceUrl.replace('festivaloflights','festivalofcolors')
 ]){
  const q=structuredClone(review);
  mutate(q.publisherGroups[0]);
  assert.throws(()=>outputs(file=>file===eventReview.path?Buffer.from(JSON.stringify(q)):read(file)));
 }
});

test('the GO Lab Timed Research qualifies only the exact Shiny Assistant on the existing card',()=>{
 const id='lc-pokecenter-golab',catalogId='pokemon:25:costume:PIKACHU_ANNIVERSARY_2026';
 assert.equal(sha256(JSON.stringify(records.slice(0,3933))),'1ac70371ee401c5b428e1217bf1c34ca41b249d95a9c81061cde6144fcd57aa1');
 const normal=prefix.find(r=>r.id===id&&r.catalogId===catalogId&&!r.shiny);
 assert.ok(normal);
 assert.deepEqual(records.slice(3933,3934),[{...normal,shiny:true,evidenceTier:'reviewed-exact-event-variant'}]);
 const lab=review.groups.find(g=>g.id===id);
 assert.equal(lab.event,4265);
 assert.equal(lab.rewardDate,'2026-10-09');
 assert.deepEqual(lab.sources,['labShop','labGuide']);
 assert.equal(review.sources.labShop.url,'https://shop.pokemon.co.jp/ja/shop/common/events/202610/000604.html?shop=pokemoncenter-megatokyo');
 assert.equal(review.sources.labGuide.url,'https://pokemongo-raku.com/post164497');
 for(const mutate of [
  g=>g.sources.pop(),g=>g.sources.shift(),g=>g.entries[0].costume=false,g=>g.entries[0].providerShiny=false,
  g=>g.rewardDate='2026-07-01',g=>g.entries[0].jointShiny='raid',g=>g.entries[0].slug='pikachu',
  g=>g.event=4266
 ]){
  const q=structuredClone(review);mutate(q.groups.find(g=>g.id===id));
  assert.throws(()=>additions(file=>file===eventReview.path?Buffer.from(JSON.stringify(q)):read(file),prefix,new Set()));
 }
});

test('the matching Fukuoka catch and journal qualify only Shiny Gigantamax Toxtricity',()=>{
 const id='lc-gowildarea-2024-fukuoka',catalogId='pokemon:849:gmax:legacy:Toxtricity%20(Gigantamax)';
 assert.equal(sha256(JSON.stringify(records.slice(0,3934))),'837d30769893cd664b11fea74f8c58d328d58f36301d01115126159bfb57671f');
 const normal=prefix.find(r=>r.id===id&&r.catalogId===catalogId&&!r.shiny);
 assert.ok(normal);
 assert.equal(normal.sha256,'47c5722efda66623c4f3c33b1f6c10c2ef43cfbcd85df62994dab080bc7de8d7');
 assert.deepEqual(records.slice(3934,3935),[{...normal,shiny:true,evidenceTier:'reviewed-exact-event-variant'}]);
 assert.deepEqual(records.filter(r=>r.id===id&&r.category==='dynamax').map(r=>r.shiny),[false,false]);
 const g=review.groups.find(g=>g.id===id);
 const entry=g.entries.find(e=>e.slug==='toxtricity-gigantamax');
 assert.equal(g.event,2234);
 assert.deepEqual(entry.proof,{
   "date": "2024-11-17",
   "localTime": "13:23",
   "cp": 1424,
   "card": "https://ameblo.jp/katyan1114/image-12880877371-15528768212.html",
   "journal": "https://ameblo.jp/katyan1114/image-12880877371-15528905698.html"
 });
 for(const mutate of [
  e=>delete e.proof,e=>delete e.proof.card,e=>e.proof.journal=e.proof.card,e=>e.proof.cp=1430,
  e=>e.proof.date='2024-11-23',e=>e.proof.localTime='13:16',e=>e.record=3934,
  e=>e.variant='normal',e=>e.providerShiny=false,e=>e.jointShiny='global',
  (e,g)=>g.sources.pop(),(e,g)=>g.event=2235,(e,g,q)=>q.sources.fukuokaIndex=q.index,
  (e,g,q)=>q.sources.fukuokaReport.sha256='0'.repeat(64)
 ]){
  const q=structuredClone(review),g=q.groups.find(g=>g.id===id);
  mutate(g.entries.find(e=>e.slug==='toxtricity-gigantamax'),g,q);
  assert.throws(()=>additions(file=>file===eventReview.path?Buffer.from(JSON.stringify(q)):read(file),prefix,new Set()));
 }
});

test('the July Times Square Shiny Mewtwo is separate from other New York and global artwork',()=>{
 const id='lc-times-square-2026',catalogId='pokemon:150:standard:legacy:Mewtwo';
 assert.equal(sha256(JSON.stringify(records.slice(0,3935))),'e2a7bef184c97d1d3cd87ee9ef0baeac3fc706f917982e5900e640f36931ea3e');
 const normal=prefix.find(r=>r.id===id&&r.catalogId===catalogId&&!r.shiny);
 assert.ok(normal);
 assert.equal(normal.sha256,'e6b79156c8502ac2598cc8ac2ff10f88e1e11129b238cded423f2990207c20ac');
 assert.deepEqual(records.slice(3935,3936),[{...normal,shiny:true,evidenceTier:'reviewed-exact-event-variant'}]);
 assert.deepEqual(records.filter(r=>r.id===id).map(k),[id+'|'+catalogId+'|false',id+'|'+catalogId+'|true']);
 assert.notEqual(records.find(r=>r.id==='sb-gofest2026-mewtwo'&&r.catalogId===catalogId&&r.shiny).sha256,normal.sha256);
 const g=review.groups.find(g=>g.id===id);
 assert.deepEqual([g.event,g.sourceDate,g.sources],[4278,'2026-07-09',['nycPress','nycIndex','nycCatch']]);
 assert.equal(review.sources.nycCatch.url,'https://www.comicsbeat.com/pokemon-go-lit-up-new-york-from-times-square-to-bryant-park/');
 assert.match(review.sources.nycCatch.representation,/Rendered text/);
 for(const mutate of [
  (e,g)=>g.sources.shift(),(e,g)=>g.sources.pop(),(e,g)=>g.sources.splice(1,1),
  (e,g)=>g.event=4279,(e,g)=>g.sourceDate='2026-08-13',e=>e.providerShiny=false,
  e=>e.jointShiny='global',e=>e.record=3935,e=>e.slug='pikachu',e=>e.costume=true,
  (e,g,q)=>q.sources.nycCatch=q.sources.nycIndex,(e,g,q)=>delete q.sources.nycCatch.representation,
  (e,g,q)=>q.sources.nycCatch.sha256='1'.repeat(64)
 ]){
  const q=structuredClone(review),g=q.groups.find(g=>g.id===id);
  mutate(g.entries[0],g,q);
  assert.throws(()=>additions(file=>file===eventReview.path?Buffer.from(JSON.stringify(q)):read(file),prefix,new Set()));
 }
});

test('Chicago Complete keeps Spark’s accessory and its two evolutions on the Chicago skyline',()=>{
 const id='lc-go-fest-2026-chicago',group=review.groups.find(g=>g.id===id);
 assert.equal(sha256(JSON.stringify(records.slice(0,3936))),'d908f6ef0ab3ef2c6def75488abe1233713b6d0c91e73decd7d1bd41b618b4df');
 assert.equal(group.event,2225);
 assert.deepEqual(group.sources,['chiIndex','chiWiki','chiCatch']);
 const art='19ba0e0fdcf8a7cd1c370c27e58623da03df4733c606e294778f2c543a7b2c6f';
 const identities=['pokemon:239:standard:legacy:Elekid%20(Spark)','pokemon:125:standard:legacy:Electabuzz%20Spark%20motif',
  'pokemon:466:standard:legacy:Electivire%20Spark%20motif'];
 const choices=records.slice(3936,3942);
 assert.deepEqual(choices.map(k),identities.flatMap(c=>[id+'|'+c+'|false',id+'|'+c+'|true']));
 for(const row of choices){
  assert.equal(row.sha256,art);
  assert.equal(sha256(read(row.url)),art);
  const team=records.find(r=>r.id==='sb-team-leader-yellow'&&r.catalogId===row.catalogId&&r.shiny===row.shiny);
  assert(team&&team.sha256!==art);
  assert.equal(row.evidenceTier,row.catalogId===identities[0]?'reviewed-exact-event-variant':'reviewed-same-event-evolution');
 }
 for(const mutate of [
  g=>g.event=2226,g=>g.sources.pop(),g=>g.sources.shift(),g=>g.sources.splice(1,1),
  g=>g.entries[0].costume=false,g=>g.entries[0].jointShiny='team-pass',g=>g.entries[0].providerShiny=false,
  g=>g.entries[0].variant='normal',g=>g.entries[1].parent='pikachu',g=>g.entries[1].record=3938,
  g=>g.entries[2].providerShiny=false,g=>g.entries.reverse(),(g,q)=>q.sources.chiWiki=q.sources.chiIndex,
  (g,q)=>q.sources.chiCatch.sha256='0'.repeat(64)
 ]){
  const q=structuredClone(review);mutate(q.groups.find(g=>g.id===id),q);
  assert.throws(()=>additions(file=>file===eventReview.path?Buffer.from(JSON.stringify(q)):read(file),prefix,new Set()));
 }
});

test('the initial Valor catch alone authorizes only the ordinary Bulbasaur party hat family',()=>{
 const id='sb-team-leader-red';
 assert.equal(sha256(JSON.stringify(records.slice(0,3942))),'fe728170efe275ba0bf1909f4309e0c86213cb0178c95cae941d858c9e0c1b66');
 const forms=['pokemon:1:standard:legacy:Bulbasaur%20(Red%20Party)','pokemon:2:standard:legacy:Ivysaur%20Party%20Hat',
  'pokemon:3:standard:legacy:Venusaur%20Party%20Hat'];
 const appended=records.slice(3942,3945);
 assert.deepEqual(appended.map(k),forms.map(c=>id+'|'+c+'|false'));
 for(const row of appended){
  assert.equal(row.sha256,'9004dc3243d48bdaeb265c5ec8f49497a35cae97b6e22e1c2f87e1b11fe33452');
  assert.equal(sha256(read(row.url)),row.sha256);
 }
 const starters=require('../data/background-review-holds.json').holds.filter(r=>r.backgroundId.startsWith('sb-team-leader-')&&r.sourceVariant.endsWith('-jan-2020'));
 assert.equal(starters.length,27);
 for(const {backgroundId,catalogId} of starters){
  const matches=records.slice(0,3945).filter(r=>r.id===backgroundId&&r.catalogId===catalogId);
  assert.deepEqual(matches.map(r=>r.shiny),backgroundId===id&&forms.includes(catalogId)?[false]:[]);
 }
 for(const mutate of [
  g=>g.event=4311,g=>g.sourceDate='2026-07-01',g=>g.sources.pop(),g=>g.sources.splice(3,1),
  g=>g.entries[1].costume=false,g=>g.entries[1].variant='both',g=>g.entries[1].record=3942,
  g=>g.entries[2].parent='bulbasaur',g=>g.entries[3].variant='both',
  (g,q)=>q.sources.valorCatch=q.sources.valorIndex,(g,q)=>q.sources.ninth=q.sources.eighth
 ]){
  const q=structuredClone(review);mutate(q.groups.find(g=>g.event===4310),q);
  assert.throws(()=>additions(file=>file===eventReview.path?Buffer.from(JSON.stringify(q)):read(file),prefix,new Set()));
 }
});

test('the 77 indexed follow-ups add both colors only on the evidenced event and exact form',()=>{
 const prior=records.slice(0,3945),latest=records.slice(3945,4022);
 assert.equal(sha256(JSON.stringify(prior)),'32d87a8f1b51f415563dc5f5cc25bb835423a39e5a27e7dcca8f2e5d686713ea');
 const cards=new Map(prefix.map(r=>[r.id,r]));
 const holds=require('../data/background-review-holds.json').holds;
 const expected=[];
 function expectChoice(id,slug,shiny){
  const {catalogId}=holds.find(r=>r.backgroundId===id&&r.sourceVariant===slug);
  expected.push(k({id,catalogId,shiny}));
 }
 for(const id of ['lc-esa-cite-de-espace','lc-esa-ciudaddelasartes','esa-euro-space-center',
  'lc-esa-space-center-germany','lc-esa-science-museum-london','lc-esa-spaceexpo-nl']){
  for(const slug of ['elgyem','beheeyem'])for(const shiny of [false,true])expectChoice(id,slug,shiny);
 }
 for(const color of ['red','blue','yellow']){
  const id='sb-team-leader-'+color;
  const starters=holds.filter(h=>h.backgroundId===id&&h.sourceVariant.endsWith('-jan-2020'));
  assert.equal(starters.length,9);
  for(const {sourceVariant:slug,catalogId} of starters){
   for(const shiny of [false,true])if(!prior.some(r=>k(r)===k({id,catalogId,shiny})))expectChoice(id,slug,shiny);
   assert.deepEqual(records.filter(r=>r.catalogId===catalogId&&r.id===id).map(r=>r.shiny),[false,true]);
  }
  assert(!latest.some(r=>r.id===id&&/visor|dynamax|shadow/i.test(r.catalogId)));
 }
 for(const slug of ['pikachu','raichu'])expectChoice('lc-mlb-tampabayrays2',slug,true);
 assert.equal(expected.length,77);
 assert.deepEqual(latest.map(k).sort(),expected.sort());
 assert.equal(latest.filter(r=>r.shiny).length,41);
 assert.equal(latest.filter(r=>r.evidenceTier==='reviewed-same-event-evolution').length,47);
 for(const row of latest){
  const {url,label,sha256:hash}=cards.get(row.id);
  assert.deepEqual([row.url,row.label,row.sha256],[url,label,hash]);
  assert.equal(sha256(read(url)),hash);
 }
});

test('each extension requires the independent evidence for that form, color and location',()=>{
 for(const [event,mutate] of [
  [4325,g=>g.id='lc-esa-cite-de-espace'],[4326,g=>g.entries[2].parent='lunatone'],
  [4327,g=>g.entries[1].costume=true],[4328,g=>g.sources.splice(2,1)],
  [4329,g=>g.entries[2].providerShiny=false],[4330,g=>g.sourceDate='2026-08-01'],
  [4325,(g,r)=>r.sources.esaTasks.sha256='0'.repeat(64)],
  [4310,g=>g.sources.pop()],[4310,g=>g.entries[4].providerShiny=false],
  [4311,g=>g.entries[2].parent='ivysaur-jan-2020'],[4311,g=>g.entries[1].costume=false],
  [4312,g=>g.entries[3].variant='normal'],[4312,g=>g.entries[4].slug='charmander'],
  [4312,(g,r)=>r.sources.releaseIndex=r.sources.eventIndex],
  [4332,g=>g.id='lc-mlb-tampabayrays'],[4332,g=>g.sources.splice(1,1)],
  [4332,g=>g.entries[1].parent='pikachu-anniversary-2026'],[4332,g=>g.entries[0].record++],
  [4332,(g,r)=>r.sources.rewardIndex.url=r.sources.league.url],
  [4332,(g,r)=>r.sources.eventIndex.sha256='a'.repeat(64)]
 ]){
  const copy=structuredClone(review);
  mutate(copy.groups.find(g=>g.event===event),copy);
  assert.throws(()=>additions(file=>file===eventReview.path?Buffer.from(JSON.stringify(copy)):read(file),prefix,new Set()),event+' '+mutate);
 }
});

test('two later Special Research claims preserve the original event flags and both normal records',()=>{
 assert.equal(sha256(JSON.stringify(records.slice(0,4022))),'66b54340cb4658e42c62cab6e640f95a4cdf3bfcefd0a43326bef954b926ac66');
 for(const [i,slug] of ['solgaleo','lunala'].entries()){
  const id='sb-go-fest-2024-'+['radiance','umbra'][i],event=2336+i;
  const g=review.groups.find(t=>t.event===event);
  const exact=prefix.filter(r=>r.id===id);
  assert.equal(exact.length,1);
  assert.equal(exact[0].shiny,false);
  assert.equal(exact[0].catalogId,review.forms[slug]);
  assert.equal(sha256(read(exact[0].url)),exact[0].sha256);
  assert.deepEqual(records[4022+i],{...exact[0],shiny:true,evidenceTier:'reviewed-exact-event-variant'});
  const source={id:event,title:g.eventName,start:'2024-07-13',pokemon:[[slug,791+i,false,false,false]]};
  verifyObservation({groups:[g]},{entries:[{id,events:[source]}]});
  source.pokemon[0][2]=true;
  assert.throws(()=>verifyObservation({groups:[g]},{entries:[{id,events:[source]}]}));
  for(const mutate of [
   g=>g.id='lc-go-fest-2024-madrid',g=>g.event=2337-i,g=>g.sourceDate='2026-07-11',
   g=>g.entries[0].providerShiny=true,g=>g.entries[0].jointShiny='raid',g=>g.entries[0].costume=true,
   g=>g.entries[0].record=4023+1-i,g=>g.entries[0].slug=i?'solgaleo':'lunala',
   (g,r)=>r.sources.oldTicket.url=r.sources.esa.url,
   (g,r)=>r.sources[g.sources.at(-1)].sha256='9'.repeat(64),
   (g,r)=>r.groups[0].entries[0].jointShiny='retained-ticket-research',
   ...g.sources.map(ref=>g=>g.sources.splice(g.sources.indexOf(ref),1))
  ]){
   const q=structuredClone(review);
   mutate(q.groups.find(t=>t.event===event),q);
   assert.throws(()=>additions(file=>file===eventReview.path?Buffer.from(JSON.stringify(q)):read(file),prefix,new Set()));
  }
 }
 for(const card of ['lc-go-fest-2024-madrid','lc-go-fest-2024-sendai','lc-go-fest-2024-new-york','sb-gofest2026-global']){
  for(const form of [review.forms.solgaleo,review.forms.lunala])
   assert.deepEqual(records.filter(r=>r.id===card&&r.catalogId===form).map(r=>r.shiny),[false]);
 }
});
