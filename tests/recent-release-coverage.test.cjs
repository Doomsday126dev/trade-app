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
  const female=gender==='f'&&[111,112,464,215,461,129,130,350,415,678].includes(entry.no);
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

test('Espurr is a released exact Max identity with pinned normal and Shiny art and cannot qualify another species',()=>{
 const {loadPublicDex}=require('../scripts/check-released-catalog.cjs');
 const dex=loadPublicDex(),name='Espurr (Dynamax)',status=dex.variantStatus(name);
 const rec=recent.records.find(r=>r.id==='dynamax:677');
 assert.equal(rec.releasedOn,'2026-11-23');assert.equal(rec.releasedShiny,true);
 assert.ok(rec.sources.some(s=>s.includes('1y31cq4')));
 assert.equal(dex.dynamaxBase(name,677),'Espurr');
 assert.equal(dex.dynamaxBase('Espurr',677),'');
 assert.equal(dex.dynamaxBase(name,678),'');
 assert.equal(dex.dynamaxBase('Meowstic (Dynamax)',677),'');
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
 const {checkReleasedFormArt,loadPublicDex,loadPublicSpriteRoutes}=require('../scripts/check-released-catalog.cjs');
 const dex=loadPublicDex(),sprites=loadPublicSpriteRoutes(),checks=require('../data/catalogue-art-checks.json').records;
 const row=recent.records.find(r=>r.id==='gmax:818:shiny'),only={...evidence,records:[row]};
 assert.equal(row.releasedOn,'2026-12-05');assert.equal(row.name,'Inteleon (Gigantamax)');assert.equal(row.exactHomeArtwork.id,10211);
 assert.deepEqual(missingReleasedEntries({dynamax:[{no:818,name:row.name}],wishlist:[{no:818,name:row.name}]},only),[row]);
 assert.doesNotThrow(()=>checkReleasedFormArt(dex,sprites,only,checks));
 assert.throws(()=>checkReleasedFormArt({dex:()=>0},sprites,only,checks),/missing exact public/);
 assert.throws(()=>checkReleasedFormArt(dex,sprites,only,checks.filter(r=>r.no!==10211||!r.shiny)),/Shiny artwork/);
 const duplicate=structuredClone(only);duplicate.records[0].exactHomeArtwork.shinySha256=row.exactHomeArtwork.normalSha256;
 assert.throws(()=>checkReleasedFormArt(dex,sprites,duplicate,checks),/distinct pinned/);
 const missingOfficial=structuredClone(only);missingOfficial.records[0].officialEvidence.sha256='';
 assert.throws(()=>checkReleasedFormArt(dex,sprites,missingOfficial,checks),/dated official/);
 assert.throws(()=>checkReleasedFormArt(dex,{publicSpriteUrls:()=>['base-inteleon']},only,checks),/normal artwork or public route changed/);
 assert.equal(require('../data/recent-release-review-holds.json').entries.some(x=>x.id===row.id),false);
});

test('each released Dynamax route requires distinct verified pixels including every visible gender',()=>{
  const {checkReleasedDynamaxArt,loadPublicDex,loadPublicSpriteRoutes}=require('../scripts/check-released-catalog.cjs');
  const dex=loadPublicDex(),sprites=loadPublicSpriteRoutes();
  const checks=require('../data/catalogue-art-checks.json').records;
  const run=(rows,api=sprites)=>checkReleasedDynamaxArt(dex,api,evidence,rows);
  run(checks);
  const proof=checks.find(x=>x.variant==='shiny/female/130.png');
  const male=checks.find(x=>x.variant==='shiny/130.png');
  const without=checks.filter(x=>x!==proof);
  for(const change of [
    [],[proof,proof],[{...proof,decoded:false}],[{...proof,no:129}],[{...proof,shiny:false}],
    [{...proof,gender:''}],[{...proof,url:male.url}],[{...proof,sha256:male.sha256}],
    [{...proof,pixelHash:male.pixelHash}],[{...proof,pixelHash:'zz'}],[{...proof,pixelHash:100}],[{...proof,visiblePixels:0}]
  ])assert.throws(()=>run([...without,...change]),/Dynamax proof failed: dynamax:130/);
  assert.throws(()=>run(checks,{...sprites,publicSpriteUrls(name,gender,no,shiny){
    return sprites.publicSpriteUrls(name,no===130?'m':gender,no,shiny);
  }}),/Dynamax proof failed: dynamax:130/);
});

