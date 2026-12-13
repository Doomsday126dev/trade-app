const {test}=require('node:test');
const assert=require('node:assert/strict');
const recent=require('../data/recent-release-coverage.json'),costume=require('../data/caterpie-release-coverage.json');const evidence={...recent,records:[...recent.records,...costume.records]};
const {missingReleasedEntries,loadCatalog}=require('../scripts/check-released-catalog.cjs');

test('independently sourced released identities exist in the selectable source catalog',()=>{
  assert.deepEqual(missingReleasedEntries(loadCatalog(),evidence).map(entry=>entry.id),[]);
});

test('coverage detects removal of an entire entry, not just malformed existing art',()=>{
  const complete={};
  for(const entry of evidence.records)(complete[entry.collection]??=[]).push({no:entry.no,name:entry.name});
  assert.equal(missingReleasedEntries(complete,evidence).length,0);
  for(const removed of evidence.records){
    const changed={...complete,[removed.collection]:complete[removed.collection].filter(entry=>entry.name!==removed.name)};
    assert.deepEqual(missingReleasedEntries(changed,evidence).map(entry=>entry.id),[removed.id]);
  }
});

test('ordinary species or Gigantamax cannot satisfy a Dynamax release',()=>{
  const wrong={wishlist:[],gmax:[]};
  const dynamax={...evidence,records:evidence.records.filter(entry=>entry.collection==='dynamax')};
  for(const entry of dynamax.records){wrong.wishlist.push({no:entry.no,name:entry.name});wrong.gmax.push({no:entry.no,name:entry.name});}
  assert.equal(missingReleasedEntries(wrong,dynamax).length,dynamax.records.length);
});

test('empty, duplicate and future release expectations fail closed',()=>{
  assert.throws(()=>missingReleasedEntries({}, {...evidence,records:[]}),/must not be empty/);
  assert.throws(()=>missingReleasedEntries({}, {...evidence,records:[evidence.records[0],evidence.records[0]]}),/unique/);
  assert.throws(()=>missingReleasedEntries({}, {...evidence,asOf:'2026-01-01'}),/Incomplete/);
});

test('all repaired Max sprites preserve normal/Shiny and visible gender variants in anonymous output',()=>{
 const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),window={URL};
 const context=vm.createContext({window,URL});for(const file of ['publicPokemonDex.js','spriteSlugs.js','costumeSpriteCatalog.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/domain',file),'utf8'),context);
 const api=window.PogoDomain.spriteSlugs;
 for(const entry of evidence.records.filter(r=>r.collection==='dynamax'))for(const shiny of [false,true])for(const gender of ['','m','f']){
  if(gender&&window.PogoDomain.publicPokemonDex.variantStatus(entry.name+' (Dynamax)')?.genders.length===0){
   assert.deepEqual(Array.from(api.publicSpriteUrls(entry.name+' (Dynamax)',gender,entry.no,shiny)),[]);
   continue;
  }
  const female=gender==='f'&&[111,112,464,215,461,129,130,350,415].includes(entry.no);
  const expected=`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/${shiny?'shiny/':''}${female?'female/':''}${entry.no}.png`;
  assert.deepEqual(Array.from(api.publicSpriteUrls(entry.name+' (Dynamax)',gender,entry.no,shiny)),[expected]);
 }
 const costume=window.PogoDomain.costumeSpriteCatalog;
 assert.deepEqual(Array.from(costume.resolve({name:'Pikachu (Orange Hanbok)'}).availableGenders),['f']);
 assert.deepEqual(Array.from(costume.resolution({name:'Pikachu (Orange Hanbok)',names:['Pikachu (Orange Hanbok)'],gender:'m',shiny:true}).urls),[]);
});

test('a same-label wrong species or duplicate identity fails reconciliation',()=>{
 const row=evidence.records[0];const only={...evidence,records:[row]};
 assert.throws(()=>missingReleasedEntries({[row.collection]:[{name:row.name,no:row.no+1}]},only),/Ambiguous/);
 assert.throws(()=>missingReleasedEntries({[row.collection]:[{name:row.name,no:row.no},{name:row.name,no:row.no}]},only),/Ambiguous/);
});


test('a missing public Max allowlist entry fails even when selectable source data is complete',()=>{
 const {checkPublicEligibility,loadPublicDex}=require('../scripts/check-released-catalog.cjs');
 const api=loadPublicDex();assert.doesNotThrow(()=>checkPublicEligibility(api,evidence));
 for(const missing of evidence.records.filter(r=>r.collection==='dynamax')){
   const incomplete={dynamaxBase:(name,no)=>no===missing.no?'':api.dynamaxBase(name,no)};
   assert.throws(()=>checkPublicEligibility(incomplete,evidence),/missing public Max allowlist/);
 }
});

