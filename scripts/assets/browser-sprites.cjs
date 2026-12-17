'use strict';

const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {reviewedFiles}=require('./reviewed-files.cjs');
const records=require('../../data/catalogue-art-checks.json').records;
const proofs=new Map(records.map(row=>[row.url,row]));
const home='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/';
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');

// Include the normal editor preview even when only the Shiny reward is eligible.
function backgroundSpriteUrls(){
 const {all,publicSpriteUrls}=require('../reconcile-catalogue.cjs').loadIdentities();
 const {baseRecords}=require('../../data/background-event-qualifications.json');
 const choices=require('../../data/background-runtime-catalog.json').records.slice(baseRecords);
 const sprites=new Set([25,54,479].map(n=>home+n+'.png')); // Seeded owner list.
 const identities=new Map(all.map(x=>[x.catalogId,x]));
 const bundled=new Set(require('../../data/costume-sprite-catalog.json').entries.flatMap(x=>x.names));
 for(const choice of choices){
  const item=identities.get(choice.catalogId);
  if(!item)throw Error('Missing background identity: '+choice.catalogId);
  if(bundled.has(item.name))continue;
  for(const shiny of new Set([false,choice.shiny]))sprites.add(publicSpriteUrls(item.name,'',item.no,shiny)[0]);
 }
 return [...sprites];
}

function qualifiedFiles(directory,urls,download){
 const files=new Map(),entries=[];
 for(const url of new Set(urls)){
  const proof=proofs.get(url),variant=url?.slice(home.length);
  if(!proof||!url.startsWith(home)||!/^(?:shiny\/)?(?:female\/)?\d+\.png$/.test(variant)||!/^[0-9a-f]{64}$/.test(proof.sha256))
    throw Error('No reviewed content hash for fixture: '+url);
  const filename=variant.replaceAll('/','-'),file=path.join(directory,filename);
  const current=fs.lstatSync(file,{throwIfNoEntry:false});
  if(current&&!current.isFile())throw Error('Non-regular fixture: '+filename);
  let bytes=current?fs.readFileSync(file):null;
  if(!bytes||digest(bytes)!==proof.sha256){
   if(!download)throw Error('Missing or stale cached fixture: '+filename);
   const source=/^[0-9a-f]{40}$/.test(proof.sourceCommit||'')?url.replace('/master/','/'+proof.sourceCommit+'/'):url;
   bytes=download(source);
  }
  if(bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error('Not a PNG: '+url);
  if(digest(bytes)!==proof.sha256)throw Error('Fixture differs from reviewed source hash: '+url);
  entries.push({url,file,sha256:proof.sha256});
  files.set(filename,bytes);
 }
 return {entries,files};
}

// Leave both the last working cache and its manifest intact on a partial refresh.
function prepareFixture(directory,urls,download){
 fs.mkdirSync(directory,{recursive:true});
 const {entries,files}=qualifiedFiles(directory,urls,download);
 files.set('manifest.json',JSON.stringify(entries,null,2)+'\n');
 return {entries,changed:reviewedFiles(directory,files)};
}

module.exports={home,backgroundSpriteUrls,prepareFixture,qualifiedFiles};
