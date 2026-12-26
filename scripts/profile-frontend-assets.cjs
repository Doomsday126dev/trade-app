'use strict';

const fs=require('node:fs');
const path=require('node:path');
const {isUtf8}=require('node:buffer');

function bytes(value){return Buffer.byteLength(value,'utf8');}
function externalBytes(root,file){
  const raw=fs.readFileSync(path.join(root,file));
  // Preserve the decoded byte count for malformed input and older Node versions.
  return typeof isUtf8==='function'&&isUtf8(raw)?raw.length:bytes(raw.toString('utf8'));
}
function inlineScriptBodies(html){
  return[...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gu)].map(match=>match[1]);
}
function profileFrontendAssets(root=process.cwd()){
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const documentBytes=bytes(html);
  const externalCssBytes=externalBytes(root,'css/app.css');
  const signedInApplicationBytes=externalBytes(root,'js/app/application.js');
  const extractedFrontendBytes=externalCssBytes+signedInApplicationBytes;
  const inlineScripts=inlineScriptBodies(html),inlineJsBytes=inlineScripts.reduce((total,source)=>total+bytes(source),0);
  return Object.freeze({
    documentBytes,
    documentMarkupBytes:documentBytes-inlineJsBytes,
    inlineJsBytes,
    inlineScriptCount:inlineScripts.length,
    externalCssBytes,
    signedInApplicationBytes,
    extractedFrontendBytes,
    physicalFrontendBytes:documentBytes+extractedFrontendBytes
  });
}

if(require.main===module)process.stdout.write(`${JSON.stringify(profileFrontendAssets(),null,2)}\n`);

module.exports={profileFrontendAssets};
