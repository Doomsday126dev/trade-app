'use strict';

// The .195 contract is derived from the immutable .194 inventory. The
// dispatcher pins the validator, the reviewed inventory and the exact release SHA.
// Hashes pin whole handler bodies. Four changes remove raw logging arguments.
// doLogin stops PIN entry during a Google sign-in, handles interrupted reads and translates field errors locally.
// A different action now cancels a waiting submit. Directory errors focus Retry.
// Both owner reads and their eligibility guards stay in the same order.
// The diagnostic no longer reads users/.
// The same four owner reads remain in order. The visibility read is now
// shared by legacy publication and a signed-in owner's missing or V3
// projection check. It stays bound to the current owner's store token.
// Owner withdrawal suppresses edits and retries until explicit publication.
// Retire three PIN creation reads. Preserve exact repair and optional
// community readbacks. Review two exact reads and one filtered query.
const changed=Object.freeze({
  readGoogleAdmissionPolicy:'364a54b2be252c012654ff2967aacd2f0c42a7f3e4fa75d04b9944f2d67c5f19',
  readGoogleRequest:'fe4fad27c49fdb67fe1d12d64e94dc7abb4847852dcdfb19a07e6ee749e29868',
  resolveGoogleAccountBinding:'9890285c0b4549911b6c86a7bb90496ccbede266bdce2ab07df1abcec5287bc3',
  repairMemberAccount:'1e7ebde0da512b8ddbb3d2476f1e3a42738a96625574210c867c0e32f52029a8',
  decideMemberRequest:'6bb2c15ffb65e842470d61aad363a39690db0c2cdb92eaf22291df94d6b98d72',
  readPendingGoogleRequests:'5a0701339fc312d59dc67b4a2059ad48080ed7f7d5a348b7d594f6a0d801b517',
  readOwnerShareVisibility:'b87c05cad0cb7ccefd538b510bfaf686a9e2e73acd41ad3b37d2425e4df0bbe3',
  writeVerifiedLegacyPublicSnapshot:'ca5b1af5f966d0c8c4101e795f0de0154bfb853ca1969c13886459dbb8ee7d71',
  syncOwnAuthIndex:'b82a179a4de6ebffadd034fc5f053eea6c86735adc87de5c640496b4cefe3763',
  loadPublicShareData:'ff9ce225c1847f9829cb2c93e2448e8c59cde8299aee1319e1cfcf60944ba206',
  prepareDefaultCommunity:'d611be7561b63d2ecb3c0393154057bfa5973f379c6d4ba9a02018129a133a6b',
  prepareNonDefaultCommunity:'cf6e4bb4ec091462a373226c6b2ebc95769f6d04fa2cdc1629061880dd2dc58c',
  runLoginHealthCheck:'4ebfa76e278b1bc480a3994ac630eff4259f65c2736fe2c9463db0b141d50091',
  doLogin:'1ecf6c38b20a1a7c343c7cddf91ae53ff0418c416bfb1c9ffa60145525b9cf75'
});

function linkingContract(local194Contract){
  const directReadSites=local194Contract.directReadSites.map(site=>{
    if(site.handler==='writeVerifiedLegacyPublicSnapshot'&&site.normalizedPath==='backgroundStores/{currentOwnerToken}/visible'){
      return Object.freeze({...site,handler:'readOwnerShareVisibility',consumer:'readOwnerShareVisibility',
        justification:'Read the authenticated owner visibility switch for publication or to distinguish a withdrawn list from an interrupted or missing share.'});
    }
    if(site.handler!=='runLoginHealthCheck')return site;
    return Object.freeze({
      ...site,
      normalizedPath:'signed-in legacy owner: users/{currentUsername}/authUid; signed-out: loginDirectory/{knownUsername} or loginDirectory',
      audience:'anonymous directory or authenticated owner',
      featureGate:'explicit sign-in diagnostic bound to one active dialog and account generation',
      justification:'Check public sign-in availability or the active legacy owner binding. Provider accounts reuse the bound profile projection.'
    });
  });
  const joins=[
    ["readGoogleAdmissionPolicy","get(ref(db,'googleAdmission/policy'))","googleAdmission/policy","google_policy","session","signed-in","Google sign-in or review through the certified RTDB authority","Check the authority and admissions switch without consulting any membership data."],
    ["readGoogleRequest","get(ref(db,`googleAdmission/requests/${uid}`))","googleAdmission/requests/{uid}","google_own_or_decision","session","applicant or owner","Exact requesting UID or the owner verifying an acknowledged decision","Check only the signed-in application or one exact owner decision."],
    ["readPendingGoogleRequests","get(pending)","googleAdmission/requests?orderBy=status&equalTo=pending","google_owner_pending","legacyAdmin","owner","Protected owner opening Access and Roles or refreshing","List pending Google membership requests. Rules require the same indexed status query."],
  ].map(([handler,expression,normalizedPath,surfaceId,ownerScope,audience,featureGate,justification])=>Object.freeze({
    file:'js/app/application.js',handler,expression,normalizedPath,surfaceId,operation:'get',audience,ownerScope,
    status:'transitional',featureGate,executionSurface:'Google admission',consumer:handler,classification:'A',
    justification,decision:'retained',redundant:false,activeInProduct:true,canRemoveSafely:false,legacyOnly:false,priorNeedle:expression
  }));
  const additions=joins.map(site=>Object.freeze({id:site.surfaceId,path:site.normalizedPath,method:'get',
    breadth:site.surfaceId==='google_owner_pending'?'dynamic':'exact',ownerScope:site.ownerScope,
    audience:site.audience,consumers:[site.consumer],status:site.status}));
  const community=directReadSites.find(s=>s.handler==='createMemberNow'&&s.surfaceId==='community_verification_reads');
  const reviewed=[joins[0],joins[1],...directReadSites.filter(s=>s.handler!=='createMemberNow').map(s=>
    s.handler==='resolveGoogleAccountBinding'?Object.freeze({...s,activeInProduct:true,status:'transitional',
      featureGate:'Bound Google UID after an affirmative canonical or operator-certified RTDB authority read',
      justification:'Check reciprocal ownership. Errors or missing authority never select the alternate mode.'}):s),
    Object.freeze({...community,handler:'decideMemberRequest'}),joins[2]];
  const needles=[...local194Contract.needles.map(row=>{
    if(row.text==='get(ref(db,`users/${username}`))')return{text:row.text,count:2};
    if(row.text==='get(ref(db,`loginDirectory/${username}`))')return{text:row.text,count:1};
    return row;
  }),...joins.map(row=>({text:row.expression,count:1}))];
  return Object.freeze({...local194Contract,directReadSites:Object.freeze(reviewed),needles:Object.freeze(needles),localSurfaces:Object.freeze(additions),
    readHandlerHashes:Object.freeze({...local194Contract.readHandlerHashes,...changed})});
}

