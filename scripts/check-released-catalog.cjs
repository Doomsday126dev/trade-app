#!/usr/bin/env node
'use strict';
// The expectations are transcribed from release announcements, never generated
// from the application catalog. Missing whole entries must fail this check.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
function missingReleasedEntries(database,evidence){
  if(!evidence.records?.length)throw new Error('Release evidence must not be empty');
  const ids=new Set();
  return evidence.records.filter(record=>{
    if(!record.id||ids.has(record.id))throw new Error('Release evidence IDs must be unique');
    ids.add(record.id);
    if(!['dynamax','costumes','gmax','wishlist'].includes(record.collection)||
       record.collection==='wishlist'&&!Number.isInteger(record.exactHomeArtwork?.id)||!Number.isInteger(record.no)||!record.name||
       !/^\d{4}-\d{2}-\d{2}$/.test(record.releasedOn)||record.releasedOn>evidence.asOf||
       !record.sources?.length||record.sources.some(url=>!/^https:\/\//.test(url)))
      throw new Error(`Incomplete release evidence: ${record.id}`);
    const matches=(database[record.collection]||[]).filter(entry=>entry.name===record.name);
    if(matches.length>1||matches.some(entry=>entry.no!==record.no))throw Error(`Ambiguous released identity: ${record.id}`);
    return matches.length!==1;
  });
}
// data.js ships in the public artifact. Check the raw assignment before
// combining it with independently maintained supplemental entries.
function readPublicCatalog(source){
  const prefix='window.POGO_TRADE_DB=',text=source.trim();
  if(!text.startsWith(prefix)||!text.endsWith(';'))throw Error('Public catalog requires one data assignment');
  let database;
  try{database=JSON.parse(text.slice(prefix.length,-1));}catch{throw Error('Public catalog is not valid JSON');}
  const lists=['wishlist','dynamax','gmax','costumes'];
  if(!database||Object.keys(database).length!==lists.length||lists.some(k=>!Array.isArray(database[k])))
    throw Error('Public catalog must contain only the four collections');
  const fields=new Set(['name','no','displayName','region','searchAliases']);
  for(const list of lists){
    for(const [index,entry] of database[list].entries()){
      if(!entry||!Number.isInteger(entry.no)||typeof entry.name!=='string'||
         Object.keys(entry).some(key=>!fields.has(key))||
         (entry.displayName!==undefined&&typeof entry.displayName!=='string')||
         (entry.region!=null&&typeof entry.region!=='string')||
         (entry.searchAliases!==undefined&&(!Array.isArray(entry.searchAliases)||entry.searchAliases.some(label=>typeof label!=='string'))))
        throw Error('Public catalog contains unexpected fields or types in '+list+' row '+(index+1));
    }
  }
  return database;
}
function loadCatalog(){
  const database=readPublicCatalog(fs.readFileSync(path.join(root,'data.js'),'utf8'));
  const window={POGO_TRADE_DB:database};
  const file='js/domain/pokemonKeys.js';
  vm.runInNewContext(fs.readFileSync(path.join(root,file),'utf8'),{window},{filename:file});
  return {...database,costumes:[...database.costumes,...window.PogoDomain.pokemonCatalog.verifiedMissingEntries]};
}
function checkPublicEligibility(api,evidence){
  for(const record of evidence.records.filter(row=>row.collection==='dynamax')){
    if(api.dynamaxBase(record.name+' (Dynamax)',record.no)!==record.name)
      throw Error(`Released identity missing public Max allowlist: ${record.id}`);
  }
}
function loadPublicDex(){
  const window={};
  vm.runInNewContext(fs.readFileSync(path.join(root,'js/domain/publicPokemonDex.js'),'utf8'),{window});
  return window.PogoDomain.publicPokemonDex;
}
function loadPublicSpriteRoutes(){
  const window={URL};
  const context=vm.createContext({window,URL});
  for(const file of ['publicPokemonDex.js','spriteSlugs.js','costumeSpriteCatalog.js'])
    vm.runInContext(fs.readFileSync(path.join(root,'js/domain',file),'utf8'),context,{filename:file});
  return window.PogoDomain.spriteSlugs;
}
// Confirm the actual public route as well as the source entry. A verified male
// asset or another URL for the same species cannot attest a distinct female.
function checkReleasedDynamaxArt(api,sprites,evidence,records){
  const byURL=new Map();
  for(const row of records){
    if(!byURL.has(row.url))byURL.set(row.url,[]);
    byURL.get(row.url).push(row);
  }
  const gendered=new Set(sprites.GENDER_DISTINCT_SPECIES_IDS);
  for(const record of evidence.records.filter(r=>r.collection==='dynamax')){
    const name=record.name+' (Dynamax)',status=api.variantStatus(name);
    const error=detail=>{throw Error('Released Dynamax proof failed: '+record.id+': '+detail);};
    const hashes=new Map(),pixels=new Map();
    for(const shiny of record.releasedShiny?[false,true]:[false]){
      if(status&&status[shiny?'shiny':'normal']!=='released')error('release status disagrees');
      for(const gender of ['','m','f']){
        const routes=sprites.publicSpriteUrls(name,gender,record.no,shiny);
        if(gender&&status&&!status.genders.includes(gender)){
          if(routes.length)error('unsupported gender is selectable');
          continue;
        }
        const female=gender==='f'&&gendered.has(record.no);
        const variant=(shiny?'shiny/':'')+(female?'female/':'')+record.no+'.png';
        const sourcePath='sprites/pokemon/other/home/'+variant;
        const url='https://raw.githubusercontent.com/PokeAPI/sprites/master/'+sourcePath;
        const exact=byURL.get(url),row=exact?.[0];
        if(routes.length!==1||routes[0]!==url||exact?.length!==1||row.no!==record.no||
           row.variant!==variant||row.sourcePath!==sourcePath||row.gender!==(female?'f':'')||row.shiny!==shiny||
           row.status!=='verified-bytes'||row.decoded!==true||row.width!==512||row.height!==512||
           !(row.visiblePixels>0)||!/^[0-9a-f]{64}$/.test(row.sha256||'')||typeof row.pixelHash!=='string'||!/^[0-9a-f]{1,8}$/.test(row.pixelHash))
          error('missing or ambiguous exact route or artwork '+variant);
        for(const [seen,key] of [[hashes,row.sha256],[pixels,row.pixelHash.padStart(8,'0')]]){
          if(seen.has(key)&&seen.get(key)!==variant)error('identical variant artwork '+variant);
          seen.set(key,variant);
        }
      }
    }
  }
}
// A ticketed encounter and an evolution from that encounter have different
// evidence. Neither a date alone nor an ordinary species image qualifies a form.
function officialFormWindow(record){
  const source=record.officialEvidence,local=source?.localEncounter;
  if(!local||local.date!==record.releasedOn||!/^([01]\d|2[0-3]):[0-5]\d$/.test(local.start)||
     !/^([01]\d|2[0-3]):[0-5]\d$/.test(local.end)||local.start>=local.end)return false;
  const sendai={
    'form:705:hisuian':['wishlist',705,'encounter'],
    'form:706:hisuian':['wishlist',706,'evolution'],
    'gmax:884':['gmax',884,'max-battle']
  };
  if(!Object.hasOwn(sendai,record.id))return record.collection==='gmax'&&local.timeZone==='event-local'&&
    /^https:\/\/pokemongo\.com\/(?:en\/)?news\/[a-z0-9-]+\/?$/.test(source.url);
  const [collection,no,method]=sendai[record.id];
  return record.collection===collection&&record.no===no&&source.method===method&&
    source.url==='https://pokemongo.com/gowildarea/sendai/gameplay'&&
    source.sha256==='4d970dbc04635889f549ca97201c7488873777c99d5f963086130cbee4ac1d71'&&
    local.date==='2026-11-06'&&local.start==='10:00'&&local.end==='18:00'&&local.timeZone==='Asia/Tokyo'&&
    (method!=='evolution'||source.from==='form:705:hisuian'&&source.candy===100);
}
function checkReleasedFormArt(api,sprites,evidence,records){
  const sha256=/^[a-f0-9]{64}$/,gitSha=/^[a-f0-9]{40}$/;
  const rootUrl='https://raw.githubusercontent.com/PokeAPI/sprites/';
  for(const record of evidence.records.filter(row=>row.collection==='gmax'||row.collection==='wishlist')){
    const error=detail=>{throw Error(`Released form proof failed: ${record.id}: ${detail}`);};
    const sources=record.officialEvidence,art=record.exactHomeArtwork;
    if(record.name.endsWith(' (Gigantamax)')!==(record.collection==='gmax')||api.dex(record.name)!==record.no)
      error('missing exact public form identity');
    if(record.releasedShiny!==true||!officialFormWindow(record)||!record.sources.includes(sources.url)||
        !sha256.test(sources.sha256||'')||!Number.isFinite(Date.parse(sources.retrievedAt)))
      error('missing exact dated official Shiny encounter evidence');
    if(!Number.isInteger(art?.id)||art.id===record.no||!gitSha.test(art.sourceCommit||'')||
       !sha256.test(art.normalSha256||'')||!sha256.test(art.shinySha256||'')||art.shinySha256===art.normalSha256)
      error('missing distinct pinned form and Shiny artwork');
    const pixels=[];
    for(const shiny of [false,true]){
      const sourcePath=`sprites/pokemon/other/home/${shiny?'shiny/':''}${art.id}.png`;
      const runtimeUrl=`${rootUrl}master/${sourcePath}`,pinnedUrl=`${rootUrl}${art.sourceCommit}/${sourcePath}`;
      const exact=records.filter(row=>row.no===art.id&&row.shiny===shiny&&row.gender===''&&row.sourcePath===sourcePath);
      const row=exact[0];
      if(exact.length!==1||row.url!==runtimeUrl||row.fetchedUrl!==pinnedUrl||row.sourceCommit!==art.sourceCommit||
          row.sha256!==(shiny?art.shinySha256:art.normalSha256)||!gitSha.test(row.gitBlobSha||'')||
          row.status!=='verified-bytes'||row.decoded!==true||row.width!==512||row.height!==512||
          !(row.visiblePixels>0)||!/^[a-f0-9]{8}$/.test(row.pixelHash||'')||
          sprites.publicSpriteUrls(record.name,'',record.no,shiny)[0]!==runtimeUrl)
        error(shiny?'Shiny artwork or public route changed':'normal artwork or public route changed');
      pixels.push(row.pixelHash);
    }
    if(pixels[0]===pixels[1])error('normal and Shiny pixels are identical');
  }
}
if(require.main===module){
  try{
    const recent=JSON.parse(fs.readFileSync(path.join(root,'data/recent-release-coverage.json'),'utf8')),costume=JSON.parse(fs.readFileSync(path.join(root,'data/caterpie-release-coverage.json'),'utf8'));const evidence={...recent,records:[...recent.records,...costume.records]};
    const missing=missingReleasedEntries(loadCatalog(),evidence);
    const publicDex=loadPublicDex();
    checkPublicEligibility(publicDex,evidence);
    const routes=loadPublicSpriteRoutes();
    const proofs=JSON.parse(fs.readFileSync(path.join(root,'data/catalogue-art-checks.json'),'utf8')).records;
    checkReleasedDynamaxArt(publicDex,routes,evidence,proofs);
    checkReleasedFormArt(publicDex,routes,evidence,proofs);
    if(missing.length)throw new Error(`Missing released catalog entries: ${missing.map(entry=>entry.id).join(', ')}`);
    const sprites=JSON.parse(fs.readFileSync(path.join(root,'data/costume-sprite-catalog.json'),'utf8'));
    for(const record of evidence.records.filter(r=>r.requiredArtwork)){
      const art=sprites.entries.find(e=>e.no===record.no&&e.names.includes(record.name));
      if(!art||art.status!=='exact'||JSON.stringify(art.availableGenders)!==JSON.stringify(record.requiredArtwork.genders)||!art.assets.default||record.requiredArtwork.shiny&&!art.assets.shiny)
        throw Error(`Released identity lacks reviewed exact/gender/Shiny art: ${record.id}`);
    }
    console.log(`All ${evidence.records.length} independently reviewed releases are present (as of ${evidence.asOf}).`);
  }catch(error){console.error(error.message);process.exitCode=1;}
}
module.exports={missingReleasedEntries,readPublicCatalog,loadCatalog,checkPublicEligibility,loadPublicDex,loadPublicSpriteRoutes,checkReleasedDynamaxArt,checkReleasedFormArt};
