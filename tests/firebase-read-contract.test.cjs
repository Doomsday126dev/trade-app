const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawnSync,execFileSync}=require('node:child_process');
const vm=require('node:vm');
const {collectReadSites,reconcileReadSites}=require('../scripts/lib/firebase-read-sites.cjs');
const controlRoot=path.join(__dirname,'..');
const root=path.resolve(process.env.PAGES_RUNTIME_ROOT||controlRoot);
const tagged='671579c07e8c14c2f1c7d5c6c149332c550a225c';
const checkedSites=collectReadSites(root);
const hasConditionalObservation=checkedSites.some(site=>site.handler==='observePublicShareForConditionalWrite');
const audit177='88a7ba3016432fd61a43489caaed99b4063c8fe0';
const favorites179='e0582c9988b31a9d2f0e4ae535b6544fde8d1d89';
const compact178='fde027e0cd8d14c651a740930fd42bf45e9aeb10';
const dynamax180='b0fdb2599895370dd6445d49e25ff7885c31b24a';
const compare186='94f90d5767d543288ebc3c5ce36be8731d768267';
const release194='67974fd07787b14c75223e3a5fb77fabdcd5cbba';
const release193='4e8c96ae407d3ac68da8756a18d5ce6c5eb2d1ce';
const release192='a0555616417f92dc80fe41046b24d7d7b4a2d58b';
const release191='3d7668a87de252afe2709d9ff563dc636c42e47a';
const release190='99b0db3387b8eb8aab7c8b743d20aa45b4c3940f';
const release189='e1581707df94989db895d1f333fde545c4f51e77';
const release188='8dd1f10e78dbda81ff8bb55b64e4af2a3791d2d1';
const release187='81f9be5ce3018540f77bc6e9c921ebf2853a7cef';
const export185='ced6be69ea5adc969a67eddba9181e4a7a67a732';
const export184='df81c5be29930bf2c278d4a2e7ee3cca0630abfb';
const calendar183='8eddeafaa13c8c5af2216c0e0ed6f5f4c4d0a18a';
const maxBackground182='a905389f87564d94b60879418c9fd90f3dd05521';
const image181='f7f3dcd26551918976cca1fa38f7a8cbb25c2615';
const requestedRuntimeSha=String(process.env.PAGES_RUNTIME_SOURCE_SHA||'').trim();
if(requestedRuntimeSha)assert.match(requestedRuntimeSha,/^[0-9a-f]{40}$/);
const localRecovery=/(?:2026-10-22\.13[01]|2026-10-25\.13[2-8]|2026-10-26\.(?:139|140|141|142|143|144|145|146|147|148|149)|2026-10-27\.(?:150|151|152|153|154|155))/.test(fs.readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8'));
const localCatalogue=/(?:2026-10-27\.(?:156|157|158|159|160)|2026-10-28\.(?:161|162|163|164)|2026-10-29\.(?:165|166|167|168))/.test(fs.readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8'));
const localAudit177=!requestedRuntimeSha&&/\bconst RELEASE_ID='2026-11-17\.177';/.test(fs.readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8'));
const localCompact178=!requestedRuntimeSha&&/\bconst RELEASE_ID='2026-11-17\.178';/.test(fs.readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8'));
const localDynamax180=!requestedRuntimeSha&&/\bconst RELEASE_ID='2026-11-19\.180';/.test(fs.readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8'));
const localFavorites179=!requestedRuntimeSha&&/\bconst RELEASE_ID='2026-11-18\.179';/.test(fs.readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8'));
const localImage181=!requestedRuntimeSha&&/\bconst RELEASE_ID='2026-11-28\.181';/.test(fs.readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8'));
const localMaxBackground182=!requestedRuntimeSha&&/\bconst RELEASE_ID='2026-11-29\.182';/.test(fs.readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8'));
const localCalendar183=!requestedRuntimeSha&&/\bconst RELEASE_ID='2026-11-29\.183';/.test(fs.readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8'));
const localExport184=!requestedRuntimeSha&&/\bconst RELEASE_ID='2026-11-29\.184';/.test(fs.readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8'));
const localApri194=!requestedRuntimeSha&&/\bconst RELEASE_ID='2026-12-(?:14|17)\.194';/.test(fs.readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8'));
const localApri193=!requestedRuntimeSha&&/\bconst RELEASE_ID='2026-12-14\.193';/.test(fs.readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8'));
const localApri192=!requestedRuntimeSha&&/\bconst RELEASE_ID='2026-12-14\.192';/.test(fs.readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8'));
const localApri191=!requestedRuntimeSha&&/\bconst RELEASE_ID='2026-12-14\.191';/.test(fs.readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8'));
const localApri190=!requestedRuntimeSha&&/\bconst RELEASE_ID='2026-12-14\.190';/.test(fs.readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8'));
const localApri189=!requestedRuntimeSha&&/\bconst RELEASE_ID='2026-12-13\.189';/.test(fs.readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8'));
const localApri188=!requestedRuntimeSha&&/\bconst RELEASE_ID='2026-12-12\.188';/.test(fs.readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8'));
const localCompare186=!requestedRuntimeSha&&/\bconst RELEASE_ID='2026-12-12\.(?:186|187)';/.test(fs.readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8'));
const localExport185=!requestedRuntimeSha&&/\bconst RELEASE_ID='2026-11-29\.185';/.test(fs.readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8'));
const localBackground=requestedRuntimeSha==='283c0b8e139bacab36c8b69e9d27859a6bac96d1'||/\bconst RELEASE_ID='2026-12-17\.195';/.test(fs.readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8'))||localApri194||requestedRuntimeSha===release194||localApri193||requestedRuntimeSha===release193||localApri192||requestedRuntimeSha===release192||localApri191||requestedRuntimeSha===release191||localApri190||requestedRuntimeSha===release190||localApri189||requestedRuntimeSha===release189||localApri188||requestedRuntimeSha===release188||localCompare186||requestedRuntimeSha===release187||requestedRuntimeSha===compare186||localExport185||requestedRuntimeSha===export185||localExport184||requestedRuntimeSha===export184||localCalendar183||requestedRuntimeSha===calendar183||localMaxBackground182||requestedRuntimeSha===maxBackground182||localImage181||requestedRuntimeSha===image181||localDynamax180||requestedRuntimeSha===dynamax180||localFavorites179||requestedRuntimeSha===favorites179||localCompact178||requestedRuntimeSha===compact178||localAudit177||requestedRuntimeSha===audit177||/(?:2026-10-30\.169|2026-10-31\.(?:170|171)|2026-11-10\.(?:172|173)|2026-11-16\.(?:174|175|176))/.test(fs.readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8'));
const selectedRelease=requestedRuntimeSha||(localApri194?release194:null)||(localApri193?release193:null)||(localApri192?release192:null)||(localApri191?release191:null)||(localApri190?release190:null)||(localApri189?release189:null)||(localApri188?release188:null)||(localCompare186?compare186:null)||(localExport185?export185:null)||(localExport184?export184:null)||(localCalendar183?calendar183:null)||(localMaxBackground182?maxBackground182:null)||(localImage181?image181:null)||(localDynamax180?dynamax180:null)||(localFavorites179?favorites179:null)||(localCompact178?compact178:null)||(localAudit177?audit177:null)||(localBackground?'8384284d4483a4abcebcc9756e9ecaf92c2893d7':null)||(localCatalogue?'ef0d1fcaa26827564fb29c1029ba6e9a77d6923f':localRecovery?'27c4bdc3b5266c653b7a0f88df65b90bba0bf2a8':hasConditionalObservation?'a'.repeat(40):'f585cb2523ad65f2bbdcbe15ff8b5837a0366269');
const productionRollback='62482523588e5f7a3065936c93bfa043d4d31fb5';
const rollback='df20ddbc5a273b8fef0832c4e38b3de86b69a2dd';
const window={};
vm.runInNewContext(fs.readFileSync(path.join(controlRoot,'js/data/firebaseReadRegistry.js'),'utf8'),{window});
const newContract=window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACT;
const historical=window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS[selectedRelease];
const marker=/\bconst RELEASE_ID='([0-9.-]+)';/.exec(fs.readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8'))?.[1];
const review=require('../scripts/lib/apri-195-reads.cjs').releaseContract(requestedRuntimeSha,marker,window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS[release194]);
const current=review?requestedRuntimeSha:selectedRelease;
const contract=review||historical||newContract;
const polishRuntime=marker==='2026-12-17.196';
const syncRuntime=marker==='2026-12-17.197';
const settingsRuntime=marker==='2026-12-26.199';
const editorRuntime=marker==='2026-12-26.200';
const usesBackground206=marker==='2026-12-31.206'||marker==='2026-12-31.207'||marker==='2026-12-31.208';
if(marker==='2026-12-31.208'&&requestedRuntimeSha)assert.equal(requestedRuntimeSha,'2cee552a5c79e630b5e8921d747d15d19ee7779f');
const batchRuntime=marker==='2026-12-29.202'||marker==='2026-12-29.203'||marker==='2026-12-30.204'||marker==='2026-12-31.205'||usesBackground206;
if(marker==='2026-12-31.207'&&requestedRuntimeSha)assert.equal(requestedRuntimeSha,'fc2facecc94ee556f1317c755c468d06ff1c2cbe');
if(marker==='2026-12-31.206'&&requestedRuntimeSha)assert.equal(requestedRuntimeSha,'07ff52b651fba072df477268789cb92b6bc939a8');
if(marker==='2026-12-31.205'&&requestedRuntimeSha)assert.equal(requestedRuntimeSha,'ce9f0ba2c7e5887d719522176a50a183f7998b0d');
if(marker==='2026-12-30.204'&&requestedRuntimeSha)assert.equal(requestedRuntimeSha,'4b0ce15a10876e7198fd24f2482f636421a4edc4');
if(marker==='2026-12-29.203'&&requestedRuntimeSha)assert.equal(requestedRuntimeSha,'da7f3a1591e19f3fd805da3235cd0dc1f6f88b00');
if(marker==='2026-12-29.202'&&requestedRuntimeSha)assert.equal(requestedRuntimeSha,'cb13d89e43c873454caae481190a6dda278eb963');
const journeysRuntime=marker==='2026-12-26.201';
if(journeysRuntime&&requestedRuntimeSha)assert.equal(requestedRuntimeSha,'35dcf46a0cdec2293c2e220f6e08dba62ff606ed');
if(editorRuntime&&requestedRuntimeSha)assert.equal(requestedRuntimeSha,'e03bda1dbe292adc7efe1a16a3a7e67c241e05b0');
if(settingsRuntime&&requestedRuntimeSha)assert.equal(requestedRuntimeSha,'c941af0928a269d7ad3c71e210557eab51ddd9a1');
if(syncRuntime&&requestedRuntimeSha)assert.equal(requestedRuntimeSha,'ba788bad7055521a87d64972df20edf6e1dc4886');
if(polishRuntime||syncRuntime||settingsRuntime||editorRuntime||journeysRuntime||batchRuntime){
  if(polishRuntime&&requestedRuntimeSha)assert.equal(requestedRuntimeSha,'accc9028f211357c998fec9d83f6d232ee970132');
  assert.ok(review);
  assert.equal(checkedSites.length,35);
  assert.equal(hasConditionalObservation,false);
}
function fixture(t,sourceRoot=root){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'firebase-read-contract-'));
  for(const file of ['index.html','css','js'])fs.cpSync(path.join(sourceRoot,file),path.join(dir,file),{recursive:true});
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  return dir;
}
function check(dir,runtimeSourceSha=current){return spawnSync(process.execPath,[path.join(controlRoot,'scripts/check-firebase-reads.js'),'--inventory'],{encoding:'utf8',env:{...process.env,FIREBASE_READ_SOURCE_DIR:dir,PAGES_RUNTIME_SOURCE_SHA:runtimeSourceSha}});}
function checkWithoutRuntimeSha(dir){
  const env={...process.env,FIREBASE_READ_SOURCE_DIR:dir};
  delete env.PAGES_RUNTIME_SOURCE_SHA;
  return spawnSync(process.execPath,[path.join(controlRoot,'scripts/check-firebase-reads.js'),'--inventory'],{encoding:'utf8',env});
}
function change(dir,file,from,to){
  const target=path.join(dir,file),source=fs.readFileSync(target,'utf8');
  assert.ok(source.includes(from));fs.writeFileSync(target,source.replace(from,to));
}
const background172='75b4bac45884a30cbc2ad0c4bde215ce3b741658';
function background172Fixture(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'background172-read-contract-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const archive=execFileSync('git',['archive',background172,'index.html','css','js'],{cwd:root,maxBuffer:32*1024*1024});
  execFileSync('tar',['-xf','-','-C',dir],{input:archive});return dir;
}
test('background172 aliases the unchanged reviewed background read contract',()=>{
  const registered=window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS[background172];
  assert.equal(registered,window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS['ae196f81834975d705c0fd25a4c1297130516889']);
  assert.equal(registered.directGetCount,34);assert.equal(registered.directOnValueCount,1);
});
test('background172 immutable source passes exact-SHA read validation',t=>{
  const result=check(background172Fixture(t),background172);assert.equal(result.status,0,result.stderr);
  assert.equal(JSON.parse(result.stdout).directReads.length,35);
});
test('background172 rejects private-path tampering and unknown exact SHAs',t=>{
  const dir=background172Fixture(t);
  assert.notEqual(check(dir,'0123456789012345678901234567890123456789').status,0);
  change(dir,'js/app/application.js',"prior=await get(ref(db,'publicShares/'+username))","prior=await get(ref(db,'users/'+username))");
  assert.match(check(dir,background172).stderr,/path bindings or execution semantics changed|expression changed/);
});
const background173='ba08b846cdef0f6a642b7d05d67102d6c5233fcc';
function background173Fixture(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'background173-read-contract-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const archive=execFileSync('git',['archive',background173,'index.html','css','js'],{cwd:root,maxBuffer:32*1024*1024});
  execFileSync('tar',['-xf','-','-C',dir],{input:archive});return dir;
}
test('background173 aliases the unchanged reviewed background read contract',()=>{
  const registered=window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS[background173];
  assert.equal(registered,window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS['ae196f81834975d705c0fd25a4c1297130516889']);
  assert.equal(registered.directGetCount,34);assert.equal(registered.directOnValueCount,1);
});
test('background173 immutable source passes exact-SHA read validation',t=>{
  const result=check(background173Fixture(t),background173);assert.equal(result.status,0,result.stderr);
  assert.equal(JSON.parse(result.stdout).directReads.length,35);
});
test('background173 rejects private-path tampering and unknown exact SHAs',t=>{
  const dir=background173Fixture(t);
  assert.notEqual(check(dir,'0123456789012345678901234567890123456789').status,0);
  change(dir,'js/app/application.js',"prior=await get(ref(db,'publicShares/'+username))","prior=await get(ref(db,'users/'+username))");
  assert.match(check(dir,background173).stderr,/path bindings or execution semantics changed|expression changed/);
});
const special174='f1bef90d6fab188d2eacc24e5ceba192d0e6cf31';
function special174Fixture(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'special174-read-contract-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const archive=execFileSync('git',['archive',special174,'index.html','css','js'],{cwd:root,maxBuffer:32*1024*1024});
  execFileSync('tar',['-xf','-','-C',dir],{input:archive});return dir;
}
test('special174 aliases the unchanged reviewed background read contract',()=>{
  const registered=window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS[special174];
  assert.equal(registered,window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS['ae196f81834975d705c0fd25a4c1297130516889']);
  assert.equal(registered.directGetCount,34);assert.equal(registered.directOnValueCount,1);
});
test('special174 immutable source passes exact-SHA read validation',t=>{
  const result=check(special174Fixture(t),special174);assert.equal(result.status,0,result.stderr);
  assert.equal(JSON.parse(result.stdout).directReads.length,35);
});
test('special174 rejects private-path tampering and unknown exact SHAs',t=>{
  const dir=special174Fixture(t);
  assert.notEqual(check(dir,'0123456789012345678901234567890123456789').status,0);
  change(dir,'js/app/application.js',"prior=await get(ref(db,'publicShares/'+username))","prior=await get(ref(db,'users/'+username))");
  assert.match(check(dir,special174).stderr,/path bindings or execution semantics changed|expression changed/);
});
const focus175='3ce2576c564d0a9f7f41bc206bbc0ca3d52efc5c';
function focus175Fixture(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'focus175-read-contract-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const archive=execFileSync('git',['archive',focus175,'index.html','css','js'],{cwd:root,maxBuffer:32*1024*1024});
  execFileSync('tar',['-xf','-','-C',dir],{input:archive});return dir;
}
test('focus175 aliases the unchanged reviewed background read contract',()=>{
  const registered=window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS[focus175];
  assert.equal(registered,window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS['ae196f81834975d705c0fd25a4c1297130516889']);
  assert.equal(registered.directGetCount,34);assert.equal(registered.directOnValueCount,1);
});
test('focus175 immutable source passes exact-SHA read validation',t=>{
  const result=check(focus175Fixture(t),focus175);assert.equal(result.status,0,result.stderr);
  assert.equal(JSON.parse(result.stdout).directReads.length,35);
});
test('focus175 rejects private-path tampering and unknown exact SHAs',t=>{
  const dir=focus175Fixture(t);
  assert.notEqual(check(dir,'0123456789012345678901234567890123456789').status,0);
  change(dir,'js/app/application.js',"prior=await get(ref(db,'publicShares/'+username))","prior=await get(ref(db,'users/'+username))");
  assert.match(check(dir,focus175).stderr,/path bindings or execution semantics changed|expression changed/);
});
test('audit177 pins the exact changed diagnostic handler, preserving all read boundaries and .176 rollback',t=>{
  const previous='74072e805d3ba9ab1296705364b7a9dd92af9b71';
  const registered=window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS;
  assert.equal(registered[audit177].directReadSites,registered[previous].directReadSites);
  assert.deepEqual({...registered[audit177],readHandlerHashes:null},{...registered[previous],readHandlerHashes:null});
  assert.deepEqual(Object.keys(registered[audit177].readHandlerHashes).filter(k=>registered[audit177].readHandlerHashes[k]!==registered[previous].readHandlerHashes[k]),['runLoginHealthCheck']);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'audit177-read-contract-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const archive=execFileSync('git',['archive',audit177,'index.html','css','js'],{cwd:root,maxBuffer:32*1024*1024});
  execFileSync('tar',['-xf','-','-C',dir],{input:archive});
  const identified=check(dir,audit177);assert.equal(identified.status,0,identified.stderr);
  const implicit=checkWithoutRuntimeSha(dir);assert.equal(implicit.status,0,implicit.stderr);
  assert.deepEqual(JSON.parse(implicit.stdout).directReads,JSON.parse(identified.stdout).directReads);
  assert.notEqual(check(dir,'a'.repeat(40)).status,0);
  assert.match(check(dir,previous).stderr,/runLoginHealthCheck: path bindings or execution semantics changed/);
  const bundlePath=path.join(dir,'js/domain/backgroundPersistence.js'),originalBundle=fs.readFileSync(bundlePath,'utf8');
  fs.writeFileSync(bundlePath,originalBundle.replace('// Owner-data adapter prelude:','// Missing required owner-data adapter prelude:'));
  assert.match(check(dir,audit177).stderr,/Owner-data bundle must preserve the exact cache adapter/);
  assert.match(checkWithoutRuntimeSha(dir).stderr,/Owner-data bundle must preserve the exact cache adapter/);
  fs.writeFileSync(bundlePath,originalBundle);
  change(dir,'js/app/application.js',"if(cur&&auth?.currentUser)rows.push(healthRow('Community size'","if(cur)rows.push(healthRow('Community size'");
  assert.match(check(dir,audit177).stderr,/runLoginHealthCheck: path bindings or execution semantics changed/);
});
test('compact .178 pins the unmodified .177 contract for exact and local-mode validation',t=>{
  const contracts=window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS;
  assert.equal(contracts[compact178],contracts[audit177]);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'compact178-read-contract-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const archive=execFileSync('git',['archive',compact178,'index.html','css','js'],{cwd:root,maxBuffer:32*1024*1024});
  execFileSync('tar',['-xf','-','-C',dir],{input:archive});
  const exact=check(dir,compact178),local=checkWithoutRuntimeSha(dir);
  assert.equal(exact.status,0,exact.stderr);assert.equal(local.status,0,local.stderr);
  const sites=JSON.parse(exact.stdout).directReads;
  assert.equal(sites.length,35);assert.deepEqual(JSON.parse(local.stdout).directReads,sites);
  assert.notEqual(check(dir,'b'.repeat(40)).status,0);
  change(dir,'js/domain/backgroundPersistence.js','// Owner-data adapter prelude:','// Invalid owner-data adapter prelude:');
  for(const result of [check(dir,compact178),checkWithoutRuntimeSha(dir)])assert.match(result.stderr,/Owner-data bundle must preserve the exact cache adapter/);
});
test('Favorites .179 uses the unchanged .178 contract in exact and local modes',t=>{
  const contracts=window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS;
  assert.equal(contracts[favorites179],contracts[compact178]);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'favorites179-read-contract-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const archive=execFileSync('git',['archive',favorites179,'index.html','css','js'],{cwd:root,maxBuffer:32*1024*1024});
  execFileSync('tar',['-xf','-','-C',dir],{input:archive});
  const exact=check(dir,favorites179),local=checkWithoutRuntimeSha(dir);
  assert.equal(exact.status,0,exact.stderr);assert.equal(local.status,0,local.stderr);
  const sites=JSON.parse(exact.stdout).directReads;
  assert.equal(sites.length,35);assert.deepEqual(JSON.parse(local.stdout).directReads,sites);
  assert.notEqual(check(dir,'b'.repeat(40)).status,0);
});
test('Dynamax and Favorites .180 uses the unchanged .179 contract in exact and local modes',t=>{
  const contracts=window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS;
  assert.equal(contracts[dynamax180],contracts[favorites179]);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dynamax180-read-contract-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const archive=execFileSync('git',['archive',dynamax180,'index.html','css','js'],{cwd:root,maxBuffer:32*1024*1024});
  execFileSync('tar',['-xf','-','-C',dir],{input:archive});
  const exact=check(dir,dynamax180),local=checkWithoutRuntimeSha(dir);
  assert.equal(exact.status,0,exact.stderr);assert.equal(local.status,0,local.stderr);
  const sites=JSON.parse(exact.stdout).directReads;
  assert.equal(sites.length,35);assert.deepEqual(JSON.parse(local.stdout).directReads,sites);
  assert.notEqual(check(dir,'b'.repeat(40)).status,0);
  change(dir,'js/domain/backgroundPersistence.js','// Owner-data adapter prelude:','// Invalid owner-data adapter prelude:');
  assert.match(check(dir,dynamax180).stderr,/Owner-data bundle must preserve the exact cache adapter/);
});
test('Image export .181 must match the exact .180 read contract and rejects unknown runtime identities',t=>{
  const contracts=window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS;
  assert.equal(contracts[image181],contracts[dynamax180]);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'image181-read-contract-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const archive=execFileSync('git',['archive',image181,'index.html','css','js'],{cwd:root,maxBuffer:32*1024*1024});
  execFileSync('tar',['-xf','-','-C',dir],{input:archive});
  const exact=check(dir,image181),local=checkWithoutRuntimeSha(dir);
  assert.equal(exact.status,0,exact.stderr);assert.equal(local.status,0,local.stderr);
  const sites=JSON.parse(exact.stdout).directReads;
  assert.equal(sites.length,35);assert.deepEqual(JSON.parse(local.stdout).directReads,sites);
  assert.notEqual(check(dir,'b'.repeat(40)).status,0);
});
test('Apri .194 adds only an exact binding to the unchanged .188 read contract',t=>{
  const contracts=window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS;
  assert.ok(contracts[release194]);
  assert.equal(contracts[release194],contracts[release188]);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apri194-read-contract-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const archive=execFileSync('git',['archive',release194,'index.html','css','js'],{cwd:root,maxBuffer:32*1024*1024});
  execFileSync('tar',['-xf','-','-C',dir],{input:archive});
  const exact=check(dir,release194),local=checkWithoutRuntimeSha(dir);
  assert.equal(exact.status,0,exact.stderr);assert.equal(local.status,0,local.stderr);
  const sites=JSON.parse(exact.stdout).directReads;
  assert.equal(sites.length,35);assert.deepEqual(JSON.parse(local.stdout).directReads,sites);
  assert.notEqual(check(dir,release187).status,0);
  assert.notEqual(check(dir,'b'.repeat(40)).status,0);
  change(dir,'js/domain/clientRelease.js','2026-12-14.194','2099-12-31.999');
  assert.notEqual(checkWithoutRuntimeSha(dir).status,0);
});

test('Apri .193 adds only an exact binding to the unchanged .188 read contract',t=>{
  const contracts=window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS;
  assert.ok(contracts[release193]);
  assert.equal(contracts[release193],contracts[release188]);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apri193-read-contract-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const archive=execFileSync('git',['archive',release193,'index.html','css','js'],{cwd:root,maxBuffer:32*1024*1024});
  execFileSync('tar',['-xf','-','-C',dir],{input:archive});
  const exact=check(dir,release193),local=checkWithoutRuntimeSha(dir);
  assert.equal(exact.status,0,exact.stderr);assert.equal(local.status,0,local.stderr);
  const sites=JSON.parse(exact.stdout).directReads;
  assert.equal(sites.length,35);assert.deepEqual(JSON.parse(local.stdout).directReads,sites);
  assert.notEqual(check(dir,release187).status,0);
  assert.notEqual(check(dir,'b'.repeat(40)).status,0);
  change(dir,'js/domain/clientRelease.js','2026-12-14.193','2099-12-31.999');
  assert.notEqual(checkWithoutRuntimeSha(dir).status,0);
});

test('Apri .192 adds only an exact binding to the unchanged .188 read contract',t=>{
  const contracts=window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS;
  assert.ok(contracts[release192]);
  assert.equal(contracts[release192],contracts[release188]);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apri192-read-contract-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const archive=execFileSync('git',['archive',release192,'index.html','css','js'],{cwd:root,maxBuffer:32*1024*1024});
  execFileSync('tar',['-xf','-','-C',dir],{input:archive});
  const exact=check(dir,release192),local=checkWithoutRuntimeSha(dir);
  assert.equal(exact.status,0,exact.stderr);assert.equal(local.status,0,local.stderr);
  const sites=JSON.parse(exact.stdout).directReads;
  assert.equal(sites.length,35);assert.deepEqual(JSON.parse(local.stdout).directReads,sites);
  assert.notEqual(check(dir,release187).status,0);
  assert.notEqual(check(dir,'b'.repeat(40)).status,0);
  change(dir,'js/domain/clientRelease.js','2026-12-14.192','2099-12-31.999');
  assert.notEqual(checkWithoutRuntimeSha(dir).status,0);
});
test('Apri .191 adds only an exact binding to the unchanged .188 read contract',t=>{
  const contracts=window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS;
  assert.ok(contracts[release191]);
  assert.equal(contracts[release191],contracts[release188]);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apri191-read-contract-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const archive=execFileSync('git',['archive',release191,'index.html','css','js'],{cwd:root,maxBuffer:32*1024*1024});
  execFileSync('tar',['-xf','-','-C',dir],{input:archive});
  const exact=check(dir,release191),local=checkWithoutRuntimeSha(dir);
  assert.equal(exact.status,0,exact.stderr);assert.equal(local.status,0,local.stderr);
  const sites=JSON.parse(exact.stdout).directReads;
  assert.equal(sites.length,35);assert.deepEqual(JSON.parse(local.stdout).directReads,sites);
  assert.notEqual(check(dir,release187).status,0);
  assert.notEqual(check(dir,'b'.repeat(40)).status,0);
  change(dir,'js/domain/clientRelease.js','2026-12-14.191','2099-12-31.999');
  assert.notEqual(checkWithoutRuntimeSha(dir).status,0);
});
test('Apri .190 adds only an exact binding to the unchanged .188 read contract',t=>{
  const contracts=window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS;
  assert.ok(contracts[release190]);
  assert.equal(contracts[release190],contracts[release188]);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apri190-read-contract-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const archive=execFileSync('git',['archive',release190,'index.html','css','js'],{cwd:root,maxBuffer:32*1024*1024});
  execFileSync('tar',['-xf','-','-C',dir],{input:archive});
  const exact=check(dir,release190),local=checkWithoutRuntimeSha(dir);
  assert.equal(exact.status,0,exact.stderr);assert.equal(local.status,0,local.stderr);
  const sites=JSON.parse(exact.stdout).directReads;
  assert.equal(sites.length,35);assert.deepEqual(JSON.parse(local.stdout).directReads,sites);
  assert.notEqual(check(dir,release187).status,0);
  assert.notEqual(check(dir,'b'.repeat(40)).status,0);
  change(dir,'js/domain/clientRelease.js','2026-12-14.190','2099-12-31.999');
  assert.notEqual(checkWithoutRuntimeSha(dir).status,0);
});
test('Apri .189 adds only an exact binding to the unchanged .188 read contract',t=>{
  const contracts=window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS;
  assert.ok(contracts[release189]);
  assert.equal(contracts[release189],contracts[release188]);
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apri189-read-contract-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const archive=execFileSync('git',['archive',release189,'index.html','css','js'],{cwd:root,maxBuffer:32*1024*1024});
  execFileSync('tar',['-xf','-','-C',dir],{input:archive});
  const exact=check(dir,release189),local=checkWithoutRuntimeSha(dir);
  assert.equal(exact.status,0,exact.stderr);assert.equal(local.status,0,local.stderr);
  const sites=JSON.parse(exact.stdout).directReads;
  assert.equal(sites.length,35);assert.deepEqual(JSON.parse(local.stdout).directReads,sites);
  assert.notEqual(check(dir,release187).status,0);
  assert.notEqual(check(dir,'b'.repeat(40)).status,0);
  change(dir,'js/domain/clientRelease.js','2026-12-13.189','2099-12-31.999');
  assert.notEqual(checkWithoutRuntimeSha(dir).status,0);
});
test('Apri .188 retains .187 read sites and changes only its login fingerprint',t=>{
  const contracts=window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS;
  const previous=contracts[release187],candidate=contracts[release188];
  assert.notEqual(previous.readHandlerHashes.doLogin,candidate.readHandlerHashes.doLogin);
  assert.deepEqual({...candidate,readHandlerHashes:previous.readHandlerHashes},{...previous});
  assert.deepEqual({...candidate.readHandlerHashes},{...previous.readHandlerHashes,doLogin:'b587baf0951e44630b2ced3d61c88ef72199f398b102b6d186bc0f09a4bb19d7'});
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apri188-read-contract-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const archive=execFileSync('git',['archive',release188,'index.html','css','js'],{cwd:root,maxBuffer:32*1024*1024});
  execFileSync('tar',['-xf','-','-C',dir],{input:archive});
  const exact=check(dir,release188),local=checkWithoutRuntimeSha(dir);
  assert.equal(exact.status,0,exact.stderr);assert.equal(local.status,0,local.stderr);
  const sites=JSON.parse(exact.stdout).directReads;
  assert.equal(sites.length,35);assert.deepEqual(JSON.parse(local.stdout).directReads,sites);
  assert.notEqual(check(dir,release187).status,0);
  assert.notEqual(check(dir,'b'.repeat(40)).status,0);
});
test('parsed runtime inventory matches its exact reviewed contract',()=>{
  const actual=collectReadSites(root);
  assert.equal(actual.length,contract.directReadSites.length);
  const inventory=reconcileReadSites(actual,contract.directReadSites,contract.readHandlerHashes);
  assert.equal(inventory.filter(site=>site.operation==='get').length,contract.directGetCount);
  assert.equal(inventory.filter(site=>site.operation==='onValue').length,contract.directOnValueCount);
  assert.equal(new Set(inventory.map(site=>`${site.file}:${site.line}:${site.column}`)).size,actual.length);
  const observation=newContract.directReadSites.find(site=>site.operation==='onValue');
  assert.equal(observation.handler,'observePublicShareForConditionalWrite');
  assert.equal(observation.normalizedPath,'publicShares/{currentUsername} | trainerShares/{currentUid}');
  assert.equal(observation.ownerScope,'session');
  assert.equal(observation.audience,'owner');
  assert.equal(observation.activeInProduct,true);
  assert.equal(newContract.directOnValueCount,1);
  assert.ok(inventory.every(site=>site.normalizedPath&&site.justification&&site.featureGate));
  assert.ok(!contract.needles.some(item=>item.text.includes('loginDirectory/${handle}')));
});
test('default checker validates the control checkout without downgrading identified runtimes',t=>{
  const dir=fixture(t,controlRoot);
  const local=checkWithoutRuntimeSha(dir);
  assert.equal(local.status,0,local.stderr);
  assert.equal(JSON.parse(local.stdout).directReads.length,collectReadSites(controlRoot).length);
  const identified=check(dir,'a'.repeat(40));
  assert.notEqual(identified.status,0,'an explicit new-runtime SHA must not select the local .123 contract');
  change(dir,'js/app/application.js','const path=`trainerShares/${session.uid}`;','const path=`users/${session.uid}`;');
  assert.match(checkWithoutRuntimeSha(dir).stderr,/path bindings or execution semantics changed/);
});
test('conditional publication callers keep exact owner paths',t=>{
  const dir=fixture(t);
  assert.equal(check(dir).status,0);
  change(dir,'js/app/application.js','const path=`trainerShares/${session.uid}`;','const path=`users/${session.uid}`;');
  assert.match(check(dir).stderr,/path bindings or execution semantics changed/);
  const legacy=fixture(t);
  change(legacy,'js/app/application.js','const target=ref(db,`publicShares/${username}`);','const target=ref(db,`users/${username}`);');
  assert.match(check(legacy).stderr,/path bindings or execution semantics changed/);
});
test('conditional publication listener cannot become broad or outlive the write',t=>{
  if(!hasConditionalObservation){
    assert.equal(newContract.directOnValueCount,1);
    assert.equal(newContract.directReadSites.filter(site=>site.operation==='onValue').length,1);
    if(polishRuntime||syncRuntime||settingsRuntime||editorRuntime||journeysRuntime||batchRuntime){
      // Pin the single managed listener in the shipped application as well as its contract.
      const listeners=checkedSites.filter(site=>site.operation==='onValue');
      assert.equal(listeners.length,1);
      assert.equal(listeners[0].handler,'ensureBackgroundOwnerRuntime');
      assert.equal(listeners[0].expression,"onValue(ref(db,'backgroundStores/'+token+'/head'),next,error)");
      const expectedOwnerHash=usesBackground206
        ? '6ac99e50e12640c3df49afca18ff088d68f0e5367033b3b95813da57f0e80006'
        : '019b745c04f32d93a641a92c3489a3133939548e79bd02ecd02594903fec1dd2';
      assert.equal(listeners[0].handlerHash,expectedOwnerHash);
      assert.equal(contract.directOnValueCount,1);
      const owner=contract.directReadSites.filter(site=>site.operation==='onValue');
      assert.equal(owner.length,1);
      assert.equal(owner[0].handler,listeners[0].handler);
      assert.equal(owner[0].ownerScope,'session');
      assert.equal(owner[0].normalizedPath,'backgroundStores/{currentOwnerToken}/head');
    }else assert.equal(contract.directOnValueCount,localBackground?1:0);
    if(localBackground){const owner=contract.directReadSites.filter(site=>site.operation==='onValue');assert.equal(owner.length,1);assert.equal(owner[0].handler,'ensureBackgroundOwnerRuntime');assert.equal(owner[0].ownerScope,'session');}
    return;
  }
  const dir=fixture(t);
  change(dir,'js/app/application.js','unsubscribe=onValue(target,resolve,reject);',"unsubscribe=onValue(ref(db,'users'),resolve,reject);");
  assert.match(check(dir).stderr,/expression changed/);
  const bounded=fixture(t);
  change(bounded,'js/app/application.js','}finally{observation?.close();}','}finally{}');
  assert.match(check(bounded).stderr,/path bindings or execution semantics changed/);
  const failed=fixture(t);
  change(failed,'js/app/application.js','}catch(error){unsubscribe?.();throw error;}','}catch(error){throw error;}');
  assert.match(check(failed).stderr,/path bindings or execution semantics changed/);
});
test('trusted control validates the unchanged immutable .87 runtime and ignores its stale validation metadata',t=>{
  const dir=fixture(t);
  for(const file of ['index.html','css/app.css','js/app/application.js','js/data/firebaseReadRegistry.js']){
    fs.writeFileSync(path.join(dir,file),execFileSync('git',['show',`${tagged}:${file}`],{cwd:process.env.PAGES_RUNTIME_ROOT||root}));
  }
  const result=check(dir,tagged);assert.equal(result.status,0,result.stderr);
  assert.equal(JSON.parse(result.stdout).directReads.length,25);
});
test('an unregistered direct read fails even in an existing handler',t=>{
  const dir=fixture(t);change(dir,'js/app/application.js','async function doLogin(){','async function doLogin(){get(ref(db,"unregistered"));');
  assert.match(check(dir).stderr,/inventory changed/);
});
test('a same-count path substitution fails',t=>{
  const dir=fixture(t);change(dir,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');
  assert.notEqual(check(dir).status,0);
});
test('an indirect target path change fails without changing the get expression',t=>{
  const dir=fixture(t);change(dir,'js/app/application.js','const path=`trainerShares/${session.uid}`;','const path=`users/${session.uid}`;');
  assert.match(check(dir).stderr,/path bindings or execution semantics changed/);
});
test('removing a feature gate fails with the same read count',t=>{
  const dir=fixture(t);change(dir,'js/app/application.js','if(!LEGACY_PROVISIONING_ENFORCEMENT_ENABLED||!fbOn||!db)return null;','if(!fbOn||!db)return null;');
  assert.match(check(dir).stderr,/path bindings or execution semantics changed/);
});
test('an extra repository call in an allowed file still fails',t=>{
  const dir=fixture(t);fs.appendFileSync(path.join(dir,'js/data/publicShareRepository.js'),'\nclient.read("unregistered");');
  assert.match(check(dir).stderr,/Repository read sites changed/);
});
test('a repository call in an unregistered file fails',t=>{
  const dir=fixture(t);fs.writeFileSync(path.join(dir,'js/unregistered.js'),'client.listen("private",{});');
  assert.match(check(dir).stderr,/Repository read sites changed/);
});
test('snapshot handler tampering still fails the preserved handler hash',t=>{
  const dir=fixture(t);
  if(polishRuntime||syncRuntime||settingsRuntime||editorRuntime||journeysRuntime||batchRuntime){
    const file='js/app/application.js';
    const source=fs.readFileSync(path.join(dir,file),'utf8');
    const start=source.indexOf('function onPublicShareSnapshot');
    const end=source.indexOf('function ensureShareViewSubscriptions',start);
    assert.ok(start>=0&&end>start);
    assert.equal(require('node:crypto').createHash('sha256').update(source.slice(start,end)).digest('hex'),
      '20bc872142015e9bcdc65fb3c8a51716e9e75c9846ece48a8621cf74ed107b1c');
    const update="selectedTrainerRuntime.source='legacy';\n  allData=username===cur?getLocal():runtimeDataWithSelectedTrainer(getLocal());";
    assert.ok(source.slice(start,end).includes(update));
    change(dir,file,update,update.replace('  allData=', '  saveLocal(allData);\n  allData='));
  }else change(dir,'js/app/application.js',(localBackground?"selectedTrainerRuntime.source='legacy';\n  allData=username===cur?getLocal():runtimeDataWithSelectedTrainer(getLocal());":"selectedTrainerRuntime.source='legacy';\n  allData=runtimeDataWithSelectedTrainer(getLocal());"),(localBackground?"selectedTrainerRuntime.source='legacy';\n  saveLocal(allData);\n  allData=username===cur?getLocal():runtimeDataWithSelectedTrainer(getLocal());":"selectedTrainerRuntime.source='legacy';\n  saveLocal(allData);\n  allData=runtimeDataWithSelectedTrainer(getLocal());"));
  assert.match(check(dir).stderr,/snapshot behavior changed/);
});
test('computed repository reads cannot evade the call inventory',t=>{
  const dir=fixture(t);fs.appendFileSync(path.join(dir,'js/data/publicShareRepository.js'),'\nclient["read"]("unregistered");');
  assert.match(check(dir).stderr,/Repository read sites changed/);
});
test('Pages invokes the trusted checker against target bytes, never the historical target checker',()=>{
  const workflow=fs.readFileSync(path.join(controlRoot,'.github/workflows/pages-release-control.yml'),'utf8');
  assert.ok(workflow.includes('FIREBASE_READ_SOURCE_DIR=target node control/scripts/check-firebase-reads.js'));
  assert.ok(!workflow.includes('node target/scripts/check-firebase-reads.js'));
});

test('static read validation uses the trusted registry even when the target never loads it',t=>{
  const dir=fixture(t);
  const file=path.join(dir,'index.html');
  fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace(/<script src="js\/data\/firebaseReadRegistry\.js\?v=[^"]+"><\/script>\n/g,''));
  fs.writeFileSync(path.join(dir,'js/data/firebaseReadRegistry.js'),'throw new Error("target registry must never execute during validation");');
  const result=check(dir,current);assert.equal(result.status,0,result.stderr);
  assert.equal(JSON.parse(result.stdout).directReads.length,contract.directReadSites.length);
});

test('trusted control accepts exact immutable .123 rollback without the .124 listener',t=>{
  const dir=fixture(t);
  for(const file of ['index.html','css/app.css','js/app/application.js','js/data/firebaseReadRegistry.js']){
    fs.writeFileSync(path.join(dir,file),execFileSync('git',['show',`${productionRollback}:${file}`],{cwd:process.env.PAGES_RUNTIME_ROOT||root}));
  }
  const result=check(dir,productionRollback);assert.equal(result.status,0,result.stderr);
  assert.equal(JSON.parse(result.stdout).directReads.length,23);
});


test('trusted control accepts immutable .104 raw preservation without modifying its stale registry',t=>{
  const dir=fixture(t),runtime='384d6bea6664c0e20a69b08c5623ec21563f80a4';
  for(const file of ['index.html','css/app.css','js/app/application.js','js/data/firebaseReadRegistry.js']){
    fs.writeFileSync(path.join(dir,file),execFileSync('git',['show',`${runtime}:${file}`],{cwd:process.env.PAGES_RUNTIME_ROOT||root}));
  }
  const before=fs.readFileSync(path.join(dir,'js/data/firebaseReadRegistry.js'),'utf8');
  const result=check(dir,runtime);assert.equal(result.status,0,result.stderr);
  assert.equal(JSON.parse(result.stdout).directReads.length,25);
  assert.equal(fs.readFileSync(path.join(dir,'js/data/firebaseReadRegistry.js'),'utf8'),before);
  change(dir,'js/app/application.js',"const paths=[...OWNED_MY_LIST_TYPES.map(type=>`${type}/${username}`),`users/${username}`];","const paths=[...OWNED_MY_LIST_TYPES.map(type=>`${type}/${username}`),`users/Other`];");
  assert.match(check(dir,runtime).stderr,/path bindings or execution semantics changed/);
});

test('trusted control accepts the exact .115 rollback read contract',t=>{
  const dir=fixture(t);
  for(const file of ['index.html','css/app.css','js/app/application.js','js/data/firebaseReadRegistry.js']){
    fs.writeFileSync(path.join(dir,file),execFileSync('git',['show',`${rollback}:${file}`],{cwd:process.env.PAGES_RUNTIME_ROOT||root}));
  }
  const result=check(dir,rollback);assert.equal(result.status,0,result.stderr);
  assert.equal(JSON.parse(result.stdout).directReads.length,25);
});

test('selected runtime retains its exact read contract',t=>{
  const dir=fixture(t),future=current;
  const result=check(dir,future);assert.equal(result.status,0,result.stderr);
  change(dir,'js/app/application.js','async function doLogin(){','async function doLogin(){get(ref(db,"unregistered"));');
  assert.match(check(dir,future).stderr,/inventory changed/);
});

test('an unregistered source cannot select the historical rollback contract',t=>{
  const dir=fixture(t),future='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
  for(const file of ['index.html','css/app.css','js/app/application.js','js/data/firebaseReadRegistry.js']){
    fs.writeFileSync(path.join(dir,file),execFileSync('git',['show',`${rollback}:${file}`],{cwd:process.env.PAGES_RUNTIME_ROOT||root}));
  }
  assert.match(check(dir,future).stderr,/inventory changed/);
});


test('focused .125 uses its exact reviewed legacy publication contract',t=>{
  const sha='a794c3d8150f20745045383cba4c6b8fd5940698',dir=fixture(t);
  for(const file of ['index.html','css/app.css','js/app/application.js','js/data/firebaseReadRegistry.js'])fs.writeFileSync(path.join(dir,file),execFileSync('git',['show',`${sha}:${file}`],{cwd:root}));
  const result=check(dir,sha);assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(result.stdout).directReads.length,23);
  assert.notEqual(check(dir,'b'.repeat(40)).status,0,'unregistered revisions must not inherit the .125 exception');
  change(dir,'js/app/application.js','const target=ref(db,`publicShares/${username}`);','const target=ref(db,`users/${username}`);');
  assert.match(check(dir,sha).stderr,/path bindings or execution semantics changed/);
});

test('focused .126 uses its exact reviewed legacy publication contract',t=>{
  const sha='aa7a3ec6629b9c77868dd8764c9d12ce9e92b5d7',dir=fixture(t);
  for(const file of ['index.html','css/app.css','js/app/application.js','js/data/firebaseReadRegistry.js'])fs.writeFileSync(path.join(dir,file),execFileSync('git',['show',`${sha}:${file}`],{cwd:root}));
  const result=check(dir,sha);assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(result.stdout).directReads.length,23);
  assert.notEqual(check(dir,'b'.repeat(40)).status,0,'unregistered revisions must not inherit the .126 exception');
  change(dir,'js/app/application.js','const target=ref(db,`publicShares/${username}`);','const target=ref(db,`users/${username}`);');
  assert.match(check(dir,sha).stderr,/path bindings or execution semantics changed/);
});

test('focused .127 uses its exact reviewed legacy publication contract',t=>{
  const sha='76c0fd1cf9f5cd6295c2be5037f7c933af3a9e6b',dir=fixture(t);
  for(const file of ['index.html','css/app.css','js/app/application.js','js/data/firebaseReadRegistry.js'])fs.writeFileSync(path.join(dir,file),execFileSync('git',['show',`${sha}:${file}`],{cwd:root}));
  const result=check(dir,sha);assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(result.stdout).directReads.length,23);
  assert.notEqual(check(dir,'b'.repeat(40)).status,0,'unregistered revisions must not inherit the .127 exception');
  change(dir,'js/app/application.js','const target=ref(db,`publicShares/${username}`);','const target=ref(db,`users/${username}`);');
  assert.match(check(dir,sha).stderr,/path bindings or execution semantics changed/);
});

test('focused .128 uses its exact reviewed legacy publication contract',t=>{
  const sha='9d7fd6c2a93dacfa04f2eba5db5123c4741a9718',dir=fixture(t);
  for(const file of ['index.html','css/app.css','js/app/application.js','js/data/firebaseReadRegistry.js'])fs.writeFileSync(path.join(dir,file),execFileSync('git',['show',`${sha}:${file}`],{cwd:root}));
  const result=check(dir,sha);assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(result.stdout).directReads.length,23);
  assert.notEqual(check(dir,'b'.repeat(40)).status,0,'unregistered revisions must not inherit the .128 exception');
  change(dir,'js/app/application.js','const target=ref(db,`publicShares/${username}`);','const target=ref(db,`users/${username}`);');
  assert.match(check(dir,sha).stderr,/path bindings or execution semantics changed/);
});

test('focused .129 queue retry release retains exact reviewed read boundaries',t=>{
  const sha='c13d6728c3def45551c9b00e561a66b42ecd0285',dir=fixture(t);
  for(const file of ['index.html','css/app.css','js/app/application.js','js/data/firebaseReadRegistry.js'])fs.writeFileSync(path.join(dir,file),execFileSync('git',['show',`${sha}:${file}`],{cwd:root}));
  const result=check(dir,sha);assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(result.stdout).directReads.length,23);
  assert.notEqual(check(dir,'b'.repeat(40)).status,0,'unregistered revisions must not inherit the .129 exception');
  change(dir,'js/app/application.js','const target=ref(db,`publicShares/${username}`);','const target=ref(db,`users/${username}`);');
  assert.match(check(dir,sha).stderr,/path bindings or execution semantics changed/);
});

test('focused .130 recovery release retains exact public readback boundaries',t=>{
  const sha='27c4bdc3b5266c653b7a0f88df65b90bba0bf2a8',dir=fixture(t);
  for(const file of ['index.html','css/app.css','js/app/application.js','js/data/firebaseReadRegistry.js'])fs.writeFileSync(path.join(dir,file),execFileSync('git',['show',`${sha}:${file}`],{cwd:root}));
  const result=check(dir,sha);assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(result.stdout).directReads.length,24);
  assert.notEqual(check(dir,'b'.repeat(40)).status,0,'unregistered revisions must not inherit the .130 exception');
  change(dir,'js/app/application.js','const target=ref(db,`publicShares/${username}`);','const target=ref(db,`users/${username}`);');
  assert.match(check(dir,sha).stderr,/path bindings or execution semantics changed/);
});

test('isolated .131 analytics release preserves exact public readback boundaries',t=>{
  const sha='56ae1b8217bd1e6e66da19ec74aee9ec57382dc6',dir=fixture(t);
  for(const file of ['index.html','css/app.css','js/app/application.js','js/data/firebaseReadRegistry.js'])fs.writeFileSync(path.join(dir,file),execFileSync('git',['show',`${sha}:${file}`],{cwd:root}));
  const result=check(dir,sha);assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(result.stdout).directReads.length,24);
  assert.notEqual(check(dir,'b'.repeat(40)).status,0,'unregistered revisions must not inherit the .131 exception');
  change(dir,'js/app/application.js','const target=ref(db,`publicShares/${username}`);','const target=ref(db,`users/${username}`);');
  assert.match(check(dir,sha).stderr,/path bindings or execution semantics changed/);
});

function compactEventsFixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'events134-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 execFileSync('git',['archive','0e1a9f7844d6c0c7d556518a6d06815de185d2fc','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;
}
test('exact Events .134 source retains reviewed recovery read contract',t=>{
 const result=check(compactEventsFixture(t),'0e1a9f7844d6c0c7d556518a6d06815de185d2fc');assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(result.stdout).directReads.length,24);
});
test('Events registration does not authorize an unknown SHA',t=>{
 const result=check(compactEventsFixture(t),'b'.repeat(40));assert.notEqual(result.status,0);
});
test('Events exact-SHA registration still rejects changed read targets',t=>{
 const dir=compactEventsFixture(t);change(dir,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(dir,'0e1a9f7844d6c0c7d556518a6d06815de185d2fc').status,0);
});

function plannerEventsFixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'events135-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 execFileSync('git',['archive','9879c42ebcf743397b77fd61514efb3e9f4e5e0c','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;
}
test('exact Events .135 source retains reviewed recovery read contract',t=>{
 const result=check(plannerEventsFixture(t),'9879c42ebcf743397b77fd61514efb3e9f4e5e0c');assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(result.stdout).directReads.length,24);
});
test('planner registration does not authorize an unknown 9879c42ebcf743397b77fd61514efb3e9f4e5e0c',t=>{
 assert.notEqual(check(plannerEventsFixture(t),'b'.repeat(40)).status,0);
});
test('planner exact-9879c42ebcf743397b77fd61514efb3e9f4e5e0c registration still rejects changed read targets',t=>{
 const dir=plannerEventsFixture(t);change(dir,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(dir,'9879c42ebcf743397b77fd61514efb3e9f4e5e0c').status,0);
});

function detailsEventsFixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'events136-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 execFileSync('git',['archive','87cf84e712384491b23897c1a2f252258a17448e','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;
}
test('exact Events .136 source retains reviewed recovery read contract',t=>{
 const result=check(detailsEventsFixture(t),'87cf84e712384491b23897c1a2f252258a17448e');assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(result.stdout).directReads.length,24);
});
test('Details registration does not authorize an unknown 87cf84e712384491b23897c1a2f252258a17448e',t=>{
 assert.notEqual(check(detailsEventsFixture(t),'b'.repeat(40)).status,0);
});
test('planner exact-87cf84e712384491b23897c1a2f252258a17448e registration still rejects changed read targets',t=>{
 const dir=detailsEventsFixture(t);change(dir,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(dir,'87cf84e712384491b23897c1a2f252258a17448e').status,0);
});

function members137Fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'members137-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 execFileSync('git',['archive','0bfa8e08c64bd80fb5881458601daec11d03e2cc','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;
}
test('exact Members .137 source retains reviewed recovery read contract',t=>{
 const result=check(members137Fixture(t),'0bfa8e08c64bd80fb5881458601daec11d03e2cc');assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(result.stdout).directReads.length,24);
});
test('Members registration rejects unknown source 0bfa8e08c64bd80fb5881458601daec11d03e2cc',t=>{
 assert.notEqual(check(members137Fixture(t),'b'.repeat(40)).status,0);
});
test('Members exact-source registration still rejects changed read targets',t=>{
 const dir=members137Fixture(t);change(dir,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(dir,'0bfa8e08c64bd80fb5881458601daec11d03e2cc').status,0);
});

function costume138Fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'costume138-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 execFileSync('git',['archive','3740d59178758afd2371a6dbea1d8d10f3888312','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;
}
test('exact costume .138 source retains reviewed recovery reads',t=>{const r=check(costume138Fixture(t),'3740d59178758afd2371a6dbea1d8d10f3888312');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('costume .138 registration rejects unknown source',t=>{assert.notEqual(check(costume138Fixture(t),'b'.repeat(40)).status,0)});
test('costume .138 registration rejects a changed private read target',t=>{const d=costume138Fixture(t);change(d,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(d,'3740d59178758afd2371a6dbea1d8d10f3888312').status,0)});

function finalCostume138Fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'costume138-final-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','ed7139d87da409e6fa0ec81e31b149cebbc33ea8','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;
}
test('final .138 with all eleven costumes retains exact recovery read contract',t=>{const r=check(finalCostume138Fixture(t),'ed7139d87da409e6fa0ec81e31b149cebbc33ea8');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('final .138 contract rejects unknown SHA',t=>{assert.notEqual(check(finalCostume138Fixture(t),'b'.repeat(40)).status,0)});
test('final .138 rejects changed private target',t=>{const d=finalCostume138Fixture(t);change(d,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(d,'ed7139d87da409e6fa0ec81e31b149cebbc33ea8').status,0)});

function costume139Fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'costume139-final-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','8046c28127ded3916c9dc69504e7ed0a62e213da','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;
}
test('exact .139 with five exact costume sprite repairs retains exact recovery read contract',t=>{const r=check(costume139Fixture(t),'8046c28127ded3916c9dc69504e7ed0a62e213da');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('exact .139 contract rejects unknown SHA',t=>{assert.notEqual(check(costume139Fixture(t),'b'.repeat(40)).status,0)});
test('exact .139 rejects changed private target',t=>{const d=costume139Fixture(t);change(d,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(d,'8046c28127ded3916c9dc69504e7ed0a62e213da').status,0)});

function costume140Fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'costume140-final-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','0a664598ec9d21f0157f8eb00cca6a511bfdeef8','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;
}
test('exact .140 with six exact costume sprite repairs retains exact recovery read contract',t=>{const r=check(costume140Fixture(t),'0a664598ec9d21f0157f8eb00cca6a511bfdeef8');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('exact .140 contract rejects unknown SHA',t=>{assert.notEqual(check(costume140Fixture(t),'b'.repeat(40)).status,0)});
test('exact .140 rejects changed private target',t=>{const d=costume140Fixture(t);change(d,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(d,'0a664598ec9d21f0157f8eb00cca6a511bfdeef8').status,0)});

function costume141Fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'costume141-final-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','748ad63a7b0d2e1efbc7689b660483b95fdab4e3','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;
}
test('exact .141 with six exact costume sprite repairs retains exact recovery read contract',t=>{const r=check(costume141Fixture(t),'748ad63a7b0d2e1efbc7689b660483b95fdab4e3');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('exact .141 contract rejects unknown SHA',t=>{assert.notEqual(check(costume141Fixture(t),'b'.repeat(40)).status,0)});
test('exact .141 rejects changed private target',t=>{const d=costume141Fixture(t);change(d,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(d,'748ad63a7b0d2e1efbc7689b660483b95fdab4e3').status,0)});

function costume142Fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'costume142-final-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','2bec47c137361e43867fb5f767d6d1f567a2a0e8','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;
}
test('exact .142 with gender and exact Cosmog sprite corrections retains exact recovery read contract',t=>{const r=check(costume142Fixture(t),'2bec47c137361e43867fb5f767d6d1f567a2a0e8');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('exact .142 contract rejects unknown SHA',t=>{assert.notEqual(check(costume142Fixture(t),'b'.repeat(40)).status,0)});
test('exact .142 rejects changed private target',t=>{const d=costume142Fixture(t);change(d,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(d,'2bec47c137361e43867fb5f767d6d1f567a2a0e8').status,0)});

function costume143Fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'costume143-final-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','d40923bc02f5f6e7953e91d44c19e8368c4a9b54','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;
}
test('exact .143 with twenty-one costume artwork corrections retains exact recovery read contract',t=>{const r=check(costume143Fixture(t),'d40923bc02f5f6e7953e91d44c19e8368c4a9b54');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('exact .143 contract rejects unknown SHA',t=>{assert.notEqual(check(costume143Fixture(t),'b'.repeat(40)).status,0)});
test('exact .143 rejects changed private target',t=>{const d=costume143Fixture(t);change(d,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(d,'d40923bc02f5f6e7953e91d44c19e8368c4a9b54').status,0)});

function nav144Fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nav144-final-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','4bacc23c76c463797b340e7f380ad19438785b97','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;
}
test('exact .144 with direct mobile Events navigation retains exact recovery read contract',t=>{const r=check(nav144Fixture(t),'4bacc23c76c463797b340e7f380ad19438785b97');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('exact .144 contract rejects unknown SHA',t=>{assert.notEqual(check(nav144Fixture(t),'b'.repeat(40)).status,0)});
test('exact .144 rejects changed private target',t=>{const d=nav144Fixture(t);change(d,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(d,'4bacc23c76c463797b340e7f380ad19438785b97').status,0)});

function cleanup145Fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cleanup145-final-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','4536e64b26e0a1204bcecefc246704c4e8285ce7','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;
}
test('exact .145 with reviewed Pikachu art and scoped list/picker polish retains exact recovery read contract',t=>{const r=check(cleanup145Fixture(t),'4536e64b26e0a1204bcecefc246704c4e8285ce7');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('exact .145 contract rejects unknown SHA',t=>{assert.notEqual(check(cleanup145Fixture(t),'b'.repeat(40)).status,0)});
test('exact .145 rejects changed private target',t=>{const d=cleanup145Fixture(t);change(d,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(d,'4536e64b26e0a1204bcecefc246704c4e8285ce7').status,0)});

function art146Fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'art146-final-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','77d5a85e297e783a81ecc0977df19babe826ccef','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;
}
test('exact .146 with 85 reviewed additional artwork mappings retains exact recovery read contract',t=>{const r=check(art146Fixture(t),'77d5a85e297e783a81ecc0977df19babe826ccef');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('exact .146 contract rejects unknown SHA',t=>{assert.notEqual(check(art146Fixture(t),'b'.repeat(40)).status,0)});
test('exact .146 rejects changed private target',t=>{const d=art146Fixture(t);change(d,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(d,'77d5a85e297e783a81ecc0977df19babe826ccef').status,0)});

function art147Fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'art147-final-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','abefd66586d06bcc6253d4b1ae3f1f9196136944','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;
}
test('exact .147 with 173 consolidated reviewed artwork mappings retains exact recovery read contract',t=>{const r=check(art147Fixture(t),'abefd66586d06bcc6253d4b1ae3f1f9196136944');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('exact .147 contract rejects unknown SHA',t=>{assert.notEqual(check(art147Fixture(t),'b'.repeat(40)).status,0)});
test('exact .147 rejects changed private target',t=>{const d=art147Fixture(t);change(d,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(d,'abefd66586d06bcc6253d4b1ae3f1f9196136944').status,0)});

function traffic148Fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'traffic148-final-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','84e057be83f5de292c660324b156fd07940ec3af','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;
}
test('exact .148 with validated CSS screen width retains exact recovery read contract',t=>{const r=check(traffic148Fixture(t),'84e057be83f5de292c660324b156fd07940ec3af');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('exact .148 contract rejects unknown SHA',t=>{assert.notEqual(check(traffic148Fixture(t),'b'.repeat(40)).status,0)});
test('exact .148 rejects changed private target',t=>{const d=traffic148Fixture(t);change(d,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(d,'84e057be83f5de292c660324b156fd07940ec3af').status,0)});

function catalog149Fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'catalog149-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','80db1bb90f3132f7125d7c32932b841ab77abf2b','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;}
test('exact .149 catalog runtime retains the reviewed recovery read contract',t=>{const r=check(catalog149Fixture(t),'80db1bb90f3132f7125d7c32932b841ab77abf2b');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('exact .149 contract rejects unknown SHA',t=>{assert.notEqual(check(catalog149Fixture(t),'b'.repeat(40)).status,0)});

function apri150Fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apri150-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','d9a6a0d0232c065465fb8084ed8d010699b0fbbb','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;}
test('exact .150 Apri runtime retains the reviewed recovery read contract',t=>{const r=check(apri150Fixture(t),'d9a6a0d0232c065465fb8084ed8d010699b0fbbb');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('exact .150 rejects unknown SHA',t=>{assert.notEqual(check(apri150Fixture(t),'b'.repeat(40)).status,0)});
test('exact .150 rejects changed private target',t=>{const d=apri150Fixture(t);change(d,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(d,'d9a6a0d0232c065465fb8084ed8d010699b0fbbb').status,0)});

function apriHalloween150Fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apri-halloween150-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','fd74ad68cf196117a0bc479998f7ba1ea29d1bd5','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;}
test('exact combined Apri Halloween .150 retains the reviewed 24-read contract',t=>{const r=check(apriHalloween150Fixture(t),'fd74ad68cf196117a0bc479998f7ba1ea29d1bd5');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('exact combined Apri Halloween rejects changed private target',t=>{const d=apriHalloween150Fixture(t);change(d,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(d,'fd74ad68cf196117a0bc479998f7ba1ea29d1bd5').status,0)});

function apri151Fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apri151-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','351ebcafe42b1cb3558355aa238c189e55bb09b6','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;}
test('exact Apri151 logo Trainers runtime retains the reviewed 24-read contract',t=>{const r=check(apri151Fixture(t),'351ebcafe42b1cb3558355aa238c189e55bb09b6');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('exact Apri151 rejects a changed private target',t=>{const d=apri151Fixture(t);change(d,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(d,'351ebcafe42b1cb3558355aa238c189e55bb09b6').status,0)});

function favorites152Fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'favorites152-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','8bf0fd8b2de333bb8bb3a58c5e959cf566746957','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;}
test('exact Favorites152 bounded metadata runtime retains the reviewed 24-read contract',t=>{const r=check(favorites152Fixture(t),'8bf0fd8b2de333bb8bb3a58c5e959cf566746957');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('exact Favorites152 rejects a changed private target',t=>{const d=favorites152Fixture(t);change(d,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(d,'8bf0fd8b2de333bb8bb3a58c5e959cf566746957').status,0)});

function ui153Fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ui153-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','44f03e950ec22b2c62b4ae47d7b5096d8d10fae6','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;}
test('exact UI153 presentation runtime retains the reviewed 24-read contract',t=>{const r=check(ui153Fixture(t),'44f03e950ec22b2c62b4ae47d7b5096d8d10fae6');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('exact UI153 rejects a changed private target',t=>{const d=ui153Fixture(t);change(d,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(d,'44f03e950ec22b2c62b4ae47d7b5096d8d10fae6').status,0)});

function ui153FinalFixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ui153-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','23bae53f08554d8a4a15bc9f9391ba1e7e98c849','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;}
test('final UI153 performance-qualified presentation runtime retains the reviewed 24-read contract',t=>{const r=check(ui153FinalFixture(t),'23bae53f08554d8a4a15bc9f9391ba1e7e98c849');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('final UI153 rejects a changed private target',t=>{const d=ui153FinalFixture(t);change(d,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(d,'23bae53f08554d8a4a15bc9f9391ba1e7e98c849').status,0)});

function ui153VisualFixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ui153-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','c847782d345b9d880cc44ce8b67826082eb8b5ae','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;}
test('visual UI153 performance-qualified presentation runtime retains the reviewed 24-read contract',t=>{const r=check(ui153VisualFixture(t),'c847782d345b9d880cc44ce8b67826082eb8b5ae');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('visual UI153 rejects a changed private target',t=>{const d=ui153VisualFixture(t);change(d,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(d,'c847782d345b9d880cc44ce8b67826082eb8b5ae').status,0)});

function catalog154Fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'catalog154-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','cdf0171c08508940a34f53df2eb6653e878b2574','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;}
test('catalogue154 runtime retains the reviewed 24-read contract',t=>{const r=check(catalog154Fixture(t),'cdf0171c08508940a34f53df2eb6653e878b2574');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('catalogue154 rejects a changed private target',t=>{const d=catalog154Fixture(t);change(d,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(d,'cdf0171c08508940a34f53df2eb6653e878b2574').status,0)});

function ui155Fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ui155-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','03cd734f40bd5e2c68f18cc0ce61cbfebe721ed3','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;}
test('UI155 exact runtime retains reviewed24reads without new publication reads',t=>{const r=check(ui155Fixture(t),'03cd734f40bd5e2c68f18cc0ce61cbfebe721ed3');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('UI155 still rejects a changed private target',t=>{const d=ui155Fixture(t);change(d,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(d,'03cd734f40bd5e2c68f18cc0ce61cbfebe721ed3').status,0)});

function ui155OriginalFixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ui155-original-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','94b29e428fc4771917b3cca99d42f9ac58ba4642','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;}
test('UI155 original-style exact runtime retains reviewed24reads without new publication reads',t=>{const r=check(ui155OriginalFixture(t),'94b29e428fc4771917b3cca99d42f9ac58ba4642');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('UI155 original-style still rejects a changed private target',t=>{const d=ui155OriginalFixture(t);change(d,'js/app/application.js','get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))');assert.notEqual(check(d,'94b29e428fc4771917b3cca99d42f9ac58ba4642').status,0)});
test('catalogue legacy-ID adapter changes no migration read path, guard or side effect',()=>{
  const source=fs.readFileSync(path.join(root,'js/app/application.js'),'utf8'),acorn=require('acorn'),crypto=require('node:crypto');
  const node=acorn.parse(source,{ecmaVersion:'latest',sourceType:'module'}).body.find(n=>n.type==='FunctionDeclaration'&&n.id.name==='accountSyncReadLegacySources');
  const handler=source.slice(node.start,node.end),adapter='catalogIdentity:(type,name,raw)=>accountSyncLegacyCatalogIdentity(type,name,raw)';
  assert.equal(handler.split(adapter).length-1,1);
  const previous=handler.replace(adapter,'catalogIdentity:(type,name,raw)=>accountSyncCatalogIdentity(type,name,raw)');
  const hash=value=>crypto.createHash('sha256').update(require('../scripts/lib/firebase-read-sites.cjs').expressionKey(value)).digest('hex');
  assert.equal(hash(previous),'47362d8f67a5afae6330665c71f7cf18c197c71ace8146181cdc2a5a2aecdb0f','only the reviewed catalogue adapter differs from live .154');
  assert.equal(hash(handler),'8ebcda51428eb247434f7f5d762c0fae8534ec29032cfbc9ac63a1aed927fce2');
});

function catalogue156Fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'catalogue156-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','86ccaf11066ce91dc223ab0b6cd93bd3288aad8e','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;}
test('catalogue156 exact reviewed handler preserves 24 owner-scoped read sites',t=>{const r=check(catalogue156Fixture(t),'86ccaf11066ce91dc223ab0b6cd93bd3288aad8e');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('catalogue156 rejects a reverted identity adapter and private path tampering',t=>{for(const [before,after]of [['catalogIdentity:(type,name,raw)=>accountSyncLegacyCatalogIdentity(type,name,raw)','catalogIdentity:(type,name,raw)=>accountSyncCatalogIdentity(type,name,raw)'],['get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))']]){const d=catalogue156Fixture(t);change(d,'js/app/application.js',before,after);assert.notEqual(check(d,'86ccaf11066ce91dc223ab0b6cd93bd3288aad8e').status,0);}});
test('historical UI155 cannot accept the new catalogue adapter signature',t=>{const d=ui155OriginalFixture(t);change(d,'js/app/application.js','catalogIdentity:(type,name,raw)=>accountSyncCatalogIdentity(type,name,raw)','catalogIdentity:(type,name,raw)=>accountSyncLegacyCatalogIdentity(type,name,raw)');assert.match(check(d,'94b29e428fc4771917b3cca99d42f9ac58ba4642').stderr,/path bindings or execution semantics changed/);});

function catalogue157Fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'catalogue157-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','ef0d1fcaa26827564fb29c1029ba6e9a77d6923f','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;}
test('catalogue157 exact source retains all 24 owner-scoped read sites under the existing reviewed adapter',t=>{const r=check(catalogue157Fixture(t),'ef0d1fcaa26827564fb29c1029ba6e9a77d6923f');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('catalogue157 rejects reverted identity adapters, private paths and an unregistered source SHA',t=>{for(const [before,after]of [['catalogIdentity:(type,name,raw)=>accountSyncLegacyCatalogIdentity(type,name,raw)','catalogIdentity:(type,name,raw)=>accountSyncCatalogIdentity(type,name,raw)'],['get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))']]){const d=catalogue157Fixture(t);change(d,'js/app/application.js',before,after);assert.notEqual(check(d,'ef0d1fcaa26827564fb29c1029ba6e9a77d6923f').status,0);}assert.notEqual(check(catalogue157Fixture(t),'0123456789012345678901234567890123456789').status,0);});

function catalogue158Fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'catalogue158-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','4cf60cfa385cfa69bbdaf48eda0acfd478c7d847','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;}
test('catalogue158 exact source retains all 24 owner-scoped read sites under the existing reviewed adapter',t=>{const r=check(catalogue158Fixture(t),'4cf60cfa385cfa69bbdaf48eda0acfd478c7d847');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('catalogue158 rejects reverted identity adapters, private paths and an unregistered source SHA',t=>{for(const [before,after]of [['catalogIdentity:(type,name,raw)=>accountSyncLegacyCatalogIdentity(type,name,raw)','catalogIdentity:(type,name,raw)=>accountSyncCatalogIdentity(type,name,raw)'],['get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))']]){const d=catalogue158Fixture(t);change(d,'js/app/application.js',before,after);assert.notEqual(check(d,'4cf60cfa385cfa69bbdaf48eda0acfd478c7d847').status,0);}assert.notEqual(check(catalogue158Fixture(t),'0123456789012345678901234567890123456789').status,0);});

function catalogue159Fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'catalogue159-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','8c0523428b318fa38ac865216a88601df59d4701','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;}
test('catalogue159 exact source retains all 24 owner-scoped read sites under the existing reviewed adapter',t=>{const r=check(catalogue159Fixture(t),'8c0523428b318fa38ac865216a88601df59d4701');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('catalogue159 rejects reverted identity adapters, private paths and an unregistered source SHA',t=>{for(const [before,after]of [['catalogIdentity:(type,name,raw)=>accountSyncLegacyCatalogIdentity(type,name,raw)','catalogIdentity:(type,name,raw)=>accountSyncCatalogIdentity(type,name,raw)'],['get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))']]){const d=catalogue159Fixture(t);change(d,'js/app/application.js',before,after);assert.notEqual(check(d,'8c0523428b318fa38ac865216a88601df59d4701').status,0);}assert.notEqual(check(catalogue159Fixture(t),'0123456789012345678901234567890123456789').status,0);});

function favorite160Fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'favorite160-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','76c4abd76d636ef09cd75dde406fb2557d2da470','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;}
test('favorite160 exact source retains all 24 owner-scoped read sites under the existing reviewed adapter',t=>{const r=check(favorite160Fixture(t),'76c4abd76d636ef09cd75dde406fb2557d2da470');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('favorite160 rejects reverted identity adapters, private paths and an unregistered source SHA',t=>{for(const [before,after]of [['catalogIdentity:(type,name,raw)=>accountSyncLegacyCatalogIdentity(type,name,raw)','catalogIdentity:(type,name,raw)=>accountSyncCatalogIdentity(type,name,raw)'],['get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))']]){const d=favorite160Fixture(t);change(d,'js/app/application.js',before,after);assert.notEqual(check(d,'76c4abd76d636ef09cd75dde406fb2557d2da470').status,0);}assert.notEqual(check(favorite160Fixture(t),'0123456789012345678901234567890123456789').status,0);});

function clarification161Fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'clarification161-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','49c11df191066ac14c0586a43bb6c0c3a4070b17','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;}
test('clarification161 exact source retains all 24 owner-scoped read sites under the existing reviewed adapter',t=>{const r=check(clarification161Fixture(t),'49c11df191066ac14c0586a43bb6c0c3a4070b17');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('clarification161 rejects reverted identity adapters, private paths and an unregistered source SHA',t=>{for(const [before,after]of [['catalogIdentity:(type,name,raw)=>accountSyncLegacyCatalogIdentity(type,name,raw)','catalogIdentity:(type,name,raw)=>accountSyncCatalogIdentity(type,name,raw)'],['get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))']]){const d=clarification161Fixture(t);change(d,'js/app/application.js',before,after);assert.notEqual(check(d,'49c11df191066ac14c0586a43bb6c0c3a4070b17').status,0);}assert.notEqual(check(clarification161Fixture(t),'0123456789012345678901234567890123456789').status,0);});

function clarification161FinalFixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'clarification161Final-read-contract-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));execFileSync('git',['archive','cb96b14274d0c5e6f05972697e35a6abb8f0da02','index.html','css','js'],{cwd:root,stdio:['ignore',fs.openSync(path.join(dir,'source.tar'),'w'),'pipe']});execFileSync('tar',['-xf',path.join(dir,'source.tar'),'-C',dir]);return dir;}
test('clarification161Final exact source retains all 24 owner-scoped read sites under the existing reviewed adapter',t=>{const r=check(clarification161FinalFixture(t),'cb96b14274d0c5e6f05972697e35a6abb8f0da02');assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).directReads.length,24)});
test('clarification161Final rejects reverted identity adapters, private paths and an unregistered source SHA',t=>{for(const [before,after]of [['catalogIdentity:(type,name,raw)=>accountSyncLegacyCatalogIdentity(type,name,raw)','catalogIdentity:(type,name,raw)=>accountSyncCatalogIdentity(type,name,raw)'],['get(ref(db,`accountSync/${owner}`))','get(ref(db,`users/${owner}`))']]){const d=clarification161FinalFixture(t);change(d,'js/app/application.js',before,after);assert.notEqual(check(d,'cb96b14274d0c5e6f05972697e35a6abb8f0da02').status,0);}assert.notEqual(check(clarification161FinalFixture(t),'0123456789012345678901234567890123456789').status,0);});

test('Apri linking and the clean standby each require their own reviewed read contract',t=>{
  const linking='aafc222df685520644f6460245012c85edf13fc3',standby='283c0b8e139bacab36c8b69e9d27859a6bac96d1';
  assert.equal(require('../scripts/lib/apri-195-reads.cjs').linkingSource,linking);
  for(const [sha,other] of [[linking,standby],[standby,linking]]){
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apri-linking-contract-'));
    t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
    const archive=execFileSync('git',['archive',sha,'index.html','css','js'],{cwd:root,maxBuffer:32*1024*1024});
    execFileSync('tar',['-xf','-','-C',dir],{input:archive});
    const exact=check(dir,sha),local=checkWithoutRuntimeSha(dir);
    assert.equal(exact.status,0,exact.stderr);
    assert.equal(local.status,0,local.stderr);
    const sites=JSON.parse(exact.stdout).directReads;
    assert.equal(sites.length,35);
    assert.deepEqual(sites,JSON.parse(local.stdout).directReads);
    assert.equal(sites.filter(site=>site.normalizedPath.startsWith('googleAdmission/')).length,sha===linking?3:0);
    assert.notEqual(check(dir,other).status,0);
    assert.notEqual(check(dir,'d'.repeat(40)).status,0);
    if(sha===linking){
      change(dir,'js/domain/clientRelease.js','2026-12-17.195','2026-12-17.194');
      assert.match(check(dir,sha).stderr,/requires its exact release marker/);
      change(dir,'js/domain/clientRelease.js','2026-12-17.194','2026-12-17.195');
      const header='async function resolveGoogleAccountBinding(uid){';
      change(dir,'js/app/application.js',header,header+'const changedBinding=true;');
      assert.match(check(dir,sha).stderr,/path bindings or execution semantics changed/);
    }
  }
});

test('Apri .195 pins all 35 direct calls without accepting them as the .194 release',t=>{
  const dir=fixture(t,controlRoot);
  const result=checkWithoutRuntimeSha(dir);
  assert.equal(result.status,0,result.stderr);
  const sites=JSON.parse(result.stdout).directReads;
  const base=window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS[release194];
  assert.equal(sites.length,35);
  const moved='backgroundStores/{currentOwnerToken}/visible';
  const actual=sites.map(s=>[s.handler,s.operation,s.expression,s.audience,s.normalizedPath]);
  const expected=Array.from(base.directReadSites,s=>[
    s.normalizedPath===moved?'readOwnerShareVisibility':s.handler,s.operation,s.expression,
    s.handler==='runLoginHealthCheck'?'anonymous directory or authenticated owner':s.audience,
    s.handler==='runLoginHealthCheck'?'signed-in legacy owner: users/{currentUsername}/authUid; signed-out: loginDirectory/{knownUsername} or loginDirectory':s.normalizedPath
  ]);
  const community=expected.find(([name,,,,p])=>name==='createMemberNow'&&p.startsWith('communities/'));
  assert.ok(community);
  const reviewed=[
    ["readGoogleAdmissionPolicy","get","get(ref(db,'googleAdmission/policy'))","signed-in","googleAdmission/policy"],
    ["readGoogleRequest","get","get(ref(db,`googleAdmission/requests/${uid}`))","applicant or owner","googleAdmission/requests/{uid}"],
    ...expected.filter(([name])=>name!=='createMemberNow'),
    ['decideMemberRequest',...community.slice(1)],
    ["readPendingGoogleRequests","get","get(pending)","owner","googleAdmission/requests?orderBy=status&equalTo=pending"]
  ];
  assert.deepEqual(actual,reviewed);
  assert.equal(sites.filter(s=>s.normalizedPath===moved).length,1);
  const changes=new Set(sites.filter(s=>s.handlerHash!==base.readHandlerHashes[s.handler]).map(s=>s.handler));
  const expectedChanges=['decideMemberRequest','doLogin','loadPublicShareData','prepareDefaultCommunity','prepareNonDefaultCommunity','readGoogleAdmissionPolicy','readGoogleRequest','readOwnerShareVisibility','readPendingGoogleRequests','repairMemberAccount','resolveGoogleAccountBinding','runLoginHealthCheck','syncOwnAuthIndex','writeVerifiedLegacyPublicSnapshot'];
  // This fixture comes from the control checkout even when testing a rollback.
  const controlRelease=fs.readFileSync(path.join(dir,'js/domain/clientRelease.js'),'utf8');
  if(controlRelease.includes("const RELEASE_ID='2026-12-31.206';")||controlRelease.includes("const RELEASE_ID='2026-12-31.207';")||controlRelease.includes("const RELEASE_ID='2026-12-31.208';")){
    expectedChanges.push('ensureBackgroundOwnerRuntime','resolveBackgroundPublicRows');
  }
  assert.deepEqual([...changes].sort(),expectedChanges.sort());
  const published=sites.filter(s=>s.handler==='writeVerifiedLegacyPublicSnapshot'||s.handler==='readOwnerShareVisibility');
  assert.equal(published[0].handler,'readOwnerShareVisibility');
  assert.equal(published[0].ownerScope,'session');
  assert.equal(published.length,4);
  assert.ok(published.every(s=>s.operation==='get'&&s.audience==='owner'));
  assert.deepEqual(published.map(s=>s.normalizedPath),[
    'backgroundStores/{currentOwnerToken}/visible',
    ...Array(3).fill('publicShares/{currentUsername}')
  ]);
  const health=sites.find(s=>s.handler==='runLoginHealthCheck');
  assert.match(health.normalizedPath,/users\/\{currentUsername\}\/authUid/);
  assert.equal(health.ownerScope,'screen');
  assert.notEqual(check(dir,release194).status,0);
  assert.notEqual(check(dir,'c'.repeat(40)).status,0);
  for(const [member,args] of [
    ['readGoogleAdmissionPolicy',''],['readGoogleRequest','uid'],['resolveGoogleAccountBinding','uid'],
    ['repairMemberAccount','username,opts={}'],['decideMemberRequest','uid,row,status,session,opts={}'],['readPendingGoogleRequests','']
  ]){
    const local=fixture(t,controlRoot);
    const header='async function '+member+'('+args+'){';
    change(local,'js/app/application.js',header,header+'const reviewedBodyChanged=true;');
    assert.match(checkWithoutRuntimeSha(local).stderr,/path bindings or execution semantics changed/);
  }
  const visibility=fixture(t,controlRoot);
  change(visibility,'js/app/application.js','function readOwnerShareVisibility(backgroundRuntime){','function readOwnerShareVisibility(backgroundRuntime){const revised=0;');
  assert.match(checkWithoutRuntimeSha(visibility).stderr,/path bindings or execution semantics changed/);
  change(dir,'js/app/application.js','function runLoginHealthCheck(){','function runLoginHealthCheck(){const extraLocal=0;');
  assert.match(checkWithoutRuntimeSha(dir).stderr,/path bindings or execution semantics changed/);
});

test('Apri .196 validates the exact .195 read inventory and rejects swapped release markers',t=>{
  const {linkingSource,polishSource}=require('../scripts/lib/apri-195-reads.cjs');
  assert.equal(polishSource,'accc9028f211357c998fec9d83f6d232ee970132');
  const inventory=(sha,other)=>{
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apri-polish-contract-'));
    t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
    const archive=execFileSync('git',['archive',sha,'index.html','css','js'],{cwd:root,maxBuffer:32*1024*1024});
    execFileSync('tar',['-xf','-','-C',dir],{input:archive});
    const exact=check(dir,sha),local=checkWithoutRuntimeSha(dir);
    assert.equal(exact.status,0,exact.stderr);
    assert.equal(local.status,0,local.stderr);
    const sites=JSON.parse(exact.stdout).directReads;
    assert.equal(sites.length,35);
    assert.deepEqual(sites,JSON.parse(local.stdout).directReads);
    assert.match(check(dir,other).stderr,/requires its exact release marker/);
    assert.notEqual(check(dir,'d'.repeat(40)).status,0);
    if(sha===polishSource){
      const header='async function resolveGoogleAccountBinding(uid){';
      change(dir,'js/app/application.js',header,header+'const changedBinding=true;');
      assert.match(check(dir,sha).stderr,/path bindings or execution semantics changed/);
    }
    // New layout code shifts line numbers, but no handler, path, owner scope or hash.
    return sites.map(({line,...site})=>site);
  };
  assert.deepEqual(inventory(polishSource,linkingSource),inventory(linkingSource,polishSource));
});

test('Apri .197 keeps the exact .196 read inventory and binds both sources to their own release IDs',t=>{
  const {syncSource,polishSource,linkingSource}=require('../scripts/lib/apri-195-reads.cjs');
  assert.equal(syncSource,'ba788bad7055521a87d64972df20edf6e1dc4886');
  function inventory(sha,other){
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apri-sync-contract-'));
    t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
    const archive=execFileSync('git',['archive',sha,'index.html','css','js'],{cwd:root,maxBuffer:32*1024*1024});
    execFileSync('tar',['-xf','-','-C',dir],{input:archive});
    const exact=check(dir,sha),local=checkWithoutRuntimeSha(dir);
    assert.equal(exact.status,0,exact.stderr);
    assert.equal(local.status,0,local.stderr);
    const sites=JSON.parse(exact.stdout).directReads;
    assert.equal(sites.length,35);
    assert.deepEqual(sites,JSON.parse(local.stdout).directReads);
    for(const wrong of [other,linkingSource]){
      const result=check(dir,wrong);
      assert.notEqual(result.status,0);
      assert.match(result.stderr,/requires its exact release marker/);
    }
    assert.notEqual(check(dir,'d'.repeat(40)).status,0);
    // Preserve every path, hash, handler and audience even when the line shifts.
    return sites.map(({line,...site})=>site);
  }
  assert.deepEqual(inventory(syncSource,polishSource),inventory(polishSource,syncSource));
});

test('Apri .199 keeps the exact .197 read inventory and binds both sources to their own release IDs',t=>{
  const {settingsSource,syncSource,polishSource,linkingSource}=require('../scripts/lib/apri-195-reads.cjs');
  assert.equal(settingsSource,'c941af0928a269d7ad3c71e210557eab51ddd9a1');
  function inventory(sha,other){
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apri-settings-contract-'));
    t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
    const archive=execFileSync('git',['archive',sha,'index.html','css','js'],{cwd:root,maxBuffer:32*1024*1024});
    execFileSync('tar',['-xf','-','-C',dir],{input:archive});
    const exact=check(dir,sha),local=checkWithoutRuntimeSha(dir);
    assert.equal(exact.status,0,exact.stderr);
    assert.equal(local.status,0,local.stderr);
    const sites=JSON.parse(exact.stdout).directReads;
    assert.equal(sites.length,35);
    assert.deepEqual(sites,JSON.parse(local.stdout).directReads);
    for(const wrong of [other,polishSource,linkingSource]){
      const result=check(dir,wrong);
      assert.notEqual(result.status,0);
      assert.match(result.stderr,/requires its exact release marker/);
    }
    assert.notEqual(check(dir,'d'.repeat(40)).status,0);
    // Preserve every path, hash, handler and audience even when the line shifts.
    return sites.map(({line,...site})=>site);
  }
  assert.deepEqual(inventory(settingsSource,syncSource),inventory(syncSource,settingsSource));
});

test('Apri .200 preserves every .199 read site and refuses older or mismatched release IDs',t=>{
  const {editorSource,settingsSource,syncSource,polishSource,linkingSource}=require('../scripts/lib/apri-195-reads.cjs');
  assert.equal(editorSource,'e03bda1dbe292adc7efe1a16a3a7e67c241e05b0');
  function inventory(sha,other){
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apri-editor-contract-'));
    t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
    const archive=execFileSync('git',['archive',sha,'index.html','css','js'],{cwd:root,maxBuffer:32*1024*1024});
    execFileSync('tar',['-xf','-','-C',dir],{input:archive});
    const exact=check(dir,sha),local=checkWithoutRuntimeSha(dir);
    assert.equal(exact.status,0,exact.stderr);
    assert.equal(local.status,0,local.stderr);
    const sites=JSON.parse(exact.stdout).directReads;
    assert.equal(sites.length,35);
    assert.deepEqual(sites,JSON.parse(local.stdout).directReads);
    for(const wrong of [other,syncSource,polishSource,linkingSource]){
      const result=check(dir,wrong);
      assert.notEqual(result.status,0);
      assert.match(result.stderr,/requires its exact release marker/);
    }
    assert.notEqual(check(dir,'d'.repeat(40)).status,0);
    // Editor layout can shift lines. Every read, gate, path and handler must still agree.
    return sites.map(({line,...site})=>site);
  }
  assert.deepEqual(inventory(editorSource,settingsSource),inventory(settingsSource,editorSource));
});

test('Apri .201 through .205 preserve every .200 read site and refuse mismatched release IDs',t=>{
  const {seventhBatchSource,sixthBatchSource,fifthBatchSource,fourthBatchSource,thirdBatchSource,secondBatchSource,batchSource,journeysSource,editorSource,settingsSource,syncSource,polishSource,linkingSource}=require('../scripts/lib/apri-195-reads.cjs');
  assert.equal(seventhBatchSource,'2cee552a5c79e630b5e8921d747d15d19ee7779f');
  assert.equal(sixthBatchSource,'fc2facecc94ee556f1317c755c468d06ff1c2cbe');
  assert.equal(fifthBatchSource,'07ff52b651fba072df477268789cb92b6bc939a8');
  assert.equal(fourthBatchSource,'ce9f0ba2c7e5887d719522176a50a183f7998b0d');
  assert.equal(thirdBatchSource,'4b0ce15a10876e7198fd24f2482f636421a4edc4');
  assert.equal(secondBatchSource,'da7f3a1591e19f3fd805da3235cd0dc1f6f88b00');
  assert.equal(batchSource,'cb13d89e43c873454caae481190a6dda278eb963');
  assert.equal(journeysSource,'35dcf46a0cdec2293c2e220f6e08dba62ff606ed');
  function inventory(sha){
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apri-journeys-contract-'));
    t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
    const archive=execFileSync('git',['archive',sha,'index.html','css','js'],{cwd:root,maxBuffer:32*1024*1024});
    execFileSync('tar',['-xf','-','-C',dir],{input:archive});
    const exact=check(dir,sha),local=checkWithoutRuntimeSha(dir);
    assert.equal(exact.status,0,exact.stderr);
    assert.equal(local.status,0,local.stderr);
    const sites=JSON.parse(exact.stdout).directReads;
    assert.equal(sites.length,35);
    assert.deepEqual(sites,JSON.parse(local.stdout).directReads);
    for(const wrong of [seventhBatchSource,sixthBatchSource,fifthBatchSource,fourthBatchSource,thirdBatchSource,secondBatchSource,batchSource,journeysSource,editorSource,settingsSource,syncSource,polishSource,linkingSource]){
      if(wrong===sha)continue;
      const result=check(dir,wrong);
      assert.notEqual(result.status,0);
      assert.match(result.stderr,/requires its exact release marker/);
    }
    assert.notEqual(check(dir,'d'.repeat(40)).status,0);
    // List and navigation edits can shift line numbers. Every read, gate, path and handler must still agree.
    return sites.map(({line,...site})=>site);
  }
  const rollbackSites=inventory(journeysSource);
  assert.deepEqual(rollbackSites,inventory(editorSource));
  assert.deepEqual(inventory(batchSource),rollbackSites);
  assert.deepEqual(inventory(secondBatchSource),rollbackSites);
  assert.deepEqual(inventory(thirdBatchSource),rollbackSites);
  assert.deepEqual(inventory(fourthBatchSource),rollbackSites);
  const backgroundSites=rollbackSites.map(site=>{
    if(site.handler==='ensureBackgroundOwnerRuntime')return {...site,handlerHash:'6ac99e50e12640c3df49afca18ff088d68f0e5367033b3b95813da57f0e80006'};
    if(site.handler==='resolveBackgroundPublicRows')return {...site,handlerHash:'d6e407619a7b92de3b37023c0ba6bd35d8d13ec5871879be30702f9cc765dce2'};
    return site;
  });
  assert.deepEqual(inventory(fifthBatchSource),backgroundSites);
  assert.deepEqual(inventory(sixthBatchSource),backgroundSites);
  assert.deepEqual(inventory(seventhBatchSource),backgroundSites);
});

test('Apri .208 local checks retain the .207 read contract and reject the rollback SHA',()=>{
  const {releaseContract,sixthBatchSource}=require('../scripts/lib/apri-195-reads.cjs');
  const base=window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS[release194];
  const rollback=releaseContract(sixthBatchSource,'2026-12-31.207',base);
  assert.deepEqual(releaseContract('','2026-12-31.208',base),rollback);
  assert.throws(()=>releaseContract(sixthBatchSource,'2026-12-31.208',base),/requires its exact release marker/);
  assert.equal(releaseContract('d'.repeat(40),'2026-12-31.208',base),null);
});

test('Apri .207 local checks preserve the .206 contract and reject the rollback SHA',()=>{
  const {releaseContract,fifthBatchSource}=require('../scripts/lib/apri-195-reads.cjs');
  const base=window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS[release194];
  const rollback=releaseContract(fifthBatchSource,'2026-12-31.206',base);
  assert.deepEqual(releaseContract('','2026-12-31.207',base),rollback);
  assert.throws(()=>releaseContract(fifthBatchSource,'2026-12-31.207',base),/requires its exact release marker/);
  assert.equal(releaseContract('d'.repeat(40),'2026-12-31.207',base),null);
});

test('Apri .206 pins only the two reviewed background handlers and retains .205 rollback',t=>{
  const {releaseContract,fourthBatchSource}=require('../scripts/lib/apri-195-reads.cjs');
  const base=window.PogoData.firebaseReadRegistry.SOURCE_CALL_CONTRACTS[release194];
  const rollback=releaseContract(fourthBatchSource,'2026-12-31.205',base);
  const candidate=releaseContract('','2026-12-31.206',base);
  assert.equal(rollback.readHandlerHashes.ensureBackgroundOwnerRuntime,'019b745c04f32d93a641a92c3489a3133939548e79bd02ecd02594903fec1dd2');
  assert.equal(rollback.readHandlerHashes.resolveBackgroundPublicRows,'1d4e240a785c3e7e6abdf723c824a076eefa3e55a42fc3d1cf8ee4510fb64013');
  assert.deepEqual(candidate,{...rollback,readHandlerHashes:{...rollback.readHandlerHashes,
    ensureBackgroundOwnerRuntime:'6ac99e50e12640c3df49afca18ff088d68f0e5367033b3b95813da57f0e80006',
    resolveBackgroundPublicRows:'d6e407619a7b92de3b37023c0ba6bd35d8d13ec5871879be30702f9cc765dce2'
  }});
  assert.throws(()=>releaseContract(fourthBatchSource,'2026-12-31.206',base),/requires its exact release marker/);
  if(!usesBackground206)return;
  const dir=fixture(t),file='js/app/application.js';
  const valid=check(dir);
  assert.equal(valid.status,0,valid.stderr);
  assert.notEqual(check(dir,'d'.repeat(40)).status,0);
  for(const [from,to,error] of [
    ['repository.syncHead?.()??repository.snapshot()','repository.snapshot()',/Read handler ensureBackgroundOwnerRuntime/],
    ['isEligible:record=>backgroundEligible(record,record.backgroundId)','isEligible:backgroundEligible',/Read handler resolveBackgroundPublicRows/],
    ['readPublic:async path=>{const s=await get(ref(db,path))',"readPublic:async path=>{const s=await get(ref(db,path+'/other'))",/expression changed/]
  ]){
    const source=fs.readFileSync(path.join(dir,file),'utf8');
    change(dir,file,from,to);
    const invalid=check(dir);
    assert.notEqual(invalid.status,0);
    assert.match(invalid.stderr,error);
    fs.writeFileSync(path.join(dir,file),source);
  }
});
