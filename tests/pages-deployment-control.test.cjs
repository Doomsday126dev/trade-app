const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const YAML=require('yaml');

const defaultRoot=path.join(__dirname,'..');
const controlRoot=path.resolve(process.env.PAGES_CONTROL_ROOT||process.env.PAGES_SOURCE_DIR||defaultRoot);
const callerRoot=path.resolve(process.env.PAGES_CALLER_ROOT||process.env.PAGES_SOURCE_DIR||defaultRoot);
const runtimeRoot=path.resolve(process.env.PAGES_RUNTIME_ROOT||process.env.PAGES_SOURCE_DIR||defaultRoot);
const root=runtimeRoot;
const reusableText=fs.readFileSync(path.join(controlRoot,'.github/workflows/pages-release-control.yml'),'utf8');
const dispatcherPath=path.join(callerRoot,'.github/workflows/deploy-pages.yml');
const dispatcherExists=fs.existsSync(dispatcherPath);
const dispatcherText=dispatcherExists?fs.readFileSync(dispatcherPath,'utf8'):'';
const reusable=YAML.parse(reusableText),dispatcher=dispatcherExists?YAML.parse(dispatcherText):null;
const validator=require(path.join(controlRoot,'scripts/pages/validate-release.cjs'));
const builder=require(path.join(controlRoot,'scripts/pages/build-artifact.cjs'));
const verifier=require(path.join(controlRoot,'scripts/pages/verify-deployment.cjs'));

const PREVIOUS_SHA='4505828ca7fc8f48ca1b23dfcadf860691e6e588';
const DISPATCHER_SHA='b'.repeat(40),OTHER_DISPATCHER='e'.repeat(40),CONTROL_SHA='c'.repeat(40);
const runtimeRelease=validator.validateReleaseCoherence(root);
const RUNTIME_SHA=process.env.PAGES_RUNTIME_SOURCE_SHA||git(root,['rev-parse','HEAD']);
const RELEASE_ID=process.env.PAGES_RUNTIME_RELEASE_ID||runtimeRelease.releaseId;
const RUNTIME_TAG=process.env.PAGES_RUNTIME_RELEASE_TAG||`release-${RELEASE_ID}`;
const SELECTOR=`release-pages-control-${DISPATCHER_SHA}`;
const RUN_ID='31861434906',ARTIFACT_DIGEST=builder.artifactDigest(root,runtimeRelease.files);
const DEPLOYMENT_ID=5916645350;

function validContext(overrides={}){
  return{
    runtimeSourceSha:RUNTIME_SHA,runtimeReleaseId:RELEASE_ID,runtimeReleaseTag:RUNTIME_TAG,
    expectedLiveSha:RUNTIME_SHA,githubSha:DISPATCHER_SHA,checkedOutSha:RUNTIME_SHA,
    refType:'tag',refName:SELECTOR,controlSelectorTag:SELECTOR,dispatcherSha:DISPATCHER_SHA,
    mode:'release',confirmation:`DEPLOY ${RUNTIME_TAG} ${RUNTIME_SHA} VIA ${SELECTOR}`,
    controlWorkflowSha:CONTROL_SHA,jobWorkflowSha:CONTROL_SHA,...overrides
  };
}
function rejectContext(overrides,pattern){assert.throws(()=>validator.validateDispatchContext(validContext(overrides)),pattern);}
function tempDir(){return fs.mkdtempSync(path.join(os.tmpdir(),'pages-control-'));}
function jsonResponse(value,status=200){return{ok:status>=200&&status<300,status,json:async()=>value,text:async()=>JSON.stringify(value)};}
function textResponse(value,status=200,extra={}){return{ok:status>=200&&status<300,status,text:async()=>value,json:async()=>JSON.parse(value),...extra};}
function runLogUrl(runId=RUN_ID,jobId='94955481756'){return`https://github.com/owner/repo/actions/runs/${runId}/job/${jobId}`;}
function currentDeployment(overrides={}){return{id:DEPLOYMENT_ID,sha:DISPATCHER_SHA,ref:SELECTOR,environment:'github-pages',created_at:'2026-08-15T03:18:13Z',...overrides};}
function legacyManifest(overrides={}){
  return{schema_version:1,source_sha:RUNTIME_SHA,release_id:RELEASE_ID,release_tag:RUNTIME_TAG,github_run_id:RUN_ID,control_workflow_sha:'f26986786d9c8fe70857f78b777bf35c311fd8de',artifact_digest:ARTIFACT_DIGEST,artifact_digest_algorithm:builder.DIGEST_ALGORITHM,...overrides};
}
function currentManifest(overrides={}){
  return{schema_version:2,source_sha:RUNTIME_SHA,release_id:RELEASE_ID,release_tag:RUNTIME_TAG,deployment_selector:SELECTOR,dispatcher_sha:DISPATCHER_SHA,github_run_id:RUN_ID,control_workflow_sha:CONTROL_SHA,artifact_digest:ARTIFACT_DIGEST,artifact_digest_algorithm:builder.DIGEST_ALGORITHM,...overrides};
}
function runtimeFiles(manifest=currentManifest()){
  const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const files=new Map([
    ['deployment-manifest.json',JSON.stringify(manifest)],['index.html',index],
    ['js/domain/clientRelease.js',fs.readFileSync(path.join(root,'js/domain/clientRelease.js'),'utf8')],
    ['sw.js',fs.readFileSync(path.join(root,'sw.js'),'utf8')]
  ]);
  for(const src of verifier.firstPartyScripts(index)){
    const file=new URL(src,verifier.PAGES_ORIGIN).pathname.replace('/trade-app/','');
    if(!files.has(file))files.set(file,'ok');
  }
  return files;
}
function pagesFetch(files,{manifestSequence=[]}={}){
  let manifestReads=0;
  return async url=>{
    const parsed=new URL(url),file=parsed.pathname.replace('/trade-app/','');
    if(file==='deployment-manifest.json'&&manifestSequence.length){
      const value=manifestSequence[Math.min(manifestReads++,manifestSequence.length-1)];
      return textResponse(JSON.stringify(value));
    }
    return textResponse(files.get(file)||'',files.has(file)?200:404);
  };
}
function git(rootDir,args){const result=spawnSync('git',args,{cwd:rootDir,encoding:'utf8'});assert.equal(result.status,0,result.stderr);return result.stdout.trim();}
function copyRuntime(source,target){
  const reviewed=validator.validateReleaseCoherence(source);
  for(const file of reviewed.files){const output=path.join(target,file);fs.mkdirSync(path.dirname(output),{recursive:true});fs.copyFileSync(path.join(source,file),output);}
  const manifest='scripts/pages/frontend-files.json',output=path.join(target,manifest);fs.mkdirSync(path.dirname(output),{recursive:true});fs.copyFileSync(path.join(controlRoot,manifest),output);
  return reviewed;
}
function readDispatcher(rootDir){return YAML.parse(fs.readFileSync(path.join(rootDir,'.github/workflows/deploy-pages.yml'),'utf8'));}
function dispatcherContract(rootDir,{expectedControlSha}={}){
  const value=readDispatcher(rootDir),job=value.jobs.deploy,match=job.uses.match(/@([0-9a-f]{40})$/);
  assert.deepEqual(Object.keys(value.on),['workflow_dispatch']);
  assert.deepEqual(Object.keys(value.on.workflow_dispatch.inputs),['runtime_source_sha','runtime_release_id','runtime_release_tag','expected_live_sha','mode','confirmation']);
  assert.ok(match);assert.equal(job.with.control_workflow_sha,match[1]);
  if(expectedControlSha)assert.equal(match[1],expectedControlSha);
  assert.equal(job.with.control_selector_tag,'${{ github.ref_name }}');assert.equal(job.with.dispatcher_sha,'${{ github.sha }}');
  assert.equal(job.with.runtime_source_sha,'${{ inputs.runtime_source_sha }}');
  assert.doesNotMatch(job.uses,/@(?:main|master|HEAD|latest)$/);
  return{controlSha:match[1],inputs:Object.keys(value.on.workflow_dispatch.inputs)};
}
function writeDispatcher(rootDir,text){const target=path.join(rootDir,'.github/workflows/deploy-pages.yml');fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,text);}
function oldDispatcherFixture(controlSha='c'.repeat(40)){
  return`name: Deploy approved Pages release\non:\n  workflow_dispatch:\n    inputs:\n      approved_sha:\n        required: true\n        type: string\n      release_id:\n        required: true\n        type: string\n      expected_live_sha:\n        required: true\n        type: string\n      mode:\n        required: true\n        type: string\n      confirmation:\n        required: true\n        type: string\npermissions: {}\njobs:\n  deploy:\n    uses: Doomsday126dev/trade-app/.github/workflows/pages-release-control.yml@${controlSha}\n    with:\n      approved_sha: \${{ inputs.approved_sha }}\n      release_id: \${{ inputs.release_id }}\n      expected_live_sha: \${{ inputs.expected_live_sha }}\n      mode: \${{ inputs.mode }}\n      confirmation: \${{ inputs.confirmation }}\n      control_selector_tag: \${{ github.ref_name }}\n      dispatcher_sha: \${{ github.sha }}\n      control_workflow_sha: "${controlSha}"\n`;
}

