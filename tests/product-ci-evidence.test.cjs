const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync,spawnSync}=require('node:child_process');
const YAML=require('yaml');
const root=path.join(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');

test('product evidence keeps job permissions, whole selector, failure status and always-upload boundaries',()=>{
  const workflow=YAML.parse(read('.github/workflows/product-review.yml'));
  assert.deepEqual(workflow.permissions,{contents:'read',actions:'read'});
  assert.deepEqual(Object.keys(workflow.jobs),['contracts','browser','public-share']);
  assert.deepEqual(workflow.on.pull_request.types,['opened','synchronize','reopened','ready_for_review']);
  const steps=workflow.jobs.contracts.steps;
  for(const job of Object.values(workflow.jobs))assert.equal(job['timeout-minutes'],15);
  assert.equal(workflow.jobs.browser.steps.find(step=>step.name==='Exact single-worker browser shard').env.PRODUCT_BROWSER_WORKERS,'1');
  assert.equal(workflow.jobs.browser.strategy['fail-fast'],false);assert.deepEqual(workflow.jobs.browser.strategy.matrix.shard,[1,2,3,4]);
  assert.deepEqual(workflow.jobs['public-share'].needs,['contracts','browser']);assert.equal(workflow.jobs['public-share'].if,'always()');
  assert.match(workflow.jobs['public-share'].steps.at(-1).run,/product-browser-shards.cjs verify/);
  assert.ok(!steps.some(step=>step['continue-on-error']));
  const scrub=steps.find(step=>step.id==='evidence');assert.equal(scrub.if,'always()');
  const upload=steps.find(step=>step.name==='Retain product qualification evidence');
  assert.match(upload.uses,/@[a-f0-9]{40}$/);assert.equal(upload.if,"always() && steps.evidence.outcome == 'success'");
  assert.equal(upload.with.path,'product-ci-artifacts/\ntest-results/\n');
  assert.equal(upload.with['if-no-files-found'],'error');assert.equal(upload.with['retention-days'],30);
  assert.equal(upload.with.name,'product-contracts-${{ github.run_id }}-${{ github.run_attempt }}-contracts');
  assert.ok(!upload.with.overwrite&&!upload.with['include-hidden-files']);
});

test('stage wrapper preserves a failing process exit and does not retry it',()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'product-evidence-'));
  try{
    execFileSync('git',['init'],{cwd:temp,stdio:'ignore'});
    execFileSync('git',['-c','user.name=Fixture','-c','user.email=fixture@example.test','-c','commit.gpgsign=false','commit','--allow-empty','-m','fixture'],{cwd:temp,stdio:'ignore'});
    const code=`const {run}=require(${JSON.stringify(path.join(root,'scripts/ci/product-evidence.cjs'))});run('browser',{cwd:${JSON.stringify(temp)},env:{PATH:process.env.PATH},command:process.execPath,args:['-e',"console.log('one execution');process.exit(7)"]}).then(code=>process.exitCode=code);`;
    const result=spawnSync(process.execPath,['-e',code],{encoding:'utf8'});
    assert.equal(result.status,7,result.stderr);assert.equal(result.stdout.trim(),'one execution');
    const status=JSON.parse(fs.readFileSync(path.join(temp,'product-ci-artifacts/browser-status.json')));
    assert.equal(status.code,7);assert.equal(status.signal,null);assert.ok(status.finished);
    const signal=spawnSync(process.execPath,['-e',code.replace("console.log('one execution');process.exit(7)","process.kill(process.pid,'SIGTERM')")],{encoding:'utf8'});
    assert.equal(signal.status,143,signal.stderr);
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
});

test('sanitizer redacts log/report and trace text, preserves binary evidence and reports absent traces',()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'product-sanitize-'));
  try{
    const dir=path.join(temp,'product-ci-artifacts');fs.mkdirSync(dir);
    fs.writeFileSync(path.join(dir,'node.log'),'fixture-secret-value Bearer fakeToken\n');
    execFileSync('python3',[path.join(root,'scripts/ci/sanitize-product-evidence.py')],{cwd:temp,env:{...process.env,GH_TOKEN:'fixture-secret-value'}});
    assert.equal(fs.readFileSync(path.join(dir,'node.log'),'utf8'),'[REDACTED] Bearer [REDACTED]\n');
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'evidence-inventory.json'))).traceCount,0);
    const py="import zipfile, pathlib; p=pathlib.Path('test-results/case'); p.mkdir(parents=True); z=zipfile.ZipFile(p/'trace.zip','w'); z.writestr('test.trace','fixture-secret-value'); z.writestr('resources/image.png',bytes([255,0,254])); z.close()";
    execFileSync('python3',['-c',py],{cwd:temp});
    execFileSync('python3',[path.join(root,'scripts/ci/sanitize-product-evidence.py')],{cwd:temp,env:{...process.env,GH_TOKEN:'fixture-secret-value'}});
    const verify="import zipfile; z=zipfile.ZipFile('test-results/case/trace.zip'); assert z.read('test.trace')==b'[REDACTED]'; assert z.read('resources/image.png')==bytes([255,0,254])";
    execFileSync('python3',['-c',verify],{cwd:temp});
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'evidence-inventory.json'))).traceCount,1);
    fs.symlinkSync(root,path.join(dir,'unsafe-link'));
    assert.notEqual(spawnSync('python3',[path.join(root,'scripts/ci/sanitize-product-evidence.py')],{cwd:temp}).status,0);
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
});

