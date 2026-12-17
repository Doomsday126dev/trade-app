'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),acorn=require('acorn');
const {webcrypto}=require('node:crypto');
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
const source=read('js/app/application.js');
const ast=acorn.parse(source,{ecmaVersion:'latest'});
const window={crypto:webcrypto};
vm.runInNewContext(read('js/domain/requestAccess.js'),{window});
const {googleAdmission:model}=window.PogoDomain;
const {policy}=require('../scripts/lib/google-admission-rules.cjs');
const uid='review-applicant',trainer='Autumn_17',key='googleAdmission/requests/'+uid;
const row={username:trainer,note:'Friday group',status:'pending',requestedAt:1700000000000,reference:'adbe12cdaabb'};
const timestamp={'.sv':'timestamp'};
function harness(){
  let active=true,reads=0,published=0,saved;
  const writes=[];
  const session={ensure(){if(!active)throw Error('Session changed');}};
  const context=vm.createContext({
    cur:'Verifier',db:{},ref:(_db,p)=>p||'root',serverTimestamp:()=>timestamp,googleAdmission:model,
    GOOGLE_REVIEW_ENABLED:true,auth:{currentUser:{uid:'owner'}},protectedOwnerSession:()=>active,
    MULTI_COMMUNITY_ENABLED:false,ownerCanUseCommunityTools:()=>true,
    ensureFirebaseDataProtection:async()=>{},withTimeout:p=>p,providerFailure:code=>Error(code),
    get:async target=>{
      if(target==='googleAdmission/policy')return{val:()=>({authority:policy,accepting:true})};
      assert.equal(target,key);reads++;
      return{exists:()=>!!saved,val:()=>saved};
    },
    update:async(target,value)=>{
      assert.equal(target,'root');
      writes.push(structuredClone(value));
      saved=value[key];
    },
    getLocal:()=>({}),applyTargetedCommunityMembershipLocal(){},saveLocal:()=>{published++;},
    targetedCommunityMembershipUpdates(){return {ok:true,updates:{'communities/river/memberUsernames/Autumn_17':true}};}
  });
  for(const name of ['readGoogleRequest','readGoogleAdmissionPolicy','decideMemberRequest','readPendingGoogleRequests','joinAuthorityCurrent','openGoogleRequest']){
    const node=ast.body.find(n=>n.type==='FunctionDeclaration'&&n.id.name===name);
    assert.ok(node,name);
    vm.runInContext(source.slice(node.start,node.end),context);
  }
  return {context,writes,reads:()=>reads,published:()=>published,retire(){active=false;},
    decide:(status='approved',opts={})=>context.decideMemberRequest(uid,row,status,session,opts)};
}
test('the request reference identifies an application, never a credential',()=>{
  assert.equal(model.AUTHORITY,policy);
  assert.match(model.reference(),/^[0-9a-f]{12}$/);
  assert.equal(model.acceptsName('Bo'),true);
  for(const name of ['','B','Evening Walk','Cove','Trail-2','Late_3','A'.repeat(33)]){
    assert.equal(model.acceptsName(name),['Cove','Trail-2','Late_3'].includes(name));
  }
  for(const delta of [{note:'N'.repeat(281)},{requestedAt:0},{reference:'unverified'},{username:'T'},{status:'waiting'}])
    assert.equal(model.reviewed({...row,...delta}),null);
  assert.equal(model.reviewed({...row,note:'N'.repeat(280)}).note.length,280);
  assert.throws(()=>model.decision('',row,'approved',timestamp));
  assert.throws(()=>model.decision(uid,{...row,status:'denied'},'approved',timestamp));
});
test('approval addresses exactly the Google UID and chosen name, with no PIN or community',async()=>{
  const h=harness();
  await h.decide('approved',{communityIds:['river']});
  assert.deepEqual(h.writes,[{
    [key]:{...row,status:'approved'},
    ['users/'+trainer]:{authUid:uid,loginMethod:'google',joined:timestamp,isOwner:false,isAdmin:false},
    ['authIndex/'+uid]:{username:trainer,isAdmin:false,isOwner:false},
    'googleAdmission/names/autumn_17':uid
  }]);
  assert.equal(h.reads(),1);assert.equal(h.published(),0);
  const d=harness();
  await d.decide('denied');
  assert.deepEqual(d.writes,[{[key]:{...row,status:'denied'}}]);
});
test('changes to the owner session before or after the atomic write stop the review',async()=>{
  for(const phase of ['policy','commit','readback']){
    const h=harness(),method=({policy:'readGoogleAdmissionPolicy',commit:'update',readback:'readGoogleRequest'})[phase];
    const run=h.context[method];
    h.context[method]=async(...args)=>{const v=await run(...args);h.retire();return v;};
    await assert.rejects(h.decide(),/Session changed/);
    assert.equal(h.writes.length,phase==='policy'?0:1);
    assert.equal(h.reads(),phase==='readback'?1:0);assert.equal(h.published(),0);
  }
});
test('an unconfirmed approval does not replay, remove an identity or grant a local role',async()=>{
  for(const next of [null,row,{...row,status:'approved',username:'OtherTrainer'},
    {...row,status:'approved',reference:'123abc789def'},new Error('Read interrupted')]){
    const h=harness();
    h.context.readGoogleRequest=async who=>{assert.equal(who,uid);if(next instanceof Error)throw next;return next;};
    await assert.rejects(h.decide(),/Decision not confirmed|Read interrupted/);
    assert.equal(h.writes.length,1);
    assert.equal(h.published(),0);
  }
  const h=harness(),persist=h.context.update;
  h.context.update=async(...args)=>{await persist(...args);throw Error('Lost reply');};
  await assert.rejects(h.decide(),/Lost reply/);
  assert.equal(h.writes.length,1);
  assert.equal((await h.context.readGoogleRequest(uid)).status,'approved');
  assert.equal(h.published(),0);
});
test('paused requests still permit denial, a missing policy authorizes neither action',async()=>{
  for(const authority of ['',policy]){
    const h=harness();
    const get=h.context.get;
    h.context.get=async target=>target==='googleAdmission/policy'?{val:()=>({authority,accepting:false})}:get(target);
    await assert.rejects(h.decide(),/paused|disabled/);
    assert.equal(h.writes.length,0);
    if(!authority){await assert.rejects(h.decide('denied'),/disabled/);assert.equal(h.writes.length,0);}
    else{await h.decide('denied');assert.equal(h.writes.length,1);}
  }
});
test('the dormant targeted path requires owner access and true membership readback',async()=>{
  for(const value of [null,false,true]){
    const h=harness(),{context}=h;context.MULTI_COMMUNITY_ENABLED=true;
    const read=context.get;
    context.get=async target=>target==='communities/river/memberUsernames/Autumn_17'?
      {exists:()=>value!==null,val:()=>value}:read(target);
    context.ownerCanUseCommunityTools=()=>false;
    await assert.rejects(h.decide('approved',{communityIds:['river']}),/Owner/);
    assert.equal(h.writes.length,0);
    context.ownerCanUseCommunityTools=()=>true;
    const result=h.decide('approved',{communityIds:['river']});
    if(!value)await assert.rejects(result,/Community membership not confirmed/);
    else await result;
    assert.equal(h.writes.length,1);
    assert.equal(h.published(),value?1:0);
  }
});
test('the queue reads only pending applications, renders oldest first, and fails closed on invalid rows',async()=>{
  const h=harness(),{context}=h;
  const later={...row,requestedAt:row.requestedAt+1,username:'Autumn_18'};
  const entries={second:later,first:row};
  context.databaseQuery=(...args)=>args;context.orderByChild=x=>x;context.equalTo=x=>x;
  context.get=async query=>{
    assert.deepEqual(query,['googleAdmission/requests','status','pending']);
    return{val:()=>entries};
  };
  assert.deepEqual(Array.from(await context.readPendingGoogleRequests(),entry=>entry.uid),['first','second']);
  entries.second.status='approved';
  await assert.rejects(context.readPendingGoogleRequests(),/invalid/);
  h.retire();
  await assert.rejects(context.readPendingGoogleRequests(),/required/);
  await assert.rejects(context.readGoogleRequest(uid),/lifecycle/);
});
test('an approval is unusable until the same session verifies matching Google membership',async()=>{
  const proof={status:'unlinked',uid,lifecycleId:'one',policy:{accepting:true}};
  const h=harness(),{context}=h;
  context.cur='';context.auth.currentUser.uid=uid;
  context.providerAuthSnapshot=()=>proof;
  const receipt={...row,status:'approved'};
  const expected={status:'existing',username:trainer,userRecord:{loginMethod:'google'}};
  let opened=0;
  context.activateGoogleResolvedAccount=value=>{assert.equal(value,expected);opened++;};
  for(const altered of [{...expected,username:'OtherTrainer'},{...expected,userRecord:{}},{status:'unlinked'}]){
    context.resolveGoogleAccountBinding=async()=>altered;
    await assert.rejects(context.openGoogleRequest(proof,receipt),/invalid/);assert.equal(opened,0);
  }
  context.resolveGoogleAccountBinding=async()=>expected;
  await context.openGoogleRequest(proof,receipt);assert.equal(opened,1);
  context.readGoogleRequest=async()=>{context.providerAuthSnapshot=()=>({...proof,lifecycleId:'two'});return receipt;};
  assert.equal(await context.openGoogleRequest(proof),null);assert.equal(opened,1);
});
