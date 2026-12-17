const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const acorn=require('acorn');

const source=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
function messages(script){
  const calls=[];
  function visit(node){
    if(!node||typeof node!=='object')return;
    const callee=node.callee;
    if(node.type==='CallExpression'&&callee?.object?.name==='console')calls.push(node);
    for(const child of Object.values(node))visit(child);
  }
  visit(acorn.parse(script,{ecmaVersion:'latest',sourceType:'module',locations:true}));
  return calls;
}
test('browser support logs have constant labels and only bounded sync categories as optional context',()=>{
  const inline=[...source('index.html').matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(match=>match[1]).filter(s=>s.trim());
  assert.ok(inline.length>0);
  const errors=[];
  const entries=['js/app/application.js','js/app/publicShareApp.js','sw.js'].map(file=>[file,source(file)]);
  for(const [file,js] of [...entries,...inline.map((js,i)=>['inline-'+i,js])]){
    for(const call of messages(js)){
      const [label,extra]=call.arguments;
      const bounded=!extra||extra.type==='CallExpression'&&extra.callee.object?.name==='accountSyncRuntimeData'&&
        extra.callee.property.name==='diagnosticCode'&&extra.arguments.length===2&&
        extra.arguments[1].type==='Literal'&&/^account-sync\/[a-z0-9-]{1,80}$/.test(extra.arguments[1].value);
      if(label?.type!=='Literal'||typeof label.value!=='string'||call.arguments.length>2||!bounded)
        errors.push(file+' line '+call.loc.start.line);
    }
  }
  assert.deepEqual(errors,[]);
});
