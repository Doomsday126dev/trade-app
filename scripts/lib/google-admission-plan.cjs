'use strict';
// Pure, offline readiness assessment. Input is a redacted inventory, never
// credential material. No network access, writes, Firebase client or user export.
const {policy}=require('./google-admission-rules.cjs');
const valid=(name,limit=64)=>typeof name==='string'&&name.trim()===name&&name.length>0&&name.length<=limit&&!/[.#$\[\]\/\x00-\x1f\x7f]/.test(name);
function assess({existing,additionalNames,canonicalCount,fencesReconciled,inventoryComplete,asOf}={}){
  if(!Array.isArray(existing)||!Array.isArray(additionalNames)||!Number.isSafeInteger(asOf))throw Error('Expected a dated, redacted inventory');
  const blockers=new Set(),names=new Map(),users=new Set(),uids=new Set();
  const cohort={recent:0,older:0,unknown:0};
  if(inventoryComplete!==true)blockers.add('incomplete-inventory');
  if(canonicalCount!==0)blockers.add('verify-or-retain-canonical-authority');
  if(fencesReconciled!==true)blockers.add('check-identity-fences');
  function reserve(name){
    if(!valid(name)){blockers.add('invalid-handle');return;}
    // Include compatibility spellings that could otherwise normalize into a new ASCII name.
    for(const spelling of [name,name.normalize('NFKC')]){
      if(!valid(spelling)){blockers.add('invalid-normalization');continue;}
      const folded=spelling.toLowerCase();
      if(names.has(folded)&&names.get(folded)!==name)blockers.add('name-collision');
      names.set(folded,name);
    }
  }
  for(const row of existing){
    if(!row||Object.getPrototypeOf(row)!==Object.prototype||
      !Object.keys(row).every(key=>['name','uid','indexName','lastLogin'].includes(key)))throw Error('Provide only redacted ownership and sign-in metadata');
    const {name,uid,indexName,lastLogin}=row;
    if(!valid(uid,128)||
      name!==indexName||uids.has(uid)||users.has(name))blockers.add('verify-reciprocal-ownership');
    users.add(name);uids.add(uid);reserve(name);
    if(!Number.isSafeInteger(lastLogin)||lastLogin<=0||lastLogin>asOf)cohort.unknown++;
    else if(asOf-lastLogin>100*86400000)cohort.older++;
    else cohort.recent++;
  }
  if(!users.has('Doomsday126'))blockers.add('verify-owner');
  for(const handle of additionalNames)reserve(handle);
  // Only the count changes with recency. Every handle stays reserved.
  const summary={cohort,reserved:names.size,blockers:[...blockers]};
  if(blockers.size)return{summary,plan:null};
  return{summary,plan:{policy:{authority:policy,accepting:false},
    names:Object.fromEntries([...names.keys()].sort().map(name=>[name,'reserved']))}};
}
module.exports={assess};
