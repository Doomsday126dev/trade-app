'use strict';
const{test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const{hash,observationHash,loadContext,summarize,markdown}=require('../scripts/catalogue-review-summary.cjs');
function fixture(){
 const row={id:'mined:6',no:6,token:'',source:'pokemod',releaseState:'uncertain',files:[{path:'pm6.icon.png',gitBlobSha:'normal-blob'},{path:'pm6.s.icon.png',gitBlobSha:'shiny-blob'}]};
 const context={identities:{all:[{name:'Charizard',no:6,catalogId:'base'}]},proofs:new Map([['base',[{variant:'normal',url:'https://example.test/normal',sha256:'a'.repeat(64),gitBlobSha:'normal-blob'}]]]),fingerprint:id=>hash({id,proofs:context.proofs.get(id)})};
 const register={schemaVersion:1,rows:[{id:row.id,observationHash:observationHash(row),category:'base-namespace-runtime-proof-join',catalogId:'base',runtimeFingerprint:context.fingerprint('base')}],knownIssues:[{no:778,name:'Mimikyu (Busted Form)',kind:'qualified-art-identity-absence',state:'battle state; scope undecided',action:'Review scope without claiming a separately obtainable form.'}]};
 return{report:{queue:[row]},register,context};
}
test('normal source/hash evidence never closes missing Shiny and raw rows remain immutable',()=>{
 const f=fixture(),before=JSON.stringify(f.report),r=summarize(f.report,f.register,f.context);assert.equal(r.rows[0].variants.normal.sourceOriginalMatches,true);assert.equal(r.rows[0].variants.shiny.runtimeArtQualified,false);assert.equal(r.rows[0].variants.shiny.sourceOriginalMatches,false);assert.equal(r.counts['evidence-join-backlog'],1);assert.equal(JSON.stringify(f.report),before);
 f.report.queue[0].files[1].gitBlobSha='normal-blob';f.register.rows[0].observationHash=observationHash(f.report.queue[0]);assert.equal(summarize(f.report,f.register,f.context).rows[0].variants.shiny.sourceOriginalMatches,false);
});
test('changed source blob or removed variant re-enters actionable review; fetch time alone does not',()=>{
 const f=fixture();f.report.queue[0].discoveredAt='later';assert.equal(summarize(f.report,f.register,f.context).rows[0].sourceUnchanged,true);
 f.report.queue[0].files[1].gitBlobSha='changed';assert.equal(summarize(f.report,f.register,f.context).rows[0].category,'unreviewed-or-changed-source-evidence');f.report.queue[0].files.pop();assert.equal(summarize(f.report,f.register,f.context).counts['changed-review'],1);
});
test('changed selector, exact URL or hash invalidates the corresponding runtime proof',()=>{
 const f=fixture();f.context.identities.all=[];assert.equal(summarize(f.report,f.register,f.context).rows[0].category,'selectable-identity-changed');f.context.identities.all=[{catalogId:'base'}];f.context.proofs.get('base')[0].url='https://example.test/changed';const changed=summarize(f.report,f.register,f.context).rows[0];assert.equal(changed.category,'runtime-route-or-proof-changed');assert.equal(changed.variants.normal.runtimeArtQualified,false);
 f.context.proofs.get('base')[0].sha256='b'.repeat(64);assert.equal(summarize(f.report,f.register,f.context).rows[0].runtimeUnchanged,false);
});
test('known finite absences remain visible independently of an old zero minimum',()=>{
 const f=fixture();f.report.reviewSummary={actionableMissing:[]};const r=summarize(f.report,f.register,f.context);assert.equal(r.knownIssues[0].currentlySelectable,false);assert.match(markdown(r),/Mimikyu \(Busted Form\).*not selectable/);assert.doesNotMatch(markdown(r),/minimum missing.*0/);
});
test('policy and owner clarification remain retained inputs rather than missing-art hunts',()=>{
 const f=fixture();for(const category of ['policy-exclusion','owner-clarification','temporary-or-battle-scope']){f.register.rows[0].category=category;const r=summarize(f.report,f.register,f.context);assert.equal(r.counts['retained-policy-or-input'],1);assert.equal(r.rows.length,1);}
 f.report.queue.push({id:'unknown',source:'unknown',disposition:'new'});assert.equal(summarize(f.report,f.register,f.context).counts['changed-review'],1);
});
test('review register rejects ambiguous duplicate pins without suppressing raw evidence',()=>{const f=fixture();f.register.rows.push(f.register.rows[0]);assert.throws(()=>summarize(f.report,f.register,f.context),/duplicate/);});
test('real crosswalk distinguishes base/costume and current Gigantamax ID; upcoming facts stay passive',()=>{
 const root=path.resolve(__dirname,'..'),context=loadContext(root),register=JSON.parse(fs.readFileSync(path.join(root,'data/catalogue-sources/review-crosswalk.json')));
 assert.equal(register.rows.length,1811);assert.equal(register.provenance.rawReportSha256,'bcfc0bcb0e2b3c559c21398b04c58d84a065fabd8ece29861a4295c737124f80');
 assert.equal(register.rows.find(r=>r.id==='mined:6').targetName,'Charizard');assert.equal(register.rows.find(r=>r.id==='mined:94.fGIGANTAMAX').catalogId,'pokemon:94:gmax:legacy:Gengar%20(Gigantamax)');
 assert.equal(register.knownIssues.filter(r=>r.kind==='missing-exact-art').length,3);assert.equal(register.knownIssues.filter(r=>['qualified-early-want-addition','battle-state-scope-decision','state-art-and-scope-decision'].includes(r.kind)).length,8);
 for(const name of ['Greavard','Mega Chandelure']){const r=register.knownIssues.find(r=>r.name===name);assert.equal(r.autoPromote,false);assert.equal(r.timeBasis,'event-local');}
 assert.equal(register.knownIssues.find(r=>r.name==='Greavard').localStart,'2026-11-01T10:00:00');assert(context.identities.all.some(r=>r.name==='Greavard'));
 const greavard=register.knownIssues.find(r=>r.name==='Greavard');
 assert.equal(greavard.kind,'reviewed-shiny-release');
 assert.equal(greavard.corroboration,'https://db.pokemongohub.net/pokemon/971');
 assert.match(greavard.source,/pokemongo\.com\/news\/halloween-part-2-2026$/);
 assert.equal(context.identities.all.filter(r=>r.name==='Greavard'&&r.no===971).length,1);
 const sprites=require('../scripts/check-released-catalog.cjs').loadPublicSpriteRoutes();
 for(const shiny of [false,true]){
  const url='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/'+(shiny?'shiny/':'')+'971.png';
  assert.equal(sprites.publicSpriteUrls('Greavard','',971,shiny)[0],url);
  const proof=require('../data/catalogue-art-checks.json').records.find(r=>r.url===url);
  assert.equal(proof.status,'verified-bytes');assert.equal(proof.decoded,true);
  assert.equal(greavard.sha256[shiny?'shiny':'normal'],proof.sha256);
 }
 const now=new Date('2026-10-28T14:00:00Z'),raw=require('../scripts/reconcile-catalogue.cjs').build(now),before=JSON.stringify(raw);const result=summarize(raw,register,context);assert.equal(result.rows.length,raw.queue.length);assert.equal(JSON.stringify(raw),before);assert.equal(Object.values(result.counts).reduce((a,b)=>a+b,0),raw.queue.length);assert(result.knownIssues.some(r=>r.kind==='missing-exact-art'));
});
test('sprite fingerprint ignores unrelated UI but observes resolver bodies, call arguments and constants',()=>{
 const {applicationSpriteScope:scope}=require('../scripts/catalogue-resolver-fingerprint.cjs');
 const source='const SPRITE_BASE="a"; function helper(){return SPRITE_BASE;} function spriteUrl(e){return helper()+e.shiny;} function spriteFallbackChain(e){return [spriteUrl(e)];} function spriteImg(e){return spriteUrl(e);} function exportSpriteUrl(e){return spriteUrl(e);} function renderCard(e){return spriteImg(e);} function favorites(){return "old";}';
 const initial=scope(source).hash;
 assert.equal(scope(source.replace('"old"','"new"')).hash,initial);
 assert.equal(scope(source+'\n// formatting only').hash,initial);
 for(const next of [source.replace('SPRITE_BASE="a"','SPRITE_BASE="b"'),source.replace('return helper()+e.shiny','return helper()+false'),source.replace('return spriteImg(e)','return spriteImg({shiny:false})')])assert.notEqual(scope(next).hash,initial);
 assert.throws(()=>scope('function spriteUrl(){}'),/scope missing/);
});
test('discovery summary puts missing Max names and changed miner compare link before retained backlog',()=>{
 const {actionable,annotation}=require('../scripts/catalogue-review-summary.cjs'),f=fixture();
 f.report.queue.push({id:'a',sourceUrl:'https://example.test/season',releaseState:'uncertain',finding:{kind:'announced-max-missing-catalog',type:'dynamax',name:'Mawile'}},{id:'b',source:'pokeminers-head',sourceUrl:'https://example.test/head',reviewedCommit:'a'.repeat(40),observedCommit:'b'.repeat(40),artState:'needs-review',disposition:'secondary-miner-change-review-required'});
 const summary=summarize(f.report,f.register,f.context),md=markdown(summary);assert.equal(actionable(f.report).length,2);assert(md.indexOf('dynamax Mawile')<md.indexOf('Mimikyu'));assert.match(md,/compare\/a{40}\.\.\.b{40}/);assert.equal(summary.rows.length,3);
 const note=annotation({...f.report,sourceIssues:[],actionSummary:summary});assert.match(note,/dynamax Mawile/);assert.match(annotation({queue:[],sourceIssues:[{source:'feed\n::warning::injected',kind:'failed'}]}),/%0A::warning/);
});
test('a dated announcement returns to the review list when due, without promoting the sprite or changing earlier rows',()=>{
 const {readHolds,compareDiscovery}=require('../scripts/check-release-discovery.cjs');
 const {actionable,annotation}=require('../scripts/catalogue-review-summary.cjs');
 const baseline=require('../data/release-discovery-snapshot.json');
 const {loadCatalog}=require('../scripts/check-released-catalog.cjs');
 const holds=readHolds(require('../data/recent-release-review-holds.json'));
 const candidates=holds.filter(s=>s.id==='form:852:clobbopus-shiny'||s.id==='winter-holiday-2026:costumes-and-rolycoly');
 assert.equal(candidates.length,2);
 // Supplemental costume rows originate in a separate VM. Compare both
 // complete snapshots in this realm so prototype identity is immaterial.
 const db=structuredClone(loadCatalog()),saved=structuredClone(db);
 const findings=compareDiscovery(baseline,baseline,db,new Date(baseline.observedAt),holds);
 const queue=findings.filter(s=>s.kind==='known-release-review-hold')
  .map(finding=>({source:'official-go',sourceUrl:finding.source,name:finding.name,releaseState:finding.releaseStatus,finding}));
 const original=structuredClone(queue);
 const check=checkedAt=>({status:'review-required',checkedAt,sourceIssues:[],queue});
 const names=date=>actionable(check(date)).map(r=>r.name);
 const [holiday,shiny]=candidates.map(s=>s.name);
 assert.deepEqual(names('2026-12-21T23:59:59Z'),[]);
 assert.deepEqual(names('2026-12-22T00:00:00Z'),[holiday]);
 assert.deepEqual(names('2027-01-04T23:59:59Z'),[holiday]);
 const report=check('2027-01-05T09:17:00Z');
 assert.deepEqual(names(report.checkedAt),[holiday,shiny]);
 const due=actionable(report)[1];
 assert.deepEqual([due.source,due.state,due.kind],[candidates[1].source,'announced','release-review-due']);
 assert.match(due.action,/local start/);
 assert.match(annotation(report),/Clobbopus/);
 assert.deepEqual(queue,original);
 assert.deepEqual(db,saved);
});

test('CI source diagnostics keep live HTTP and schema errors distinct from stale cached evidence',()=>{
 const {annotation,statusMarkdown}=require('../scripts/catalogue-review-summary.cjs');
 const http={source:'news',kind:'live-source-failed',error:'HTTP 503'};
 const schema={source:'season',kind:'live-source-failed',error:'Season Max section missing; coverage is unknown'};
 const cached={source:'max-inventory',kind:'stale-or-failed-source',observedAt:'2026-11-19'};
 assert.match(annotation({sourceIssues:[http,schema]}),/^::error title=Catalogue live source check failed::.*HTTP 503.*Season Max section missing/);
 assert.match(annotation({sourceIssues:[cached]}),/^::error title=Catalogue cached source evidence not current::.*2026-11-19/);
 const mixed={sourceIssues:[http,cached]},before=JSON.stringify(mixed);
 assert.match(statusMarkdown(mixed),/Live source check failed.*HTTP 503.*Cached source evidence stale, missing or invalid.*max-inventory/);
 assert.equal(JSON.stringify(mixed),before);
});
test('CI names separate review expiry and announced candidates without turning the error into a pass',()=>{
 const {annotation,statusMarkdown}=require('../scripts/catalogue-review-summary.cjs');
 const pending={mode:'live-source',status:'review-required',sourceIssues:[],queue:[{finding:{kind:'discovery-review-stale',observedAt:'2026-10-26'}},{releaseState:'announced',finding:{kind:'known-release-review-hold'}},{releaseState:'uncertain'}]};
 const output=annotation(pending);
 assert.match(output,/^::error title=Catalogue evidence review required::/);
 assert.match(output,/Announcement review not current.*2026-10-26/);
 assert.match(output,/1 announced\/upcoming candidate retained separately; not release or artwork approval/);
 assert.doesNotMatch(output,/Coverage is unknown/);
 assert.match(statusMarkdown({...pending,mode:'offline-integrity-only'}),/no live source observation/);
 assert.match(statusMarkdown({sourceIssues:[{source:'season',kind:'live-source-failed',error:'invalid <script>\ncontent'}]}),/invalid &lt;script&gt; content/);
});

test('a shared resolver change requests proof again without manufacturing source changes',()=>{
 const f=fixture();
 const original=summarize(f.report,f.register,f.context);
 assert.deepEqual(original.delta,{unreviewed:0,sourceChanges:0,runtimeChanges:0,missingSelectors:0,retained:1,bySource:[]});
 f.context.fingerprint=()=>hash('changed resolver');
 const updated=summarize(f.report,f.register,f.context);
 assert.deepEqual(updated.delta,{...original.delta,retained:0,runtimeChanges:1});
 assert.equal(updated.rows[0].variants.normal.runtimeArtQualified,false);
 assert.equal(updated.counts['changed-review'],1);
 assert.match(markdown(updated),/0 source rows need first review/);
 assert.match(markdown(updated),/1 runtime check/);
 f.context.identities.all.length=0;
 const missing=summarize(f.report,f.register,f.context);
 assert.deepEqual(missing.delta,{...original.delta,retained:0,missingSelectors:1});
 assert.match(markdown(missing),/1 missing selector/);
});

test('a discovery report separates new evidence, source drift, and pins absent from this queue',()=>{
 const f=fixture();
 const {annotation}=require('../scripts/catalogue-review-summary.cjs');
 f.register.rows.push({...f.register.rows[0],id:'absent'});
 f.report.queue[0].files[1].gitBlobSha='another hash';
 f.report.queue.push({id:'new-a',source:'shiny-inventory'},{id:'new-b',source:'pokemod'});
 const s=summarize(f.report,f.register,f.context);
 assert.deepEqual(s.delta,{unreviewed:2,sourceChanges:1,runtimeChanges:0,missingSelectors:0,retained:0,
   bySource:[{source:'pokemod',unreviewed:1,sourceChanges:1},{source:'shiny-inventory',unreviewed:1,sourceChanges:0}]});
 assert.deepEqual(s.reviewRowsNotObservedInRun,['absent']);
 assert.equal(s.rows.length,3);
 assert.equal(s.counts['changed-review'],3);
 const msg=markdown(s);
 assert.match(msg,/2 source rows need first review/);
 assert.match(msg,/pokemod.+1.+1/);
 assert.match(msg,/1 previous review row/);
 assert.match(annotation({...f.report,actionSummary:s}),/2 unreviewed, 1 changed/);
 assert.deepEqual(summarize({queue:[...f.report.queue].reverse()},f.register,f.context).delta,s.delta);
});

test('review joins honor each current first-choice model, decoded pixels and exact form proof',()=>{
 const {joinedHomeProofs}=require('../scripts/catalogue-review-summary.cjs');
 const base={no:20,name:'Raticate',catalogId:'kanto'},regional={...base,name:'A-Raticate',catalogId:'alola'};
 const url=(model,shiny)=>'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/'+(shiny?'shiny/':'')+model+'.png';
 const receipt=(no,shiny)=>({no,shiny,url:url(no,shiny),gender:'',decoded:true,bytes:100,width:512,height:512,visiblePixels:256,pixelHash:shiny?'e791':'8791',sha256:(shiny?'e':'a').repeat(64),status:'verified-bytes'});
 const normal=receipt(10092,false),shiny=receipt(10092,true);
 const identities={all:[base,regional],publicSpriteUrls:(name,gender,no,s)=>[url(name===regional.name?10092:no,s)]};
 const binding={name:regional.name,no:20,id:10092};
 const proof=(rows=[normal,shiny],bindings=[binding],api=identities)=>joinedHomeProofs(rows,api,bindings);
 assert.deepEqual(proof().map(x=>[x.item.catalogId,x.variant,x.art.url]),[['alola','normal',normal.url],['alola','shiny',shiny.url]]);
 assert.equal(proof(undefined,[]).length,0);
 assert.equal(proof(undefined,[{...binding,no:25}]).length,0);
 assert.equal(proof(undefined,[binding,{...binding,id:10091}]).length,0);
 assert.equal(proof(undefined,undefined,{...identities,publicSpriteUrls:(_,g,no,s)=>[url(no,s),url(10092,s)]}).length,0);
 for(const change of [{no:20},{shiny:false},{decoded:false},{sha256:normal.sha256},{pixelHash:normal.pixelHash},{gender:'f'},{visiblePixels:0}]){
   assert.equal(proof([normal,{...shiny,...change}]).some(r=>r.variant==='shiny'),false);
 }
 assert.equal(proof([normal,shiny,{...shiny,sha256:'5'.repeat(64)}]).some(r=>r.variant==='shiny'),false);
 const stale={...shiny,status:'unverified',sha256:'6'.repeat(64)};
 assert.equal(proof([normal,shiny,stale]).find(r=>r.variant==='shiny')?.art.sha256,shiny.sha256);
});

test('verified catalogue joins preserve artwork restrictions and do not qualify retired regional paths',()=>{
 const c=loadContext(path.resolve(__dirname,'..'));
 const proof=name=>c.proofs.get(c.identities.all.find(x=>x.name===name).catalogId)||[];
 for(const [name,model] of [['A-Raticate',10092],['A-Rattata',10091],['A-Raichu',10100],['H-Sliggoo',10241],['H-Goodra',10242],['Electrode',101],['Sinistcha',1013]]){
  const rows=proof(name);
  for(const color of ['','shiny/'])assert.ok(rows.some(r=>r.url.endsWith('/other/home/'+color+model+'.png')),name+' '+color);
  assert.equal(rows.some(r=>r.url.endsWith('/sprites/pokemon/'+model+'.png')),false,name);
 }
 for(const name of ['Pikachu (Clone)','Pikachu (Mimikyu)','Pikachu (Detective Hat 2019)']){
   assert.ok(proof(name).some(r=>r.assetKey==='default'));
   assert.equal(proof(name).some(r=>/^female/.test(r.assetKey)),false);
 }
 for(const name of ['Spinda','Urshifu (Gigantamax)'])assert.equal(proof(name).length,0,name);
 for(const name of ['Pikachu (Detective)','Venusaur (Clone)','Charizard (Clone)','Blastoise (Clone)']){
   assert.equal(proof(name).some(r=>r.variant==='shiny'),false,name);
 }
});

// The nightly discovery queue only contains currently observed leads. Even a
// clean offline report can omit some of the archival rows or have stale pins.
test('all reviewed runtime fingerprints still resolve, including rows absent from the current queue',()=>{
 const root=path.resolve(__dirname,'..');
 const {rows,provenance:{apri194RuntimeReview:prior,apri196RuntimeReview:review,apri199RuntimeReview:account,apri200RuntimeReview:editor,apri201RuntimeReview:journeys,apri208RuntimeReview:picker}}=JSON.parse(fs.readFileSync(path.join(root,'data/catalogue-sources/review-crosswalk.json')));
 const context=loadContext(root);
 const available=new Set(context.identities.all.map(item=>item.catalogId));
 const fingerprints=new Map();
 const mismatches=[];
 let checked=0;
 for(const row of rows){
  if(!row.catalogId){assert.ok(!row.runtimeFingerprint,row.id);continue;}
  checked++;
  assert.ok(available.has(row.catalogId),'Missing picker identity for '+row.id);
  if(!fingerprints.has(row.catalogId))fingerprints.set(row.catalogId,context.fingerprint(row.catalogId));
  if(row.runtimeFingerprint!==fingerprints.get(row.catalogId))mismatches.push(row.id);
 }
 assert.equal(checked,1198);
 assert.equal(fingerprints.size,677);
 assert.equal(mismatches.length,0,
  'Recheck affected sprite paths and evidence before updating the register. '+mismatches.length+' stale of '+checked+', starting with '+mismatches.slice(0,3).join(', '));
 assert.equal(review.priorResolver,prior.candidateResolver);
 assert.equal(review.observationDigest,prior.observationDigest);
 assert.equal(review.priorObservationsPreserved,rows.length);
 assert.equal(review.priorFingerprintsVerified,checked);
 assert.equal(review.reviewedIdentities,fingerprints.size);
 assert.equal(review.allPickerIdentities,available.size);
 assert.equal(account.priorResolver,review.candidateResolver);
 assert.equal(account.candidateResolver,'22b843e7a4cf6492ab008a037f2fe90f52cd343775ec7b2844d06631079c62be');
 assert.equal(editor.baseline,'c941af0928a269d7ad3c71e210557eab51ddd9a1');
 assert.equal(editor.priorResolver,account.candidateResolver);
 assert.equal(editor.candidateResolver,'e578c4e931a0e42eb25f73b703de4975e0576212fb1cfac6bb1c15158e1c344e');
 assert.equal(journeys.baseline,'e03bda1dbe292adc7efe1a16a3a7e67c241e05b0');
 assert.equal(journeys.priorResolver,editor.candidateResolver);
 assert.equal(journeys.candidateResolver,'cbabbc193135a45c5c1b283be2e8af6425cd97c85236632972b85d77ad404d81');
 assert.equal(picker.baseline,'fc2facecc94ee556f1317c755c468d06ff1c2cbe');
 assert.equal(picker.priorResolver,journeys.candidateResolver);
 assert.equal(picker.candidateResolver,'a896e5681f1ed45d7637546c38e3a00afb35629c8f365833d0ce39e3ae786188');
 assert.equal(context.resolverHash,picker.candidateResolver);
 assert.equal(picker.priorObservationCount,rows.length);
 assert.equal(picker.observationDigest,journeys.observationDigest);
 assert.equal(picker.reviewedRowCount,checked);
 assert.equal(picker.reviewedIdentities,fingerprints.size);
 assert.equal(picker.allPickerIdentities,available.size);
 assert.equal(picker.proofGroups,context.proofs.size);
 assert.equal(picker.routeCases,available.size*6);
 assert.equal(picker.routeDigest,journeys.routeDigest);
 assert.equal(journeys.priorObservationCount,rows.length);
 assert.equal(journeys.observationDigest,editor.observationDigest);
 assert.equal(journeys.reviewedRowCount,checked);
 assert.equal(journeys.reviewedIdentities,fingerprints.size);
 assert.equal(journeys.allPickerIdentities,available.size);
 assert.equal(journeys.proofGroups,context.proofs.size);
 assert.equal(journeys.routeCases,available.size*6);
 assert.equal(journeys.routeDigest,'fb7aa0c7a90267226a29168835e4ca2a7ddcb4cda2571b757e3eaaee34c02858');
 assert.equal(editor.priorObservationCount,rows.length);
 assert.equal(editor.observationDigest,account.observationDigest);
 assert.equal(editor.reviewedRowCount,checked);
 assert.equal(editor.reviewedIdentities,fingerprints.size);
 assert.equal(editor.allPickerIdentities,available.size);
 assert.equal(editor.proofGroups,context.proofs.size);
 assert.equal(account.priorObservationCount,rows.length);
 assert.equal(account.observationDigest,review.observationDigest);
 assert.equal(account.reviewedRowCount,checked);
 assert.equal(account.reviewedIdentities,fingerprints.size);
 assert.equal(account.allPickerIdentities,available.size);
 assert.equal(account.proofGroups,context.proofs.size);
 // Reconstruct the earlier registers using today's proofs. A change in
 // artwork, variants or identity order must fail even if the queue is empty.
 const previousPins=resolverHash=>rows.filter(r=>r.catalogId).map(({catalogId})=>{
   const proofs=[...(context.proofs.get(catalogId)||[])].sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
   return [catalogId,hash({resolverHash,catalogId,proofs})];
 });
 assert.equal(account.priorFingerprintDigest,'b7c98daba7c6942d2985bb5efead430b23f390df5f01a448119e4958af4dccf4');
 assert.equal(hash(previousPins(review.candidateResolver)),account.priorFingerprintDigest);
 assert.equal(editor.priorFingerprintDigest,'17700b8ffa8bd8e5a2671c55b9b57595b92f66220ba77ef541ac629460042385');
 assert.equal(hash(previousPins(account.candidateResolver)),editor.priorFingerprintDigest);
 assert.equal(journeys.priorFingerprintDigest,'d784398d90961aeceb68e688524008a30219d96fff22b5e3b70c864324a5dbee');
 assert.equal(hash(previousPins(editor.candidateResolver)),journeys.priorFingerprintDigest);
 assert.equal(picker.priorFingerprintDigest,'f05ca0fc39d1f27382ae784c16959b963f15daa82abd309c5effb1eedd724aed');
 assert.equal(hash(previousPins(journeys.candidateResolver)),picker.priorFingerprintDigest);
 assert.equal(hash(rows.map(({runtimeFingerprint,...observation})=>observation)),review.observationDigest);
});