test('GO Wild Area Dialga and Palkia are exact released genderless Max identities, not Origin forms',()=>{
 const {loadPublicDex}=require('../scripts/check-released-catalog.cjs');
 const dex=loadPublicDex(),holds=require('../data/recent-release-review-holds.json').entries;
 const checks=require('../data/catalogue-art-checks.json').records;
 for(const [no,base] of [[483,'Dialga'],[484,'Palkia']]){
  const expected=evidence.records.find(entry=>entry.id==='dynamax:'+no);
  assert.equal(expected.releasedShiny,true);
  assert.ok(expected.sources.includes('https://pokemongo.com/gowildarea/global'));
  assert.equal(holds.some(entry=>entry.id===expected.id),false);
  const name=base+' (Dynamax)',status=dex.variantStatus(name);
  assert.equal(dex.dynamaxBase(name,no),base);
  assert.equal(dex.dynamaxBase(base,no),'');
  assert.equal(dex.dynamaxBase(base+' (Origin)',no),'');
  assert.equal(dex.dynamaxBase(base+' (Origin) (Dynamax)',no),'');
  assert.equal(status.normal,'released');assert.equal(status.shiny,'released');
  assert.deepEqual(Array.from(status.genders),[]);
  for(const shiny of [false,true]){
   const url=`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/${shiny?'shiny/':''}${no}.png`;
   const proof=checks.find(entry=>entry.no===no&&entry.shiny===shiny&&entry.url===url);
   assert.equal(proof.status,'verified-bytes');
   assert.match(proof.sha256,/^[a-f0-9]{64}$/);
   assert.ok(proof.decoded);
  }
 }
});

test('Espurr is a released exact Max identity with pinned normal and Shiny art; Meowstic stays unqualified',()=>{
 const {loadPublicDex}=require('../scripts/check-released-catalog.cjs');
 const dex=loadPublicDex(),name='Espurr (Dynamax)',status=dex.variantStatus(name);
 const rec=recent.records.find(r=>r.id==='dynamax:677');
 assert.equal(rec.releasedOn,'2026-11-23');assert.equal(rec.releasedShiny,true);
 assert.ok(rec.sources.some(s=>s.includes('1y31cq4')));
 assert.equal(dex.dynamaxBase(name,677),'Espurr');
 assert.equal(dex.dynamaxBase('Espurr',677),'');
 assert.equal(dex.dynamaxBase('Meowstic (Dynamax)',678),'');
 assert.equal(dex.variantStatus('Meowstic (Dynamax)'),null);
 assert.equal(status.normal,'released');assert.equal(status.shiny,'released');
 assert.deepEqual([...status.genders].sort(),['f','m']);
 assert.equal(status.assets,undefined);
 const checks=require('../data/catalogue-art-checks.json').records;
 for(const [shiny,sha] of [[false,'5d46db46e98455d4e3b43f5c23d22706d8f1cd3920de2c0bf9a29a7e45328c41'],[true,'627527b96a24d770011e433da5d0d8061d87f3622c7ebc36ee191ad85a1cddf1']]){
  const url='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/'+(shiny?'shiny/':'')+'677.png';
  const exact=checks.find(x=>x.no===677&&x.shiny===shiny&&x.url===url);
  assert.equal(exact.sha256,sha);assert.equal(exact.status,'verified-bytes');assert.ok(exact.decoded);
 }
});


test('Gigantamax Inteleon binds its official Shiny debut to distinct pre-existing exact picture pins',()=>{
 const {checkReleasedGigantamaxArt,loadPublicDex,loadPublicSpriteRoutes}=require('../scripts/check-released-catalog.cjs');
 const dex=loadPublicDex(),sprites=loadPublicSpriteRoutes(),checks=require('../data/catalogue-art-checks.json').records;
 const row=recent.records.find(r=>r.id==='gmax:818:shiny'),only={...evidence,records:[row]};
 assert.equal(row.releasedOn,'2026-12-05');assert.equal(row.name,'Inteleon (Gigantamax)');assert.equal(row.exactHomeArtwork.id,10211);
 assert.deepEqual(missingReleasedEntries({dynamax:[{no:818,name:row.name}],wishlist:[{no:818,name:row.name}]},only),[row]);
 assert.doesNotThrow(()=>checkReleasedGigantamaxArt(dex,sprites,only,checks));
 assert.throws(()=>checkReleasedGigantamaxArt({dex:()=>0},sprites,only,checks),/missing exact public/);
 assert.throws(()=>checkReleasedGigantamaxArt(dex,sprites,only,checks.filter(r=>r.no!==10211||!r.shiny)),/Shiny artwork/);
 const duplicate=structuredClone(only);duplicate.records[0].exactHomeArtwork.shinySha256=row.exactHomeArtwork.normalSha256;
 assert.throws(()=>checkReleasedGigantamaxArt(dex,sprites,duplicate,checks),/distinct pinned/);
 const missingOfficial=structuredClone(only);missingOfficial.records[0].officialEvidence.sha256='';
 assert.throws(()=>checkReleasedGigantamaxArt(dex,sprites,missingOfficial,checks),/dated official/);
 assert.throws(()=>checkReleasedGigantamaxArt(dex,{publicSpriteUrls:()=>['base-inteleon']},only,checks),/normal artwork or public route changed/);
 assert.equal(require('../data/recent-release-review-holds.json').entries.some(x=>x.id===row.id),false);
});
