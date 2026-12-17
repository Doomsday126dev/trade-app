'use strict';
// Local review only. This file generates emulator input, never production rules.
// Start from the audited current schema or stop. In particular, do not carry
// forward a stale public-share, account-sync, favorite or identity fence.
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const input=path.resolve(__dirname,'../../tests/firebase/database.rules.background-current.json');
const baseline='d6004fb40c25fea92da61f611764f4f84298ba519f153d88160e1b2488b10c5b';
const policy='google-reviewed-rtdb-v1';
const ownerName='Doomsday126';
const both=(...parts)=>parts.map(x=>'('+x+')').join(' && ');
const either=(...parts)=>parts.map(x=>'('+x+')').join(' || ');
const signed='auth != null';
const google="auth.token.firebase.sign_in_provider === 'google.com'";
const admin="root.child('admins').child(auth.uid).val() === true";
const clear=uid=>`!root.child('legacyIdentityFences').child(${uid}).exists()`;
const user=name=>`root.child('users').child(${name})`;
const index=uid=>`root.child('authIndex').child(${uid})`;
const username=index('auth.uid')+".child('username').val()";
const identity=user(username);
const method=profile=>`${profile}.child('loginMethod').val() === 'google'`;
const permitted=profile=>either('!('+method(profile)+')',google);
const member=both(signed,`${index('auth.uid')}.child('username').isString()`,
  `${identity}.child('authUid').val() === auth.uid`,permitted(identity));
const owner=both(member,admin,`${username} === '${ownerName}'`,clear('auth.uid'));
const authority=`root.child('googleAdmission/policy/authority').val() === '${policy}'`;
const accepting=both(authority,"root.child('googleAdmission/policy/accepting').val() === true");
const unbound=uid=>both(`!${index(uid)}.exists()`,clear(uid),
  ...['admins','accountSync','backgroundOwnerIndex','favoriteSlots','userCommunities'].map(k=>`!root.child('${k}').child(${uid}).exists()`));
const validName=name=>both(`${name}.matches(/^[A-Za-z0-9][A-Za-z0-9_-]{1,31}$/)`,
  ...[ownerName,'constructor','prototype','toString','valueOf','hasOwnProperty','toLocaleString','isPrototypeOf','propertyIsEnumerable'].map(x=>`${name}.toLowerCase() !== '${x.toLowerCase()}'`));
const free=name=>both(validName(name),`!root.child('googleAdmission/names').child(${name}.toLowerCase()).exists()`,
  ...['users','loginDirectory','publicShares','wishlist','dynamax','gmax','costumes','have','offers','pendingDecrements'].map(k=>`!root.child('${k}').child(${name}).exists()`));
const request=uid=>`root.child('googleAdmission/requests').child(${uid})`;
const requested=uid=>`${request(uid)}.child('username').val()`;
const after='newData.parent().parent()';
const afterRequest='newData.parent().parent().parent()';

