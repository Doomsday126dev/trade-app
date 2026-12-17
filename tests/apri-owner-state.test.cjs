'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const app=fs.readFileSync(path.join(__dirname,'../js/app/application.js'),'utf8');
function section(a,b){
  const start=app.indexOf(a),end=app.indexOf(b,start);
  assert(start>=0&&end>start);
  return app.slice(start,end);
}
// Real application state transitions, with in-memory database and identity
// boundaries. No Auth client, network, credentials or durable storage.
function setup(){
  let valid=true;
  const operations=[];
  const data={users:{Review:{isAdmin:true,isOwner:true},River:{joined:1234,authVersion:1,friendCode:'original',specialTradeBoard:['kept']}},
    loginDirectory:{},requests:{nearby:{username:'Fern',status:'pending'}},wishlist:{Review:{Seel:'M'}},dynamax:{},gmax:{},costumes:{}};
  const cache=structuredClone(data),responses={};
  const methods={
    db:{},fbOn:true,cur:'Review',OWNER:'Review',allData:data,MULTI_COMMUNITY_ENABLED:false,
    ownerLoginSession:()=>valid?{current:()=>valid,ensure(){if(!valid)throw Error('Session changed');}}:null,
    readLegacyProvisioningFreeze:async()=>null,
    legacyProvisioningFreezeDomain:{existingIdentityRepairDecision:()=>({ok:true})},
    authenticationReadinessDomain:{legacyRepairDecision:({currentUid})=>({allowed:!currentUid})},
    isSixDigitPin:v=>/^\d{6}$/.test(v),hashPin:async()=>'synthetic-hash',authEmail:()=>'',ownerCanUseCommunityTools:()=>false,
    provisionFreshFirebaseAuthForTrainer:async username=>{operations.push('provision '+username);return{uid:'synthetic',created:true,idToken:'fake',version:2};},
    normalizedUserRecord:(u,prev,fields)=>({...prev,...fields}),
    authVersionForUser:record=>record?.authVersion||1,
    ordinaryProfileFields:d=>d,accountSyncPreserveLegacyBoard:async()=>false,
    establishedAccountResetBlocked:u=>!!data.users[u]?.authUid,
    normalizedLoginDirectoryRecord:(u,r)=>({authReady:!!r.authUid,authVersion:r.authVersion}),
    getLocal:()=>structuredClone(cache),saveLocal:value=>{operations.push('saved');Object.assign(cache,structuredClone(value));return true;},
    normalizeData:value=>value,refreshAll(){},populateLoginUsers(){},saveSyncQueue(){},showSyncDot(){},syncQueue:{},
    ref:(_db,key='')=>key,withTimeout:async promise=>promise,
    update:async(key,fields)=>{
      const names=Object.keys(fields).map(f=>[key,f].filter(Boolean).join('/'));
      operations.push(names);
      for(const field in fields){
        const parts=[key,field].filter(Boolean).join('/').split('/');
        const record=parts.slice(0,2).join('/');
        if(parts.length===3)(responses[record]??={})[parts[2]]=fields[field];
        else responses[record]=fields[field];
      }
    },
    set:async(key,val)=>{operations.push([key]);responses[key]=val;},
    get:async key=>({exists:()=>!!responses[key],val:()=>responses[key]})
  };
  const context=vm.createContext(methods);
  vm.runInContext(section('async function writeUserStrict','function generatedFirstTimePin'),context);
  return{c:context,operations,data,cache,responses,retire(){valid=false;}};
}
// New membership is tested at the Google approval boundary, including lost acknowledgements.
test('an in-flight repair stops before writing if the trainer has since linked a login',async()=>{
  const {c,operations,data}=setup();
  c.provisionFreshFirebaseAuthForTrainer=async()=>{
    data.users.River.authUid='already-linked';
    return{uid:'synthetic',version:2};
  };
  await assert.rejects(c.repairMemberAccount('River',{pin:'314159'}));
  assert(!operations.some(Array.isArray));
  assert(!operations.includes('saved'));
});
test('an account switch during a repair prevents local publication',async()=>{
  const {c,retire,operations}=setup();
  c.update=async()=>retire();
  c.get=async()=>{operations.push('read');return{exists:()=>true,val:()=>({authUid:'synthetic'})};};
  await assert.rejects(c.repairMemberAccount('River',{pin:'314159'}));
  assert.deepEqual(operations,['provision River']);
});
test('a first-use PIN change keeps unrelated profile and want edits made during the write',async()=>{
  const {c,cache,operations}=setup();
  const write=c.update;
  c.update=async(key,fields)=>{
    await write(key,fields);
    cache.wishlist.Review.Pichu='L';
    cache.users.River.friendCode='updated';
  };
  const patch={authUid:'synthetic',authVersion:2,pin:'synthetic-hash',pinHashed:true};
  await c.writeUserStrict('River',patch);
  assert.equal(cache.users.River.authUid,'synthetic');
  assert.equal(cache.users.River.friendCode,'updated');
  assert.equal(cache.wishlist.Review.Pichu,'L');
  assert.deepEqual(cache.users.River.specialTradeBoard,['kept']);
  const writes=operations.filter(Array.isArray);
  assert.equal(writes.length,1);
  assert.deepEqual(writes[0].sort(),['loginDirectory/River',...Object.keys(patch).map(k=>'users/River/'+k)].sort());
});

