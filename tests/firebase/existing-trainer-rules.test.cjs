'use strict';
const {test,before,beforeEach}=require('node:test'),assert=require('node:assert/strict');
const {db,oauth,pin,now,ok,denied}=require('./google-admission-fixture.cjs');
const {existingTrainerRules}=require('../../scripts/lib/existing-trainer-rules.cjs');
const base=require('./database.rules.background-current.json');
const roster=(user,admin=false)=>({authUid:user.uid,isOwner:admin,isAdmin:admin,authVersion:1});
const put=(user,path,data)=>db(user,path,'PUT',data);
const request={status:'pending',username:'NewTrainer',note:'',requestedAt:1700000000000};
let current,owner,waiting,guest,prior;
before(async()=>{
  current=await pin('current');owner=await pin('operator');waiting=await pin('waiting');guest=await oauth('cloud');
  prior=await pin('prior');
});
beforeEach(async()=>{
  await ok(put('fixture','',{
    users:{Current:roster(current),Owner:roster(owner,true),Prior:roster(prior)},
    admins:{[owner.uid]:true},
    authIndex:{[owner.uid]:{username:'Owner'},[current.uid]:{username:'Current'}},
    loginDirectory:{Current:{authReady:true,authVersion:1}},
    requests:{req_1700000000000_abc:request},
    wishlist:{Current:{Eevee:'M'}},offers:{Current:{older:{from:'Prior'}}},
    publicShares:{Current:{username:'Current',version:2}}
  }));
});
test('only the three reviewed writes change and all original predicates remain necessary',()=>{
  const copy=existingTrainerRules();
  for(const [p,key] of [['users','$username'],['loginDirectory','$username'],['requests','$id']]){
    const original=base.rules[p][key]['.write'];
    assert.ok(copy.rules[p][key]['.write'].endsWith(' && ('+original+')'));
    copy.rules[p][key]['.write']=original;
  }
  assert.deepEqual(copy,base);
});
test('neither the owner nor a fresh login can create a trainer, including a combined onboarding update',async()=>{
  for(const actor of [owner,waiting,guest]){
    await denied(put(actor,'users/NewTrainer',roster(waiting)));
    await denied(put(actor,'loginDirectory/NewTrainer',{authReady:true,authVersion:1}));
    await denied(put(actor,'authIndex/'+waiting.uid,{username:'NewTrainer'}));
    await denied(db(actor,'','PATCH',{'users/NewTrainer':roster(waiting),'loginDirectory/NewTrainer':{authReady:true,authVersion:1}}));
  }
  for(const path of ['users/NewTrainer','loginDirectory/NewTrainer','authIndex/'+waiting.uid])assert.equal(await ok(db('fixture',path)),null);
});
test('legacy requests stay pending, approval and new requests are blocked, denial still works',async()=>{
  const key='requests/req_1700000000000_abc';
  await denied(put(null,'requests/req_1700000000001_xyz',{...request,requestedAt:now}));
  await denied(put(owner,key+'/status','approved'));
  await denied(put(guest,'googleAdmission/requests/'+guest.uid,{...request,requestedAt:now}));
  assert.deepEqual(await ok(db('fixture',key)),request);
  await ok(put(owner,key+'/status','denied'));
});
test('a connected Google identity and the original password both retain the same UID and private records',async()=>{
  const google=await oauth('sky',current);
  assert.equal(google.uid,current.uid);
  const again=await oauth('sky');
  assert.equal(again.uid,current.uid);
  const password=await pin('current','314159','signInWithPassword');
  for(const session of [again,password]){
    assert.equal(session.uid,current.uid);
    assert.equal((await ok(db(session,'authIndex/'+current.uid))).username,'Current');
    assert.equal((await ok(db(session,'users/Current'))).authUid,current.uid);
    assert.deepEqual(await ok(db(session,'wishlist/Current')),{Eevee:'M'});
    await ok(put(session,'users/Current/lastSeen',now));
    await denied(db(session,'users/Owner'));
  }
  assert.deepEqual(await ok(db('fixture','offers/Current')),{older:{from:'Prior'}});
});
test('missing directory and index can be repaired for an existing UID only',async()=>{
  await ok(put(owner,'loginDirectory/Prior',{authReady:true,authVersion:1}));
  await ok(put(prior,'authIndex/'+prior.uid,{username:'Prior'}));
  await denied(put(guest,'authIndex/'+guest.uid,{username:'Prior'}));
  await denied(put(owner,'users/Current/authUid',guest.uid));
  assert.equal((await ok(db(null,'loginDirectory/Prior'))).authVersion,1);
});
test('public projection stays available by exact link, private paths stay owner-only',async()=>{
  assert.deepEqual(await ok(db(null,'publicShares/Current')),{username:'Current',version:2});
  for(const who of [null,guest,waiting]){
    for(const path of ['users/Current','authIndex/'+current.uid,'wishlist/Current','publicShares'])await denied(db(who,path));
  }
});

test('each trainer can refresh only their own private Google report and the owner can read it',async()=>{
  const path='authIndex/'+current.uid;
  for(const linked of [false,true]){
    await ok(db(current,path,'PATCH',{googleLink:{linked,checkedAt:{'.sv':'timestamp'}}}));
    const row=await ok(db(owner,path));
    assert.equal(row.username,'Current');
    assert.deepEqual(Object.keys(row.googleLink).sort(),['checkedAt','linked']);
    assert.equal(row.googleLink.linked,linked);
    assert.ok(Number.isSafeInteger(row.googleLink.checkedAt));
    assert.deepEqual(await ok(db(current,path)),row);
    await denied(db(prior,path+'/googleLink'));
    await denied(db(guest,path+'/googleLink'));
    await denied(db(prior,path,'PATCH',{googleLink:{linked:!linked,checkedAt:{'.sv':'timestamp'}}}));
    assert.deepEqual(await ok(db(owner,path)),row);
  }
  assert.deepEqual(await ok(db('fixture','loginDirectory/Current')),{authReady:true,authVersion:1});
  assert.deepEqual(await ok(db('fixture','users/Current')),roster(current));
  assert.deepEqual(await ok(db('fixture','publicShares/Current')),{username:'Current',version:2});
  assert.deepEqual(await ok(db('fixture','wishlist/Current')),{Eevee:'M'});
});
