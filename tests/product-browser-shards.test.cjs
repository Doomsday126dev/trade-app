const test=require('node:test'),assert=require('node:assert/strict');const{makePlan,validatePlan,validateResults,reportCases,digest,testListLines}=require('../scripts/ci/product-browser-shards.cjs');
const sha='a'.repeat(40),base='b'.repeat(40),rows=Array.from({length:187},(_,i)=>({id:'[desktop] › tests/sample.spec.js › case '+i,file:'tests/sample.spec.js',title:'case '+i}));
const plan=()=>makePlan(rows,{sourceSha:sha,base,files:['tests/sample.spec.js'],timings:{defaultSeconds:12,records:Object.fromEntries(rows.slice(0,20).map(r=>[r.file+' › '+r.title,{seconds:40}]))}});
const results=p=>p.shards.map(s=>({index:s.index,sourceSha:p.sourceSha,planDigest:p.planDigest,code:0,error:'',cases:s.cases.map(id=>({id,status:'expected',results:[{retry:0,status:'passed'}]}))}));
test('187 discovered cases have one deterministic balanced allocation across four isolated shards',()=>{const p=plan();assert.equal(p.cases.length,187);assert.equal(p.shards.flatMap(s=>s.cases).length,187);assert.deepEqual(p,plan());const loads=p.shards.map(s=>s.estimatedSeconds);assert.ok(Math.max(...loads)-Math.min(...loads)<=40);assert.deepEqual(validateResults(p,results(p)),{discovered:187,executed:187,shards:4});});
test('omitted, duplicated and unknown planned cases fail even with a recomputed digest',()=>{for(const mutate of [p=>p.shards[0].cases.pop(),p=>p.shards[0].cases.push(p.shards[1].cases[0]),p=>p.shards[0].cases[0]='unknown',p=>p.shards[1].index=1]){const p=plan();mutate(p);p.planDigest=digest(p);assert.throws(()=>validatePlan(p),/union|index/);}});
test('missing, stale, failed, retried and incomplete execution evidence cannot make the gate green',()=>{for(const mutate of [r=>r.pop(),r=>r[0].sourceSha='c'.repeat(40),r=>r[0].planDigest='0'.repeat(64),r=>r[0].code=1,r=>r[0].cases.pop(),r=>r[0].cases.push(r[0].cases[0]),r=>r[0].cases[0].status='unexpected',r=>r[0].cases[0].results[0].retry=1,r=>r[0].cases[0].results=[],r=>r[0].cases[0].results[0].status='interrupted',r=>r[1]=r[0]]){const p=plan(),r=results(p);mutate(r);assert.throws(()=>validateResults(p,r));}});
test('report identities retain project, nested title and exact file; duplicate or empty schema never passes silently',()=>{const report={config:{rootDir:'/repo/tests'},errors:[],suites:[{title:'sample.spec.js',file:'sample.spec.js',line:0,column:0,suites:[{title:'group',line:3,column:1,specs:[{title:'case',file:'sample.spec.js',tests:[{projectName:'desktop',status:'expected',results:[{retry:0,status:'passed'}]}]}]}]}]};const r=reportCases(report,'/repo');assert.equal(r[0].id,'[desktop] › tests/sample.spec.js › group › case');const duplicate=structuredClone(report);duplicate.suites.push(duplicate.suites[0]);assert.throws(()=>reportCases(duplicate,'/repo'),/Duplicate/);assert.throws(()=>reportCases({errors:[{message:'broken'}],suites:[]},'/repo'),/incomplete/);});
test('wrapper selects only a validated numeric shard and retains the normal serial path',()=>{const{stageArgs}=require('../scripts/ci/product-evidence.cjs');assert.deepEqual(stageArgs('browser',{}),['scripts/select-product-checks.cjs','--browser']);for(const index of ['1','2','3','4'])assert.deepEqual(stageArgs('browser',{PRODUCT_BROWSER_SHARD:index}),['scripts/ci/product-browser-shards.cjs','run',index]);for(const index of ['0','5','1;bad'])assert.throws(()=>stageArgs('browser',{PRODUCT_BROWSER_SHARD:index}));});

test('native Playwright lists are relative to tests root while evidence IDs stay repository-relative',()=>{const p=plan(),s=p.shards[0];assert.equal(testListLines(p,s)[0],s.cases[0].replace(' › tests/',' › '));assert.ok(s.cases[0].includes(' › tests/'));});

test('omit the headless shell only for reviewed full-Chromium desktop selections',()=>{
 const {canOmitChromiumShell}=require('../scripts/ci/product-browser-shards.cjs');
 const config=require('../playwright.config.js');
 const known=['anonymous-public-share','trusted-readiness','normal-sync-product',
   'signed-in-boot-dependencies','apri151-fidelity','incident-share-image'].map(name=>'tests/'+name+'.spec.js');
 const inventory=files=>makePlan(files.map(file=>({id:'[desktop] › '+file+' › case',file,title:'case'})),{sourceSha:sha,base,files});
 const p=inventory(known);
 assert.equal(canOmitChromiumShell(p,config),true);
 assert.equal(canOmitChromiumShell(p,{projects:[{name:'desktop',use:{}}]}),false);
 assert.equal(canOmitChromiumShell(inventory([]),config),false);
 for(const name of ['favorite-addition-emulator','saving-favorites-emulator','ui-consolidation','future']){
   const mixed=inventory([...known,'tests/'+name+'.spec.js']);
   assert.equal(canOmitChromiumShell(mixed,config),false);
   // Even if the current batch has only ordinary cases, all files are loaded.
   const batch={...p,files:mixed.files};batch.planDigest=digest(batch);
   assert.equal(canOmitChromiumShell(batch,config),false);
 }
 p.files.pop();
 assert.throws(()=>canOmitChromiumShell(p,config),/Invalid\/changed browser shard plan/);
});

