'use strict';

const assert=require('node:assert/strict');
const {normalizeRows,validateCatalog}=require('./background-catalog-lib.cjs');
const {fingerprint}=require('./event-index.cjs');

// Compare like with like. The source-facing view retains the reported date
// and roster, including known errors. The reviewed view applies publisher
// corrections while retaining every previous ID. Neither creates a request.
function catalogues(archive,review){
 const rows=new Map(archive.backgrounds.map(r=>[r.id,{
  type:r.type,sourceTitle:r.displayName,assetKey:r.source.assetKey,pokemon:r.pokemon,availability:r.availability
 }]));
 const decisions=new Map();
 const old=structuredClone(archive);
 for(const {key,observed,preserveId,...decision} of review.decisions){
  if(!observed)continue;
  const id=preserveId||key;
  assert(!decisions.has(id),'Duplicate reviewed roster '+id);
  if(preserveId){
   const prior=old.backgrounds.find(r=>r.id===id);
   assert(prior&&!rows.has(key)&&decision.kind==='possible-rename');
   prior.source.assetKey=observed.assetKey;
  }
  const type=id.split('-')[0];
  rows.set(id,{type,sourceTitle:observed.title,assetKey:observed.assetKey,pokemon:observed.pokemon,availability:observed.availability});
  decisions.set(id,decision);
 }
 const asOf=review.observedAt.slice(0,10);
 const observed=normalizeRows([...rows.values()],{existingCatalog:old,asOf});
 const reviewedRows=[...rows].map(([id,row])=>{
  const choice=decisions.get(id);
  if(!choice)return row;
  const {exclude=[],include=[],availability}=choice;
  assert(exclude.every(p=>row.pokemon.includes(p)),id);
  return {...row,availability:availability||row.availability,pokemon:[...row.pokemon.filter(p=>!exclude.includes(p)),...include]};
 });
 const reviewed=normalizeRows(reviewedRows,{existingCatalog:old,asOf});
 const aliases=new Map(archive.backgrounds.map(r=>[r.id,r.aliases]));
 for(const row of reviewed.backgrounds){
  const decision=decisions.get(row.id);
  row.aliases=[...new Set([...row.aliases,...(aliases.get(row.id)||[])])];
  if(decision?.runtimeId){
   row.runtimeId=decision.runtimeId;
   row.status='released';
  }
 }
 for(const result of [observed,reviewed]){
  assert.equal(result.backgrounds.length,rows.size);
  assert(result.backgrounds.every(r=>rows.has(r.id)),'Provider change must retain local background ID');
  const validation=validateCatalog(result);
  assert(validation.ok,validation.errors.join(', '));
 }
 return {observed,reviewed};
}

function pinsFrom(candidate){
 assert(candidate.reviewRequired&&candidate.coverageComplete===false);
 const {checkedAt,events,art,news}=candidate;
 assert(art.rows.length===new Set(art.rows.map(r=>r.name)).size);
 assert.deepEqual(events.entries.map(r=>r.id),candidate.index);
 return {observedAt:checkedAt,index:fingerprint(events),art:{commit:art.commit,files:Object.fromEntries(art.rows.map(r=>[r.name,r.sha]))},news};
}

function validateDecisions(input){
 const {pins,discovery,registry,runtime}=input;
 assert.equal(discovery.schemaVersion,1);
 assert.equal(pins.observedAt,discovery.observedAt);
 assert.equal(new Date(pins.observedAt).toISOString(),pins.observedAt);
 assert.equal(discovery.sources.length,6);
 for(const receipt of [...discovery.sources,...Object.values(discovery.corroboration)]){
  assert(/^[a-f0-9]{64}$/.test(receipt.sha256)&&new URL(receipt.url).protocol==='https:');
 }
 const runtimeIds=new Set(runtime.records.map(r=>r.id)),keys=new Set(),counts={};
 for(const row of discovery.decisions){
  assert(['held','added','already-present','corrected','no-qualification'].includes(row.status));
  assert(row.detail.trim()&&!keys.has(row.key));
  keys.add(row.key);
  if(row.runtimeId)assert(runtimeIds.has(row.runtimeId),'Missing reviewed background '+row.runtimeId);
  else assert(['held','no-qualification'].includes(row.status));
  for(const ref of row.citations||[])assert(Object.hasOwn(discovery.corroboration,ref));
  counts[row.status]=(counts[row.status]||0)+1;
 }
 assert(/^[a-f0-9]{40}$/.test(pins.art.commit)&&Object.keys(pins.art.files).length>=input.snapshot.files.length*.95);
 assert(Object.values(pins.art.files).every(hash=>/^[a-f0-9]{40}$/.test(hash)));
 assert(pins.news.length===2&&pins.news.every(n=>input.news.news.some(t=>t.url===n.url)&&n.links.length>=10));
 const rows=Object.entries(pins.index.rows);
 assert(rows.length>=100&&pins.index.events>0&&pins.index.claims>=pins.index.events);
 assert(rows.every(([id,hash])=>/^[a-z0-9-]+$/.test(id)&&/^[0-9a-f]{64}$/.test(hash)));
 return {counts,...catalogues(registry,discovery)};
}
module.exports={catalogues,pinsFrom,validateDecisions};