// An approver writes all four locations at once. Each new member/index/name
// requires the same pending -> approved transition. The request in turn checks
// every new immutable binding using the post-update root.
function transition(uid,name,post){
  return both(owner,accepting,`${request(uid)}.child('status').val() === 'pending'`,
    `${requested(uid)} === ${name}`,`${post}.child('googleAdmission/requests').child(${uid}).child('status').val() === 'approved'`);
}
function requestRules(note){
  const name="newData.child('username').val()",status="newData.child('status').val()";
  const applicant=both(signed,google,'auth.uid === $uid',clear('$uid'));
  const first=both(applicant,accepting,'!data.exists()',unbound('$uid'),`${status} === 'pending'`,free(name),
    "newData.child('requestedAt').val() === now");
  const withdraw=both(applicant,authority,"data.child('status').val() === 'pending'",'!newData.exists()');
  const grant=both(accepting,`${status} === 'approved'`,unbound('$uid'),free(name),
    `${afterRequest}.child('users').child(${name}).child('authUid').val() === $uid`,
    `${afterRequest}.child('authIndex').child($uid).child('username').val() === ${name}`,
    `${afterRequest}.child('googleAdmission/names').child(${name}.toLowerCase()).val() === $uid`);
  const decide=both(owner,authority,"data.child('status').val() === 'pending'",
    ...['username','note','requestedAt','reference'].map(k=>`newData.child('${k}').val() === data.child('${k}').val()`),
    either(`${status} === 'denied'`,grant));
  return {
    '.read':both(owner,"query.orderByChild === 'status'","query.equalTo === 'pending'"),
    '.indexOn':['status'],
    '$uid':{
      '.read':either(owner,both(applicant,authority)),
      '.write':either(first,withdraw,decide),
      '.validate':"newData.hasChildren(['username','status','note','reference','requestedAt'])",
      username:{'.validate':"newData.isString() && "+validName('newData.val()')},
      note,
      reference:{'.validate':"newData.isString() && newData.val().matches(/^[a-f0-9]{12}$/)"},
      requestedAt:{'.validate':'newData.isNumber()'},
      status:{'.validate':"newData.val() === 'pending' || newData.val() === 'approved' || newData.val() === 'denied'"},
      '$other':{'.validate':false}
    }
  };
}
function gateExisting(node,key=''){
  for(const [field,value] of Object.entries(node)){
    if((field==='.write'||field==='.read')&&typeof value==='string'){
      if(key==='backgroundStores/$token/snapshots/$revision'&&field==='.read'){
        // Keep the V3 exact public reference check, gate only private access.
        const branches=value.split(') || (');
        if(branches.length!==2)throw Error('Unexpected snapshot policy');
        node[field]=either(both(member,branches[0]+')'),'('+branches[1]);
      }else node[field]=both(member,value);
    }else if(!field.startsWith('.')&&typeof value==='object')gateExisting(value,key+'/'+field);
  }
}
function generate(){
  const source=fs.readFileSync(input);
  if(createHash('sha256').update(source).digest('hex')!==baseline)throw Error('Reconcile current database rules before generating Google admission rules');
  const tree=JSON.parse(source),r=tree.rules;
  for(const key of Object.keys(r)){
    if(['.read','users','authIndex','requests','loginDirectory','publicShares'].includes(key))continue;
    gateExisting(r[key],key);
  }
  const profile=r.users.$username,binding=r.authIndex.$uid,directory=r.loginDirectory.$username;
  const uid="newData.child('authUid').val()",name="newData.child('username').val()";
  r.users['.read']=both(member,r.users['.read']);
  // PIN recovery may still read an existing UID's own profile and repair a
  // missing reciprocal index. It cannot create a trainer or claim by email.
  profile['.read']=both(profile['.read'],either(both(member,admin),both("data.child('authUid').val() === auth.uid",permitted('data'))));
  const existing=both('data.exists()','newData.exists()',profile['.write'],
    either(member,both(signed,"data.child('authUid').val() === auth.uid",permitted('data'))),
    either("data.child('authUid').exists()",owner),
    "newData.child('loginMethod').val() === data.child('loginMethod').val()");
  const create=both('!data.exists()',transition(uid,'$username',after),method('newData'),
    "newData.child('joined').val() === now","newData.child('isAdmin').val() === false","newData.child('isOwner').val() === false");
  profile['.write']=either(existing,create);
  profile['.validate']=either('!('+method('newData')+')',both(
    ...['pin','pinHashed','authVersion','authEmail','identityKind','legacyAccessConfigured','legacyUsername'].map(k=>`!newData.child('${k}').exists()`),
    "newData.child('isOwner').val() === false","newData.child('authUid').isString()",
    "!data.exists() || newData.child('joined').val() === data.child('joined').val()"));
  profile['$field']={'.validate':either('data.parent().exists()',"$field === 'authUid' || $field === 'loginMethod' || $field === 'joined' || $field === 'isOwner' || $field === 'isAdmin'")};
  r.authIndex['.read']=both(member,r.authIndex['.read']);
  binding['.read']=both(binding['.read'],either('!data.exists()',member));
  binding['.write']=either(
    both(binding['.write'],either(member,both(signed,'auth.uid === $uid',permitted(user(name))))),
    both('!data.exists()',transition('$uid',name,after),"newData.child('isAdmin').val() === false","newData.child('isOwner').val() === false"));
  // Directory role hints are not authorization. Allow lastSeen updates even
  // on old indexes without hints. A new reciprocal repair may mirror the
  // stored profile, but a client may not promote itself in the index.
  binding['.validate']=both(...['isOwner','isAdmin'].map(key=>either(
    `newData.child('${key}').val() === data.child('${key}').val()`,
    `newData.child('${key}').val() === false`,
    `newData.child('${key}').val() === true && ${user(name)}.child('${key}').val() === true`
  )));
  binding['$field']={'.validate':either('data.parent().exists()',"$field === 'username' || $field === 'isOwner' || $field === 'isAdmin' || $field === 'lastSeen'")};
  directory['.write']=both(member,directory['.write'],`${user('$username')}.exists()`,`!${user('$username')}.child('loginMethod').exists()`);
  const publicRow=r.publicShares.$username;
  publicRow['.write']=both(member,publicRow['.write']);
  r.requests['.read']=owner;
  r.requests.$id['.write']=both(owner,"data.child('status').val() === 'pending'","newData.child('status').val() === 'denied'");
  r.googleAdmission={
    policy:{'.read':signed,'.write':false},
    names:{'$folded':{
      '.write':both('!data.exists()','newData.isString()',transition('newData.val()',requested('newData.val()'),afterRequest),
        `$folded === ${requested('newData.val()')}.toLowerCase()`),
      '.validate':'newData.isString()'
    }},
    requests:requestRules(r.requests.$id.note)
  };
  return tree;
}
module.exports={generate,policy,baseline};