test('trusted control is workflow_call only and dispatcher is workflow_dispatch only',()=>{
  assert.deepEqual(Object.keys(reusable.on),['workflow_call']);
  for(const trigger of ['push','pull_request','pull_request_target','release','schedule','create','workflow_dispatch'])assert.equal(reusable.on[trigger],undefined);
  if(dispatcher){
    assert.deepEqual(Object.keys(dispatcher.on),['workflow_dispatch']);
    for(const trigger of ['push','pull_request','pull_request_target','release','schedule','create'])assert.equal(dispatcher.on[trigger],undefined);
  }
});

test('dispatcher exposes runtime inputs and derives control identity from immutable GitHub context',{skip:!dispatcherExists},()=>{
  dispatcherContract(callerRoot,{expectedControlSha:process.env.PAGES_EXPECTED_CONTROL_SHA||undefined});
});

test('cross-commit regression reads the new dispatcher from caller source, not the historical control checkout',()=>{
  const control=tempDir(),caller=tempDir();writeDispatcher(control,oldDispatcherFixture());writeDispatcher(caller,dispatcherText);
  assert.throws(()=>dispatcherContract(control),/strictly deep-equal/);
  assert.deepEqual(dispatcherContract(caller).inputs,['runtime_source_sha','runtime_release_id','runtime_release_tag','expected_live_sha','mode','confirmation']);
  fs.rmSync(control,{recursive:true,force:true});fs.rmSync(caller,{recursive:true,force:true});
});

test('wrong caller fails even when the control checkout contains a correct-looking dispatcher',()=>{
  const control=tempDir(),caller=tempDir();writeDispatcher(control,dispatcherText);writeDispatcher(caller,oldDispatcherFixture());
  assert.doesNotThrow(()=>dispatcherContract(control));
  assert.throws(()=>dispatcherContract(caller),/strictly deep-equal/);
  fs.rmSync(control,{recursive:true,force:true});fs.rmSync(caller,{recursive:true,force:true});
});

test('future dispatcher may pin a later control fix without existing inside that control commit',()=>{
  const future='a'.repeat(40),caller=tempDir();
  const futureDispatcher=dispatcherText
    .replace(/(pages-release-control\.yml@)[0-9a-f]{40}/,`$1${future}`)
    .replace(/(control_workflow_sha:\s*")[0-9a-f]{40}("\s*)/,`$1${future}$2`);
  writeDispatcher(caller,futureDispatcher);
  assert.equal(dispatcherContract(caller,{expectedControlSha:future}).controlSha,future);
  fs.rmSync(caller,{recursive:true,force:true});
});

