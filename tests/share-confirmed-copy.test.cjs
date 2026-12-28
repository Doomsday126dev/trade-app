const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const installShareLinkState=require('./helpers/share-link-vm.cjs');

const app=readFileSync('js/app/application.js','utf8');
const section=(start,end)=>app.slice(app.indexOf(start),app.indexOf(end,app.indexOf(start)));

async function confirmedCopy({provider=false,background=false,stale=false,denied=false}={}){
  const uid='owner-uid',username='Owner',status={dataset:{}},button={dataset:{}},input={focus(){},select(){}};
  const controls={'share-link-status':status,'share-link-action':button,'share-public-url':input};
  const writes=[];
  let reads=0,commands=0;
  const context=vm.createContext({
    window:{isSecureContext:true},cur:username,auth:{currentUser:{uid}},myListType:'wishlist',productShareScope:'full',publicLinkFeedback:null,
    location:{origin:'https://example.test',pathname:'/'},i18nCore:{t:key=>key},productDeclarations:()=>({entries:[]}),
    navigator:{clipboard:{async writeText(url){
      writes.push(url);
      if(stale)context.accountSyncUiState={pendingCount:1};
      if(denied)throw Error('Clipboard denied');
    }}},
    document:{getElementById:id=>controls[id],createElement:()=>({style:{},setAttribute(){},focus(){},select(){},setSelectionRange(){}}),
      body:{appendChild(){},removeChild(){}},execCommand(){commands++;return false;}},
    localStorage:{getItem(key){
      assert.equal(key,'background-transition-v1:'+uid);
      return writes.length&&++reads>=2?'pending':null;
    }}
  });
  for(const file of ['publicSharePublication','accountSyncModel'])vm.runInContext(readFileSync('js/domain/'+file+'.js','utf8'),context);
  const domain=context.window.PogoDomain;
  installShareLinkState(app,context,domain.publicSharePublication);
  context.accountSyncModel=domain.accountSyncModel;
  const profile={friendCode:'',bio:'',discord:'',avatarPokemon:'',lastUpdated:100};
  context.allData.users.Owner=profile;
  if(provider){
    Object.assign(context,{PROVIDER_CAPABILITIES:{providerAccountCompatibility:true,providerPublicWriteSupport:true},_sessionTransientGeneration:1,accountSyncRuntimeGeneration:1,
      activeCanonicalIdentity:{uid,username,identityKind:'provider_only',legacyAccessConfigured:false},
      managedAccountSyncRuntime:{ownerUid:uid,username,projectionReady:true,profileReady:true,snapshot:async()=>({pendingCount:0}),
        providerProfile:{schemaVersion:1,ownerUid:uid,revision:1,createdAt:100,...profile}}});
    vm.runInContext(section('function providerOnlyIdentityActive(','function validCanonicalFoundation('),context);
  }
  if(background){
    context.BACKGROUND_ROLLOUT.enabled=true;
    context.backgroundOwnerRuntime={uid,repository:{snapshot:()=>({entries:[],head:1})}};
  }
  for(const code of [section('async function copyText(','async function copyStr('),section('let publicLinkAttempt=0;','// ── SPECIAL TRADE BOARD')])vm.runInContext(code,context);
  const snapshot=context.publicShareSnapshotForUser(username).snapshot;
  assert.ok(context.rememberPublicLinkConfirmation(snapshot));
  assert.equal(button.dataset.publicationState,'current');
  await context.copyShareLink();
  assert.deepEqual(writes,['https://example.test/?view=Owner&list=wishlist']);
  assert.equal(context.publicLinkBusy,null);
  return {reads,commands,status,button,input};
}

test('a background transition between post-copy checks still updates the status and disables copying',async()=>{
  const {reads,status,button}=await confirmedCopy({background:true});
  assert.ok(reads>=2);
  assert.equal(status.dataset.state,'share.publicationPending');
  assert.equal(button.disabled,true);
});

test('confirmed plain and provider copies still check freshness and handle clipboard rejection',async()=>{
  for(const provider of [false,true]){
    const success=await confirmedCopy({provider});
    assert.equal(success.status.dataset.state,'product.publishedCopied');
    assert.equal(success.button.dataset.publicationState,'current');
    const stale=await confirmedCopy({provider,stale:true});
    assert.equal(stale.status.dataset.state,'share.publicationPending');
    assert.equal(stale.button.disabled,true);
    const rejected=await confirmedCopy({provider,denied:true});
    assert.equal(rejected.commands,1);
    assert.equal(rejected.status.dataset.state,'product.publishedCopyFailed');
    const staleRejection=await confirmedCopy({provider,stale:true,denied:true});
    assert.equal(staleRejection.commands,0);
    assert.equal(staleRejection.status.dataset.state,'share.publicationPending');
  }
});
