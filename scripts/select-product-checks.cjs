const {execFileSync,spawnSync}=require('node:child_process');
const {existsSync,appendFileSync,lstatSync,readdirSync,readFileSync}=require('node:fs');
const path=require('node:path');

const PRODUCT=['tests/trade-list-comparison.test.cjs','tests/account-sync-product.test.cjs','tests/i18n.test.cjs','tests/public-share-localization.test.cjs','tests/pokemon-go-search-syntax.test.cjs'];
const SYNC=['tests/account-sync-domain.test.cjs','tests/account-sync-eligibility.test.cjs','tests/account-sync-product.test.cjs','tests/account-sync-repository.test.cjs','tests/account-sync-runtime.test.cjs','tests/account-sync-recovery.test.cjs','tests/my-list-sync-safety.test.cjs'];
const PRIVACY=['tests/public-share-publication.test.cjs','tests/provider-privacy.test.cjs','tests/share-visibility-client.test.cjs'];
const RELEASE=['tests/client-asset-versioning.test.cjs','tests/frontend-asset-extraction.test.cjs','tests/service-worker-release.test.cjs','tests/service-worker-atomic-install.test.cjs','tests/service-worker-cache-lifecycle.test.cjs','tests/service-worker-deployment-rollback.test.cjs','tests/service-worker-install-performance.test.cjs'];
const PUBLIC_BACKEND=['functions/test/e1-provider-public-share.test.cjs','functions/test/e1-provider-public-share-gateway.test.cjs'];
// Surviving companions are a routing floor, not proof that deleted assertions
// were redundant. Unmapped test retirement requires an explicit owner decision.
const OWNER_GROUPS=[PRODUCT,SYNC,PRIVACY,RELEASE,PUBLIC_BACKEND,
  ['functions/test/e1-rate-limit.test.cjs','functions/test/e1-reserve-trainer-handle.test.cjs']];
