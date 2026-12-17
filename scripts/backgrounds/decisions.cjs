'use strict';

const assert=require('node:assert/strict');
const {sha256}=require('./background-catalog-lib.cjs');
const key=(id,catalogId,shiny)=>JSON.stringify([id,catalogId,shiny]);

// Reconstruct the exact open claims *before* this review. They describe an
// old snapshot, including null IDs, alternate artwork groups and exclusions.
// Never use this list as an input for automatic qualification.
function historicalClaims(holds,prefix){
 const prior=new Set(prefix.map(r=>key(r.id,r.catalogId,r.shiny)));
 const claims=[];
 for(const row of holds.holds)for(const variant of ['normal','shiny']){
  if(row[variant]==='qualified_local'||prior.has(key(row.backgroundId,row.catalogId,variant==='shiny')))continue;
  claims.push({id:row.backgroundId,catalogId:row.catalogId,source:row.sourceVariant,variant,reason:row[variant]});
 }
 assert.equal(sha256(JSON.stringify(claims)),'f5b525c9a81d46e0d220ffadd5ed566fb13335a5075867572853410efe41ee0b',
  'Historical background claims changed. Preserve the original baseline.');
 return claims;
}

// Identify the missing evidence in the scheduled report. A positive
// species-level Shiny release cannot authorize an earlier location card.
function missingEvidence(id,source){
 if(id==='sb-gofest2026-global')
  return 'GO Fest 2026 Global. Neither the July weekend nor the makeup roster confirms these Shiny forms with the Global design.';
 if(source==='solgaleo'||source==='lunala')
  return 'GO Fest 2024 city cards. The later research catches show Radiance and Umbra. Each city needs its own Shiny catch evidence.';
 if(source==='blacephalon'||source==='stakataka')
  return 'GO Fest 2024 Ultra Beasts. The 2024 rosters lack Shiny evidence and the 2025 release does not establish the city or Wormhole card.';
 if(source==='flamigo')
  return 'Flamigo. No confirmed Shiny reward with either the Cologne or Rio Stamp Rally card.';
 if(['rillaboom-gigantamax','inteleon-gigantamax','cinderace-gigantamax'].includes(source))
  return 'Gigantamax starters. Require a Shiny catch on the specific 2025 city, Dark Skies or Delightful Days design. Dynamax and later Max Battles are separate.';
 throw Error('Unclassified Shiny hold '+id+' '+source);
}

function reconcile(holds,review,records){
 const prefix=records.slice(0,review.baseRecords);
 const claims=historicalClaims(holds,prefix);
 const byKey=new Map(records.map((r,i)=>[key(r.id,r.catalogId,r.shiny),i]));
 const decisions=claims.map(row=>{
  const {id,source,reason,variant}=row,shiny=variant==='shiny';
  const decision=(status,detail,target)=>({...row,status,detail,...(target?{target}:{})});
  const refer=(card,form,detail,status)=>{
   const index=byKey.get(key(card,form,shiny));
   assert(Number.isInteger(index),'Missing resolution for '+id+' '+source);
   const actual=index<prefix.length?'already-present':'added';
   return decision(status||actual,detail,{id:card,catalogId:form,shiny,record:index+1,origin:actual});
  };
  const held=detail=>decision('needs-evidence',detail);
  const excluded=detail=>decision('ineligible',detail);
  const form=row.catalogId||review.forms[source];
  if(form&&byKey.has(key(id,form,shiny)))
   return refer(id,form,'Exact form, artwork, event and variant approved in the reviewed additions.');
  if(reason==='excluded_existing_mythical_policy')return excluded('Outside the existing Mythical trade policy.');
  if(reason==='excluded_unsupported_shadow_identity')return excluded('No transferable Shadow identity. Never map this to a regular or purified request.');
  if(id==='sb-go-fest-2025')
   return refer('serebii:ancientsrecovered'+source,form,'The combined event listing is split into six species-specific Ancients Recovered designs.');
  if(id==='sb-9th-anniversary'&&source==='gimmighoul')
   return refer(id,'pokemon:999:standard:legacy:Gimmighoul%209th%20Anniversary%20Coin','The July reward uses the ninth-anniversary coin identity.');
  if(source==='dialga-dynamax'||source==='palkia-dynamax')
   return refer(id,source==='dialga-dynamax'?'pokemon:483:dynamax:legacy:Dialga%20(Dynamax)':'pokemon:484:dynamax:legacy:Palkia%20(Dynamax)',
    'The earlier capture predates the Dynamax picker IDs. The correct city and Dynamax choices already exist.');
  if(id==='lc-wild-area-mexico-city-2026'&&['duskull-fall-2022','dusclops-fall-2022','dusknoir-fall-2022','gengar-gigantamax'].includes(source))
   return refer('lc-city-safari-2023-mexico-city',form,'The Día de Muertos route reuses City Safari artwork. No transfer to the later Wild Area design.','superseded');
  if(source==='ninetales')
   return decision('superseded','Nagasaki Timed Research specifies Alolan Ninetales. The ordinary form flag does not establish an Alolan Shiny encounter.');
  if(['blipbug','dottler','orbeetle'].includes(source)){
   assert(shiny);
   return excluded('The museum Blipbug Shiny approval was withdrawn. It cannot authorize either evolution.');
  }
  if(/^(necrozma-(dawn-wings|dusk-mane)|kyurem-(black|white))$/.test(source))
   return excluded('Fusion state. No independent transferable catch. Retain only the qualified base encounter.');
  if(['zacian-crowned-sword','zamazenta-crowned-shield','aegislash-blade'].includes(source))
   return excluded('Battle or changed form. The exact reward does not establish an independently caught form on this artwork.');
  if(reason==='no_positive_shiny_claim_in_captured_events'){
   assert(shiny&&byKey.has(key(id,form,false)));
   return held(missingEvidence(id,source));
  }
  throw Error('Unclassified historical claim '+id+' '+source);
 });
 const counts={};
 for(const {status} of decisions)counts[status]=(counts[status]||0)+1;
 const exact=new Set(decisions.filter(r=>r.status==='added').map(r=>r.target.record));
 assert.equal(exact.size,counts.added);
 const otherAdditions=records.slice(prefix.length).map((r,i)=>({record:prefix.length+i+1,id:r.id,catalogId:r.catalogId,shiny:r.shiny}))
  .filter(r=>!exact.has(r.record));
 return {counts,decisions,otherAdditions};
}
module.exports={reconcile};
