'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {assess}=require('../scripts/lib/google-admission-plan.cjs');
const {generate,policy}=require('../scripts/lib/google-admission-rules.cjs');
const day=86400000,asOf=500*day;
const row=(name,uid,age)=>({name,indexName:name,uid,lastLogin:age==null?null:asOf-age*day});
function input(){return{existing:[row('Doomsday126','owner',1),row('River','first',100),row('Stone','second',101),row('Cove','third')],
  additionalNames:['Archive','Cove'],canonicalCount:0,fencesReconciled:true,inventoryComplete:true,asOf};}
test('recency prioritizes linking, never access, public links or reserved names',()=>{
  const data=input(),a=assess(data),b=assess({...data,asOf:asOf+500*day});
  assert.deepEqual(a.summary.cohort,{recent:2,older:1,unknown:1});
  assert.deepEqual(b.summary.cohort,{recent:0,older:3,unknown:1});
  assert.deepEqual(a.plan,b.plan);
  assert.deepEqual(Object.keys(a.plan.names),['archive','cove','doomsday126','river','stone']);
  assert.deepEqual(a.plan.policy,{authority:policy,accepting:false});
  assert.ok(!JSON.stringify(a.summary).includes('River'));
});
test('no automatic cutover on unknown canonical authority, missing bindings or namespace collisions',()=>{
  for(const delta of [{canonicalCount:undefined},{canonicalCount:1},{fencesReconciled:false},{inventoryComplete:false},
    {additionalNames:['RIVER']},{additionalNames:['Ｒiver']},{existing:[row('River','first')]},
    {existing:[...input().existing,row('Other','first')]},{existing:[...input().existing,{...row('Other','q'),indexName:'Cove'}]}]){
    const result=assess({...input(),...delta});assert.equal(result.plan,null);assert.ok(result.summary.blockers.length);
  }
  assert.throws(()=>assess({...input(),existing:[{...row('Other','q'),pin:'redacted'}]}),/redacted/);
});
test('emulator overlay keeps release assets and current read and write restrictions as its base',()=>{
  const tree=generate(),base=require('./firebase/database.rules.background-current.json');
  assert.deepEqual(tree.rules['.read'],false);
  assert.deepEqual(tree.rules.legacyIdentityFences,base.rules.legacyIdentityFences);
  assert.deepEqual(tree.rules.googleAdmission.policy['.write'],false);
  for(const section of ['accountSync','favoriteSlots','backgroundOwnerIndex','wishlist','publicShares','offers','trades','users','authIndex']){
    const walk=(node,target)=>{
      for(const [key,value] of Object.entries(node)){
        if(typeof value==='string'&&['.write','.read'].includes(key))assert.ok(target[key].includes(value),section+key);
        else if(typeof value==='object')walk(value,target[key]);
        else assert.deepEqual(target[key],value);
      }
    };
    walk(base.rules[section],tree.rules[section]);
  }
  assert.ok(Buffer.byteLength(JSON.stringify(tree,null,2))<256*1024);
});