test('control-selector validation accepts only a full dispatcher-SHA tag',()=>{
  const result=validator.validateDispatchContext(validContext());
  assert.equal(result.controlSelectorTag,SELECTOR);assert.equal(result.runtimeSourceSha,RUNTIME_SHA);
  rejectContext({refType:'branch'},/requires a tag/);
  rejectContext({refName:RUNTIME_TAG,controlSelectorTag:RUNTIME_TAG},/Control selector/);
  rejectContext({refName:`release-pages-control-${DISPATCHER_SHA.slice(0,12)}`,controlSelectorTag:`release-pages-control-${DISPATCHER_SHA.slice(0,12)}`},/Control selector/);
  rejectContext({dispatcherSha:OTHER_DISPATCHER},/Control selector/);
  rejectContext({githubSha:OTHER_DISPATCHER},/dispatcher_sha/);
  rejectContext({controlSelectorTag:`release-pages-control-${OTHER_DISPATCHER}`},/Control selector/);
});

test('runtime identity is independent and confirmation names runtime plus control selector',()=>{
  rejectContext({runtimeReleaseTag:'release-2026-08-05.45'},/Runtime tag/);
  rejectContext({checkedOutSha:PREVIOUS_SHA},/runtime_source_sha/);
  rejectContext({jobWorkflowSha:OTHER_DISPATCHER},/control SHA/);
  rejectContext({confirmation:'yes'},/Confirmation must exactly equal/);
  const rollback=validContext({mode:'rollback',confirmation:`ROLLBACK ${RUNTIME_TAG} ${RUNTIME_SHA} FROM ${RUNTIME_SHA} VIA ${SELECTOR}`});
  assert.equal(validator.validateDispatchContext(rollback).mode,'rollback');
});

test('runtime tag must resolve exactly to checked-out runtime source SHA',()=>{
  const repo=tempDir();git(repo,['init','-q']);git(repo,['config','user.email','pages@example.test']);git(repo,['config','user.name','Pages Test']);
  fs.writeFileSync(path.join(repo,'runtime.txt'),'one');git(repo,['add','.']);git(repo,['commit','-qm','runtime']);
  const runtimeSha=git(repo,['rev-parse','HEAD']);git(repo,['branch','-M','main']);git(repo,['update-ref','refs/remotes/origin/main',runtimeSha]);git(repo,['tag',RUNTIME_TAG,runtimeSha]);
  assert.equal(validator.validateGitHistory(repo,runtimeSha,RUNTIME_TAG),true);
  fs.writeFileSync(path.join(repo,'runtime.txt'),'two');git(repo,['commit','-qam','other']);
  const otherSha=git(repo,['rev-parse','HEAD']);git(repo,['update-ref','refs/remotes/origin/main',otherSha]);
  assert.throws(()=>validator.validateGitHistory(repo,otherSha,RUNTIME_TAG),/does not resolve/);
  fs.rmSync(repo,{recursive:true,force:true});
});

test('workflow checks out runtime_source_sha, never github.sha, and preserves immutable action pins',()=>{
  const job=reusable.jobs['validate-build'],source=job.steps.find(step=>step.name==='Check out approved release source');
  assert.equal(source.with.ref,'${{ inputs.runtime_source_sha }}');assert.notEqual(source.with.ref,'${{ github.sha }}');
  const caller=job.steps.find(step=>step.name==='Check out immutable caller dispatcher');
  assert.equal(caller.with.ref,'${{ github.sha }}');assert.equal(caller.with.path,'caller');assert.equal(caller.with['persist-credentials'],false);
  const regression=job.steps.find(step=>step.name==='Run immutable control regression suite');
  assert.equal(regression.env.PAGES_CONTROL_ROOT,'${{ github.workspace }}/control');
  assert.equal(regression.env.PAGES_CALLER_ROOT,'${{ github.workspace }}/caller');
  assert.equal(regression.env.PAGES_RUNTIME_ROOT,'${{ github.workspace }}/target');
  assert.equal(regression.env.PAGES_EXPECTED_CONTROL_SHA,'${{ job.workflow_sha }}');
  assert.equal(regression.env.PAGES_RUNTIME_SOURCE_SHA,'${{ inputs.runtime_source_sha }}');
  assert.equal(regression.env.PAGES_RUNTIME_RELEASE_ID,'${{ inputs.runtime_release_id }}');
  assert.equal(regression.env.PAGES_RUNTIME_RELEASE_TAG,'${{ inputs.runtime_release_tag }}');
  assert.match(regression.run,/(?:^|\s)control\/tests\/pages-deployment-control\.test\.cjs(?=\s|$)/);
  const validateTarget=job.steps.find(step=>step.name==='Run mandatory frontend release suite');
  assert.doesNotMatch(validateTarget.run,/(?:^|\s)target\/tests\/pages-deployment-control\.test\.cjs(?=\s|$)/);
  assert.match(validateTarget.run,/PAGES_RUNTIME_SOURCE_SHA="\$\{\{ inputs\.runtime_source_sha \}\}" FIREBASE_READ_SOURCE_DIR=target node control\/scripts\/check-firebase-reads\.js/);
  const uses=[...reusableText.matchAll(/^\s*uses:\s*([^\s]+)$/gm)].map(match=>match[1]);
  for(const value of uses)assert.match(value,/@[0-9a-f]{40}$/);
  assert.match(reusableText,/actions\/checkout@d23441a48e516b6c34aea4fa41551a30e30af803/);
  assert.match(reusableText,/actions\/upload-pages-artifact@7b1f4a764d45c48632c6b24a0339c27f5614fb0b/);
  assert.match(reusableText,/actions\/deploy-pages@d6db90164ac5ed86f2b6aed7e0febac5b3c0c03e/);
});

test('workflow permissions remain minimal and deploy/build jobs stay separate',()=>{
  assert.deepEqual(reusable.permissions,{});assert.deepEqual(reusable.jobs['validate-build'].permissions,{contents:'read'});
  assert.deepEqual(reusable.jobs.deploy.permissions,{contents:'read',deployments:'read',pages:'write','id-token':'write'});
  assert.equal(reusable.jobs.deploy.needs,'validate-build');assert.equal(reusable.concurrency['cancel-in-progress'],false);
  if(dispatcher)assert.deepEqual(dispatcher.permissions,{});
});

