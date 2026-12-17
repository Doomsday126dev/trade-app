'use strict';
const {readSource}=require('./assets/source.cjs');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {snapshot,partition,validateSource}=require('./sprites/costume-gap-deltas.cjs');
const {normalizeLookupKey,runtimeGenders}=require('./sprites/costume-sprite-catalog-lib.cjs');
const {proofRegister}=require('./sprites/variant-art-review.cjs');

// Compare the identity resolved by every alias. A valid default image cannot
// compensate for a lost Shiny, gender restriction or female-only art route.
function indexCatalog(catalog,localProofs){
 const result=new Map(),seen=new Set();
 for(const entry of catalog.entries){
  if(!Array.isArray(entry.names)||!entry.names.length)throw Error('Missing costume identity');
  const routes=['default','female','shiny','femaleShiny'].map(key=>entry.assets?.[key]??entry[key+'Url']??'');
  const record=JSON.stringify([entry.no,entry.names[0],entry.status,entry.identityStatus,
   entry.shinyAvailability,localProofs?runtimeGenders(entry,localProofs):entry.availableGenders,!!entry.femaleArtworkUnavailable,
   entry.sourceLabel||'',entry.unavailableReason||'',...routes]);
  for(const name of entry.names){
   const key=normalizeLookupKey(name);
   if(typeof name!=='string'||!key)throw Error('Missing costume identity');
   if(seen.has(key))throw Error('Duplicate costume identity: '+name);
   seen.add(key);
   result.set(name,record);
  }
 }
 return result;
}
function compareCatalogs(local,live){
 // Only project the local source. Compare live restrictions exactly as served.
 const a=indexCatalog(local,proofRegister()),b=indexCatalog(live);
 return [...new Set([...a.keys(),...b.keys()])].filter(name=>a.get(name)!==b.get(name));
}
function assetStats(catalog){
 const entries=catalog?.entries;
 if(!Array.isArray(entries))return null;
 return {
  total:entries.length,
  ...Object.fromEntries(['default','female','shiny','femaleShiny'].map(k=>[k,entries.filter(e=>e.assets?.[k]).length])),
  unavailable:entries.filter(e=>e.status==='unavailable').length,
  scope:'Reviewed costume mappings only. Counts include explicitly shared art. No release inferred from file presence.'
 };
}
function parseRuntime(source){const match=String(source).match(/const rows=(\[.*\]);\n/);if(!match)throw Error('Deployed sprite runtime format is unrecognized');return {entries:JSON.parse(match[1])};}
function reviewCandidate(catalog,releases,now=new Date()){
 const known=new Map(catalog.entries.flatMap(e=>e.names.map(n=>[normalizeLookupKey(n),e.no])));
 const candidates=[];
 for(const e of releases.entries){
  if(e.lifecycleStatus!=='released'||!(Date.parse(e.releaseDate)<=now)||!/^https:\/\/(?:pokemongo\.com|pokemongolive\.com|www\.pokemon\.com)\//.test(e.evidenceUrl))continue;
  const key=normalizeLookupKey(e.catalogName);
  if(!key||!Number.isInteger(e.dex)||e.dex<=0||known.has(key)&&known.get(key)!==e.dex)throw Error('Conflicting or missing release identity');
  if(known.has(key))continue;
  known.set(key,e.dex);
  candidates.push({no:e.dex,names:[e.catalogName],status:'unavailable',identityStatus:'released',source:e.evidenceUrl,action:'Verify the exact form and artwork before adding it to the selectable catalog.'});
 }
 return candidates;
}
function requiresReview(result,{candidateOnly=false}={}){
 if(result.inputError||!result.coverage||result.coverage.requiresReview||!Array.isArray(result.candidate)||result.candidate.length)return true;
 return !candidateOnly&&(!result.deployment||result.deployment.error||!Array.isArray(result.deployment.differentIdentities)||result.deployment.differentIdentities.length>0);
}
async function main(){
 const root=path.resolve(__dirname,'..');
 let catalog,releases,pending,baseline,coverage,inputError,sourceReview,candidate=[];
 try{catalog=JSON.parse(fs.readFileSync(path.join(root,'data/costume-sprite-catalog.json'))),releases=JSON.parse(fs.readFileSync(path.join(root,'data/costume-release-evidence.json')));
 if(!Array.isArray(releases?.entries)||!releases.entries.length)throw Error('Reviewed release inventory unavailable/invalid');
 pending=JSON.parse(fs.readFileSync(path.join(root,'data/pending-costume-artwork.json')));baseline=JSON.parse(fs.readFileSync(path.join(root,'scripts/sprites/costume-gap-baseline.json')));const window={};vm.runInNewContext(fs.readFileSync(path.join(root,'js/domain/pokemonKeys.js'),'utf8'),{window});coverage=partition(snapshot(catalog,pending,window.PogoDomain.pokemonCatalog.resolveLegacyKey),baseline);sourceReview=validateSource(JSON.parse(fs.readFileSync(process.argv.includes('--source-report')?process.argv[process.argv.indexOf('--source-report')+1]:'costume-freshness.json')),new Date(),{allowOffline:process.argv.includes('--candidate-only')});
 candidate=reviewCandidate(catalog,releases);
 }catch(e){inputError=e.message;}

 const result={checkedAt:new Date().toISOString(),inputError:inputError||null,coverage:coverage||null,sourceReview:sourceReview||null,candidate,missingExact:Array.isArray(catalog?.entries)?catalog.entries.filter(e=>e.status==='unavailable').map(e=>e.names[0]):[],shinyCoverage:assetStats(catalog),deployment:null};
 if(!process.argv.includes('--candidate-only')&&!inputError){
  try{
   const {bytes,attempts}=await readSource('https://doomsday126dev.github.io/trade-app/js/domain/costumeSpriteCatalog.js',{timeoutMs:20000,limit:2000000});
   result.deployment={differentIdentities:compareCatalogs(catalog,parseRuntime(bytes.toString('utf8'))),attempts};
  }catch(e){result.deployment={error:e.message}};
 }
 fs.writeFileSync('costume-maintenance.json',JSON.stringify(result,null,2)+'\n');
 const summary='## Deployed costume coverage\n\n'+(coverage?`**NEW ${coverage.new.length} · CHANGED ${coverage.changed.length} · KNOWN ${coverage.known.length} · RESOLVED ${coverage.resolved.length} · TOTAL UNRESOLVED ${coverage.unresolvedTotal} · MAPPING CHANGES ${coverage.mappingChanges.length} · REMOVED ${coverage.removedIdentities.length}**\n\nBaseline expires ${coverage.expiresAt}${coverage.expired?' — EXPIRED':''}. Acknowledgement is not verified artwork.\n\n`:'**Coverage unavailable: '+inputError+'**\n\n')+'```json\n'+JSON.stringify(result,null,2)+'\n```'+'\n\nReview candidate records; no automatic artwork approval or production publication.\n';fs.writeFileSync('costume-maintenance.md',summary);
 if(requiresReview(result,{candidateOnly:process.argv.includes('--candidate-only')}))process.exitCode=1;
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={compareCatalogs,reviewCandidate,parseRuntime,requiresReview};