test('successful repair publishes only the login fields and keeps any new queued work',async()=>{
  const {c,operations,cache}=setup(),read=c.get;
  const item={kind:'set',path:'users/River',data:{friendCode:'later'}};
  c.get=async key=>{
    c.syncQueue[item.path]=item;
    cache.users.River.friendCode='later';
    return read(key);
  };
  const result=await c.repairMemberAccount('River',{pin:'314159'});
  assert.equal(result.user.authUid,'synthetic');
  assert.equal(result.pin,'314159');
  assert.equal(cache.loginDirectory.River.authReady,true);
  assert.equal(cache.users.River.friendCode,'later');
  assert.deepEqual(cache.users.River.specialTradeBoard,['kept']);
  assert.equal(c.syncQueue[item.path],item);
  assert(!operations.flat().includes('users/River'));
});
test('directory-only repair does not change or reissue a bound PIN',async()=>{
  const {c,data,cache,operations}=setup();
  Object.assign(data.users.River,{authUid:'linked',pin:'stored',authVersion:2});
  Object.assign(cache.users.River,data.users.River);
  const result=await c.repairMemberAccount('River');
  assert.equal(result.user.authUid,'linked');
  assert.equal(result.pin,'');
  assert.equal(cache.users.River.pin,'stored');
  assert(!operations.includes('provision River'));
  assert(!operations.flat().includes('users/River/pin'));
});
test('a dropped confirmation for repair leaves the previous cache and allows retry',async()=>{
  const {c,cache}=setup(),read=c.get;
  c.get=async key=>key.startsWith('loginDirectory/')?{exists:()=>false}:read(key);
  await assert.rejects(c.repairMemberAccount('River',{pin:'314159'}));
  assert.equal(cache.users.River.authUid,undefined);
  c.get=read;
  await c.repairMemberAccount('River',{pin:'314159'});
  assert.equal(cache.users.River.authUid,'synthetic');
});
test('denied recovery leaves the profile and the identity alone',async()=>{
  const {c,operations}=setup();
  c.update=async()=>{throw Object.assign(new Error('Denied'),{code:'PERMISSION_DENIED'});};
  await assert.rejects(c.repairMemberAccount('River',{pin:'314159'}),/Denied/);
  assert.deepEqual(operations,['provision River']);
});
test('provider-only and pending login records cannot enter first-time repair',async()=>{
  for(const mode of ['provider','google','missing','pending']){
    const {c,data,operations}=setup();
    if(mode==='provider')data.users.River.identityKind='provider_only';
    else if(mode==='google')data.users.River.loginMethod='google';
    else if(mode==='missing')delete data.users.River;
    else c.syncQueue['loginDirectory/River']={path:'loginDirectory/River',kind:'set',data:{authVersion:3}};
    await assert.rejects(c.repairMemberAccount('River',{pin:'314159'}));
    assert.deepEqual(operations,[]);
  }
});
test('a stalled first login has one deadline and can be retried after an interruption',async()=>{
  const f=setup(),c=f.c;
  let timer,clears=0,attempts=0;
  const events=[];
  Object.assign(c,{
    AbortController,AUTH_VERSION_SCAN_LIMIT:12,firebaseAuthConfigured:()=>true,FIREBASE_API_KEY:'fixture',
    setTimeout(fn,ms){timer=fn;events.push(ms);return 7;},
    clearTimeout(id){assert.equal(id,7);clears++;},
    fetch:async(_url,{signal})=>{
      attempts++;
      if(attempts>1)return{ok:true,json:async()=>({localId:'fresh'})};
      return new Promise((_,reject)=>signal?.addEventListener('abort',()=>reject(Error('Request interrupted'))));
    }
  });
  vm.runInContext(section('async function provisionFirebaseAuthForTrainer','async function readLegacyProvisioningFreeze')+
    section('async function provisionFreshFirebaseAuthForTrainer','function authVersionCandidates'),c);
  const task=c.provisionFreshFirebaseAuthForTrainer('River','314159');
  assert.deepEqual(events,[15000]);
  timer();
  await assert.rejects(task,/Request interrupted/);
  assert.equal(clears,1);
  assert.equal((await c.provisionFreshFirebaseAuthForTrainer('River','271828')).uid,'fresh');
  assert.equal(clears,2);
  assert.equal(attempts,2);
});
test('a retired owner cannot continue the same first-use request',async()=>{
  const {c,retire}=setup();let attempts=0;
  Object.assign(c,{AbortController,setTimeout,clearTimeout,AUTH_VERSION_SCAN_LIMIT:12,
    provisionFirebaseAuthForTrainer:async()=>{attempts++;retire();return{exists:true};}});
  vm.runInContext(section('async function provisionFreshFirebaseAuthForTrainer','function authVersionCandidates'),c);
  await assert.rejects(c.provisionFreshFirebaseAuthForTrainer('River','314159'));
  assert.equal(attempts,1);
});