test('a Max debut alone does not make an evolution available to anonymous shares',()=>{
 const {runtimeSource}=require('../scripts/generate-public-sprite-dex.cjs');
 const window={};
 const name='Espurr (Dynamax)';
 const runtime=runtimeSource({
   rows:[{name,no:677},{name:'Meowstic',no:678}],dynamaxIndexes:[0],
   eligibility:[{name,normal:'released',shiny:'released',genders:['f','m']}]
 });
 require('node:vm').runInNewContext(runtime,{window});
 const dex=window.PogoDomain.publicPokemonDex;
 assert.equal(dex.dynamaxBase(name,677),'Espurr');
 assert.equal(dex.dex('Meowstic'),678);
 assert.equal(dex.dynamaxBase('Meowstic (Dynamax)',678),'');
 assert.equal(dex.variantStatus('Meowstic (Dynamax)'),null);
});

test('Meowstic is a separately evidenced Max evolution with four distinct decoded routes',()=>{
 const {loadPublicDex,loadPublicSpriteRoutes}=require('../scripts/check-released-catalog.cjs');
 const dex=loadPublicDex(),api=loadPublicSpriteRoutes(),name='Meowstic (Dynamax)';
 const rec=recent.records.find(r=>r.id==='dynamax:678'),status=dex.variantStatus(name);
 assert.ok(rec);
 assert.equal(rec.releasedOn,'2026-11-23');
 assert.equal(rec.releasedShiny,true);
 assert.ok(rec.sources.includes('https://www.serebii.net/pokemongo/maxbattles.shtml'));
 assert.ok(rec.sources.includes('https://www.dittobase.com/pokemon-go/pokedex/meowstic-dynamax'));
 assert.equal(dex.dynamaxBase(name,678),'Meowstic');
 for(const label of ['Espurr (Dynamax)','Meowstic','Meowstic (Gigantamax)'])assert.equal(dex.dynamaxBase(label,678),'');
 assert.equal(status.normal,'released');assert.equal(status.shiny,'released');
 assert.deepEqual(Array.from(status.genders).sort(),['f','m']);
 const proofs=require('../data/catalogue-art-checks.json').records;
 const hashes=new Set();
 for(const shiny of [false,true])for(const gender of ['m','f']){
   const url='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/'+
     (shiny?'shiny/':'')+(gender==='f'?'female/':'')+'678.png';
   assert.deepEqual(Array.from(api.publicSpriteUrls(name,gender,678,shiny)),[url]);
   hashes.add(proofs.find(p=>p.url===url&&p.no===678&&p.decoded).sha256);
 }
 assert.equal(hashes.size,4);
});

