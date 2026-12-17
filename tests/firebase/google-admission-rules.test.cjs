'use strict';
const {test,before,beforeEach}=require('node:test');
const assert=require('node:assert/strict');
const {db,oauth,pin,now,ok,denied}=require('./google-admission-fixture.cjs');
const {policy}=require('../../scripts/lib/google-admission-rules.cjs');
let owner,old,moderator,guest,other,password;
const proposal=(username='SummerCloud')=>({username,reference:'123abc456def',requestedAt:now,status:'pending',note:'Tuesday group'});
const root='googleAdmission/',queue=root+'requests/';
const get=(who,path)=>db(who,path);
const put=(who,path,value)=>db(who,path,'PUT',value);
const patch=(who,value)=>db(who,'','PATCH',value);
const profile=(who,more={})=>({authUid:who.uid,isAdmin:false,isOwner:false,...more});

before(async()=>{
  owner=await pin('owner');old=await pin('returning');moderator=await pin('moderator');
  password=await pin('no-membership');guest=await oauth('new-google');other=await oauth('other-google');
});
beforeEach(async()=>{
  await ok(put('fixture','',{
    users:{Doomsday126:profile(owner,{isOwner:true,isAdmin:true}),Coordinator:profile(moderator,{isAdmin:true}),
      Returning:profile(old,{authVersion:1,pinHashed:true,pin:'fixture-verifier',authEmail:'returning@example.test'})},
    loginDirectory:{Returning:{authReady:true,authVersion:1}},
    admins:{[owner.uid]:true,[moderator.uid]:true},
    authIndex:{[owner.uid]:{username:'Doomsday126'},[old.uid]:{username:'Returning'},[moderator.uid]:{username:'Coordinator'}},
    googleAdmission:{policy:{authority:policy,accepting:true},names:{doomsday126:'reserved',returning:'reserved',coordinator:'reserved'}},
    wishlist:{Returning:{Lugia:'M'}},offers:{Returning:{existing:{from:'Coordinator'}}},
    accountSync:{[old.uid]:{profile:{state:'kept'}}},publicShares:{Returning:{version:2,username:'Returning'}}
  }));
});
async function apply(who=guest,username){
  await ok(put(who,queue+who.uid,proposal(username)));
  return ok(get(who,queue+who.uid));
}
function grant(who,request){
  return {
    [queue+who.uid]:{...request,status:'approved'},
    [root+'names/'+request.username.toLowerCase()]:who.uid,
    ['authIndex/'+who.uid]:{username:request.username,isAdmin:false,isOwner:false},
    ['users/'+request.username]:profile(who,{loginMethod:'google',joined:now})
  };
}
test('Google identity starts with a private application and no membership',async()=>{
  const request=await apply();
  assert.equal(request.status,'pending');
  await denied(get(owner,queue));
  assert.equal((await ok(db(owner,queue,'GET',undefined,{orderBy:'status',equalTo:'pending'})))[guest.uid].username,request.username);
  for(const actor of [null,other,old,moderator])await denied(get(actor,queue+guest.uid));
  await denied(get(guest,queue));
  assert.equal(await ok(get(guest,'authIndex/'+guest.uid)),null);
  assert.equal((await ok(get(null,'publicShares/Returning'))).username,'Returning');
});
test('only the protected owner can commit the complete Google membership',async()=>{
  const request=await apply(),batch=grant(guest,request);
  for(const actor of [null,other,old,guest,moderator])await denied(patch(actor,batch));
  for(const omitted of Object.keys(batch)){
    const partial={...batch};delete partial[omitted];await denied(patch(owner,partial));
    assert.equal(await ok(get('fixture','users/'+request.username)),null);
    assert.equal((await ok(get(guest,queue+guest.uid))).status,'pending');
  }
  await ok(patch(owner,batch));
  const account=await ok(get(guest,'users/'+request.username));
  assert.deepEqual(Object.keys(account).sort(),['authUid','isAdmin','isOwner','joined','loginMethod']);
  assert.equal(account.authUid,guest.uid);
  assert.equal((await ok(get(guest,'authIndex/'+guest.uid))).username,request.username);
  assert.equal(await ok(get(null,'loginDirectory/'+request.username)),null);
  await ok(put(guest,'wishlist/'+request.username,{HoOh:'H'}));
  await ok(put(guest,'users/'+request.username+'/bio','Trade group'));
  await denied(get(guest,'wishlist/Returning'));
  await denied(put(guest,'users/'+request.username+'/isAdmin',true));
  await denied(patch(owner,batch));
});

