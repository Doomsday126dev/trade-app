#!/usr/bin/env node
'use strict';

// Discovery is read-only with respect to all reviewed files and release assets.
const path=require('node:path');
const {createHash}=require('node:crypto');
const {inputs,audit}=require('./backgrounds/coverage.cjs');
const {observe,compare}=require('./backgrounds/discovery.cjs');
const {reviewedFiles}=require('./assets/reviewed-files.cjs');
const root=path.resolve(__dirname,'..');
const day=86400000;
const json=data=>JSON.stringify(data,null,2)+'\n';
const safe=text=>String(text).replace(/[\r\n]/g,' ').replace(/[\\`*_<>[\]|&]/g,c=>'&#'+c.charCodeAt(0)+';').slice(0,280);

async function check({offline=false,input=inputs(),now=new Date(),fetchImpl=fetch,wait}={}){
 const local=audit(input);
 const baseline={...input,registry:local.observed};
 const seen=offline?{receipts:[],issues:[],news:[]}:await observe(baseline,{fetchImpl,now,wait});
 const changes=compare(baseline,seen);
 const checkedAt=now.toISOString();
 const ages={news:input.pins.observedAt,'file and event index':input.pins.observedAt,
  'reviewed roster':input.discovery.observedAt,'latest supplement':input.events.reviewedAt};
 const stale=Object.entries(ages).filter(([name,date])=>{
  const age=(now-Date.parse(date))/day;
  return !Number.isFinite(age)||age<0||age>(name==='news'?7:30);
 }).map(([name])=>name);
 const status=seen.issues.length?'source-failure':offline?'offline-integrity-only':
  changes.length||stale.length?'review-required':'no-new-findings';
 const report={schemaVersion:1,checkedAt,status,coverageComplete:false,baseline:ages,stale,
  counts:{...local.totals,changes:changes.length,duplicateRows:seen.metadata?.duplicates||0},
  sources:seen.receipts,issues:seen.issues,changes,evidence:local.evidence,
  heldVariants:local.gaps,unmappedArchive:local.archiveUnmapped,history:local.history,
  currentReview:input.discovery,reviewedRosters:local.reviewed.backgrounds.filter(r=>r.runtimeId),
  reviewSources:input.events.sources};
 const candidate=!offline&&!seen.issues.length?
  {checkedAt,reviewRequired:true,coverageComplete:false,metadata:seen.metadata.candidate,art:seen.miner,index:seen.index,events:seen.events,news:seen.news}:null;
 if(candidate)report.candidateSha256=createHash('sha256').update(json(candidate)).digest('hex');
 return {report,candidate};
}

function summary(report){
 const c=report.counts;
 const lines=['## Background review','', '**'+report.status+'** · '+report.checkedAt,''];
 if(c){
  lines.push(c.normal+' normal and '+c.shiny+' Shiny approvals across '+c.exactForms+' exact forms and '+c.art+' artwork files.',
   c.groupsWithOfficialLink+' of '+c.supplementalGroups+' supplemental groups cite an official link. '+c.remainingVariantClaims+' historical variant claims still lack an approved mapping.',
   c.newChoices+' choices were added. They include '+c.newArtwork+' new artwork '+(c.newArtwork===1?'file':'files')+'. '+
   c.historicalClaims.added+' match historical claims. Other source items overlap and are counted separately.',
   'Source decisions cover '+c.currentReview.added+' groups with additions, '+c.currentReview.corrected+' corrections, '+
   c.currentReview['already-present']+' already present, '+c.currentReview['no-qualification']+' without a qualification and '+c.currentReview.held+' held.',
   c.withdrawn+' withdrawn Shiny mappings remain withheld. The verified subset is incomplete.','');
 }
 for(const issue of report.issues)lines.push('- **'+safe(issue.source)+'** — '+safe(issue.error));
 if(report.stale?.length)lines.push('- Review older evidence for '+report.stale.map(safe).join(', ')+'. Dates appear in the JSON report.');
 if(report.status==='offline-integrity-only')lines.push('Offline integrity check only. No public source was requested.');
 else if(!report.candidateSha256)lines.push('Incomplete check. Ignore older observation files and preserve the last reviewed catalog.');
 if(report.changes?.length){
  lines.push('','### Source changes to review','');
  const labels={'roster-added':'New roster rows','roster-changed':'Changed Pokémon or dates','roster-removed':'Rows no longer present',
   'art-added':'New mined files','art-removed':'Removed mined files','art-changed':'Changed artwork',
   'event-changed':'Event, form, Shiny or artwork changes','index-absent':'Index links no longer present','index-unmapped':'Unmapped index links',
   'possible-rename':'Possible ID changes','announcement':'New announcements'};
  for(const kind of new Set(report.changes.map(c=>c.kind))){
   const rows=report.changes.filter(r=>r.kind===kind);
   lines.push('- **'+labels[kind]+'** ('+rows.length+') '+rows.slice(0,4).map(r=>safe(r.title||r.key)).join(' · ')+(rows.length>4?' …':''));
  }
 }
 if(report.heldVariants?.length){
  const reasons=new Map();
  for(const {detail} of report.heldVariants)reasons.set(detail,(reasons.get(detail)||0)+1);
  lines.push('','### Historical choices awaiting evidence','');
  for(const [detail,count] of reasons)lines.push('- **'+count+'** · '+safe(detail));
 }
 if(c?.currentReview.held){
  lines.push('','### Existing holds','');
  for(const d of report.currentReview.decisions.filter(r=>r.status==='held'))lines.push('- '+safe(d.key)+' — '+safe(d.detail));
 }
 lines.push('','Require exact form, event, variant and artwork evidence. Source changes never change a trainer’s list or publish a new choice.',
  'See background-freshness.json for evidence, dates, excluded variants and source receipts.');
 return lines.join('\n')+'\n';
}

async function main(mode){
 if(!['--offline','--check-upstream','--refresh-catalog'].includes(mode)||process.argv.length!==3)
  throw Error('Use --offline or --check-upstream. All live results are candidates only. Accepted inputs require separate review.');
 let result;
 try{result=await check({offline:mode==='--offline'});}
 catch(error){
  result={report:{schemaVersion:1,checkedAt:new Date().toISOString(),status:'integrity-failure',
   issues:[{source:'reviewed files',error:error.message}],coverageComplete:false}};
 }
 const {report,candidate}=result,markdown=summary(report);
 const files=[['background-freshness.json',json(report)],['background-freshness.md',markdown]];
 if(candidate)files.push(['background-observation.json',json(candidate)]);
 reviewedFiles(root,files);
 console.log(markdown);
 if(report.issues.length)process.exitCode=1;
 else if(report.status==='review-required')process.exitCode=2;
}
if(require.main===module)main(process.argv[2]).catch(error=>{console.error(error.message);process.exitCode=1;});
module.exports={check,summary};
