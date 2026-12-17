'use strict';

const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {intrinsicBinding,readCatalogue}=require('../../js/domain/backgroundPersistence.js');
const {loadIdentities}=require('../reconcile-catalogue.cjs');
const {reconcile}=require('./decisions.cjs');
const {validateDecisions}=require('./accepted-observation.cjs');
const {outputs}=require('./december-2026-supplement.cjs');
const {validateCatalog,sha256,mappingReviewCandidates}=require('./background-catalog-lib.cjs');

const root=path.resolve(__dirname,'../..');
const readLocal=file=>fs.readFileSync(path.join(root,file));
const pair=(id,catalogId,shiny)=>JSON.stringify([id,catalogId,shiny]);

function inputs(read=readLocal){
 const json=name=>JSON.parse(read('data/'+name+'.json'));
 const registry=json('backgrounds'),snapshot=json('background-upstream-snapshot');
 const runtime=json('background-runtime-catalog'),art=json('background-art-manifest');
 const holds=json('background-review-holds'),review=json('background-december-2026-qualifications');
 const news=json('release-discovery-snapshot');
 const files=JSON.parse(read('scripts/pages/frontend-files.json')).featureOverrides['js/domain/backgroundPersistence.js'].assetFiles;
 const pins=json('background-observation-pins'),discovery=json('background-discovery-review');
 const events=json('background-event-qualifications');
 return {registry,snapshot,runtime,art,holds,review,news,files,pins,discovery,events};
}

function audit(input,read=readLocal){
 const {registry,snapshot,runtime,art,holds,review,files}=input;
 const archive=validateCatalog(registry);
 if(!archive.ok)throw Error(archive.errors.join(', '));
 if(snapshot.schemaVersion!==1||!/^[a-f0-9]{40}$/.test(snapshot.sourceCommit)||
    snapshot.files.length<100||snapshot.files.length!==new Set(snapshot.files).size||
    snapshot.files.some((f,i)=>i>0&&f<snapshot.files[i-1]))throw Error('Unusable background source snapshot');
 for(const [file,bytes] of outputs(read)){
  if(!read(file).equals(Buffer.from(bytes)))throw Error('Stale reviewed background output '+file);
 }
 // Resolve against the actual selectable registry, including the same three
 // intrinsic form bindings used by the editor. The runtime cannot vouch for itself.
 const ids=new Set(loadIdentities().all.map(e=>e.catalogId));
 const resolveEntry=catalogId=>ids.has(intrinsicBinding(catalogId)?.baseCatalogId||catalogId)?{catalogId}:null;
 const {records}=readCatalogue(runtime,{resolveEntry});
 if(runtime.releaseScope!=='verified-subset'||runtime.coverageComplete!==false||art.coverageComplete!==false||
    art.recordCount!==records.length||art.assetCount!==art.assets.length)throw Error('Invalid reviewed subset or manifest count');
 const shipped=new Set(files),used=new Set(records.map(r=>r.url)),pins=new Map();
 for(const name of ['background-art-manifest','background-review-holds','background-runtime-catalog']){
  if(!shipped.has('data/'+name+'.json'))throw Error('Missing release input: '+name);
 }
 if(used.size!==art.assets.length||files.filter(f=>f.startsWith('assets/backgrounds/')).length!==used.size)
  throw Error('Background art registration mismatch');
 for(const item of art.assets){
  if(!used.has(item.url)||!shipped.has(item.url)||pins.has(item.url))throw Error('Unpackaged, orphan or duplicate background asset');
  const bytes=read(item.url);
  if(bytes.length!==item.bytes||sha256(bytes)!==item.sha256)throw Error('Background digest mismatch '+item.url);
  if(item.sourceBlob&&createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')!==item.sourceBlob)
   throw Error('Background source blob mismatch '+item.url);
  pins.set(item.url,item.sha256);
 }
 const approved=new Set();
 for(const record of records){
  if(!record.evidenceTier||pins.get(record.url)!==record.sha256)throw Error('Unverified request '+record.id);
  approved.add(pair(record.id,record.catalogId,record.shiny));
 }
 if(holds.withdrawnShiny.some(k=>approved.has(pair(...k))))throw Error('Withdrawn Shiny request returned');
 const {counts,observed,reviewed}=validateDecisions(input);
 const history=reconcile(holds,input.events,records);
 const gaps=history.decisions.filter(r=>r.status==='needs-evidence');
 const evidence=[];
 for(const group of review.groups){
  const official=group.sources.filter(s=>/^https:\/\/(?:pokemongo\.com|pokemongolive\.com)\//.test(s));
  if(!group.entries.every(e=>approved.has(pair(group.id,e.catalogId,e.shiny))))throw Error('Missing reviewed request '+group.id);
  evidence.push({background:group.id,official,corroboration:group.sources.filter(s=>!official.includes(s)),
   mappings:group.entries.map(({event,catalogId,shiny})=>({event,catalogId,shiny}))});
 }
 for(const group of [...input.events.groups,...input.events.publisherGroups]){
  const sources=group.sources.map(k=>input.events.sources[k].url);
  if(Number.isInteger(group.event))sources.unshift(input.events.index.url+'/'+group.id);
  const official=sources.filter(s=>s.startsWith('https://pokemongo.com/')||s.startsWith('https://shop.pokemon.co.jp/'));
  const mappings=group.entries.flatMap(entry=>{
   const catalogId=entry.catalogId||input.events.forms[entry.slug];
   return [false,true].filter(shiny=>entry.variant==='both'||entry.variant===(shiny?'shiny':'normal')).map(shiny=>{
    if(!approved.has(pair(group.id,catalogId,shiny)))throw Error('Missing reviewed choice '+group.id);
    return {event:group.event,catalogId,shiny};
   });
  });
  evidence.push({background:group.id,official,corroboration:sources.filter(s=>!official.includes(s)),mappings});
 }
 const normal=records.filter(r=>!r.shiny).length;
 return {
  totals:{records:records.length,normal,shiny:records.length-normal,art:pins.size,
   exactForms:new Set(records.map(r=>r.catalogId)).size,withdrawn:holds.withdrawnShiny.length,
   historicalHolds:holds.holds.length,remainingVariantClaims:gaps.length,reviewedSourceRows:reviewed.backgrounds.length,
   currentReview:counts,historicalClaims:history.counts,newChoices:art.eventReview.recordCount,newArtwork:art.eventReview.assetCount,
   supplementalGroups:evidence.length,groupsWithOfficialLink:evidence.filter(r=>r.official.length).length,
   archiveRows:archive.total,archiveUnmapped:mappingReviewCandidates(registry).length},
  observed,reviewed,history,gaps,evidence,archiveUnmapped:mappingReviewCandidates(registry)
 };
}
module.exports={inputs,audit};
