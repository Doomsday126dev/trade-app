'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),YAML=require('yaml');
const root=path.join(__dirname,'..');
const workflow=YAML.parse(fs.readFileSync(path.join(root,'.github/workflows/sprite-catalog-freshness.yml'),'utf8'));

test('scheduled source checks stay read-only, independently report failures and keep PRs offline',()=>{
 assert.deepEqual(workflow.permissions,{contents:'read'});
 assert.ok(workflow.on.schedule.some(s=>s.cron==='17 9 * * *'));
 assert.ok(Object.hasOwn(workflow.on,'workflow_dispatch'));
 const checked=new Set();
 for(const name of ['reviewed-sprite-catalog','reviewed-background-catalog']){
  const job=workflow.jobs[name],steps=job.steps;
  assert.equal(job.needs,undefined);
  assert.equal(job.permissions,undefined);
  assert.ok(steps.some(s=>s.run==='npm ci --ignore-scripts'));
  assert.equal(steps.find(s=>s.uses?.startsWith('actions/checkout@')).with['persist-credentials'],false);
  const artifact=steps.find(s=>s.uses?.startsWith('actions/upload-artifact@'));
  assert.equal(artifact.if,'always()');
  assert.equal(artifact.with['if-no-files-found'],'error');
  const summary=steps.find(s=>s.run?.includes('GITHUB_STEP_SUMMARY'));
  assert.equal(summary.if,'always()');
  for(const step of steps){
   assert.equal(step['continue-on-error'],undefined);
   if(step.uses)assert.match(step.uses,/^actions\/(checkout|setup-node|upload-artifact)@[a-f0-9]{40}$/);
   if(!step.run)continue;
   assert.doesNotMatch(step.run,/(?:^|\s)(?:git push|gh pr|--write|--capture|--accept-upstream-snapshot)\b/);
   for(const file of step.run.match(/(?:scripts|tests)\/[\w./-]+\.cjs/g)||[]){
    assert.ok(fs.existsSync(path.join(root,file)),file);
    if(!file.startsWith('tests/'))continue;
    assert.ok(!checked.has(file),'Duplicate test invocation '+file);
    checked.add(file);
   }
  }
  const commands=name==='reviewed-sprite-catalog'?['check-release-discovery','check-costume-sprite-freshness']:['update-background-catalog'];
  for(const command of commands){
   const runs=steps.filter(s=>s.run?.startsWith('node scripts/'+command+'.cjs'));
   assert.equal(runs.length,2);
   const offline=runs.find(s=>s.if?.includes("== 'pull_request'"));
   const live=runs.find(s=>s.if?.includes("!= 'pull_request'"));
   assert.match(offline.run,/--offline/);
   assert.doesNotMatch(live.run,/--offline|--report-only/);
   if(command==='update-background-catalog')assert.match(live.run,/--check-upstream/);
  }
  const reports=name==='reviewed-sprite-catalog'?['costume-freshness','costume-maintenance','release-discovery']:['background-freshness'];
  for(const report of reports){
   for(const ext of ['json','md'])assert.ok(artifact.with.path.includes(report+'.'+ext));
   assert.ok(summary.run.includes(report+'.md'));
  }
 }
 const deployed=workflow.jobs['reviewed-sprite-catalog'].steps.find(s=>s.run?.includes('check-deployed-costume-catalog'));
 assert.match(deployed.run,/github\.event_name == 'pull_request' && '--candidate-only'/);
 for(const required of ['background-discovery','asset-source','asset-generation','costume-sprite-freshness','catalogue-reconciliation','release-discovery','deployed-costume-catalog'])
  assert.ok(checked.has('tests/'+required+'.test.cjs'),required);
});

const {spawnSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const os=require('node:os');
function runSummary(t,job,files,event='pull_request'){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'apri-summary-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 for(const [name,bytes]of Object.entries(files))fs.writeFileSync(path.join(tmp,name),bytes);
 const step=workflow.jobs['reviewed-'+job+'-catalog'].steps.find(s=>s.run?.includes('GITHUB_STEP_SUMMARY'));
 const [runtime,script,...args]=step.run.trim().split(/\s+/);
 assert.equal(runtime,'node');
 assert.equal(script,'scripts/assets/catalog-summary.cjs');
 assert.deepEqual(args.splice(-2),['>>','"$GITHUB_STEP_SUMMARY"']);
 return spawnSync(process.execPath,[path.join(root,script),...args],
  {encoding:'utf8',cwd:tmp,env:{GITHUB_EVENT_NAME:event}});
}

test('sprite summary retains independent reports and fails on partial, empty or malformed evidence',t=>{
 const files={
  'costume-freshness.md':'Costume gallery ready','costume-freshness.json':'{"status":"no-new-findings"}',
  'costume-maintenance.md':'Seven holds','costume-maintenance.json':'{"candidate":[]}',
  'release-discovery.md':'Check announcements','release-discovery.json':'{"status":"review-required","findings":[]}',
  'catalogue-reconciliation.json':'{"status":"review-required","queue":[]}'
 };
 const complete=runSummary(t,'sprite',files);
 assert.equal(complete.status,0,complete.stderr);
 for(const text of ['Costume gallery ready','Seven holds','Check announcements'])assert.ok(complete.stdout.includes(text));
 const broken={...files,'release-discovery.md':'  \n','costume-maintenance.json':'{','catalogue-reconciliation.json':'{}'};
 delete broken['costume-maintenance.md'];
 for(const event of ['pull_request','schedule']){
  const result=runSummary(t,'sprite',broken,event);
  assert.equal(result.status,1);
  assert.ok(result.stdout.includes('Costume gallery ready'));
  for(const file of ['release-discovery.md','costume-maintenance.md','costume-maintenance.json','catalogue-reconciliation.json']){
   assert.ok(result.stdout.includes(file),file);
   assert.ok(result.stderr.includes(file),file);
  }
  assert.match(result.stderr,/::error/);
 }
});
test('live background evidence includes the matching capture, while offline validation needs no capture',t=>{
 const body='{"checkedAt":"2026-12-12T10:15:00Z"}';
 const files={'background-freshness.md':'Keep previous files',
  'background-freshness.json':JSON.stringify({status:'no-new-findings',checkedAt:JSON.parse(body).checkedAt,candidateSha256:createHash('sha256').update(body).digest('hex')})};
 const pr={...files,'background-freshness.json':'{"status":"offline-integrity-only"}'};
 assert.equal(runSummary(t,'background',pr).status,0);
 assert.equal(runSummary(t,'background',{...files,'background-observation.json':body},'schedule').status,0);
 for(const partial of [files,pr,{...files,'background-observation.json':'{}'},{...files,'background-observation.json':body+' '} ]){
  const result=runSummary(t,'background',partial,'workflow_dispatch');
  assert.equal(result.status,1);
  assert.match(result.stderr,/background-observation\.json/);
  assert.match(result.stdout,/Keep previous files/);
 }
 const missing=runSummary(t,'background',{},'schedule');
 assert.equal(missing.status,1);
 assert.match(missing.stdout,/background-freshness\.md/);
});
