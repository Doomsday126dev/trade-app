'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createHash}=require('node:crypto');
const {reviewedFiles}=require('../scripts/assets/reviewed-files.cjs');
const {outputs}=require('../scripts/backgrounds/december-2026-supplement.cjs');
const {compile,emit}=require('../scripts/backgrounds/build-reviewed-runtime.cjs');
const {validateCatalog,runtimeSource}=require('../scripts/sprites/costume-sprite-catalog-lib.cjs');
const {reviewCandidate,compareCatalogs,parseRuntime}=require('../scripts/check-deployed-costume-catalog.cjs');
const {publicOutput}=require('../scripts/generate-public-sprite-dex.cjs');

const root=path.join(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const runtime='data/background-runtime-catalog.json',artwork='data/background-art-manifest.json';
const supplement=require('../data/background-december-2026-qualifications.json');
const approved=require('../data/costume-sprite-catalog.json');
const inventory=require('../data/costume-release-evidence.json');
function temp(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apri-generators-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 return dir;
}
function assertUnchanged(dir,entries){
 for(const [file,bytes] of entries)assert.deepEqual(fs.readFileSync(path.join(dir,file)),Buffer.from(bytes),file);
 assert.deepEqual(fs.readdirSync(dir,{recursive:true}).filter(f=>/\.(pending|previous)$/.test(f)),[]);
}

test('real approved addition requires both release evidence and all four independent pins, then becomes a no-op',t=>{
 const directory=temp(t),name='Pikachu (Valor)',previous=structuredClone(approved);
 const [added]=previous.entries.splice(previous.entries.findIndex(e=>e.names.includes(name)),1);
 assert.equal(added.names[0],name);
 const evidence=inventory.entries.find(e=>e.catalogName===name);
 assert.match(evidence.evidenceUrl,/^https:\/\/pokemongo\.com\//);
 const now=new Date('2026-12-14T12:00:00Z');
 const found=reviewCandidate(previous,inventory,now);
 assert.deepEqual(found.map(r=>r.names[0]),[name]);
 assert.equal(found[0].status,'unavailable');
 assert.ok(!found[0].assets);
 assert.deepEqual(reviewCandidate(previous,{entries:[{...evidence,lifecycleStatus:'announced'}]},now),[]);
 const costume='js/domain/costumeSpriteCatalog.js',dex=publicOutput();
 assert.equal(new Set(Object.values(added.sha256)).size,4);
 for(const key of ['default','female','shiny','femaleShiny'])assert.equal(digest(read(added.assets[key])),added.sha256[key]);
 const old=runtimeSource(previous);
 reviewedFiles(directory,[[costume,old],[dex.name,dex.text]]);
 assert.deepEqual(compareCatalogs(approved,parseRuntime(old)),added.names);
 const files=[[costume,runtimeSource(validateCatalog(approved,root))],[dex.name,dex.text]];
 assert.deepEqual(reviewedFiles(directory,files),[costume]);
 assertUnchanged(directory,files);
 for(const [file,bytes] of files)assert.deepEqual(read(file),Buffer.from(bytes));
 const before=fs.statSync(path.join(directory,costume));
 assert.deepEqual(reviewedFiles(directory,files),[]);
 assert.deepEqual(reviewedFiles(directory,files,{check:true}),[]);
 assert.equal(fs.statSync(path.join(directory,costume)).ino,before.ino);
 assert.deepEqual(reviewCandidate(approved,inventory,now),[]);
});

test('the real December background supplement can rebuild from its accepted prefix without re-dating prior evidence',t=>{
 const dir=temp(t),catalog=JSON.parse(read(runtime)),art=JSON.parse(read(artwork));
 catalog.records=catalog.records.slice(0,supplement.baseRecords);
 art.assets=art.assets.slice(0,supplement.baseAssets);
 art.recordCount=catalog.records.length;
 art.assetCount=art.assets.length;
 delete art.reviewSupplement;
 delete art.eventReview;
 const previous=new Map([[runtime,JSON.stringify(catalog)],[artwork,JSON.stringify(art)]]);
 const prefix=file=>previous.has(file)?Buffer.from(previous.get(file)):read(file);
 const files=outputs(prefix);
 reviewedFiles(dir,previous);
 assert.deepEqual(reviewedFiles(dir,files),[runtime,artwork]);
 for(const [file,bytes] of files)assert.deepEqual(read(file),Buffer.from(bytes));
 assert.deepEqual(reviewedFiles(dir,files),[]);
 const rows=JSON.parse(files.get(runtime)).records;
 assert.deepEqual(rows.slice(0,catalog.records.length),catalog.records);
 const generated=JSON.parse(files.get(artwork));
 assert.equal(generated.reviewSupplement.recordCount,411);
 assert.equal(generated.eventReview.recordCount,275);
 assert.equal(rows.length-catalog.records.length,411+275);
 const allEvents=rows.slice(catalog.records.length+411);
 assert.equal(allEvents.filter(r=>r.shiny).length,160);
 assert.equal(allEvents.filter(r=>!r.shiny).length,115);
 assert.equal(new Set(allEvents.map(r=>r.url)).size,44);
 const events=allEvents.slice(0,196);
 assert.equal(events.filter(r=>r.shiny).length,117);
 assert.equal(events.filter(r=>!r.shiny).length,79);
 assert.equal(new Set(events.map(r=>r.url)).size,41);
 assert.equal(events[184].id,'lc-pokecenter-golab');
 assert.equal(events[184].catalogId,'pokemon:25:costume:PIKACHU_ANNIVERSARY_2026');
 assert.equal(events[184].shiny,true);
 assert.equal(events[185].id,'lc-gowildarea-2024-fukuoka');
 assert.equal(events[185].catalogId,'pokemon:849:gmax:legacy:Toxtricity%20(Gigantamax)');
 assert.equal(events[185].shiny,true);
 assert.equal(events[186].id,'lc-times-square-2026');
 assert.equal(events[186].catalogId,'pokemon:150:standard:legacy:Mewtwo');
 assert.equal(events[186].shiny,true);
 assert.deepEqual(events.slice(187,193).map(r=>[r.id,r.shiny]),
  Array.from({length:6},(_,i)=>['lc-go-fest-2026-chicago',i%2===1]));
 assert.deepEqual(events.slice(193).map(r=>[r.id,r.shiny]),
  Array.from({length:3},()=>['sb-team-leader-red',false]));
 assert.equal(supplement.assets.length,5);
 assert.equal(generated.eventReview.assetCount,1);
 assert.equal(generated.assets.length-art.assetCount,5+1);
 const approvedNew=supplement.assets[0];
 assert.throws(()=>outputs(file=>file===approvedNew.url?Buffer.from('incomplete'):prefix(file)));
 assertUnchanged(dir,files);
});

test('staging failure or interrupted replacement restores both last-good files and removes partial additions',t=>{
 const dir=temp(t),old=[['data/runtime.json','last good'],['data/art.json','old manifest']];
 reviewedFiles(dir,old);
 const update=[['data/runtime.json','candidate'],['assets/new.png','new bytes'],['data/art.json','candidate manifest']];
 for(const stage of ['writeFileSync','renameSync']){
  let count=0;
  const io={...fs,[stage](...args){
   if(++count===3)throw Error('simulated interrupted write');
   return fs[stage](...args);
  }};
  assert.throws(()=>reviewedFiles(dir,update,{io}),/interrupted/);
  assertUnchanged(dir,old);
  assert.equal(fs.existsSync(path.join(dir,'assets/new.png')),false);
 }
 assert.throws(()=>reviewedFiles(dir,[...update,update[0]]),/duplicate/);
 assert.throws(()=>reviewedFiles(dir,update,{check:true}),/generated-output-differs/);
 assertUnchanged(dir,old);
 assert.equal(reviewedFiles(dir,update).length,3);
 assertUnchanged(dir,update);
});

test('withdrawn, duplicate or incomplete reviews cannot shrink or overwrite a shipped background catalog',t=>{
 const dir=temp(t),record=JSON.parse(read(runtime)).records[0];
 const request={catalog_id:record.catalogId,shiny:record.shiny,background_id:record.id,
  eligibility_basis:'local contract only',art_path:path.join(root,record.url),art_sha256:record.sha256};
 const review={backgrounds:[{canonical_id:record.id,title:record.label}],qualified_requests:[request],
  source_pair_dispositions:[{normal:{status:'qualified_local'},shiny:{status:'unknown'}}],
  raw_event_observations:[],index_link_dispositions:[],source_only18_dispositions:[],new_evidence_withheld_requests:[]};
 const base=[[runtime,read(runtime)],[artwork,read(artwork)]];
 reviewedFiles(dir,base);
 assert.throws(()=>emit(review,Buffer.from(JSON.stringify(review)),dir),/would-remove/);
 assert.throws(()=>compile({...review,new_evidence_withheld_requests:[{qualified_request_key:[record.id,record.catalogId,record.shiny]}]}),/withdrawn/);
 assert.throws(()=>compile({...review,backgrounds:[...review.backgrounds,...review.backgrounds]}),/duplicate/);
 assert.throws(()=>compile({...review,qualified_requests:[request,request]}),/invalid-reviewed-request/);
 assert.throws(()=>compile({...review,qualified_requests:[{...request,art_sha256:'0'.repeat(64)}]}),/hash-mismatch/);
 assertUnchanged(dir,base);
});

test('browser PNG cache is unchanged on a partial refresh, verifies every hit and repairs stale bytes on retry',t=>{
 const {home,prepareFixture,qualifiedFiles}=require('../scripts/assets/browser-sprites.cjs');
 const directory=temp(t);
 const a=home+'25.png',b=home+'shiny/10007.png';
 const pikachu=read('tests/fixtures/art/pikachu-normal.png'),giratina=read('tests/fixtures/art/giratina-origin-shiny.png');
 const files=new Map([['25.png',pikachu],['shiny-10007.png',giratina]]);
 const saved=prepareFixture(directory,[a,a],()=>pikachu);
 assert.equal(saved.entries.length,1);
 const lastGood=readManifest();
 function readManifest(){return fs.readFileSync(path.join(directory,'manifest.json'),'utf8');}
 assert.deepEqual(prepareFixture(directory,[a],()=>assert.fail('Unexpected request')).changed,[]);
 assert.equal(readManifest(),lastGood);
 assert.throws(()=>prepareFixture(directory,[b,a,home+'54.png'],url=>{
  if(url.endsWith('/10007.png'))return giratina;
  throw Error('Interrupted refresh');
 }),/Interrupted refresh/);
 assert.equal(readManifest(),lastGood);
 assert.deepEqual(fs.readdirSync(directory).sort(),['25.png','manifest.json']);
 assert.throws(()=>prepareFixture(directory,[a,b],()=>pikachu),/differs from reviewed/);
 assert.equal(readManifest(),lastGood);
 assert.throws(()=>prepareFixture(directory,[a,b]),/Missing or stale/);
 assert.deepEqual(prepareFixture(directory,[a,b],()=>giratina).changed,['shiny-10007.png','manifest.json']);
 assertUnchanged(directory,files);
 fs.writeFileSync(path.join(directory,'25.png'),'incomplete');
 assert.throws(()=>qualifiedFiles(directory,[a,b]),/Missing or stale/);
 assert.deepEqual(prepareFixture(directory,[a,b],()=>pikachu).changed,['25.png']);
 assertUnchanged(directory,files);
 assert.deepEqual(qualifiedFiles(directory,[a,b]).files,files);
 assert.deepEqual(prepareFixture(directory,[a,b]).changed,[]);
});

test('every reviewed background editor route is bundled or has an independent PNG pin',()=>{
 const {home,backgroundSpriteUrls}=require('../scripts/assets/browser-sprites.cjs');
 const urls=backgroundSpriteUrls();
 const records=new Map(require('../data/catalogue-art-checks.json').records.map(row=>[row.url,row]));
 assert.equal(urls.length,123);
 assert.equal(urls.length,new Set(urls).size);
 for(const url of urls){
  assert.match(records.get(url)?.sha256,/^[a-f0-9]{64}$/,url);
  assert.ok(url.startsWith(home));
 }
 for(const form of ['10202','10209','10211','10104','10219','849','150','605','606','791','792']){
  assert.ok(urls.includes(home+form+'.png'),form);
  assert.equal(urls.includes(home+'shiny/'+form+'.png'),['10202','10219','849','150','605','606','791','792'].includes(form),form);
 }
});
