'use strict';
// The upload action reports missing files only when none of its paths match.
// Check individual outputs too, retaining useful reports from surviving sources.
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const reports=process.argv.slice(2);
const live=process.env.GITHUB_EVENT_NAME!=='pull_request';
const sprite=['costume-freshness.md','costume-maintenance.md','release-discovery.md'];
const background=['background-freshness.md'];
if(![sprite,background].some(list=>list.length===reports.length&&list.every((file,i)=>file===reports[i])))
 throw Error('Unexpected catalog summary inputs');

const issues=[],sections=[];
function read(file,validate){
 try{
  const bytes=fs.readFileSync(file);
  if(validate){
   const value=JSON.parse(bytes.toString('utf8'));
   if(!value||!validate(value,bytes))throw Error();
   return value;
  }
  const text=bytes.toString('utf8').trim();
  if(!text)throw Error();
  sections.push(text);
 }catch{
  // Keep diagnostic output independent of any untrusted source text.
  issues.push(file);
 }
}
for(const file of reports)read(file);
const status=r=>typeof r.status==='string'&&r.status.length>0;
if(reports[0]===sprite[0]){
 read('costume-freshness.json',status);
 read('costume-maintenance.json',r=>Array.isArray(r.candidate));
 const discovery=read('release-discovery.json',r=>status(r)&&Array.isArray(r.findings));
 read('catalogue-reconciliation.json',r=>status(r)&&Array.isArray(r.queue)&&(!discovery||discovery.status===r.status));
}else{
 const report=read('background-freshness.json',status);
 if(live)read('background-observation.json',(r,bytes)=>
  Boolean(r.checkedAt)&&r.checkedAt===report?.checkedAt&&report.candidateSha256===createHash('sha256').update(bytes).digest('hex'));
}
if(issues.length){
 const message='Missing, empty or inconsistent catalog evidence in '+issues.join(', ')+'.';
 console.error('::error title=Incomplete catalog report::'+message);
 sections.unshift('**'+message+'** Keep the last reviewed files and retry the failed checks.');
 process.exitCode=1;
}
console.log(sections.join('\n\n'));