const WILD_AREA_2026_BACKGROUND='assets/backgrounds/ece24c2225e0cc3c605d48204cabd9bf47804849accc13e6addd8e1595c812ff.jpg';
const DECEMBER_2026_BACKGROUND_FILES=[
  'assets/backgrounds/172d404cda717b837f95816669b6fb87469e1b3dd6d3c150611ec1d1eb81ec60.jpg',
  'assets/backgrounds/70670bfab68cbec8441bedf0ff42f355acb6b93f3e5fef42fe95d2d7af575948.png',
  'assets/backgrounds/79f97c5d41fc21dbdae32bb7ccf8713d78f76db12fbbf0e9689f3bbd93f9d3ff.png',
  'assets/backgrounds/bde99d506ba0ac3a186aaec4553eeae13ab987b8d740c868e3fa0d8b5c1c69b2.jpg',
  'assets/backgrounds/ddc6a566afb651601860ec58847bfbf718607a351f9116ed79d0dbf147df12d2.jpg',
];
const includesDecemberCatalog=['2026-12-13.189','2026-12-14.190','2026-12-14.191','2026-12-14.192','2026-12-14.193','2026-12-14.194','2026-12-17.194','2026-12-17.195','2026-12-17.196','2026-12-17.197','2026-12-26.199','2026-12-26.200','2026-12-26.201','2026-12-29.202','2026-12-29.203','2026-12-30.204','2026-12-31.205','2026-12-31.206','2026-12-31.207','2026-12-31.208'].includes(RELEASE_ID);
const includesWildArea=includesDecemberCatalog||['2026-11-29.184','2026-11-29.185','2026-12-12.186','2026-12-12.187','2026-12-12.188'].includes(RELEASE_ID);
const MODERN_JACKET_FILES=['assets/sprites/go/dittobase-68-machamp-modern-jacket.png','assets/sprites/go/dittobase-68-machamp-modern-jacket-shiny.png'];
const FESTIVAL_OF_LIGHTS='assets/backgrounds/48906c26ec4b3f6ac9f50f9c2ce2d6971e83342cc8d6eca7f4615bf71cbccdc1.jpg';
const REVIEWED_ADDITIONS=[...MODERN_JACKET_FILES,FESTIVAL_OF_LIGHTS];
const includesReview=includesDecemberCatalog&&RELEASE_ID!=='2026-12-17.194'&&![
  'e1581707df94989db895d1f333fde545c4f51e77',
  '99b0db3387b8eb8aab7c8b743d20aa45b4c3940f',
  '3d7668a87de252afe2709d9ff563dc636c42e47a',
  'a0555616417f92dc80fe41046b24d7d7b4a2d58b',
  '4e8c96ae407d3ac68da8756a18d5ce6c5eb2d1ce',
  '67974fd07787b14c75223e3a5fb77fabdcd5cbba',
].includes(RUNTIME_SHA);
const expectedFrontendFileCount=(includesWildArea?1614:1613)+(includesDecemberCatalog?5:0)+(includesReview?3:0);