test('Sendai form releases require the right identity, dated encounter or evolution, and exact normal and Shiny images',()=>{
 const {loadPublicDex,loadPublicSpriteRoutes,checkReleasedFormArt}=require('../scripts/check-released-catalog.cjs');
 const dex=loadPublicDex(),sprites=loadPublicSpriteRoutes();
 const checks=require('../data/catalogue-art-checks.json').records;
 const holds=require('../data/recent-release-review-holds.json').entries;
 const names=[
   ['form:705:hisuian','H-Sliggoo',705,10241,'wishlist','encounter',['f','m']],
   ['form:706:hisuian','H-Goodra',706,10242,'wishlist','evolution',[]],
   ['gmax:884','Duraludon (Gigantamax)',884,10225,'gmax','max-battle',['f','m']]
 ];
 for(const [id,name,no,artId,collection,method,genders] of names){
   const row=recent.records.find(r=>r.id===id);
   assert.ok(row,name+' is absent from the verified register');
   assert.deepEqual([row.name,row.no,row.exactHomeArtwork.id,row.collection],[name,no,artId,collection]);
   assert.equal(row.releasedOn,'2026-11-06');assert.equal(row.releasedShiny,true);
   assert.equal(row.officialEvidence.url,'https://pokemongo.com/gowildarea/sendai/gameplay');
   assert.equal(row.officialEvidence.method,method);
   assert.equal(holds.some(x=>x.id===id),false);
   assert.equal(dex.variantStatus(name).normal,'released');assert.equal(dex.variantStatus(name).shiny,'released');
   assert.deepEqual([...dex.variantStatus(name).genders],genders);
   const run=(change={},receipts=checks)=>checkReleasedFormArt(dex,sprites,{records:[{...row,...change}]},receipts);
   run();
   assert.throws(()=>run({no:row.no+1}),/public/);
   assert.throws(()=>run({releasedOn:'2026-11-05'}),/dated/);
   assert.throws(()=>run({officialEvidence:{...row.officialEvidence,url:'https://pokemongo.com/news/'}}),/dated/);
   assert.throws(()=>run({officialEvidence:{...row.officialEvidence,method:'encounter-or-evolution'}}),/dated/);
   assert.throws(()=>run({exactHomeArtwork:{...row.exactHomeArtwork,id:no}}),/form/);
   const exact=checks.find(r=>r.no===artId&&r.shiny&&r.url.includes('/home/shiny/'));
   assert.ok(exact);
   const others=checks.filter(r=>r!==exact);
   assert.throws(()=>run({},others),/Shiny artwork/);
   assert.throws(()=>run({},[...others,{...exact,sourceCommit:'e'.repeat(40)}]),/Shiny artwork/);
   for(const shiny of [false,true])for(const gender of ['',...genders]){
     const url=sprites.publicSpriteUrls(name,gender,no,shiny)[0];
     assert.equal(url,'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/'+(shiny?'shiny/':'')+artId+'.png');
   }
 }
 const regional=require('../data/regional-species-coverage.json').records.find(r=>r.id===10242);
 assert.equal(regional.releaseState,'released');
 assert.equal(regional.shinyReleaseState,'released');
 assert.equal(regional.eligibleForTradeCatalogue,true);
 for(const id of ['form:571:hisuian-shiny','winter-holiday-2026:costumes-and-rolycoly'])
   assert.ok(holds.some(x=>x.id===id),id);
});

test('three Alolan forms share their own exact models and keep distinct Kanto female art',()=>{
 const regional=require('../data/regional-species-coverage.json');
 const review=regional.sharedGenderArtwork;
 const forms=[...require('../data/public-form-sprite-identities.json').records,...regional.records];
 const evidence=require('../data/catalogue-art-checks.json').records;
 const sprites=require('../scripts/check-released-catalog.cjs').loadPublicSpriteRoutes();
 const prefix='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/';
 const checks=new Set();
 assert.deepEqual(review.models.map(m=>[m.no,m.id]),[[19,10091],[20,10092],[26,10100]]);
 assert.equal(new Set(review.sources.map(url=>new URL(url).hostname)).size,2);
 for(const row of review.models){
  const form=forms.find(f=>f.id===row.id);
  assert.equal(form.speciesId,row.no);
  const kanto=form.name.slice(2);
  assert.equal(sprites.verifiedEquivalentSpriteUrl(form.name,25,'f',true),'');
  for(const shiny of [false,true]){
   const base=prefix+(shiny?'shiny/':''),url=base+row.id+'.png';
   const art=evidence.find(r=>r.url===url);
   assert.equal(art.status,'verified-bytes');assert.equal(art.decoded,true);
   assert.equal(art.sha256,shiny?row.shinySha256:row.normalSha256);checks.add(art.sha256);
   assert.equal(sprites.publicSpriteUrls(kanto,'f',row.no,shiny)[0],base+'female/'+row.no+'.png');
   for(const name of [form.name,...form.aliases]){
    const identity=sprites.spriteSemanticIdentity(name,'f',row.no);
    assert.equal(identity.genderEquivalent,true,name);
    assert.equal(identity.exactRequired,true,name);
    for(const gender of ['','m','f'])assert.deepEqual(Array.from(sprites.publicSpriteUrls(name,gender,row.no,shiny)),[url],name);
   }
  }
 }
 assert.equal(checks.size,6);
 const id='form:20:alolan-female-art',history=require('../data/recent-release-review-holds.json');
 const previous=history.resolvedReviews.find(row=>row.id===id);
 assert.equal(history.entries.some(row=>row.id===id),false);
 assert.equal(previous.prior.id,id);
 assert.equal(previous.prior.artState,'female-art-qualification-source-blocked');
 assert.equal(regional.records.find(r=>r.id===10092).genderArtworkReview.prior.http,403);
});

