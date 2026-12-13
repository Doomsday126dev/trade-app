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
    if(!['dynamax','costumes','gmax'].includes(record.collection)||!Number.isInteger(record.no)||!record.name||
       !/^\d{4}-\d{2}-\d{2}$/.test(record.releasedOn)||record.releasedOn>evidence.asOf||
       !record.sources?.length||record.sources.some(url=>!/^https:\/\//.test(url)))
      throw new Error(`Incomplete release evidence: ${record.id}`);
    const matches=(database[record.collection]||[]).filter(entry=>entry.name===record.name);
    if(matches.length>1||matches.some(entry=>entry.no!==record.no))throw Error(`Ambiguous released identity: ${record.id}`);
    return matches.length!==1;
  });
}
function loadCatalog(){
  const window={};
  const context=vm.createContext({window});
  for(const file of ['data.js','js/domain/pokemonKeys.js'])
    vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context,{filename:file});
  const database=window.POGO_TRADE_DB;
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
function checkReleasedGigantamaxArt(api,sprites,evidence,records){
  const sha256=/^[a-f0-9]{64}$/,gitSha=/^[a-f0-9]{40}$/;
  const rootUrl='https://raw.githubusercontent.com/PokeAPI/sprites/';
  for(const record of evidence.records.filter(row=>row.collection==='gmax')){
    const error=detail=>{throw Error(`Released Gigantamax proof failed: ${record.id}: ${detail}`);};
    const sources=record.officialEvidence,art=record.exactHomeArtwork;
    if(!record.name.endsWith(' (Gigantamax)')||api.dex(record.name)!==record.no)
      error('missing exact public Gigantamax identity');
    if(record.releasedShiny!==true||!/^https:\/\/pokemongo\.com\/(?:en\/)?news\//.test(sources?.url||'')||
        !record.sources.includes(sources.url)||!sha256.test(sources.sha256||'')||!Number.isFinite(Date.parse(sources.retrievedAt))||
        sources.localEncounter?.date!==record.releasedOn||!/^\d\d:\d\d$/.test(sources.localEncounter?.start||'')||
        !/^\d\d:\d\d$/.test(sources.localEncounter?.end||'')||sources.localEncounter?.start>=sources.localEncounter?.end||
        sources.localEncounter?.timeZone!=='event-local')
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
    checkReleasedGigantamaxArt(publicDex,loadPublicSpriteRoutes(),evidence,JSON.parse(fs.readFileSync(path.join(root,'data/catalogue-art-checks.json'),'utf8')).records);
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
module.exports={missingReleasedEntries,loadCatalog,checkPublicEligibility,loadPublicDex,loadPublicSpriteRoutes,checkReleasedGigantamaxArt};
