'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');

test('smoke guidance and historical instructions contain no inline test PINs',()=>{
  for(const name of ['TESTING.md','PILOT-ROLLOUT.md','MAINTENANCE-LOG.md']){
    const text=readFileSync(join(__dirname,'..','docs',name),'utf8');
    // On failure report a filename only. Never echo a possible credential.
    assert.equal(/\bPOGO_TEST_PIN\s*=\s*["']?\d{4,8}\b/.test(text),false,name);
  }
});

test('the visual suite never reads a production sign-in credential from the environment',()=>{
  for(const file of ['visual-smoke.spec.js','helpers/login-transport.cjs']){
    const text=readFileSync(join(__dirname,file),'utf8');
    assert.equal(/\bPOGO_TEST_(?:USER|PIN)\b/.test(text),false,file);
  }
});
