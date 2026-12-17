#!/usr/bin/env node
'use strict';
// Optional local/browser qualification fixture. Original public PNGs only;
// never used to generate application assets or to change production mappings.
const path=require('node:path'),os=require('node:os');
const {home,backgroundSpriteUrls,prepareFixture}=require('./assets/browser-sprites.cjs');
const {execFileSync}=require('node:child_process');
const evidence=require('../data/recent-release-coverage.json');
const directory=process.env.CATALOG_SPRITE_CACHE||path.join(os.tmpdir(),'trade-recent-catalog-sprite-cache');
const urls=[];
const distinct=new Set(require('./check-released-catalog.cjs').loadPublicSpriteRoutes().GENDER_DISTINCT_SPECIES_IDS);
const maxGenderArt=new Set(evidence.records.filter(r=>r.collection==='dynamax'&&distinct.has(r.no)).map(r=>r.no));
const forms=evidence.records.filter(r=>r.exactHomeArtwork).map(r=>({no:r.exactHomeArtwork.id}));
const shared=require('../data/regional-species-coverage.json').sharedGenderArtwork;
const greavard=require('../data/catalogue-sources/review-crosswalk.json').knownIssues.find(r=>r.name==='Greavard');
forms.push(...shared.models.map(({id})=>({no:id})),{no:greavard.no});
const entries=[...new Map([...evidence.records.filter(r=>r.collection==='dynamax'),...forms,...(process.argv.includes('--selectable-repair')?require('../data/catalogue-selectable-repair.json').records:[])].map(row=>[row.no,row])).values()];
for(const entry of entries)for(const shiny of [false,true])for(const female of (maxGenderArt.has(entry.no)?[false,true]:[false])){
 const variant=(shiny?'shiny/':'')+(female?'female/':'')+entry.no+'.png';
 urls.push(home+variant);
}
if(process.argv.includes('--backgrounds'))urls.push(...backgroundSpriteUrls());
const download=process.argv.includes('--offline')?null:source=>execFileSync('curl',[
 '--fail','--silent','--show-error','--retry','2','--max-time','20',source
],{maxBuffer:4*1024*1024});
const {entries:output,changed}=prepareFixture(directory,urls,download);
console.log(`Cached ${output.length} original PNGs. ${changed.length} files changed. Set CATALOG_SPRITE_CACHE=${directory} for browser checks.`);