test('release evidence stays specific to the event, Minior core and color variant',()=>{
 const {loadPublicDex,loadPublicSpriteRoutes}=require('../scripts/check-released-catalog.cjs');
 const dex=loadPublicDex(),sprites=loadPublicSpriteRoutes();
 const status=require('../data/reviewed-variant-status.json').records;
 const proofs=require('../data/catalogue-reviewed-assets.json').records;
 const released=[
   ['Meltan (Dynamax)','2026-11-09','released'],
   ['Regidrago (Dynamax)','2026-11-09','released'],
   ['Melmetal (Dynamax)','2026-11-09','released'],
   ['Minior (Yellow Core)','2026-11-14','unverified'],
   ['Minior (Red Core)','2026-12-11','unverified'],
   ['Minior (Blue Core)','2026-12-11','unverified'],
   ['Pikachu (PokeXciting Philippines)','2026-09-12','announced']
 ];
 for(const [name,date,shiny] of released){
   const entry=status.find(x=>x.name===name),api=dex.variantStatus(name);
   assert.equal(api.normal,'released',name);
   assert.equal(api.shiny,shiny,name);
   assert.equal(entry.releasedOn,date,name);
   assert.ok(entry.releaseEvidence.some(url=>url.startsWith('https://pokemongo.com/news/')));
   if(entry.category==='costume'){
     assert.ok(entry.releaseEvidence.includes('https://pokemongo.com/news/event-apac-stamp-rally-2026'));
     const receipt=require('../data/costume-release-evidence.json').entries.find(r=>r.catalogName===name);
     assert.equal(receipt.releaseDate,date);
   }else{
     const proof=proofs.find(x=>x.names[0]===name);
     assert.equal(proof.normalRelease,api.normal);assert.equal(proof.shinyRelease,api.shiny);
     for(const url of entry.releaseEvidence)assert.ok(proof.evidence.some(r=>r.url===url),url);
     for(const isShiny of [false,true]){
       const url=sprites.publicSpriteUrls(name,'',entry.no,isShiny);
       assert.deepEqual(Array.from(url),[proof.assets[isShiny?'shiny':'default']]);
     }
   }
 }
 for(const color of ['Indigo','Orange','Violet']){
   const entry=dex.variantStatus('Minior ('+color+' Core)');
   assert.deepEqual([entry.normal,entry.shiny],['announced','unverified']);
 }
 const bangkok=dex.variantStatus('Pikachu (PokeXciting Thailand)');
 assert.deepEqual([bangkok.normal,bangkok.shiny],['announced','announced']);
});

