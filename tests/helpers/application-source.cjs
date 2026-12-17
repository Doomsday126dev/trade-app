'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const acorn=require('acorn');

// Test the declaration itself, independently of the next comment or variable.
const app=readFileSync(path.resolve(__dirname,'../../js/app/application.js'),'utf8');
const declarations=acorn.parse(app,{ecmaVersion:'latest'}).body;
function appFunction(name){
  const matches=declarations.filter(node=>node.type==='FunctionDeclaration'&&node.id.name===name);
  assert.equal(matches.length,1,`Expected one top-level application function named ${name}`);
  return app.slice(matches[0].start,matches[0].end);
}
module.exports={appFunction};
