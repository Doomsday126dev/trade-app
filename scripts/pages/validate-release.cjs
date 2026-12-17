#!/usr/bin/env node
'use strict';

const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');

const SHA_RE=/^[0-9a-f]{40}$/;
const RELEASE_RE=/^\d{4}-\d{2}-\d{2}\.\d+$/;
const CONTROL_SELECTOR_PREFIX='release-pages-control-';
const FORBIDDEN_PREFIXES=['functions/','tests/','docs/','.github/','.local/','logs/','screenshots/','node_modules/','test-results/','playwright-report/'];
const CONTROL_ROOT=path.resolve(__dirname,'../..');

function fail(message){throw new Error(message);}
function readText(root,file){return fs.readFileSync(path.join(root,file),'utf8');}
function unique(values){return[...new Set(values)];}
function normalizeSha(value,label='SHA'){
  if(!SHA_RE.test(value||''))fail(`${label} must be exactly 40 lowercase hexadecimal characters`);
  return value;
}
function normalizeReleaseId(value){
  if(!RELEASE_RE.test(value||''))fail('release_id must use YYYY-MM-DD.N format');
  return value;
}
function runtimeReleaseTag(releaseId){return`release-${normalizeReleaseId(releaseId)}`;}
function controlSelectorTag(dispatcherSha){return`${CONTROL_SELECTOR_PREFIX}${normalizeSha(dispatcherSha,'dispatcher_sha')}`;}
// These immutable releases all used the same pre-December-catalog inventory.
// Select only a trusted control snapshot, never a path or manifest from the target.
const PRE_CATALOG_SOURCES=Object.freeze({
  '2026-11-29.184':'df81c5be29930bf2c278d4a2e7ee3cca0630abfb',
  '2026-11-29.185':'ced6be69ea5adc969a67eddba9181e4a7a67a732',
  '2026-12-12.186':'94f90d5767d543288ebc3c5ce36be8731d768267',
  '2026-12-12.187':'81f9be5ce3018540f77bc6e9c921ebf2853a7cef',
  '2026-12-12.188':'8dd1f10e78dbda81ff8bb55b64e4af2a3791d2d1'
});
// Reproduce the byte-identical .189–.194 control inventory from its pinned
// predecessor and the five December assets. The preview can still carry
// the .194 stamp, so distinguish it by the archived sprite module digest.
const DECEMBER_SOURCES=Object.freeze({
  '2026-12-17.194':'283c0b8e139bacab36c8b69e9d27859a6bac96d1',
  '2026-12-13.189':'e1581707df94989db895d1f333fde545c4f51e77',
  '2026-12-14.190':'99b0db3387b8eb8aab7c8b743d20aa45b4c3940f',
  '2026-12-14.191':'3d7668a87de252afe2709d9ff563dc636c42e47a',
  '2026-12-14.192':'a0555616417f92dc80fe41046b24d7d7b4a2d58b',
  '2026-12-14.193':'4e8c96ae407d3ac68da8756a18d5ce6c5eb2d1ce',
  '2026-12-14.194':'67974fd07787b14c75223e3a5fb77fabdcd5cbba',
});
const digest=bytes=>require('node:crypto').createHash('sha256').update(bytes).digest('hex');
function decemberInventory(manifest){
  const assets=manifest.featureOverrides['js/domain/backgroundPersistence.js'].assetFiles;
  const existing=assets.filter(file=>file.startsWith('assets/backgrounds/'));
  const merged=existing.concat([
    'assets/backgrounds/172d404cda717b837f95816669b6fb87469e1b3dd6d3c150611ec1d1eb81ec60.jpg',
    'assets/backgrounds/70670bfab68cbec8441bedf0ff42f355acb6b93f3e5fef42fe95d2d7af575948.png',
    'assets/backgrounds/79f97c5d41fc21dbdae32bb7ccf8713d78f76db12fbbf0e9689f3bbd93f9d3ff.png',
    'assets/backgrounds/bde99d506ba0ac3a186aaec4553eeae13ab987b8d740c868e3fa0d8b5c1c69b2.jpg',
    'assets/backgrounds/ddc6a566afb651601860ec58847bfbf718607a351f9116ed79d0dbf147df12d2.jpg',
  ]).sort();
  assets.splice(assets.length-existing.length,existing.length,...merged);
  if(digest(JSON.stringify(manifest,null,2)+'\n')!=='d92d27d518ced50e9ce341c86b81c22a5e87fb0192ad4e33cb6e85305e4797e9')
    fail('December frontend inventory differs from the reviewed control snapshot');
}
function loadFrontendManifest(root,{manifestRoot=CONTROL_ROOT,runtimeSourceSha}={}){
  const html=readText(root,'index.html'),release=releaseFromIndex(html);
  const decemberSource=DECEMBER_SOURCES[release];
  const expected=PRE_CATALOG_SOURCES[release]||decemberSource;
  if(runtimeSourceSha!==undefined && expected!==runtimeSourceSha &&
     (Object.values(PRE_CATALOG_SOURCES).includes(runtimeSourceSha)||Object.values(DECEMBER_SOURCES).includes(runtimeSourceSha)))
    fail('Historical frontend inventory requires the exact reviewed runtime SHA and release');
  const december=decemberSource&&digest(readText(root,'js/domain/costumeSpriteCatalog.js'))==='b900f827892419eb0abf93b1ea105c87d2ef6fceea828cdb9f870d6da162cbf9';
  const historical=december?decemberSource:PRE_CATALOG_SOURCES[release];
  if(runtimeSourceSha!==undefined){
    normalizeSha(runtimeSourceSha,'runtime_source_sha');
    if((historical||expected===runtimeSourceSha)&&historical!==runtimeSourceSha)
      fail('Historical frontend inventory requires the exact reviewed runtime SHA and release');
  }
  const filename=historical?'frontend-files.184-188.json':'frontend-files.json';
  const bytes=fs.readFileSync(path.join(manifestRoot,'scripts/pages',filename));
  if(historical&&digest(bytes)!=='5c31a453028218f57fc0303180bc1336ee78c507dd29ea295d1007af649d0326')
    fail('Historical frontend inventory differs from the reviewed control snapshot');
  let manifest=JSON.parse(bytes.toString('utf8'));
  if(december)decemberInventory(manifest);
  const scripts=htmlScripts(html).map(src=>new URL(src,'https://example.test/').pathname.replace(/^\//,''));
  const selected=Object.entries(manifest.featureOverrides||{}).filter(([script])=>scripts.includes(script));
  if(selected.length>1)fail('Ambiguous scoped frontend manifest');
  const override=selected[0]?.[1];
  if(override){for(const key of Object.keys(override))if(!['entryFiles','styleFiles','scriptFiles','lazyScriptFiles','hostedOnlyScriptFiles','developmentOnlyScriptFiles','assetFiles'].includes(key))fail('Unsupported scoped manifest override');manifest={...manifest,...override};}

  if(manifest.schemaVersion!==1)fail('Unsupported frontend-files manifest schema');
  // Hosted tooling/disabled candidates stay available without becoming HTML
  // dependencies or service-worker install requirements. Only the immutable
  // control manifest may declare these paths, never target-supplied metadata.
  manifest.hostedOnlyScriptFiles??=[];
  const groups=['entryFiles','styleFiles','scriptFiles','lazyScriptFiles','hostedOnlyScriptFiles','assetFiles'];
  for(const group of groups)if(!Array.isArray(manifest[group]))fail(`Missing ${group}`);
  if(!Array.isArray(manifest.developmentOnlyScriptFiles))fail('Missing developmentOnlyScriptFiles');
  if(unique(manifest.developmentOnlyScriptFiles).length!==manifest.developmentOnlyScriptFiles.length)fail('developmentOnlyScriptFiles contains duplicate paths');
  for(const filePath of manifest.developmentOnlyScriptFiles)if(!manifest.scriptFiles.includes(filePath))fail(`Development-only script is not in scriptFiles: ${filePath}`);
  const files=groups.flatMap(group=>manifest[group]);
  if(unique(files).length!==files.length)fail('frontend-files manifest contains duplicate paths');
  for(const filePath of files){
    if(!filePath||path.posix.normalize(filePath)!==filePath||path.isAbsolute(filePath)||filePath.startsWith('../'))fail(`Unsafe frontend path: ${filePath}`);
    if(FORBIDDEN_PREFIXES.some(prefix=>filePath===prefix.slice(0,-1)||filePath.startsWith(prefix)))fail(`Forbidden frontend path: ${filePath}`);
    const absolute=path.join(root,filePath);
    const stat=fs.lstatSync(absolute);
    if(!stat.isFile()||stat.isSymbolicLink())fail(`Frontend path must be a regular non-symlink file: ${filePath}`);
    const relative=path.relative(fs.realpathSync(root),fs.realpathSync(absolute));
    if(relative.startsWith('..')||path.isAbsolute(relative))fail(`Frontend path escapes the approved source root: ${filePath}`);
  }
  return{...manifest,files};
}
function htmlScripts(html){
  return[...html.matchAll(/<script\s+[^>]*src="([^"]+)"/g)]
    .map(match=>match[1]).filter(src=>!/^https?:\/\//i.test(src));
}
function htmlStyles(html){
  return[...html.matchAll(/<link\s+[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g)]
    .map(match=>match[1]).filter(href=>!/^https?:\/\//i.test(href));
}
function requireTrustedOrder(actual,expected,label){
  const length=Math.max(actual.length,expected.length);
  for(let index=0;index<length;index++){
    if(actual[index]===expected[index])continue;
    const runtime=actual[index]===undefined?'<missing>':actual[index];
    const trusted=expected[index]===undefined?'<missing>':expected[index];
    fail(`${label} differs from trusted-control frontend manifest at index ${index}: runtime=${runtime}, trusted=${trusted}; reviewed inventory changes require a new immutable control revision and dispatcher selector`);
  }
}
function referencedLocalAssets(root,allowlist){
  const references=[];
  const add=(value,source)=>{
    if(!value||/^(?:data:|https?:|#|blob:|\/\/)/i.test(value))return;
    const url=new URL(value,`https://example.test/trade-app/${source}`);
    if(!url.pathname.startsWith('/trade-app/'))fail(`Referenced asset escapes app scope: ${value} in ${source}`);
    references.push({path:decodeURIComponent(url.pathname.slice('/trade-app/'.length)),source});
  };
  const html=readText(root,'index.html');
  for(const match of html.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["']/gi))add(match[1],'index.html');
  for(const source of allowlist.styleFiles)for(const match of readText(root,source).matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi))add(match[1],source);
  return references;
}
function validateReferencedAssets(root,allowlist){
  for(const reference of referencedLocalAssets(root,allowlist))if(!allowlist.files.includes(reference.path))fail(`Referenced frontend asset omitted from trusted inventory: ${reference.path} in ${reference.source}`);
}
function manifestAssets(webManifest){
  const values=[];
  for(const icon of webManifest.icons||[])if(icon.src)values.push(icon.src);
  for(const shortcut of webManifest.shortcuts||[])for(const icon of shortcut.icons||[])if(icon.src)values.push(icon.src);
  return unique(values.map(value=>value.replace(/^\.\//,'')));
}
function workerArray(worker,name){
  const body=worker.match(new RegExp(`const ${name}=\\[([\\s\\S]*?)\\n\\];`))?.[1];
  if(!body)fail(`Unable to parse ${name} from service worker`);
  return[...body.matchAll(/'([^']+)'/g)].map(match=>match[1]);
}
function releaseFromIndex(html){
  const value=html.match(/window\.__POGO_RELEASE_ID='([^']+)'/)?.[1];
  return normalizeReleaseId(value);
}
function releaseFromClient(source){
  const value=source.match(/const RELEASE_ID='([^']+)'/)?.[1];
  return normalizeReleaseId(value);
}
function releaseFromWorker(source){
  const value=source.match(/const RELEASE='([^']+)'/)?.[1];
  return normalizeReleaseId(value);
}
function validateReleaseCoherence(root,{expectedReleaseId,runtimeSourceSha}={}){
  const allowlist=loadFrontendManifest(root,{runtimeSourceSha});
  const html=readText(root,'index.html');
  const worker=readText(root,'sw.js');
  const client=readText(root,'js/domain/clientRelease.js');
  const webManifest=JSON.parse(readText(root,'manifest.json'));
  const releases={index:releaseFromIndex(html),client:releaseFromClient(client),worker:releaseFromWorker(worker)};
  if(unique(Object.values(releases)).length!==1)fail(`Mixed release identifiers: ${JSON.stringify(releases)}`);
  if(expectedReleaseId&&releases.index!==normalizeReleaseId(expectedReleaseId))fail(`Release mismatch: expected ${expectedReleaseId}, found ${releases.index}`);

  const scripts=htmlScripts(html);
  const scriptPaths=scripts.map(src=>{
    const url=new URL(src,'https://example.test/trade-app/');
    if(url.searchParams.get('v')!==releases.index)fail(`First-party script has a mixed or missing release: ${src}`);
    return url.pathname.replace(/^\/trade-app\//,'');
  });
  requireTrustedOrder(scriptPaths,allowlist.scriptFiles,'HTML first-party script order');
  const styles=htmlStyles(html);
  const stylePaths=styles.map(href=>{
    const url=new URL(href,'https://example.test/trade-app/');
    if(url.searchParams.get('v')!==releases.index)fail(`First-party stylesheet has a mixed or missing release: ${href}`);
    return url.pathname.replace(/^\/trade-app\//,'');
  });
  requireTrustedOrder(stylePaths,allowlist.styleFiles,'HTML first-party stylesheet order');
  const precache=workerArray(worker,'RELEASE_ASSETS');
  const developmentOnly=new Set(allowlist.developmentOnlyScriptFiles);
  const requiredScripts=allowlist.scriptFiles.filter(file=>!developmentOnly.has(file));
  requireTrustedOrder(precache,[...allowlist.styleFiles,...requiredScripts],'Service-worker release graph');
  const lazyPrecache=workerArray(worker,'LAZY_RELEASE_ASSETS');
  requireTrustedOrder(lazyPrecache,allowlist.lazyScriptFiles,'Service-worker lazy release graph');
  validateReferencedAssets(root,allowlist);
  const declaredAssets=manifestAssets(webManifest);
  for(const asset of declaredAssets)if(!allowlist.assetFiles.includes(asset))fail(`Web manifest asset is not allowlisted: ${asset}`);
  for(const required of ['index.html','manifest.json','sw.js','js/domain/clientRelease.js'])if(!allowlist.files.includes(required))fail(`Required runtime file omitted: ${required}`);
  return{releaseId:releases.index,scriptCount:scriptPaths.length,files:allowlist.files,allowlist};
}
function expectedConfirmation({mode,runtimeReleaseTag:tag,runtimeSourceSha,expectedLiveSha,controlSelectorTag:selector}){
  if(mode==='release')return`DEPLOY ${tag} ${runtimeSourceSha} VIA ${selector}`;
  if(mode==='rollback')return`ROLLBACK ${tag} ${runtimeSourceSha} FROM ${expectedLiveSha} VIA ${selector}`;
  fail('mode must be release or rollback');
}
function validateDispatchContext(input){
  const runtimeReleaseId=normalizeReleaseId(input.runtimeReleaseId);
  const runtimeSourceSha=normalizeSha(input.runtimeSourceSha,'runtime_source_sha');
  const expectedLiveSha=normalizeSha(input.expectedLiveSha,'expected_live_sha');
  const githubSha=normalizeSha(input.githubSha,'github.sha');
  const checkedOutSha=normalizeSha(input.checkedOutSha,'checked-out SHA');
  const dispatcherSha=normalizeSha(input.dispatcherSha,'dispatcher_sha');
  const controlWorkflowSha=normalizeSha(input.controlWorkflowSha,'control workflow SHA');
  const jobWorkflowSha=normalizeSha(input.jobWorkflowSha,'job.workflow_sha');
  const expectedRuntimeTag=runtimeReleaseTag(runtimeReleaseId);
  const expectedSelector=controlSelectorTag(dispatcherSha);
  if(input.refType!=='tag')fail('Production deployment requires a tag ref');
  if(input.runtimeReleaseTag!==expectedRuntimeTag)fail('Runtime tag does not match runtime_release_id');
  if(input.controlSelectorTag!==expectedSelector||input.refName!==expectedSelector)fail('Control selector must contain the full dispatcher SHA');
  if(dispatcherSha!==githubSha)fail('dispatcher_sha must equal github.sha');
  if(runtimeSourceSha!==checkedOutSha)fail('runtime_source_sha must equal checked-out SHA');
  if(controlWorkflowSha!==jobWorkflowSha)fail('Dispatcher control SHA does not match executing reusable workflow SHA');
  const expected=expectedConfirmation({mode:input.mode,runtimeReleaseTag:expectedRuntimeTag,runtimeSourceSha,expectedLiveSha,controlSelectorTag:expectedSelector});
  if(input.confirmation!==expected)fail(`Confirmation must exactly equal: ${expected}`);
  return{runtimeReleaseId,runtimeReleaseTag:expectedRuntimeTag,runtimeSourceSha,expectedLiveSha,controlSelectorTag:expectedSelector,dispatcherSha,mode:input.mode,controlWorkflowSha};
}
function git(root,args){
  const result=spawnSync('git',args,{cwd:root,encoding:'utf8'});
  if(result.status!==0)fail(`Git validation failed: git ${args.join(' ')}`);
  return result.stdout.trim();
}
function validateGitHistory(root,runtimeSourceSha,runtimeTag){
  normalizeSha(runtimeSourceSha,'runtime_source_sha');
  if(runtimeTag!==runtimeReleaseTag(runtimeTag?.slice('release-'.length)))fail('Invalid runtime release tag');
  git(root,['cat-file','-e',`${runtimeSourceSha}^{commit}`]);
  git(root,['show-ref','--verify','refs/remotes/origin/main']);
  git(root,['merge-base','--is-ancestor',runtimeSourceSha,'refs/remotes/origin/main']);
  if(git(root,['rev-parse','HEAD'])!==runtimeSourceSha)fail('Checked-out HEAD differs from runtime source SHA');
  if(git(root,['rev-parse',`${runtimeTag}^{commit}`])!==runtimeSourceSha)fail('Runtime release tag does not resolve to runtime source SHA');
  return true;
}
function envInput(){
  return{
    runtimeSourceSha:process.env.RUNTIME_SOURCE_SHA,runtimeReleaseId:process.env.RUNTIME_RELEASE_ID,
    runtimeReleaseTag:process.env.RUNTIME_RELEASE_TAG,expectedLiveSha:process.env.EXPECTED_LIVE_SHA,
    githubSha:process.env.GITHUB_SHA,checkedOutSha:process.env.CHECKED_OUT_SHA,
    refType:process.env.GITHUB_REF_TYPE,refName:process.env.GITHUB_REF_NAME,
    controlSelectorTag:process.env.CONTROL_SELECTOR_TAG,dispatcherSha:process.env.DISPATCHER_SHA,
    mode:process.env.DEPLOY_MODE,
    confirmation:process.env.DEPLOY_CONFIRMATION,
    controlWorkflowSha:process.env.CONTROL_WORKFLOW_SHA,jobWorkflowSha:process.env.JOB_WORKFLOW_SHA
  };
}
function main(){
  const root=path.resolve(process.env.SOURCE_DIR||process.cwd());
  if(process.argv.includes('--local')){
    const result=validateReleaseCoherence(root);
    process.stdout.write(`${JSON.stringify(result)}\n`);
    return;
  }
  const context=validateDispatchContext(envInput());
  const release=validateReleaseCoherence(root,{expectedReleaseId:context.runtimeReleaseId,runtimeSourceSha:context.runtimeSourceSha});
  if(process.env.VALIDATE_GIT_HISTORY==='true')validateGitHistory(root,context.runtimeSourceSha,context.runtimeReleaseTag);
  process.stdout.write(`${JSON.stringify({...context,scriptCount:release.scriptCount,fileCount:release.files.length})}\n`);
}
if(require.main===module){try{main();}catch(error){console.error(error.message);process.exitCode=1;}}

module.exports={SHA_RE,RELEASE_RE,CONTROL_SELECTOR_PREFIX,FORBIDDEN_PREFIXES,CONTROL_ROOT,normalizeSha,normalizeReleaseId,runtimeReleaseTag,controlSelectorTag,loadFrontendManifest,referencedLocalAssets,validateReferencedAssets,validateReleaseCoherence,validateDispatchContext,validateGitHistory,expectedConfirmation};