test('the old anonymous and PIN creation routes are closed, even to a signed-in admin',async()=>{
  const legacy={username:'NoExistingRecord',requestedAt:Date.now(),status:'pending',note:''};
  for(const actor of [null,owner,password]){
    await denied(put(actor,'requests/req_200_abc',legacy));
    await denied(put(actor,'users/NoExistingRecord',profile(password,{pinHashed:true})));
    await denied(put(actor,'authIndex/'+password.uid,{username:legacy.username}));
    await denied(put(actor,'loginDirectory/NoExistingRecord',{authVersion:1,authReady:true}));
  }
  await denied(put(password,queue+password.uid,proposal()));
  await ok(put('fixture','requests/req_222_abc',legacy));
  await denied(put(owner,'requests/req_222_abc/status','approved'));
  await ok(put(owner,'requests/req_222_abc/status','denied'));
  await ok(put(old,'users/Returning/bio','Current trainer'));
  await ok(put(owner,'loginDirectory/Returning',{authVersion:1,authReady:true}));
});
test('pending Google, unapproved password and denied applicants cannot use member-only data',async()=>{
  const request=await apply();
  await ok(put(owner,queue+guest.uid,{...request,status:'denied'}));
  assert.equal((await ok(get(guest,queue+guest.uid))).status,'denied');
  await denied(put(guest,queue+guest.uid,proposal()));
  await denied(patch(owner,grant(guest,request)));
  await apply(other,'WinterCloud');
  for(const actor of [guest,other,password]){
    for(const path of ['users/Returning','users','authIndex/'+old.uid,'wishlist/Returning','offers','trades','accountSync/'+actor.uid,
      'accountSync/'+old.uid,'favoriteSlots/'+actor.uid,'backgroundOwnerIndex/'+actor.uid,'userCommunities/'+actor.uid,'requests']){
      await denied(get(actor,path));
    }
    await denied(put(actor,'offers/Returning/extra',{from:'SummerCloud'}));
    await denied(put(actor,'_ping',123));
    await denied(put(actor,'wishlist/SummerCloud',{Lugia:'H'}));
    await denied(put(actor,'publicShares/SummerCloud',{version:2,username:'SummerCloud'}));
  }
});
test('lastSeen and same-owner index repair preserve the authoritative role',async()=>{
  const key='authIndex/'+old.uid;
  await ok(put(old,key+'/lastSeen',now));
  for(const field of ['isOwner','isAdmin'])await denied(put(old,key+'/'+field,true));
  await ok(put('fixture',key,null));
  assert.equal(await ok(get(old,key)),null);
  assert.equal(await ok(get(old,'users/Returning/authUid')),old.uid);
  await ok(put(old,key,{username:'Returning',isAdmin:false,isOwner:false,lastSeen:now}));
  assert.deepEqual(await ok(get(old,'wishlist/Returning')),{Lugia:'M'});
  assert.equal(await ok(get('fixture','admins/'+old.uid)),null);
});

test('admissions require an explicit authority, independent of the PIN directory',async()=>{
  await ok(put('fixture',root+'policy',null));
  await denied(put(guest,queue+guest.uid,proposal()));
  await denied(get(guest,queue+guest.uid));
  assert.equal(await ok(get(old,'users/Returning/authUid')),old.uid);
  assert.deepEqual(await ok(get(old,'wishlist/Returning')),{Lugia:'M'});
  assert.equal(await ok(get('fixture',queue+guest.uid)),null);
});

