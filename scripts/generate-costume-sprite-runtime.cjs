#!/usr/bin/env node
'use strict';

const fs=require('node:fs');
const path=require('node:path');
const {validateCatalog,runtimeSource}=require('./sprites/costume-sprite-catalog-lib.cjs');

const root=path.resolve(__dirname,'..');
const input=path.join(root,'data/costume-sprite-catalog.json');
const {reviewedFiles}=require('./assets/reviewed-files.cjs');

function main(){
  const catalog=validateCatalog(JSON.parse(fs.readFileSync(input,'utf8')),root);
  const files=[['js/domain/costumeSpriteCatalog.js',runtimeSource(catalog)]];
  if(process.argv.includes('--with-public')){
    const {name,text}=require('./generate-public-sprite-dex.cjs').publicOutput();
    files.push([name,text]);
  }
  const changed=reviewedFiles(root,files,{check:process.argv.includes('--check')});
  console.log('Costume sprite runtime '+(changed.length?'generated':'is current')+' ('+catalog.entries.length+' reviewed records).');
  if(changed.length)console.log('Updated '+changed.join(', '));
}

try{main();}catch(error){console.error(error.message);process.exitCode=1;}