test('named release corroboration resolves exact variants and keeps unmatched siblings on hold',()=>{
 const {loadPublicDex,loadPublicSpriteRoutes}=require('../scripts/check-released-catalog.cjs');
 const dex=loadPublicDex(),sprites=loadPublicSpriteRoutes();
 const status=require('../data/reviewed-variant-status.json').records;
 const proofs=require('../data/catalogue-reviewed-assets.json').records;
 const corroborated=new Map([
   ["Gastrodon (West Sea)", "/pokemon/423-West_Sea"],
   ["Gastrodon (East Sea)", "/pokemon/423-East_Sea"],
   ["Darmanitan (Galarian Form)", "/pokemon/555-Galarian_Standard"],
   ["Sawsbuck (Autumn Form)", "/pokemon/586-Autumn"],
   ["Sawsbuck (Winter Form)", "/pokemon/586-Winter"],
   ["Sawsbuck (Summer Form)", "/pokemon/586-Summer"],
   ["Aegislash (Shield Forme)", "/pokemon/681-Shield_Form"],
   ["Maushold (Family of Four)", "/pokemon/925-Family_Of_Four"],
   ["Maushold (Family of Three)", "/pokemon/925-Family_Of_Three"],
   ["Dudunsparce (Three-Segment Form)", "/pokemon/982-Three-Segment_Form"],
   ["Dudunsparce (Two-Segment Form)", "/pokemon/982-Two-Segment_Form"],
   ["Sinistea (Antique Form)", "/pokemon/854-Antique"],
   ["Polteageist (Antique Form)", "/pokemon/855-Antique"],
   ["Houndstone", "/pokemon/972"],
   ["Crobat (Top hat)", "/Pokedex/169"],
   ["Golbat (Top hat)", "/Pokedex/42"],
   ["Polteageist (Halloween Bow - Phony Form)", "/Pokedex/855"],
   ["Polteageist (Halloween Bow - Antique Form)", "/Pokedex/855"]
 ]);
 const local=new Set();
 for(const [name,identity] of corroborated){
   const entry=status.find(x=>x.name===name),api=dex.variantStatus(name);
   assert.deepEqual([entry.normal,entry.shiny,api.normal,api.shiny],Array(4).fill('released'),name);
   const costume=identity.startsWith('/Pokedex/');
   const link=costume?'https://pokemongo-eclj.azurewebsites.net':'https://db.pokemongohub.net';
   assert.ok(entry.releaseEvidence.includes(link+identity),name);
   assert.ok(entry.releaseEvidence.includes('https://www.serebii.net/pokemongo/shiny.shtml'),name);
   if(costume){
     assert.equal(entry.releasedOn,'2026-10-27',name);
     assert.ok(entry.releaseEvidence.includes('https://www.serebii.net/pokemongo/events/halloween2026part1.shtml'));
   }
   if(name==='Houndstone'){
     assert.ok(entry.releaseEvidence.some(url=>url.includes('halloween-part-2-2026')));
     continue;
   }
   const proof=proofs.find(x=>x.names[0]===name);
   assert.deepEqual([proof.normalRelease,proof.shinyRelease],['released','released'],name);
   for(const url of entry.releaseEvidence)assert.ok(proof.evidence.some(r=>r.url===url),url);
   for(const shiny of [false,true]){
     const key=shiny?'shiny':'default';
     const urls=Array.from(sprites.publicSpriteUrls(name,'',entry.no,shiny));
     assert.deepEqual(urls,[proof.assets[key]],name);
     assert.ok(!local.has(urls[0]),name+' must retain its own art');
     local.add(urls[0]);
     if(name.startsWith('Polteageist (Halloween')){
       const form=name.includes('Antique')?'antique':'phony';
       assert.ok(proof.artProof[key].url.endsWith('855-polteageist-'+form+'-halloween-2026-01'+(shiny?'-shiny':'')+'.png'));
     }
   }
 }
 for(const name of ['Darmanitan (Galarian Zen Mode)','Darmanitan (Zen Mode)','Aegislash (Blade Forme)']){
   const entry=dex.variantStatus(name);
   assert.deepEqual([entry.normal,entry.shiny],['unverified','unverified'],name);
 }
 for(const name of ['Carkol','Coalossal'])assert.equal(dex.variantStatus(name).shiny,'unverified',name);
});

test('public seed and supplemental forms contain only catalogue data',()=>{
 const source=loadCatalog();
 assert.deepEqual(Object.keys(source).sort(),['costumes','dynamax','gmax','wishlist']);
 for(const rows of Object.values(source)){
  assert.ok(rows.length>0);
  assert.equal(rows.filter(entry=>Object.keys(entry.users||{}).length).length,0);
 }
});

test('public catalogue check rejects a roster or per-entry account data without printing it',()=>{
 const {readPublicCatalog}=require('../scripts/check-released-catalog.cjs');
 const row={name:'Pikachu',no:25},sample={wishlist:[row],costumes:[],dynamax:[],gmax:[]};
 const encode=value=>'window.POGO_TRADE_DB='+JSON.stringify(value)+';';
 assert.deepEqual(readPublicCatalog(encode(sample)),sample);
 for(const unexpected of [
  {...sample,users:['ExampleTrainer']},
  {...sample,wishlist:[{...row,users:{ExampleTrainer:'H'}}]},
  {...sample,wishlist:[{...row,searchAliases:[{privateNote:'ExampleTrainer'}]}]},
  {...sample,costumes:[{...row,profile:'ExampleTrainer'}]}
 ]){
  assert.throws(()=>readPublicCatalog(encode(unexpected)),error=>
    /Public catalog/.test(error.message)&&!error.message.includes('ExampleTrainer'));
 }
});