const linkingSource='aafc222df685520644f6460245012c85edf13fc3';
const polishSource='accc9028f211357c998fec9d83f6d232ee970132';
const syncSource='ba788bad7055521a87d64972df20edf6e1dc4886';
const settingsSource='c941af0928a269d7ad3c71e210557eab51ddd9a1';
const editorSource='e03bda1dbe292adc7efe1a16a3a7e67c241e05b0';
const journeysSource='35dcf46a0cdec2293c2e220f6e08dba62ff606ed';
const seventhBatchSource='2cee552a5c79e630b5e8921d747d15d19ee7779f';
const sixthBatchSource='fc2facecc94ee556f1317c755c468d06ff1c2cbe';
const fifthBatchSource='07ff52b651fba072df477268789cb92b6bc939a8';
const fourthBatchSource='ce9f0ba2c7e5887d719522176a50a183f7998b0d';
const thirdBatchSource='4b0ce15a10876e7198fd24f2482f636421a4edc4';
const secondBatchSource='da7f3a1591e19f3fd805da3235cd0dc1f6f88b00';
const batchSource='cb13d89e43c873454caae481190a6dda278eb963';
// .206 keeps every reviewed read and gate. The public callback filters by requested
// artwork ID and the owner listener can check the revision without cloning rows.
function background206Contract(base){
  const previous=linkingContract(base);
  return Object.freeze({...previous,readHandlerHashes:Object.freeze({...previous.readHandlerHashes,
    ensureBackgroundOwnerRuntime:'6ac99e50e12640c3df49afca18ff088d68f0e5367033b3b95813da57f0e80006',
    resolveBackgroundPublicRows:'d6e407619a7b92de3b37023c0ba6bd35d8d13ec5871879be30702f9cc765dce2'
  })});
}
function releaseContract(sha,marker,base){
  if(!sha&&(marker==='2026-12-31.206'||marker==='2026-12-31.207'||marker==='2026-12-31.208'))return background206Contract(base);
  // Local builds share the same 35 reads. Pages requires an exact source and marker pair.
  if(!sha)return ['2026-12-17.195','2026-12-17.196','2026-12-17.197','2026-12-26.199','2026-12-26.200','2026-12-26.201','2026-12-29.202','2026-12-29.203','2026-12-30.204','2026-12-31.205'].includes(marker)?linkingContract(base):null;
  const expected=sha===linkingSource?'2026-12-17.195':sha===polishSource?'2026-12-17.196':sha===syncSource?'2026-12-17.197':sha===settingsSource?'2026-12-26.199':sha===editorSource?'2026-12-26.200':sha===journeysSource?'2026-12-26.201':sha===batchSource?'2026-12-29.202':sha===secondBatchSource?'2026-12-29.203':sha===thirdBatchSource?'2026-12-30.204':sha===fourthBatchSource?'2026-12-31.205':sha===fifthBatchSource?'2026-12-31.206':sha===sixthBatchSource?'2026-12-31.207':sha===seventhBatchSource?'2026-12-31.208':null;
  if(!expected)return null;
  if(marker!==expected)throw Error('Apri linking source requires its exact release marker');
  return sha===fifthBatchSource||sha===sixthBatchSource||sha===seventhBatchSource?background206Contract(base):linkingContract(base);
}
module.exports={releaseContract,linkingSource,polishSource,syncSource,settingsSource,editorSource,journeysSource,batchSource,secondBatchSource,thirdBatchSource,fourthBatchSource,fifthBatchSource,sixthBatchSource,seventhBatchSource};
