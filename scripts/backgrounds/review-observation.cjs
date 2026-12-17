'use strict';

// Manual handoff from a read-only observation to reviewed source pins.
// This command cannot write a runtime catalogue, an artwork or a user list.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {sha256}=require('./background-catalog-lib.cjs');
const {inputs,audit}=require('./coverage.cjs');
const {compare}=require('./discovery.cjs');
const {pinsFrom}=require('./accepted-observation.cjs');
const {verifyObservation}=require('./reviewed-additions.cjs');
const {reviewedFiles}=require('../assets/reviewed-files.cjs');
const root=path.resolve(__dirname,'../..');

function verifyCandidate(report,bytes,input){
 assert(['no-new-findings','review-required'].includes(report.status)&&report.issues.length===0,'Incomplete observation');
 assert.equal(sha256(bytes),report.candidateSha256,'Report and candidate do not match');
 const candidate=JSON.parse(bytes);
 assert.equal(candidate.checkedAt,report.checkedAt,'Mismatched observation time');
 assert.equal(candidate.checkedAt,input.discovery.observedAt,'Review the current observation before changing pins');
 assert.deepEqual(report.sources.map(({url,sha256})=>({url,sha256})),input.discovery.sources,'Source receipts are not reviewed');
 const decisions=new Set(input.discovery.decisions.map(d=>d.key));
 for(const change of report.changes)assert(decisions.has(change.key),'Unreviewed source change '+change.key);
 const pins=pinsFrom(candidate);
 const proposed={...input,pins};
 const {observed}=audit(proposed);
 const {metadata,events,art:miner,news}=candidate;
 // A provider may have fixed its spelling in the same observation that
 // revealed the rename. Compare on the reviewed local ID in that case.
 const renamed=new Map(input.discovery.decisions.filter(d=>d.preserveId).map(d=>[d.key,d.preserveId]));
 for(const row of metadata.backgrounds)row.id=renamed.get(row.id)||row.id;
 assert.deepEqual(compare({...proposed,registry:observed},{metadata:{candidate:metadata},events,miner,news}),[],
  'Provider roster differs from reviewed source rows');
 verifyObservation(input.events,events);
 return pins;
}

if(require.main===module){
 const [dir,flag,...extra]=process.argv.slice(2);
 if(!dir||extra.length||(flag&&flag!=='--write'))throw Error('Provide a local report directory and optional --write');
 const read=name=>fs.readFileSync(path.join(dir,'background-'+name+'.json'));
 const pins=verifyCandidate(JSON.parse(read('freshness')),read('observation'),inputs());
 const changed=reviewedFiles(root,[['data/background-observation-pins.json',JSON.stringify(pins,null,2)+'\n']],{check:!flag});
 console.log(changed.length?'Wrote reviewed observation pins.':'Observation pins are current.');
}
module.exports={verifyCandidate};