test('reviewed frontend allowlist stays exact and excludes control/private trees',()=>{
  const result=validator.validateReleaseCoherence(root,{expectedReleaseId:RELEASE_ID});
  assert.equal(result.files.length,expectedFrontendFileCount);assert.equal(result.scriptCount,90);
  if(includesWildArea)assert.ok(result.files.includes(WILD_AREA_2026_BACKGROUND));
  for(const file of REVIEWED_ADDITIONS)assert.equal(result.files.includes(file),includesReview,file);
  for(const file of DECEMBER_2026_BACKGROUND_FILES)assert.equal(result.files.includes(file),includesDecemberCatalog,file);
  assert.equal(result.allowlist.hostedOnlyScriptFiles.length,6);
  assert.equal(result.allowlist.scriptFiles[0],'js/services/traffic.js');
  assert.ok(result.allowlist.lazyScriptFiles.includes('js/app/publicShareApp.js'));
  const safeTransferDomainIndex=result.allowlist.scriptFiles.indexOf('js/domain/safeTransferRestoration.js');
  const safeTransferUiIndex=result.allowlist.scriptFiles.indexOf('js/ui/safeTransferCandidate.js');
  assert.equal(safeTransferDomainIndex,15);
  assert.equal(result.allowlist.scriptFiles[safeTransferDomainIndex+1],'js/domain/searchStrings.js');
  assert.equal(safeTransferUiIndex,18);
  assert.equal(result.allowlist.scriptFiles[safeTransferUiIndex-1],'js/ui/stringHtml.js');
  for(const file of result.files)assert.doesNotMatch(file,/^(?:functions|tests|docs|\.github|\.local|node_modules|screenshots|logs)\//);
});

test('runtime identity and digest come from the selected runtime rather than the control revision',()=>{
  assert.equal(runtimeRelease.releaseId,RELEASE_ID);
  assert.equal(RUNTIME_TAG,`release-${RELEASE_ID}`);
  assert.equal(git(root,['rev-parse','HEAD']),RUNTIME_SHA);
  assert.match(ARTIFACT_DIGEST,/^[0-9a-f]{64}$/);
  if(process.env.PAGES_EXPECTED_RUNTIME_DIGEST)assert.equal(ARTIFACT_DIGEST,process.env.PAGES_EXPECTED_RUNTIME_DIGEST);
});

test('December releases keep the exact .194 assets without the new jacket files',t=>{
  const dir=tempDir();t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const sha='67974fd07787b14c75223e3a5fb77fabdcd5cbba';
  copyRuntime(controlRoot,dir);
  for(const file of ['index.html','js/domain/costumeSpriteCatalog.js']){
    const copy=spawnSync('git',['show',sha+':'+file],{cwd:runtimeRoot});
    assert.equal(copy.status,0);fs.writeFileSync(path.join(dir,file),copy.stdout);
  }
  const current=validator.loadFrontendManifest(dir,{runtimeSourceSha:sha});
  assert.equal(current.files.length,1619);
  assert.deepEqual(current.assetFiles,JSON.parse(git(runtimeRoot,['show',sha+':scripts/pages/frontend-files.json'])).featureOverrides['js/domain/backgroundPersistence.js'].assetFiles);
  assert.throws(()=>validator.loadFrontendManifest(dir,{runtimeSourceSha:'a'.repeat(40)}),/exact reviewed runtime SHA/);
  fs.appendFileSync(path.join(dir,'js/domain/costumeSpriteCatalog.js'),' ');
  assert.throws(()=>validator.loadFrontendManifest(dir,{runtimeSourceSha:sha}),/exact reviewed runtime SHA/);
});

test('the exact .184 rollback retains the same reviewed inventory as .185 through .188',t=>{
  const fixture=tempDir();t.after(()=>fs.rmSync(fixture,{recursive:true,force:true}));
  const earliest='df81c5be29930bf2c278d4a2e7ee3cca0630abfb';
  fs.writeFileSync(path.join(fixture,'index.html'),"window.__POGO_RELEASE_ID='2026-11-29.184'");
  assert.throws(()=>validator.loadFrontendManifest(fixture,{runtimeSourceSha:'8dd1f10e78dbda81ff8bb55b64e4af2a3791d2d1'}),/exact reviewed runtime SHA/);
  const data=git(root,['show',earliest+':scripts/pages/frontend-files.json']);
  assert.equal(data,fs.readFileSync(path.join(controlRoot,'scripts/pages/frontend-files.184-188.json'),'utf8').trim());
});
test('historical inventory is byte-pinned and requires matching release and SHA',t=>{
  const snapshot='scripts/pages/frontend-files.184-188.json';
  const trusted=fs.readFileSync(path.join(controlRoot,snapshot));
  const historical='8dd1f10e78dbda81ff8bb55b64e4af2a3791d2d1';
  assert.equal(require('node:crypto').createHash('sha256').update(trusted).digest('hex'),'5c31a453028218f57fc0303180bc1336ee78c507dd29ea295d1007af649d0326');
  const fixture=tempDir();t.after(()=>fs.rmSync(fixture,{recursive:true,force:true}));
  fs.writeFileSync(path.join(fixture,'index.html'),"window.__POGO_RELEASE_ID='2026-12-12.188'");
  assert.throws(()=>validator.loadFrontendManifest(fixture,{runtimeSourceSha:'9'.repeat(40)}),/exact reviewed runtime SHA/);
  fs.mkdirSync(path.join(fixture,'scripts/pages'),{recursive:true});
  fs.writeFileSync(path.join(fixture,snapshot),Buffer.concat([trusted,Buffer.from(' ')]));
  assert.throws(()=>validator.loadFrontendManifest(fixture,{manifestRoot:fixture,runtimeSourceSha:historical}),/differs from the reviewed/);
  fs.writeFileSync(path.join(fixture,'index.html'),"window.__POGO_RELEASE_ID='2026-12-13.189'");
  assert.throws(()=>validator.loadFrontendManifest(fixture,{runtimeSourceSha:historical}),/exact reviewed runtime SHA/);
});
test('synthetic future runtime release validates and builds without changing trusted control',()=>{
  const fixture=tempDir(),output=tempDir(),futureId='2099-12-31.999',futureTag=`release-${futureId}`,futureSha='9'.repeat(40);
  const reviewed=copyRuntime(root,fixture);
  for(const file of reviewed.files){
    const target=path.join(fixture,file),content=fs.readFileSync(target);
    if(content.includes(Buffer.from(RELEASE_ID)))fs.writeFileSync(target,content.toString('utf8').replaceAll(RELEASE_ID,futureId));
  }
  // A future-version fixture must use the current full asset set even when
  // its base is a rollback. Do not add files to the actual historical runtime.
  if(includesWildArea&&!includesDecemberCatalog)for(const file of DECEMBER_2026_BACKGROUND_FILES){
    fs.copyFileSync(path.join(controlRoot,file),path.join(fixture,file),fs.constants.COPYFILE_EXCL);
  }
  if(includesWildArea&&!includesReview)for(const file of REVIEWED_ADDITIONS){
    fs.copyFileSync(path.join(controlRoot,file),path.join(fixture,file),fs.constants.COPYFILE_EXCL);
  }
  const future=validator.validateReleaseCoherence(fixture,{expectedReleaseId:futureId});
  if(includesWildArea)assert.equal(future.files.length,1622);
  if(includesWildArea)for(const file of REVIEWED_ADDITIONS)assert.ok(future.files.includes(file),file);
  const first=builder.buildArtifact({source:fixture,output,runtimeSourceSha:futureSha,runtimeReleaseId:futureId,runtimeReleaseTag:futureTag,controlSelectorTag:SELECTOR,dispatcherSha:DISPATCHER_SHA,githubRunId:RUN_ID,controlWorkflowSha:CONTROL_SHA});
  const secondOutput=tempDir(),second=builder.buildArtifact({source:fixture,output:secondOutput,runtimeSourceSha:futureSha,runtimeReleaseId:futureId,runtimeReleaseTag:futureTag,controlSelectorTag:SELECTOR,dispatcherSha:DISPATCHER_SHA,githubRunId:RUN_ID,controlWorkflowSha:CONTROL_SHA});
  assert.equal(future.releaseId,futureId);assert.equal(first.release_id,futureId);assert.equal(first.artifact_digest,second.artifact_digest);
  fs.rmSync(fixture,{recursive:true,force:true});fs.rmSync(output,{recursive:true,force:true});fs.rmSync(secondOutput,{recursive:true,force:true});
});

test('trusted control fails clearly when a runtime adds an unreviewed first-party script',()=>{
  const fixture=tempDir();copyRuntime(root,fixture);
  const modulePath='js/domain/future-control-rotation.js';
  fs.writeFileSync(path.join(fixture,modulePath),'// fixture only\n');
  const index=path.join(fixture,'index.html');
  fs.writeFileSync(index,fs.readFileSync(index,'utf8').replace('</body>',`<script src="${modulePath}?v=${RELEASE_ID}"></script>\n</body>`));
  assert.throws(
    ()=>validator.validateReleaseCoherence(fixture),
    /trusted-control frontend manifest.*new immutable control revision and dispatcher selector/
  );
  fs.rmSync(fixture,{recursive:true,force:true});
});

test('artifact digest algorithm has an independent stable fixture',()=>{
  const fixture=tempDir();fs.writeFileSync(path.join(fixture,'a.txt'),'alpha\n');fs.mkdirSync(path.join(fixture,'nested'));fs.writeFileSync(path.join(fixture,'nested/b.txt'),'beta\n');
  assert.equal(builder.artifactDigest(fixture,['nested/b.txt','a.txt']),'15db8ea5ae2ce6f2d10b22e327a2ebc8400c23232aece5400058519012c60606');
  fs.rmSync(fixture,{recursive:true,force:true});
});

test('runtime release coherence rejects mixed runtime assets',()=>{
  const fixture=tempDir();copyRuntime(root,fixture);
  const client=path.join(fixture,'js/domain/clientRelease.js');fs.writeFileSync(client,fs.readFileSync(client,'utf8').replace(RELEASE_ID,'2026-08-05.45'));
  assert.throws(()=>validator.validateReleaseCoherence(fixture),/Mixed release/);fs.rmSync(fixture,{recursive:true,force:true});
});

test('schema 2 artifact records distinct runtime and control provenance without changing runtime digest',()=>{
  const output=tempDir();
  const result=builder.buildArtifact({source:root,output,runtimeSourceSha:RUNTIME_SHA,runtimeReleaseId:RELEASE_ID,runtimeReleaseTag:RUNTIME_TAG,controlSelectorTag:SELECTOR,dispatcherSha:DISPATCHER_SHA,githubRunId:RUN_ID,controlWorkflowSha:CONTROL_SHA});
  assert.equal(result.schema_version,2);assert.equal(result.source_sha,RUNTIME_SHA);assert.equal(result.release_tag,RUNTIME_TAG);
  assert.equal(result.deployment_selector,SELECTOR);assert.equal(result.dispatcher_sha,DISPATCHER_SHA);assert.equal(result.artifact_digest,ARTIFACT_DIGEST);
  assert.equal(builder.walk(output).length,expectedFrontendFileCount+1);fs.rmSync(output,{recursive:true,force:true});
});

test('artifact builder rejects runtime-tag and selector mismatches and non-empty output',()=>{
  const options={source:root,runtimeSourceSha:RUNTIME_SHA,runtimeReleaseId:RELEASE_ID,runtimeReleaseTag:RUNTIME_TAG,controlSelectorTag:SELECTOR,dispatcherSha:DISPATCHER_SHA,githubRunId:RUN_ID,controlWorkflowSha:CONTROL_SHA};
  const a=tempDir();assert.throws(()=>builder.buildArtifact({...options,output:a,runtimeReleaseTag:'release-2026-08-05.45'}),/runtime_release_tag/);fs.rmSync(a,{recursive:true,force:true});
  const b=tempDir();assert.throws(()=>builder.buildArtifact({...options,output:b,controlSelectorTag:`release-pages-control-${OTHER_DISPATCHER}`}),/selector/);fs.rmSync(b,{recursive:true,force:true});
  const c=tempDir();fs.writeFileSync(path.join(c,'unexpected'),'no');assert.throws(()=>builder.buildArtifact({...options,output:c}),/must be empty/);fs.rmSync(c,{recursive:true,force:true});
});

test('legacy manifest is accepted only for predeploy compatibility',()=>{
  assert.equal(verifier.parseDeploymentManifest(JSON.stringify(legacyManifest()),{allowLegacy:true}).schema_version,1);
  assert.throws(()=>verifier.parseDeploymentManifest(JSON.stringify(legacyManifest())),/not accepted post-deploy/);
  assert.equal(verifier.parseDeploymentManifest(JSON.stringify(currentManifest())).schema_version,2);
});

test('manifest parsing is strict and rejects malformed, extra, or contradictory provenance',()=>{
  assert.throws(()=>verifier.parseDeploymentManifest('{'),/invalid JSON/);
  assert.throws(()=>verifier.parseDeploymentManifest(JSON.stringify(currentManifest({extra:true}))),/fields are not exact/);
  assert.throws(()=>verifier.parseDeploymentManifest(JSON.stringify(currentManifest({deployment_selector:`release-pages-control-${OTHER_DISPATCHER}`}))),/control selector/);
  assert.throws(()=>verifier.parseDeploymentManifest(JSON.stringify(currentManifest({release_tag:'release-2026-08-05.45'}))),/release identity/);
  assert.throws(()=>verifier.parseDeploymentManifest(JSON.stringify(currentManifest({dispatcher_sha:OTHER_DISPATCHER}))),/control selector/);
  assert.throws(()=>verifier.parseDeploymentManifest(JSON.stringify(currentManifest({control_workflow_sha:OTHER_DISPATCHER})),{expected:{control_workflow_sha:CONTROL_SHA}}),/control_workflow_sha mismatch/);
  assert.throws(()=>verifier.parseDeploymentManifest(JSON.stringify(currentManifest({artifact_digest:'0'.repeat(64)})),{expected:{artifact_digest:ARTIFACT_DIGEST}}),/artifact_digest mismatch/);
});

test('predeploy trusts the served manifest even when latest successful GitHub metadata remains stale',async()=>{
  const files=runtimeFiles(legacyManifest()),fetchPages=pagesFetch(files);
  const fetchImpl=async url=>{
    const parsed=new URL(url);
    if(parsed.origin!=='https://api.github.com')return fetchPages(url);
    const key=parsed.pathname.replace('/repos/owner/repo','')+parsed.search;
    if(key==='/deployments?environment=github-pages&per_page=30')return jsonResponse([{id:1,sha:PREVIOUS_SHA,created_at:'2026-08-13T20:17:27Z'}]);
    if(key==='/deployments/1/statuses?per_page=20')return jsonResponse([{state:'success'}]);
    return jsonResponse([]);
  };
  const result=await verifier.verifyExpectedLiveSha({fetchImpl,repository:'owner/repo',token:'token',expectedLiveSha:RUNTIME_SHA},{attempts:1,delayMs:0});
  assert.equal(result.sourceSha,RUNTIME_SHA);assert.equal(result.latestSuccessfulSha,PREVIOUS_SHA);assert.equal(result.latestSuccessfulMatches,false);
});

test('predeploy retries stale served manifest but fails closed when it never converges',async()=>{
  const stale=legacyManifest({source_sha:PREVIOUS_SHA}),current=legacyManifest(),files=runtimeFiles(current);
  const passing=await verifier.verifyExpectedLiveSha({fetchImpl:pagesFetch(files,{manifestSequence:[stale,current]}),expectedLiveSha:RUNTIME_SHA},{attempts:2,delayMs:0});
  assert.equal(passing.sourceSha,RUNTIME_SHA);
  await assert.rejects(verifier.verifyExpectedLiveSha({fetchImpl:pagesFetch(files,{manifestSequence:[stale]}),expectedLiveSha:RUNTIME_SHA},{attempts:2,delayMs:0}),/source_sha mismatch/);
});

test('predeploy rejects missing, malformed, redirected, and wrong-origin manifest requests',async()=>{
  await assert.rejects(verifier.verifyExpectedLiveSha({fetchImpl:async()=>textResponse('',404),expectedLiveSha:RUNTIME_SHA},{attempts:1,delayMs:0}),/failed/);
  await assert.rejects(verifier.verifyExpectedLiveSha({fetchImpl:async()=>textResponse('{'),expectedLiveSha:RUNTIME_SHA},{attempts:1,delayMs:0}),/invalid JSON/);
  await assert.rejects(verifier.verifyExpectedLiveSha({fetchImpl:async()=>textResponse('',302,{headers:{location:'https://evil.test/'}}),expectedLiveSha:RUNTIME_SHA},{attempts:1,delayMs:0}),/redirected/);
  assert.throws(()=>verifier.normalizeOrigin('https://example.test/trade-app/'),/reviewed production origin/);
});

test('current-run deployment binds dispatcher SHA and control selector, not runtime tag',async()=>{
  const fetchImpl=async url=>{
    const parsed=new URL(url),path=parsed.pathname.replace('/repos/owner/repo','');
    if(path==='/deployments')return jsonResponse([currentDeployment()]);
    if(path===`/deployments/${DEPLOYMENT_ID}/statuses`)return jsonResponse([{state:'in_progress',log_url:runLogUrl()}]);
    return jsonResponse([]);
  };
  const selected=await verifier.currentRunDeployment({fetchImpl,repository:'owner/repo',token:'token',runId:RUN_ID,dispatcherSha:DISPATCHER_SHA,controlSelectorTag:SELECTOR});
  assert.equal(selected.sha,DISPATCHER_SHA);assert.equal(selected.ref,SELECTOR);assert.notEqual(selected.ref,RUNTIME_TAG);
});

test('current-run matching rejects concurrent, zero, multiple, wrong selector, and finalized deployments',async()=>{
  const current=currentDeployment(),other=currentDeployment({id:DEPLOYMENT_ID+1});
  const statuses=new Map([[current.id,[{state:'in_progress',log_url:runLogUrl()}]],[other.id,[{state:'in_progress',log_url:runLogUrl('999','111')}]]]);
  const makeFetch=(deployments,map=statuses)=>async url=>{const parsed=new URL(url),p=parsed.pathname.replace('/repos/owner/repo','');if(p==='/deployments')return jsonResponse(deployments);const id=Number(p.match(/deployments\/(\d+)\/statuses/)?.[1]);return jsonResponse(map.get(id)||[]);};
  assert.equal((await verifier.currentRunDeployment({fetchImpl:makeFetch([other,current]),repository:'owner/repo',token:'token',runId:RUN_ID,dispatcherSha:DISPATCHER_SHA,controlSelectorTag:SELECTOR})).id,current.id);
  await assert.rejects(verifier.currentRunDeployment({fetchImpl:makeFetch([]),repository:'owner/repo',token:'token',runId:RUN_ID,dispatcherSha:DISPATCHER_SHA,controlSelectorTag:SELECTOR}),/found 0/);
  const both=new Map([[current.id,[{state:'in_progress',log_url:runLogUrl()}]],[other.id,[{state:'in_progress',log_url:runLogUrl(RUN_ID,'222')}]]]);
  await assert.rejects(verifier.currentRunDeployment({fetchImpl:makeFetch([current,other],both),repository:'owner/repo',token:'token',runId:RUN_ID,dispatcherSha:DISPATCHER_SHA,controlSelectorTag:SELECTOR}),/found 2/);
  await assert.rejects(verifier.currentRunDeployment({fetchImpl:makeFetch([currentDeployment({ref:RUNTIME_TAG})]),repository:'owner/repo',token:'token',runId:RUN_ID,dispatcherSha:DISPATCHER_SHA,controlSelectorTag:SELECTOR}),/found 0/);
  const finalized=new Map([[current.id,[{state:'success',log_url:runLogUrl()}]]]);
  await assert.rejects(verifier.currentRunDeployment({fetchImpl:makeFetch([current],finalized),repository:'owner/repo',token:'token',runId:RUN_ID,dispatcherSha:DISPATCHER_SHA,controlSelectorTag:SELECTOR}),/found 0/);
});

test('postdeploy requires schema 2 and exact runtime/control provenance',async()=>{
  const files=runtimeFiles(),fetchImpl=pagesFetch(files);
  const result=await verifier.verifyServedDeployment({fetchImpl,siteOrigin:verifier.PAGES_ORIGIN,runtimeSourceSha:RUNTIME_SHA,runtimeReleaseId:RELEASE_ID,runtimeReleaseTag:RUNTIME_TAG,controlSelectorTag:SELECTOR,dispatcherSha:DISPATCHER_SHA,controlWorkflowSha:CONTROL_SHA,runId:RUN_ID,expectedArtifactDigest:ARTIFACT_DIGEST});
  assert.equal(result.sourceSha,RUNTIME_SHA);assert.equal(result.deploymentSelector,SELECTOR);assert.equal(result.scriptCount,90);
  files.set('deployment-manifest.json',JSON.stringify(legacyManifest()));
  await assert.rejects(verifier.verifyServedDeployment({fetchImpl:pagesFetch(files),siteOrigin:verifier.PAGES_ORIGIN,runtimeSourceSha:RUNTIME_SHA,runtimeReleaseId:RELEASE_ID,runtimeReleaseTag:RUNTIME_TAG,controlSelectorTag:SELECTOR,dispatcherSha:DISPATCHER_SHA,controlWorkflowSha:CONTROL_SHA,runId:RUN_ID,expectedArtifactDigest:ARTIFACT_DIGEST}),/not accepted post-deploy/);
});

test('postdeploy retries old live manifest, then proves current deployment and exact new artifact',async()=>{
  const files=runtimeFiles(),fetchPages=pagesFetch(files,{manifestSequence:[legacyManifest(),currentManifest()]});
  const fetchImpl=async url=>{
    const parsed=new URL(url);
    if(parsed.origin!=='https://api.github.com')return fetchPages(url);
    const p=parsed.pathname.replace('/repos/owner/repo','');
    if(p==='/deployments')return jsonResponse([currentDeployment()]);
    if(p===`/deployments/${DEPLOYMENT_ID}/statuses`)return jsonResponse([{state:'in_progress',log_url:runLogUrl()}]);
    return jsonResponse([]);
  };
  const options={fetchImpl,repository:'owner/repo',token:'token',runId:RUN_ID,runtimeSourceSha:RUNTIME_SHA,runtimeReleaseId:RELEASE_ID,runtimeReleaseTag:RUNTIME_TAG,controlSelectorTag:SELECTOR,dispatcherSha:DISPATCHER_SHA,controlWorkflowSha:CONTROL_SHA,siteOrigin:verifier.PAGES_ORIGIN,expectedArtifactDigest:ARTIFACT_DIGEST,deployStepConclusion:'success'};
  const result=await verifier.verifyCurrentRunPostDeploy(options,{attempts:2,delayMs:0});
  assert.equal(result.deployment.id,DEPLOYMENT_ID);assert.equal(result.served.artifactDigest,ARTIFACT_DIGEST);
  await assert.rejects(verifier.verifyCurrentRunPostDeploy({...options,deployStepConclusion:'failure'},{attempts:1,delayMs:0}),/did not succeed/);
});

test('current reviewed control can deploy an older immutable runtime in rollback mode',()=>{
  const olderId='2026-08-05.45',olderTag=`release-${olderId}`,olderSha='1'.repeat(40);
  const context=validContext({runtimeSourceSha:olderSha,runtimeReleaseId:olderId,runtimeReleaseTag:olderTag,checkedOutSha:olderSha,mode:'rollback',confirmation:`ROLLBACK ${olderTag} ${olderSha} FROM ${RUNTIME_SHA} VIA ${SELECTOR}`});
  const result=validator.validateDispatchContext(context);
  assert.equal(result.runtimeSourceSha,olderSha);assert.equal(result.controlSelectorTag,SELECTOR);assert.equal(result.mode,'rollback');
});

test('package remains validation-only with no local deployment command',()=>{
  const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json')));
  assert.ok(pkg.scripts['check:pages-release']);assert.ok(pkg.scripts['test:pages-release']);
  assert.equal(Object.keys(pkg.scripts).some(name=>/^deploy(?::|$)/.test(name)),false);
});

test('hosted-only candidates cannot be reintroduced into the signed-in graph without reviewed control',t=>{
  const fixture=tempDir();t.after(()=>fs.rmSync(fixture,{recursive:true,force:true}));copyRuntime(root,fixture);
  const index=path.join(fixture,'index.html'),file=runtimeRelease.allowlist.hostedOnlyScriptFiles[0];
  fs.writeFileSync(index,fs.readFileSync(index,'utf8').replace('</body>',`<script src="${file}?v=${RELEASE_ID}"></script>\n</body>`));
  assert.throws(()=>validator.validateReleaseCoherence(fixture),/HTML first-party script order differs from trusted-control/);
});

test('anonymous route removal from the required offline graph fails release validation',t=>{
  const fixture=tempDir();t.after(()=>fs.rmSync(fixture,{recursive:true,force:true}));copyRuntime(root,fixture);
  const worker=path.join(fixture,'sw.js');
  fs.writeFileSync(worker,fs.readFileSync(worker,'utf8').replace("  'js/app/publicShareApp.js'\n",''));
  assert.throws(()=>validator.validateReleaseCoherence(fixture),/Service-worker lazy release graph differs/);
});

test('target-provided hosted-only metadata cannot change the immutable artifact inventory',t=>{
  const fixture=tempDir();t.after(()=>fs.rmSync(fixture,{recursive:true,force:true}));copyRuntime(root,fixture);
  const file=path.join(fixture,'scripts/pages/frontend-files.json'),metadata=JSON.parse(fs.readFileSync(file,'utf8'));
  metadata.hostedOnlyScriptFiles.push('js/unreviewed.js');fs.writeFileSync(file,JSON.stringify(metadata));
  fs.writeFileSync(path.join(fixture,'js/unreviewed.js'),'// unreviewed');
  assert.ok(!validator.validateReleaseCoherence(fixture).files.includes('js/unreviewed.js'));
});

test('hosted-only files remain mandatory regular artifact inputs',t=>{
  const fixture=tempDir();t.after(()=>fs.rmSync(fixture,{recursive:true,force:true}));copyRuntime(root,fixture);
  fs.unlinkSync(path.join(fixture,runtimeRelease.allowlist.hostedOnlyScriptFiles[0]));
  assert.throws(()=>validator.validateReleaseCoherence(fixture),/ENOENT/);
});