test('evidence reporter is opt-in and does not change test retry, trace or viewport contracts',()=>{
  const config=require('../playwright.config.js');
  assert.equal(config.retries??0,0);assert.equal(config.fullyParallel,false);
  assert.equal(config.use.trace,'retain-on-failure');assert.equal(config.use.screenshot,'only-on-failure');
  assert.deepEqual(config.projects.map(project=>project.name),['desktop','mobile']);
  assert.deepEqual(config.projects[0].use.viewport,{width:1440,height:900});
  assert.equal(config.projects[0].use.channel,'chromium');
  assert.equal(config.projects[1].use.channel,undefined,'mobile contract is unchanged');
  const child=spawnSync(process.execPath,['-e',"console.log(JSON.stringify(require('./playwright.config.js').reporter))"],{cwd:root,env:{...process.env,PRODUCT_CI_EVIDENCE:'1'},encoding:'utf8'});
  assert.equal(child.status,0,child.stderr);
  assert.deepEqual(JSON.parse(child.stdout),[['list'],['json',{outputFile:'product-ci-artifacts/browser-results.json'}]]);
});

test('only selection receives the explicit read token and both test plans share its exact comparison base',t=>{
  const workflow=YAML.parse(read('.github/workflows/product-review.yml'));
  const job=workflow.jobs.contracts;
  assert.equal(job.env?.GH_TOKEN,undefined);
  assert.deepEqual(job.steps.filter(s=>s.env?.GH_TOKEN).map(s=>s.id),['selection']);
  const step=job.steps.find(s=>s.id==='selection');
  assert.equal(step.env.GH_TOKEN,'${{ github.token }}');
  for(const run of ['node scripts/ci/product-evidence.cjs node','node scripts/ci/product-browser-shards.cjs plan']){
    assert.deepEqual(job.steps.find(s=>s.run===run).env,{PRODUCT_BASE_SHA:'${{ steps.selection.outputs.qualified_base }}'});
  }
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'product-base-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const output=path.join(dir,'out');
  const head=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  const plan=execFileSync(process.execPath,['scripts/select-product-checks.cjs','--plan'],{
    cwd:root,env:{...process.env,PRODUCT_BASE_SHA:head,PRODUCT_PREVIOUS_SHA:'',GH_TOKEN:'',GITHUB_OUTPUT:output},encoding:'utf8'
  });
  assert.ok(plan.includes('Qualified comparison base: '+head));
  assert.ok(fs.readFileSync(output,'utf8').split('\n').includes('qualified_base='+head));
});

test('review workflows pin checkout actions and leave no stored git credential',()=>{
  const directory=path.join(root,'.github/workflows');
  let count=0;
  for(const file of fs.readdirSync(directory).filter(f=>/\.ya?ml$/.test(f))){
    const workflow=YAML.parse(read('.github/workflows/'+file));
    for(const job of Object.values(workflow.jobs)){
      for(const step of job.steps||[]){
        if(!step.uses?.startsWith('actions/checkout@'))continue;
        assert.match(step.uses,/^actions\/checkout@[a-f0-9]{40}$/,file);
        assert.equal(step.with?.['persist-credentials'],false,file);
        count++;
      }
    }
  }
  assert.ok(count>0);
});