const BACKEND_TEST_SUPPORT={
  'functions/test/helpers.cjs':['approved-viewer','common-callable','favorites','handle','history','safety-contract','tags'],
  'functions/test/helpers/groupEFixture.cjs':['e1-gateway','e1-group-e-admission','e1-group-e-client-foundation','e1-group-e-control-store','e1-production-client-foundation-execution'],
  'functions/test/helpers/authority-build-fixture.cjs':['e1-authority-build-policy','e1-authority-deployment']
};
const LEGACY_RESET=['tests/legacy-identity-fences.test.cjs','tests/legacy-slot-reconciliation.test.cjs','tests/legacy-slot-reconciliation-evidence.test.cjs','tests/legacy-slot-reconciliation-production.test.cjs','tests/legacy-identity-audit.test.cjs','tests/legacy-pin-reset-login.test.cjs','tests/legacy-pin-reset-ops.test.cjs'];
const legacyResetFile=file=>/^functions\/legacy-pin-reset\//.test(file)||[
  'firebase.legacy-identity-fences.json','firebase.legacy-identity-fences.emulator.json',
  'scripts/build-legacy-identity-fences.cjs','scripts/check-legacy-identity-fences.sh',
  'scripts/legacy-pin-reset-ops.cjs',
  'scripts/legacy-slot-reconciliation.cjs','scripts/legacy-identity-audit.cjs',
  'scripts/lib/legacy-slot-reconciliation.cjs','scripts/lib/legacy-slot-reconciliation-transport.cjs',
  'scripts/lib/legacy-slot-reconciliation-evidence.cjs','scripts/lib/legacy-slot-reconciliation-production.cjs',
  'scripts/lib/legacy-slot-reconciliation-boundary.cjs',
  'tests/firebase/database.rules.legacy-identity-fences.json','tests/firebase/legacy-identity-fences.test.cjs',
  'tests/firebase/legacy-identity-guard.test.cjs','tests/helpers/legacy-reconciliation-emulator.cjs','tests/legacy-pin-reset.spec.js',
  'docs/LEGACY-IDENTITY-REPAIR.md',...LEGACY_RESET
].includes(file);
const favoriteResolverFile=file=>/^functions\/favorite-resolver\//.test(file)||/^firebase\.favorite-resolver/.test(file)||file==='tests/firebase/database.rules.favorite-resolver.json'||file==='scripts/build-favorite-resolver-rules.cjs';
// Inventory the same literal CommonJS edges used by the frontend fixtures.
// Inspect regular files in the two suite directories. Never load a test module
// to decide whether to run it. The PIN emulator has its own isolated route.
function frontendConsumers(files){
  const affected=new Set(files.filter(file=>/^tests\/helpers\/[\w-]+\.c?js$/.test(file)&&!legacyResetFile(file)));
  if(!affected.size)return [];
  const {parse}=require('acorn'),parents=new Map();
  for(const folder of ['tests','tests/helpers']){
    const directory=path.resolve(__dirname,'..',folder);
    if(!lstatSync(directory).isDirectory())throw Error('Expected a test directory: '+folder);
    for(const entry of readdirSync(directory,{withFileTypes:true})){
      if(!entry.isFile()||!/\.c?js$/.test(entry.name))continue;
      if(folder==='tests'&&!/\.(?:test\.cjs|spec\.js)$/.test(entry.name))continue;
      const file=folder+'/'+entry.name,source=readFileSync(path.join(directory,entry.name),'utf8');
      if(folder==='tests'&&!source.includes('helpers/'))continue;
      function visit(node){
        if(!node||typeof node!=='object')return;
        if(node.type==='CallExpression'&&node.callee.name==='require'&&node.arguments.length===1){
          const ref=node.arguments[0].value;
          if(typeof ref==='string'&&ref.startsWith('.')){
            const dependency=path.posix.join(folder,ref);
            if(!parents.has(dependency))parents.set(dependency,new Set());
            parents.get(dependency).add(file);
          }
        }
        for(const child of Object.values(node))visit(child);
      }
      visit(parse(source,{ecmaVersion:'latest',sourceType:'commonjs'}));
    }
  }
  // Set iteration visits newly discovered parents once, even through cycles.
  for(const file of affected)for(const parent of parents.get(file)||[])affected.add(parent);
  return [...affected].filter(file=>!file.startsWith('tests/helpers/')&&!files.includes(file));
}
// The performance job plans before installing any dependencies.
function performanceAffected(files){
  return files.some(file=>/^(?:index\.html|css\/|js\/|sw\.js|data\.js|data\/|package(?:-lock)?\.json|playwright\.config\.js|scripts\/performance\/|tests\/.*performance|\.github\/workflows\/frontend-performance\.yml)/.test(file));
}
function select(files,{exists=existsSync,checkDeletedOwners=true}={}){
  const node=new Set(['tests/product-check-selection.test.cjs']),browser=new Set(),commands=[],errors=[];
  const any=pattern=>files.some(file=>pattern.test(file));
  const add=tests=>tests.forEach(file=>node.add(file));
  if(any(/^(?:tests\/fixtures\/events-source\/|scripts\/events\/|data\/event-detail)/)){add(['tests/events-ia.test.cjs','tests/events-request-lifecycle.test.cjs','tests/events-compact.test.cjs']);browser.add('tests/events-current-source.spec.js');}
  if(files.some(favoriteResolverFile))add(['tests/favorite-additions.test.cjs','tests/favorite-recovery-preview.test.cjs','tests/favorite-write-transport.test.cjs']);
  if(any(/^(?:scripts\/ci\/(?:product-browser-(?:shards\.cjs|timings\.json)|product-evidence\.cjs|sanitize-product-evidence\.py)|\.github\/workflows\/product-review\.yml)$/)){
    add(['tests/product-browser-shards.test.cjs','tests/product-ci-evidence.test.cjs','tests/verification-routing-workflow.test.cjs']);
  }
  const legacyReset=files.some(legacyResetFile);
  const resetOnly=legacyReset&&files.every(file=>legacyResetFile(file)||['tests/account-sync-runtime.test.cjs',
    'scripts/select-product-checks.cjs','tests/product-check-selection.test.cjs','.github/workflows/product-review.yml'].includes(file));
  if(legacyReset){
    add(LEGACY_RESET);
    commands.push(['npm',['--prefix','functions/legacy-pin-reset','test']]);
    commands.push(['bash',['scripts/check-legacy-identity-fences.sh']]);
    browser.add('tests/legacy-pin-reset.spec.js');
  }
  const product=any(/^(?:index\.html|css\/|js\/)/);
  if(any(/^(?:scripts\/archive-proof\/|docs\/verification\/archive-proof\/archive-v1\.schema\.json$)/))add(['tests/offline-archive-restore.test.cjs']);
  if(product){add(PRODUCT);browser.add('tests/trusted-readiness.spec.js');browser.add('tests/anonymous-public-share.spec.js');}
  if(any(/^(?:index\.html|sw\.js|js\/app\/application\.js|scripts\/pages\/|tests\/signed-in-boot-dependencies)/)){
    add(['tests/signed-in-boot-dependencies.test.cjs']);
    browser.add('tests/signed-in-boot-dependencies.spec.js');
  }
  if(any(/^js\/(?:data\/accountSync|domain\/accountSync|app\/application\.js)/)){add(SYNC);browser.add('tests/normal-sync-product.spec.js');}
  if(any(/^(?:js\/domain\/(?:pokemonKeys|publicPokemonDex)\.js|scripts\/generate-public-sprite-dex\.cjs)$/))add(['tests/pokemon-catalog.test.cjs','tests/sprite-resolution.test.cjs']);
  if(any(/^js\/(?:app\/|domain\/publicShare|services\/providerPublic|data\/(?:publicShare|trainerShare))/)){add(PRIVACY);browser.add('tests/anonymous-public-share.spec.js');}
  if(any(/^(?:sw\.js|index\.html|js\/domain\/clientRelease|release\/|scripts\/pages\/)/)||files.some(file=>RELEASE.includes(file))){
    add(RELEASE);add(['tests/verification-routing-workflow.test.cjs']);
  }
  if(any(/^(?:scripts\/select-product-checks\.cjs|tests\/verification-routing-workflow\.test\.cjs|\.github\/workflows\/(?:product-review|deploy-pages|pages-release-control)\.yml|package\.json)$/)){
    add(RELEASE);add(['tests/verification-routing-workflow.test.cjs','tests/pages-deployment-control.test.cjs']);
  }
  const publicContract=file=>['functions/e1-authority-service/providerPublicProjection.js','functions/e1-gateway/gatewayCore.js',...PUBLIC_BACKEND,'js/domain/providerPublicProjection.js','tests/firebase/database.rules.provider-public-projection.json'].includes(file);
  if(files.some(publicContract)){
    add(['tests/provider-public-projection.test.cjs','tests/provider-public-application-integration.test.cjs']);
    commands.push([process.execPath,['--test',...PUBLIC_BACKEND]]);
  }
  if(files.some(file=>!publicContract(file)&&!legacyResetFile(file)&&!favoriteResolverFile(file)&&/^(?:functions\/|js\/(?:services\/(?:googleAuth|provider)|domain\/provider))/.test(file))){
    add(['tests/provider-linking-foundation.test.cjs','tests/provider-account-foundation.test.cjs','tests/provider-privacy.test.cjs']);
    // An unfamiliar backend change does not silently receive UI-only coverage.
    commands.push(['npm',['--prefix','functions','run','check:contract']]);
  }
  if(any(/firestore.*rules/))commands.push(['npm',['run','check:e1-firestore-authority']]);
  if(files.includes('tests/firebase/database.rules.provider-public-projection.json'))commands.push(['bash',['scripts/check-provider-public-projection-rules.sh']]);
  if(files.some(file=>!publicContract(file)&&!legacyResetFile(file)&&!favoriteResolverFile(file)&&/database.*rules|SECURITY-RULES|build-sec02-production-rules/.test(file)))commands.push(['npm',['run','check:sec02-production-rules']]);
  if(files.some(file=>/^(?:tests\/firebase\/(?:database\.rules\.background-current\.json|firebase\.background-current\.json|narrow-read-rules\.test\.cjs|narrow-read-surface-map\.json)|scripts\/check-narrow-read-(?:contract\.js|rules\.sh))$/.test(file)))commands.push(['npm',['run','check:narrow-read-rules']]);
  if(any(/^(?:\.github\/workflows\/frontend-performance\.yml|scripts\/select-product-checks\.cjs)$/))add(['tests/performance-observability.test.cjs']);
  for(const file of [...files,...frontendConsumers(files)]){
    if(resetOnly&&file==='tests/account-sync-runtime.test.cjs')continue;
    if(BACKEND_TEST_SUPPORT[file])add(BACKEND_TEST_SUPPORT[file].map(name=>`functions/test/${name}.test.cjs`));
    else if(/^functions\/test\/.+\.(?:c?js|mjs|json)$/.test(file)&&!file.endsWith('.test.cjs'))errors.push(`Backend test support needs declared consumers: ${file}`);
    if(!exists(file)&&/\.(?:test\.cjs|spec\.js)$/.test(file)){
      const owners=[...OWNER_GROUPS.filter(group=>group.includes(file)).flat(),...(legacyResetFile(file)?LEGACY_RESET:[])].filter(owner=>owner!==file&&exists(owner));
      if(owners.length)add(owners);
      else errors.push(`Deleted test has no surviving declared owner: ${file}. Declare replacement coverage before qualification.`);
    }
    if(/^tests\/[\w/-]+\.test\.cjs$/.test(file)&&exists(file)&&!file.includes('operator')&&!file.startsWith('tests/firebase/'))node.add(file);
    if(/^functions\/test\/.+\.test\.cjs$/.test(file)&&exists(file)&&!commands.some(([command,args])=>command===process.execPath&&args[0]==='--test'&&args.includes(file)))node.add(file);
    if(/^tests\/[\w/-]+\.spec\.js$/.test(file)&&exists(file)&&!/(performance|provider)/i.test(file))browser.add(file);
  }
  // Keep deleted paths for ownership matching, but never pass them to runners.
  // Missing unchanged checks are configuration failures, not optional coverage.
  const runnable=file=>{
    if(exists(file))return true;
    if(!files.includes(file))errors.push(`Required check is missing: ${file}`);
    return false;
  };
  for(const file of node)if(!runnable(file))node.delete(file);
  for(const file of browser)if(!runnable(file))browser.delete(file);
  const safeCommands=commands.flatMap(([command,args])=>{
    if(command!==process.execPath||args[0]!=='--test')return[[command,args]];
    const tests=args.slice(1).filter(runnable);
    if(!tests.length){errors.push('No surviving tests for an owning backend command');return[];}
    return[[command,['--test',...tests]]];
  });
  if(checkDeletedOwners)for(const file of files){
    if(exists(file)||/\.(?:test\.cjs|spec\.js)$/.test(file)||/^(?:docs\/|.*\.(?:md|txt)$)/.test(file))continue;
    const owner=select([file],{exists,checkDeletedOwners:false});
    if(owner.node.length<=1&&!owner.browser.length&&!owner.commands.length){
      errors.push(`Deleted path has no declared surviving owner: ${file}. Add a routing rule before qualification.`);
    }
  }
  return{node:[...node].sort(),browser:[...browser].sort(),commands:safeCommands,errors,legacyReset,functions:[...node].some(file=>file.startsWith('functions/test/')||['tests/e1-client-foundation-canary.test.cjs','tests/provider-account-foundation.test.cjs'].includes(file))||safeCommands.some(([command,args])=>args.some(arg=>arg==='functions'||arg.startsWith('functions/')&&!arg.startsWith('functions/legacy-pin-reset'))),rules:legacyReset||commands.some(([command,args])=>args.some(arg=>/rules|firestore-authority/.test(arg))),sensitive:any(/accountSync|functions\/|rules|provider/i),
    performance:performanceAffected(files),
    syntax:files.filter(file=>/\.(?:c?js|mjs)$/.test(file)&&exists(file))};
}
function changedFiles(base,{cwd=process.cwd()}={}){
  // NUL delimiters preserve whitespace/newlines; no rename folding retains both
  // the old owner and new path. No status filter: deletions and type changes count.
  return execFileSync('git',['diff','--name-only','--no-renames','-z',base,'HEAD'],{cwd,encoding:'utf8'}).split('\0').filter(Boolean);
}
// Browser discovery uses --list. The desktop matrix still installs and runs
// the engines. Skip the contracts install only on a complete frontend diff
// with the reviewed Node owners and unchanged test and dependency inputs.
function needsContractBrowsers(plan,files,fullComparison=false){
  if(plan.node.some(file=>['tests/account-sync-indexeddb.test.cjs','tests/traffic-browser.test.cjs'].includes(file)))return true;
  if(!plan.browser.length)return false;
  if(!fullComparison||!files.length||plan.errors.length||plan.commands.length||plan.functions||plan.rules||plan.legacyReset)return true;
  if(!files.every(file=>/^js\/(?:app|data|domain|i18n|ui)\/[\w/-]+\.js$/.test(file)&&existsSync(file)&&lstatSync(file).isFile()))return true;
  const nodeOwners=new Set([...PRODUCT,...SYNC,...PRIVACY,'tests/product-check-selection.test.cjs','tests/signed-in-boot-dependencies.test.cjs']);
  const discovery=new Set(['tests/anonymous-public-share.spec.js','tests/trusted-readiness.spec.js',
    'tests/normal-sync-product.spec.js','tests/signed-in-boot-dependencies.spec.js']);
  return !plan.node.every(file=>nodeOwners.has(file))||!plan.browser.every(file=>discovery.has(file));
}
function browserArgs(files){return ['node_modules/@playwright/test/cli.js','test',...files,'--project=desktop','--workers=1'];}