test('case-folded names cover former users, retained orphan data and earlier approvals',async()=>{
  for(const name of ['Returning','reTurning','DOOMSDAY126','coordinator'])await denied(put(guest,queue+guest.uid,proposal(name)));
  await ok(put('fixture','wishlist/OlderName',{Lugia:'H'}));
  await denied(put(guest,queue+guest.uid,proposal('OlderName')));
  const one=await apply(guest,'SpringMist'),two=await apply(other,'springmist');
  await ok(patch(owner,grant(guest,one)));
  await denied(patch(owner,grant(other,two)));
  assert.equal((await ok(get(other,queue+other.uid))).status,'pending');
  for(const key of ['authIndex/'+other.uid,'users/springmist'])assert.equal(await ok(get('fixture',key)),null);
  await denied(put(guest,'loginDirectory/SpringMist',{authReady:true}));
  await denied(put(owner,'loginDirectory/SpringMist',{authReady:true}));
});
test('approval cannot carry a PIN, change the proposed trainer or reassign a member',async()=>{
  const pending=await apply(),edits=grant(guest,pending),user='users/'+pending.username;
  for(const key of ['pin','authEmail','authVersion','pinHashed','legacyAccessConfigured','secretNote']){
    await denied(patch(owner,{...edits,[user]:{...edits[user],[key]:true}}));
  }
  await denied(patch(owner,grant(guest,{...pending,username:'AnotherName'})));
  await denied(patch(owner,{...edits,[user]:{...edits[user],authUid:other.uid}}));
  await ok(patch(owner,edits));
  for(const actor of [guest,owner]){
    await denied(put(actor,user+'/loginMethod',null));
    await denied(put(actor,user+'/pinHashed',true));
    await denied(put(actor,user+'/authUid',other.uid));
    await denied(put(actor,'authIndex/'+guest.uid+'/username','Returning'));
    await denied(put(actor,root+'names/summercloud',other.uid));
  }
});
test('a withdrawn request and its stale approval cannot replace a newer request',async()=>{
  const pending=await apply();
  await denied(put(other,queue+guest.uid,null));
  await ok(put(guest,queue+guest.uid,null));
  assert.equal(await ok(get(guest,queue+guest.uid)),null);
  await denied(patch(owner,grant(guest,pending)));
  await ok(put(guest,queue+guest.uid,{...proposal(),reference:'654def123abc'}));
  await denied(patch(owner,grant(guest,pending)));
  assert.equal((await ok(get(guest,queue+guest.uid))).reference,'654def123abc');
});
test('closed admissions preserve approved sign-in and outstanding requests, new requests and identity changes stop',async()=>{
  const pending=await apply();
  for(const actor of [owner,guest])await denied(put(actor,root+'policy/accepting',false));
  await ok(put('fixture',root+'policy/accepting',false));
  await denied(put(other,queue+other.uid,proposal('OtherOne')));
  await denied(patch(owner,grant(guest,pending)));
  assert.equal((await ok(get(guest,queue+guest.uid))).status,'pending');
  assert.deepEqual(await ok(get(old,'wishlist/Returning')),{Lugia:'M'});
  await ok(put('fixture',root+'policy/accepting',true));
  await ok(patch(owner,grant(guest,pending)));
  await ok(put('fixture',root+'policy/accepting',false));
  assert.equal((await ok(get(guest,'users/SummerCloud'))).authUid,guest.uid);
});
test('retain the legacy identity fence and preexisting UID data even with a valid Google session',async()=>{
  const pending=await apply();
  for(const key of ['legacyIdentityFences','accountSync','userCommunities','favoriteSlots','backgroundOwnerIndex']){
    const path=key+'/'+guest.uid;
    await ok(put('fixture',path,{reserved:true}));
    await denied(patch(owner,grant(guest,pending)));
    await ok(put('fixture',path,null));
  }
  await ok(put('fixture','legacyIdentityFences/'+owner.uid,{reserved:true}));
  await denied(patch(owner,grant(guest,pending)));
  await ok(put('fixture','legacyIdentityFences/'+owner.uid,null));
  await ok(patch(owner,grant(guest,pending)));
});
test('Google linking and return sign-in preserve existing credential, UID, private records and public URL',async()=>{
  const before=await ok(get('fixture',''));
  const linked=await oauth('returning-google',old);
  const google=await oauth('returning-google');
  const legacy=await pin('returning','314159','signInWithPassword');
  for(const who of [linked,google,legacy]){
    assert.equal(who.uid,old.uid);
    assert.equal((await ok(get(who,'authIndex/'+who.uid))).username,'Returning');
    assert.equal((await ok(get(who,'users/Returning'))).authUid,old.uid);
    assert.deepEqual(await ok(get(who,'wishlist/Returning')),before.wishlist.Returning);
    assert.deepEqual(await ok(get(who,'accountSync/'+who.uid)),before.accountSync[old.uid]);
    await denied(put(who,queue+who.uid,proposal('NewIdentity')));
  }
  assert.deepEqual(await ok(get(null,'publicShares/Returning')),before.publicShares.Returning);
  assert.deepEqual(await ok(get('fixture','')),before);
});