// Emulator ownership is attached to the exact selected cases; nothing is dropped.
test('authenticated background cases require the real local emulator on precisely their shard',()=>{
 const extra={id:'[desktop] › tests/background-authenticated-editor.spec.js › persisted save',file:'tests/background-authenticated-editor.spec.js',title:'persisted save'};
 const p=makePlan([...rows,extra],{sourceSha:sha,base,files:['tests/sample.spec.js',extra.file],timings:{defaultSeconds:12,records:{}}});
 const{requiresBackgroundEmulator}=require('../scripts/ci/product-browser-shards.cjs');
 const owner=p.shards.find(s=>s.cases.includes(extra.id));
 for(const s of p.shards)assert.equal(requiresBackgroundEmulator(p,s.index),s.index===owner.index);
 assert.equal(p.cases.length,188);assert.deepEqual(validateResults(p,results(p)),{discovered:188,executed:188,shards:4});
 assert.throws(()=>requiresBackgroundEmulator(p,0),/Invalid browser shard/);
});

test('sprite preparation follows the actual spec in each batch and preserves input checks',()=>{
 const {batchPlans,requiresSpriteFixture}=require('../scripts/ci/product-browser-shards.cjs');
 const owners=['catalog-inventory-audit','catalogue-selectable-repair','recent-release-catalog','max-icon-preview']
   .map(name=>'tests/'+name+'.spec.js');
 const ordinary='tests/anonymous-public-share.spec.js';
 const files=[ordinary,...owners];
 const cases=rows.slice(0,20).map((row,i)=>{
   const file=files[i%files.length];
   const title=i===0?'max-icon-preview.spec.js':row.title;
   return {id:'[desktop] › '+file+' › '+title,file,title};
 });
 const p=makePlan(cases,{sourceSha:sha,base,files,timings:{defaultSeconds:200}});
 const batches=batchPlans(p);
 assert.ok(batches.length>1);
 for(const batch of batches)for(const shard of batch.shards){
   const expected=shard.cases.some(id=>owners.includes(cases.find(row=>row.id===id).file));
   assert.equal(requiresSpriteFixture(batch,shard.index,[]),expected);
   for(const file of ['data/catalogue-art-checks.json','scripts/assets/browser-sprites.cjs','tests/helpers/fixture.cjs']){
     assert.equal(requiresSpriteFixture(batch,shard.index,[file]),true);
   }
 }
 const single=makePlan(cases.slice(0,1),{sourceSha:sha,base,files:[ordinary]});
 for(const shard of single.shards)assert.equal(requiresSpriteFixture(single,shard.index,[]),false);
 assert.throws(()=>requiresSpriteFixture(single,0,[]),/Invalid browser shard/);
 single.cases[0].file='tests/unknown.spec.js';
 assert.throws(()=>requiresSpriteFixture(single,1,[]),/Invalid\/changed browser shard plan/);
 single.planDigest=digest(single);
 assert.throws(()=>requiresSpriteFixture(single,1,[]),/Invalid sprite fixture owner/);
});
test('long browser jobs retain fixed parallelism and require the original case set exactly once',()=>{
 const {batchPlans,validateBatchResults}=require('../scripts/ci/product-browser-shards.cjs');
 const p=plan(),batches=batchPlans(p);
 // The fixture has 187 tests in one family, all estimated at 40 seconds.
 assert.equal(batches.length,4);
 assert.deepEqual(batches,batchPlans(p));
 const all=batches.flatMap(results);
 assert.deepEqual(validateBatchResults(p,all),{discovered:187,executed:187,shards:16,batches:4});
 for(const shard of p.shards){
   const parts=batches.map(b=>b.shards.find(s=>s.index===shard.index));
   assert.deepEqual(parts.flatMap(s=>s.cases).sort(),shard.cases);
   assert.ok(parts.every(job=>job.estimatedSeconds<=480));
 }
 for(const mutate of [
   runs=>runs.pop(),
   runs=>runs.push({...runs[0]}),
   runs=>runs.push(...results(p)),
   runs=>{runs[0].planDigest=runs[4].planDigest;},
   runs=>{runs[0].sourceSha='c'.repeat(40);},
   runs=>{runs[0].code=1;},
   runs=>{runs[0].cases[0].results[0].retry=1;},
   runs=>{[runs[4].cases[0],runs[0].cases[0]]=[runs[0].cases[0],runs[4].cases[0]];}
 ]){
   const copy=structuredClone(all);mutate(copy);
   assert.throws(()=>validateBatchResults(p,copy));
 }
});
test('ordinary changes keep the four original jobs, including small selections',()=>{
 const {batchPlans,validateBatchResults}=require('../scripts/ci/product-browser-shards.cjs');
 for(const count of [0,1,2,3,4,16,160]){
  const p=makePlan(rows.slice(0,count),{sourceSha:sha,base,files:['tests/sample.spec.js']});
  assert.deepEqual(batchPlans(p),[p]);
  const runs=count?results(p):[];
  assert.deepEqual(validateBatchResults(p,runs),{discovered:count,executed:count,shards:count?4:0,batches:1});
  if(count>0){runs.find(r=>r.cases.length).cases=[];assert.throws(()=>validateBatchResults(p,runs));}
 }
});