function run(command,args){
  const result=spawnSync(command,args,{stdio:'inherit'});if(result.error)throw result.error;
  if(result.status!==0)process.exit(result.status||1);
}
function qualifiedReviewBase({base,previous,passed=false,isAncestor}){
  return /^[a-f0-9]{40}$/.test(previous||'')&&passed&&isAncestor(base,previous)&&isAncestor(previous,'HEAD')?previous:base;
}
function reviewBase(base){
  const previous=process.env.PRODUCT_PREVIOUS_SHA,repo=process.env.GITHUB_REPOSITORY;
  if(!/^[a-f0-9]{40}$/.test(previous||'')||!repo||!process.env.GH_TOKEN)return base;
  try{
    // Only inherit a successful exact-head run of this workflow, never a failed
    // predecessor or rewritten history. Ready-for-review still checks the full PR.
    const result=JSON.parse(execFileSync('gh',['api',`repos/${repo}/actions/workflows/product-review.yml/runs?head_sha=${previous}&status=success&per_page=1`],{encoding:'utf8',timeout:15000}));
    const passed=result.workflow_runs?.some(run=>run.head_sha===previous&&run.conclusion==='success');
    return qualifiedReviewBase({base,previous,passed,isAncestor:(a,b)=>spawnSync('git',['merge-base','--is-ancestor',a,b]).status===0});
  }catch{return base;}
}
if(require.main===module){
  const requestedBase=process.env.PRODUCT_BASE_SHA;
  if(!/^[a-f0-9]{40}$/.test(requestedBase||''))throw new Error('PRODUCT_BASE_SHA must be an exact base commit');
  const base=reviewBase(requestedBase);console.log(`Qualified comparison base: ${base}`);
  const files=changedFiles(base);
  if(process.argv.includes('--performance')){
    const value=performanceAffected(files);
    if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,`performance=${value}\n`);
    console.log('Performance checks:',value);
    process.exit(0);
  }
  const plan=select(files);console.log(JSON.stringify(plan,null,2));
  if(plan.errors.length)throw new Error(plan.errors.join('\n'));
  if(process.argv.includes('--plan')){
    if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,`qualified_base=${base}\nbrowser=${plan.browser.length>0}\nbrowser_dependencies=${needsContractBrowsers(plan,files,base===requestedBase)}\nperformance=${plan.performance}\nfunctions=${plan.functions}\nrules=${plan.rules}\nlegacyReset=${plan.legacyReset}\n`);
  }else if(process.argv.includes('--browser')){
    if(plan.browser.length)run(process.execPath,browserArgs(plan.browser));
  }else{
    run('git',['diff','--check',base,'HEAD']);
    for(const file of plan.syntax)run(process.execPath,['--check',file]);
    run(process.execPath,['--test',...plan.node]);
    for(const [command,args]of plan.commands)run(command,args);
  }
}
module.exports={select,needsContractBrowsers,qualifiedReviewBase,changedFiles,browserArgs,reviewBase};