test('browser batches are derived only from discovery and have distinct artifacts',()=>{
 const {jobs}=YAML.parse(read('.github/workflows/product-review.yml'));
 const {contracts,browser}=jobs;
 assert.equal(contracts.steps.find(s=>s.id==='inventory').run,'node scripts/ci/product-browser-shards.cjs plan');
 assert.equal(contracts.outputs.batches,'${{ steps.inventory.outputs.batches }}');
 assert.equal(browser.strategy.matrix.batch,'${{ fromJSON(needs.contracts.outputs.batches) }}');
 assert.equal(browser.strategy['max-parallel'],4);
 assert.equal(browser.steps.find(s=>s.name==='Exact single-worker browser shard').env.PRODUCT_BROWSER_BATCH,'${{ matrix.batch }}');
 assert.equal(browser.steps.at(-1).with.name,'product-contracts-${{ github.run_id }}-${{ github.run_attempt }}-browser-${{ matrix.shard }}-${{ matrix.batch }}');
 assert.equal(jobs['public-share'].steps.at(-2).with.pattern,'product-contracts-${{ github.run_id }}-${{ github.run_attempt }}-browser-*');
 for(const path of ['scripts/ci/product-browser-shards.cjs','scripts/ci/product-browser-timings.json','scripts/ci/product-evidence.cjs','scripts/ci/sanitize-product-evidence.py','.github/workflows/product-review.yml']){
  const selected=require('../scripts/select-product-checks.cjs').select([path]);
  assert.deepEqual(selected.errors,[]);
  assert.ok(selected.node.includes('tests/product-browser-shards.test.cjs'));
  assert.ok(selected.node.includes('tests/product-ci-evidence.test.cjs'));
 }
});

test('desktop discovery lists every spec without browser binaries or Node emulator suites',t=>{
  const {reportCases}=require('../scripts/ci/product-browser-shards.cjs');
  const empty=fs.mkdtempSync(path.join(os.tmpdir(),'discovery-only-'));
  t.after(()=>fs.rmSync(empty,{recursive:true,force:true}));
  const env={...process.env,PLAYWRIGHT_BROWSERS_PATH:empty};
  for(const key of ['FIRESTORE_EMULATOR_HOST','FIREBASE_AUTH_EMULATOR_HOST','PLAYWRIGHT_JSON_OUTPUT_FILE','PLAYWRIGHT_JSON_OUTPUT_NAME']) delete env[key];
  const listing=execFileSync(process.execPath,[require.resolve('@playwright/test/cli'),'test','--list','--project=desktop','--reporter=json'],{
    cwd:root,encoding:'utf8',timeout:60000,maxBuffer:16*1024*1024,env
  });
  const rows=reportCases(JSON.parse(listing),root);
  const entries=fs.readdirSync(path.join(root,'tests'),{recursive:true});
  const files=entries.filter(name=>name.endsWith('.spec.js')).map(name=>'tests/'+name.split(path.sep).join('/'));
  assert.ok(rows.length>0);
  assert.deepEqual([...new Set(rows.map(row=>row.file))].sort(),files.sort());
  for(const name of entries.filter(name=>name.endsWith('.test.cjs'))){
    assert.doesNotMatch(read(path.join('tests',name)),/\brequire\(\s*['"]@playwright\/test['"]\s*\)/,name+' needs Playwright discovery');
  }
});

test('Playwright static previews only bind to loopback, even when loaded by another config',()=>{
  // Some older configs build an artifact when loaded. Check their literal
  // server commands without invoking build scripts or starting a listener.
  const files=fs.readdirSync(root).filter(f=>/^playwright(?:\..+)?\.config\.[cm]?js$/.test(f));
  assert.ok(files.includes('playwright.config.js'));
  for(const f of files){
    for(const [command] of read(f).matchAll(/\bpython3? +\-m +http\.server\b[^'"\x60\n]*/g)){
      assert.match(command,/ --bind 127\.0\.0\.1(?: |$)/,f);
    }
  }
  const env={...process.env};
  delete env.PLAYWRIGHT_BASE_URL;
  for(const file of ['playwright.config.js','playwright.safe-transfer.config.cjs']){
    const config=JSON.parse(execFileSync(process.execPath,['-e',
      'console.log(JSON.stringify(require("./"+process.argv[1]).webServer))',file],{cwd:root,env,encoding:'utf8'}));
    assert.equal(config.cwd,root);
    assert.match(config.command,/ --bind 127\.0\.0\.1(?: |$)/);
    assert.equal(new URL(config.url).hostname,'localhost');
  }
  delete env.INCIDENT_SOURCE_ROOT;
  const incident=JSON.parse(execFileSync(process.execPath,['-e',
    'console.log(JSON.stringify(require("./playwright.incident.config.cjs")))'],{cwd:root,env,encoding:'utf8'}));
  assert.equal(incident.webServer.url,incident.use.baseURL);
  assert.equal(new URL(incident.webServer.url).port,'4187');
  assert.equal(incident.webServer.cwd,root);
  assert.deepEqual(incident.projects.map(p=>p.name),['desktop','mobile','webkit']);
});
