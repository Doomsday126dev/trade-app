'use strict';
// Reporting only: no source row is removed and no identity/art/release is approved.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const hash=value=>crypto.createHash('sha256').update(typeof value==='string'||Buffer.isBuffer(value)?value:JSON.stringify(value)).digest('hex');
function observationHash(row){return hash({id:row.id,no:row.no??null,name:row.name??null,source:row.source,sourceSprite:row.sourceSprite??null,sourceUrl:row.sourceUrl??null,releaseState:row.releaseState??null,files:(row.files||[]).map(({path,gitBlobSha})=>({path,gitBlobSha})).sort((a,b)=>a.path.localeCompare(b.path))});}
const HOME='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/';
const itemKey=(no,name)=>no+'|'+name;
// Only join an independently bound model to a current first-choice URL.
// A default model never proves a regional, costume or Max form by number alone.
function joinedHomeProofs(checks,identities,bindings){
 const receipt=require('./reconcile-catalogue.cjs').verifiedRouteReceipts(checks,identities);
 const models=new Map(),out=[];
 for(const {no,name,id} of bindings){
  if(!Number.isInteger(id)||id<1)continue;
  const key=itemKey(no,name);
  if(!models.has(key))models.set(key,new Set());
  models.get(key).add(id);
 }
 for(const item of identities.all){
  const ids=models.get(itemKey(item.no,item.name));
  if(ids?.size!==1)continue;
  const [id]=ids;
  for(const variant of ['normal','shiny']){
   const url=HOME+(variant==='shiny'?'shiny/':'')+id+'.png';
   const art=receipt(item,variant,[id],false);
   if(art?.no===id&&art.url===url)out.push({item,variant,art});
  }
 }
 return out;
}
function reviewedModels(read,checks,preferred){
 const bindings=read('data/base-species-coverage.json').records.map(({name,no})=>({no,name,id:no}));
 const regional=read('data/regional-species-coverage.json'),forms=read('data/public-form-sprite-identities.json');
 for(const row of [...regional.records,...forms.records]){
  for(const name of [row.name,...row.aliases||[]])bindings.push({no:row.speciesId,name,id:row.id});
 }
 const verified=new Map(checks.map(row=>[row.url,row.sha256]));
 for(const {name,no,exactHomeArtwork:art} of read('data/recent-release-coverage.json').records){
  if(art&&art.normalSha256===verified.get(HOME+art.id+'.png')&&art.shinySha256===verified.get(HOME+'shiny/'+art.id+'.png'))bindings.push({no,name,id:art.id});
 }
 // The named visual review binds a partner by digest. A similar label or
 // another sprite at the same Dex number does not qualify.
 for(const {name,no,partnerSha256} of preferred){
  if(partnerSha256&&verified.get(HOME+no+'.png')===partnerSha256)bindings.push({no,name,id:no});
 }
 const staged=read('data/catalogue-sources/staged-art.json').records;
 for(const {name,no,artEvidence} of read('data/reviewed-variant-status.json').records){
  if(artEvidence!=='data/catalogue-sources/staged-art.json')continue;
  if([false,true].every(shiny=>{
   const url=HOME+(shiny?'shiny/':'')+no+'.png';
   return staged.some(row=>row.no===no&&row.shiny===shiny&&row.url===url&&row.status==='verified-bytes'&&row.sha256===verified.get(url));
  }))bindings.push({name,no,id:no});
 }
 return bindings;
}
function loadContext(root){
 const read=file=>JSON.parse(fs.readFileSync(path.join(root,file)));
 const identities=require('./reconcile-catalogue.cjs').loadIdentities(),proofs=new Map();
 const checks=read('data/catalogue-art-checks.json').records,route=read('data/catalogue-variant-route-review.json');
 const bySpecies=rows=>{
  const groups=new Map();
  // Leave malformed inputs to the original lookup and validation paths.
  if(!Array.isArray(rows))return null;
  for(const row of rows){
   if(row==null)return null;
   if(!groups.has(row.no))groups.set(row.no,[]);
   groups.get(row.no).push(row);
  }
  return no=>groups.get(no)||[];
 };
 const identitiesByNo=bySpecies(identities.all),checksByNo=bySpecies(checks);
 function add(name,no,variant,proof){
  const match=r=>r.name===name&&r.no===no;
  const item=identitiesByNo?identitiesByNo(no).find(match):identities.all.find(match);
  if(!item||!proof?.sha256||!/^[a-f0-9]{64}$/.test(proof.sha256)||!proof.url)return;
  const list=proofs.get(item.catalogId)||[];
  const pin={variant,url:proof.url,sha256:proof.sha256,...(proof.gitBlobSha?{gitBlobSha:proof.gitBlobSha}:{}),...(proof.asset?{asset:proof.asset}:{}),...(proof.assetKey?{assetKey:proof.assetKey}:{})};
  if(!list.some(r=>JSON.stringify(r)===JSON.stringify(pin)))list.push(pin);proofs.set(item.catalogId,list);
 }
 const checked=(name,no,variant,url)=>{
  const match=r=>r.no===no&&r.url===url&&r.shiny===(variant==='shiny')&&r.status==='verified-bytes'&&r.decoded&&!r.gender;
  const p=checksByNo?checksByNo(no).find(match):checks.find(match);
  if(p)add(name,no,variant,p);
 };
 for(const r of route.homeRows||[]){if(r.state!=='qualified-exact-source-model')continue;checked(r.name,r.no,'shiny',r.url);checked(r.name,r.no,'normal',r.url.replace('/home/shiny/','/home/'));}
 for(const r of read('data/catalogue-selectable-repair.json').records){if(r.normalArt?.status==='verified-bytes'&&r.normalArt.decoded)add(r.name,r.no,'normal',r.normalArt);if(r.shinyArt?.status==='verified-bytes'&&r.shinyArt.decoded)add(r.name,r.no,'shiny',r.shinyArt);}
 for(const r of route.otherForms||[])for(const variant of ['normal','shiny'])checked(r.name,r.no,variant,r[variant]);
 const preferred=read('data/catalogue-normal-preferred-review.json').rows.filter(r=>r.state==='qualified-exact-preferred-art'&&r.decoded?.status==='decoded'&&r.sourceFetchState==='verified-bytes');
 const bindings=reviewedModels(read,checks,preferred);
 for(const {item,variant,art} of joinedHomeProofs(checks,identities,bindings))add(item.name,item.no,variant,art);
 const shared=read('data/regional-species-coverage.json').sharedGenderArtwork.models;
 const reviewedForms=read('data/recent-release-coverage.json').records.filter(r=>r.exactHomeArtwork);
 for(const r of preferred){
  // Retain the archived review. Do not credit the old low-resolution URL
  // when the selector now uses the verified HOME model exclusively.
  const id=Number(r.url.match(/\/sprites\/pokemon\/(\d+)\.png$/)?.[1]);
  if(id&&(shared.some(m=>m.no===r.no&&m.id===id)||reviewedForms.some(m=>m.name===r.name&&m.no===r.no&&m.exactHomeArtwork.id===id)))continue;
  add(r.name,r.no,'normal',r);
 }
 const art=[...read('data/costume-sprite-catalog.json').entries,...read('data/catalogue-reviewed-assets.json').records];
 for(const r of art){if(r.status!=='exact')continue;for(const [key,asset]of Object.entries(r.assets||{})){
  const variant=/shiny/i.test(key)?'shiny':'normal';if(r.blockedVariants?.[variant]||!r.sha256?.[key])continue;
  const bytes=fs.readFileSync(path.join(root,asset));if(hash(bytes)!==r.sha256[key])throw Error('Reviewed artwork bytes changed: '+asset);
  if(/^female/i.test(key)&&r.availableGenders&&!r.availableGenders.includes('f'))continue;
  const p={assetKey:key,url:r.artProof?.[key]?.url||r.sourceUrl||asset,asset,sha256:r.sha256[key],gitBlobSha:crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob '+bytes.length+'\0'),bytes])).digest('hex')};
  for(const name of r.names)add(name,r.no,variant,p);
 }}
 const applicationScope=require('./catalogue-resolver-fingerprint.cjs').applicationSpriteScope(fs.readFileSync(path.join(root,'js/app/application.js'),'utf8'));
 const resolverHash=hash([['applicationSpriteScopeV2',applicationScope.hash],...['js/domain/spriteSlugs.js','js/domain/publicPokemonDex.js','js/domain/costumeSpriteCatalog.js','data.js'].map(file=>[file,hash(fs.readFileSync(path.join(root,file)))])]);
 const fingerprint=id=>hash({resolverHash,catalogId:id,proofs:(proofs.get(id)||[]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))});
 return{identities,proofs,resolverHash,applicationScope,fingerprint};
}
// Compare only against the checked-in review register. A resolver dependency
// can invalidate hundreds of proofs without a single upstream file changing.
// Keep each raw row in one group. Missing pins are reported separately because
// an observation can leave the queue through review or a failed source read.
function evidenceDelta(rows,queue){
 const delta={unreviewed:0,sourceChanges:0,runtimeChanges:0,missingSelectors:0,retained:0};
 const sources=new Map();
 for(const [index,row] of rows.entries()){
  if(row.sourceUnchanged){
   if(row.category==='selectable-identity-changed')delta.missingSelectors++;
   else if(row.category==='runtime-route-or-proof-changed')delta.runtimeChanges++;
   else delta.retained++;
   continue;
  }
  const source=queue[index].source||'unknown';
  if(!sources.has(source))sources.set(source,{source,unreviewed:0,sourceChanges:0});
  const key=row.sourceEvidenceStatus==='not-reviewed'?'unreviewed':'sourceChanges';
  delta[key]++;
  sources.get(source)[key]++;
 }
 const bySource=[...sources.values()].sort((a,b)=>a.source.localeCompare(b.source,'en'));
 return{...delta,bySource};
}
function summarize(report,register,context){
 if(register.schemaVersion!==1||!Array.isArray(register.rows)||!Array.isArray(register.knownIssues))throw Error('Invalid monitor review crosswalk');
 const pins=new Map();for(const row of register.rows){if(!row.id||pins.has(row.id)||!row.category||!/^[a-f0-9]{64}$/.test(row.observationHash))throw Error('Invalid or duplicate monitor row pin');pins.set(row.id,row);}
 const selector=new Map(context.identities.all.map(row=>[row.catalogId,row]));const counts={},rows=[],used=new Set();
 for(const raw of report.queue){
  const pin=pins.get(raw.id);if(pin)used.add(raw.id);
  const sourceUnchanged=Boolean(pin&&pin.observationHash===observationHash(raw));
  const target=sourceUnchanged&&pin.catalogId?selector.get(pin.catalogId):null;
  const runtimeUnchanged=Boolean(target&&pin.runtimeFingerprint===context.fingerprint(pin.catalogId));
  const art=target?context.proofs.get(target.catalogId)||[]:[];
  const variants=Object.fromEntries(['normal','shiny'].map(variant=>{const qualified=art.filter(p=>p.variant===variant);return[variant,{runtimeArtQualified:runtimeUnchanged&&qualified.length>0,proofs:qualified,sourceOriginalMatches:sourceUnchanged&&runtimeUnchanged&&(raw.files||[]).filter(f=>(/\.s(?:\.|$)|_shiny\.png$/.test(f.path)?'shiny':'normal')===variant).some(f=>qualified.some(p=>p.gitBlobSha&&p.gitBlobSha===f.gitBlobSha))}];}));
  let category=!sourceUnchanged?'unreviewed-or-changed-source-evidence':pin.catalogId&&!target?'selectable-identity-changed':target&&!runtimeUnchanged?'runtime-route-or-proof-changed':pin.category;
  const bucket=/^(policy|temporary|battle|owner-clarification|news-other-product)/.test(category)?'retained-policy-or-input':category==='known-art-gap'?'confirmed-art-gap':category==='known-identity-gap'?'known-identity-gap':category==='upcoming-release'?'upcoming-release':category==='news-review'?'news-review':!sourceUnchanged||category.endsWith('-changed')?'changed-review':target?'evidence-join-backlog':'identity-or-scope-review';
  counts[bucket]=(counts[bucket]||0)+1;
  rows.push({id:raw.id,category,bucket,sourceUnchanged,sourceEvidenceStatus:!pin?'not-reviewed':sourceUnchanged?'unchanged':'changed',identityPresent:Boolean(target),selectableCatalogId:target?.catalogId||null,runtimeUnchanged,variants});
 }
 const knownIssues=register.knownIssues.map(issue=>{const currentlySelectable=context.identities.all.some(r=>r.no===issue.no&&r.name===issue.name);return{...issue,currentlySelectable,...(currentlySelectable&&issue.kind==='qualified-early-want-addition'?{action:'Present in the inspected source; publication is separate. Standalone GO release/acquisition remains unverified, with no tradeability claim.'}:{})};});
 return{schemaVersion:1,rawRows:report.queue.length,rawObservationsRetained:true,actions:actionable(report),counts,delta:evidenceDelta(rows,report.queue),rows,knownIssues,reviewRowsNotObservedInRun:[...pins.keys()].filter(id=>!used.has(id)),qualification:'Classification is not artwork approval or release eligibility. Per-variant original hashes and separate current runtime proof are retained; different source artwork remains an evidence join. Nothing is suppressed, baseline-renewed or silently promoted. Missing selector, changed route/proof and changed source re-enter review.'};
}
function actionable(report){
 const actions=[];
 // A UTC day is a reminder for the scheduled review. Only local encounter
 // evidence can establish release, even after that day has arrived.
 const checked=Date.parse(report.checkedAt);
 for(const row of report.queue){
  const finding=row.finding;
  if(['max-inventory','gigantamax-inventory'].includes(row.source)&&['release-and-identity-review-required','release-and-art-review-required'].includes(row.disposition))actions.push({kind:'missing-max-option',name:(row.source==='max-inventory'?'Dynamax ':'')+row.name,source:row.sourceUrl,state:row.releaseState,action:'Max capability missing from actual picker. Qualify exact artwork and release status separately.'});
  if(finding?.kind==='announced-max-missing-catalog')actions.push({kind:'missing-max-option',name:finding.type+' '+finding.name,source:row.sourceUrl,state:row.releaseState,action:'Verify exact form and debut; add the missing picker capability only with qualified art.'});
  else if(row.disposition==='secondary-miner-change-review-required')actions.push({kind:'changed-sprite-source',name:row.source,source:row.sourceUrl,state:row.artState,compareUrl:'https://github.com/PokeMiners/pogo_assets/compare/'+row.reviewedCommit+'...'+row.observedCommit,action:'Review changed Pokémon files; a miner head is not release evidence.'+(row.headPokemonFiles?.length?' Head-commit files: '+row.headPokemonFiles.join(', '):'')+' Head files are not the full commit-range inventory.'});
  else if(finding?.kind==='known-release-review-hold'&&finding.releaseStatus==='announced'&&
          finding.releaseOnOrAfter&&checked>=Date.parse(finding.releaseOnOrAfter+'T00:00:00Z')){
   actions.push({kind:'release-review-due',name:finding.name,source:finding.source,state:finding.releaseStatus,
    action:'Review from '+finding.releaseOnOrAfter+' UTC. '+finding.action});
  }
  else if(finding?.kind==='new-announcement-needs-review')actions.push({kind:'new-announcement',name:finding.url,source:finding.url,state:row.releaseState,action:'Review identity, normal/Shiny artwork and event-local release time.'});
 }
 return actions;
}
function reviewDiagnosis(report){
 const issues=report.sourceIssues||[],queue=report.queue||[];
 if(issues.length){
  const cachedKinds=new Set(['stale-or-failed-source','source-integrity-failed','missing-source','missing-or-invalid-secondary-watch']);
  const live=issues.filter(row=>row.kind==='live-source-failed'),cached=issues.filter(row=>cachedKinds.has(row.kind)),other=issues.filter(row=>!live.includes(row)&&!cached.includes(row));
  const detail=row=>row.source+': '+row.kind+(row.observedAt?' (observed '+row.observedAt+')':'')+(row.error?' — '+row.error:'');
  const lines=[['Live source check failed (network, HTTP or schema)',live],['Cached source evidence stale, missing or invalid',cached],['Other source checks failed',other]].filter(([,rows])=>rows.length).map(([label,rows])=>label+': '+rows.map(detail).join('; ') );
  const title=lines.length>1?'Catalogue source checks failed':live.length?'Catalogue live source check failed':cached.length?'Catalogue cached source evidence not current':'Catalogue source checks failed';
  return{title,text:lines.join(' | ')+'. Coverage is unknown; see sourceIssues in the report.'};
 }
 if(report.status==='reconciled')return{title:'Catalogue source checks completed',text:'No source or evidence-review failures were reported.'};
 const actions=report.actionSummary?.actions||actionable({queue,checkedAt:report.checkedAt});
 const stale=queue.filter(row=>row.finding?.kind==='discovery-review-stale');
 const announced=queue.filter(row=>['announced','future','upcoming'].includes(row.releaseState)).length;
 const lines=[report.mode==='offline-integrity-only'?'Cached sources passed the source checks; there was no live source observation.':'No source-check failures were reported.'];
 const d=report.actionSummary?.delta;
 if(d)lines.push('Source evidence vs register: '+d.unreviewed+' unreviewed, '+d.sourceChanges+' changed. Recheck '+d.runtimeChanges+' runtime proofs and '+d.missingSelectors+' missing selectors.');
 if(stale.length)lines.push('Announcement review not current'+(stale[0].finding.observedAt?' (last observation '+stale[0].finding.observedAt+')':'')+'.');
 if(announced)lines.push(announced+' announced/upcoming candidate'+(announced===1?'':'s')+' retained separately; not release or artwork approval.');
 lines.push((actions.length?'Review: '+actions.map(row=>row.name).join('; ')+'.':'Unresolved catalogue evidence remains.')+' Retained source leads are not a missing-Pokémon count.');
 return{title:'Catalogue evidence review required',text:lines.join(' ')};
}
function annotation(report){
 const {title,text}=reviewDiagnosis(report);
 return '::error title='+title+'::'+text.slice(0,1800).replace(/%/g,'%25').replace(/\r/g,'%0D').replace(/\n/g,'%0A');
}
function statusMarkdown(report){
 const {title,text}=reviewDiagnosis(report);
 const safe=value=>value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/[\r\n]/g,' ');
 return '**'+title+'.** '+safe(text);
}
function markdown(summary){
 const safe=value=>String(value).replace(/[<>]/g,c=>c==='<'?'&lt;':'&gt;').replace(/[\r\n]/g,' ');
 const delta=summary.delta;
 const lines=['','','### Actionable catalogue review',''];
 const plural=(number,singular,plural)=>number+' '+(number===1?singular:plural);
 for(const row of summary.actions||[]){
  const link=row.compareUrl?' Compare: '+safe(row.compareUrl):'';
  lines.push('- **'+safe(row.kind)+': '+safe(row.name)+'** — '+safe(row.state)+'. '+safe(row.action)+' Source: '+safe(row.source)+link);
 }
 if(delta){
  lines.push('','#### Compared with the checked-in review register','',
    '- '+plural(delta.unreviewed,'source row needs','source rows need')+' first review. '+plural(delta.sourceChanges,'row has','rows have')+' changed since review.',
    '- Unchanged source rows include '+plural(delta.runtimeChanges,'runtime check','runtime checks')+' to repeat and '+plural(delta.missingSelectors,'missing selector','missing selectors')+'.',
    '- '+plural(delta.retained,'row retains its','rows retain their')+' recorded classification. '+plural(summary.reviewRowsNotObservedInRun.length,'previous review row is','previous review rows are')+' absent from this queue. Absence alone does not close a review.');
  if(delta.bySource.length){
   lines.push('','| Source | First review | Changed evidence |','|---|---:|---:|');
   for(const item of delta.bySource)lines.push('| '+safe(item.source).replace(/\|/g,'&#124;')+' | '+item.unreviewed+' | '+item.sourceChanges+' |');
  }
 }
 lines.push('','#### Standing decisions','');
 for(const row of summary.knownIssues){
  lines.push('- **'+safe(row.name)+'** ('+safe(row.kind)+') — '+safe(row.state)+(row.currentlySelectable?' (already selectable)':' (not selectable)')+'. '+safe(row.action));
 }
 lines.push('','Retained raw leads: '+summary.rawRows+'. Work buckets: '+JSON.stringify(summary.counts)+'. These are leads, not a count of missing Pokémon.',
  '', 'Source classification never approves artwork or release. Exact source variants and current runtime proof remain separate. See actionSummary in catalogue-reconciliation.json for every retained row and pin state.','');
 return lines.join('\n');
}
module.exports={hash,observationHash,joinedHomeProofs,loadContext,summarize,actionable,annotation,statusMarkdown,markdown};
