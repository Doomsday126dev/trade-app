const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');

const source=require('../scripts/lib/frontend-source.cjs').readFrontendSource(path.join(__dirname,'..'));
function loadAccountSyncProduct(){
  const window={crypto:webcrypto,btoa:value=>Buffer.from(value,'binary').toString('base64')},context=vm.createContext({window,Uint8Array,unescape,encodeURIComponent,console});
  for(const file of ['js/domain/accountSyncModel.js','js/domain/accountSyncProduct.js'])vm.runInContext(readFileSync(path.join(__dirname,'..',file),'utf8'),context,{filename:file});
  return window.PogoDomain.accountSyncProduct;
}
const accountSyncProduct=loadAccountSyncProduct();

function between(start,end){
  const from=source.indexOf(start);
  const to=source.indexOf(end,from+start.length);
  assert.ok(from>=0&&to>from,`missing source block: ${start}`);
  return source.slice(from,to);
}

function syncHelperHarness({exactReads=true,authUid='uid-a',activeOwner={uid:'uid-a',username:'TrainerA'},coordinatorOwner={uid:'uid-a',username:'TrainerA'}}={}){
  let hydrated=false;
  const subscriptions=[];
  const notices=[];
  const queued=[];
  const context={
    fbOn:true,
    db:{},
    auth:{currentUser:{uid:authUid}},
    cur:'TrainerA',
    _firstSyncDone:false,
    _pathLoadState:{},
    managedSessionCache:{snapshot:()=>({activeOwner})},
    ownedExactReadsEnabled:()=>exactReads,
    managedOwnedDataCoordinator:{
      isHydratedFor:(_surface,identity)=>hydrated&&identity.uid===coordinatorOwner.uid&&identity.username===coordinatorOwner.username
    },
    ensureListSubscribed:type=>subscriptions.push(type),
    toast:message=>notices.push(message),
    i18nCore:{t:key=>key},
    OWNED_MY_LIST_TYPES:Object.freeze(['wishlist','dynamax','gmax','costumes']),
    queueMyListUpdate:(type,username,patch)=>{
      queued.push({type,username,patch});
      return Object.freeze({ok:true,status:'queued',changed:Object.keys(patch).length});
    }
  };
  context.accountSyncProjectionReady=()=>false;
  vm.runInNewContext(
    between('function resetOwnedHydrationState','async function writeList(type,u,list,{previousList,orderModel,addOnly=false}={})'),
    context
  );
  return{context,subscriptions,notices,queued,setHydrated:value=>{hydrated=value;}};
}

test('My List mutation fails closed until this session receives its exact list snapshot',()=>{
  const h=syncHelperHarness();
  assert.equal(h.context.requireOwnedListHydration('wishlist','TrainerA'),false);
  assert.deepEqual(h.subscriptions,['wishlist']);
  assert.deepEqual(h.notices,['storage.listHydrationRequired']);
  h.setHydrated(true);
  assert.equal(h.context.requireOwnedListHydration('wishlist','TrainerA'),true);
  assert.equal(h.context.requireOwnedListHydration('wishlist','DifferentTrainer'),false);
});

test('My List hydration binds the authenticated UID, active cache owner, username, and snapshot identity',()=>{
  const wrongAuth=syncHelperHarness({authUid:'uid-b'});wrongAuth.setHydrated(true);
  assert.equal(wrongAuth.context.requireOwnedListHydration('wishlist','TrainerA'),false);
  assert.deepEqual(wrongAuth.subscriptions,[]);

  const wrongOwner=syncHelperHarness({activeOwner:{uid:'uid-a',username:'TrainerB'}});wrongOwner.setHydrated(true);
  assert.equal(wrongOwner.context.requireOwnedListHydration('wishlist','TrainerA'),false);

  const staleSnapshot=syncHelperHarness({coordinatorOwner:{uid:'uid-b',username:'TrainerA'}});staleSnapshot.setHydrated(true);
  assert.equal(staleSnapshot.context.requireOwnedListHydration('wishlist','TrainerA'),false);

  const exact=syncHelperHarness();exact.setHydrated(true);
  assert.equal(exact.context.requireOwnedListHydration('wishlist','TrainerA'),true);
});

test('legacy hydration fallback uses the broad listener root key recorded by subscribePath(type)',()=>{
  const h=syncHelperHarness({exactReads:false});
  h.context._pathLoadState.wishlist='loaded';
  assert.equal(h.context.requireOwnedListHydration('wishlist','TrainerA'),true);
  delete h.context._pathLoadState.wishlist;
  h.context._pathLoadState['wishlist/TrainerA']='loaded';
  assert.equal(h.context.requireOwnedListHydration('wishlist','TrainerA'),false);
  assert.match(source,/if\(LEGACY_BROAD_READS_ENABLED\)subscribePath\(type\)/);
  assert.match(source,/_pathLoadState\[path\]='loaded'/);
});

test('whole-list changes produce one atomic patch containing only changed Pokemon',()=>{
  const h=syncHelperHarness();
  const queued=h.context.queueListEntryDiff('wishlist','TrainerA',{
    Pikachu:'M',Eevee:'L',Bulbasaur:'H'
  },{
    Pikachu:'H',Bulbasaur:'H',Squirtle:'M'
  });
  assert.deepEqual(JSON.parse(JSON.stringify(queued)),{ok:true,status:'queued',changed:3});
  assert.deepEqual(JSON.parse(JSON.stringify(h.queued)),[
    {type:'wishlist',username:'TrainerA',patch:{Pikachu:'H',Eevee:null,Squirtle:'M'}}
  ]);
});

test('queue flush rejects restored whole-list replacements and uses atomic update for list patches',()=>{
  const queueBlock=between('function unsafeWholeListQueueEntry','function showSyncDot');
  const guardAt=queueBlock.indexOf('if(unsafeWholeListQueueEntry(path,item))');
  const updateAt=queueBlock.indexOf('await update(ref(db,item.path),item.data);');
  assert.ok(guardAt>=0&&guardAt<updateAt);
  assert.match(queueBlock,/managedSessionCache\.quarantineQueueEntry\(path,item\)/);
  assert.match(queueBlock,/queueItemIsCurrent\(path,item\)/);
  assert.doesNotMatch(queueBlock,/syncQueue\[path\]=item/);

  const writeBlock=between('async function writeList(type,u,list,{previousList,orderModel,addOnly=false}={})','function refreshAddPokemonChoices');
  assert.match(writeBlock,/requireOwnedListHydration\(type,u\)/);
  assert.match(writeBlock,/writeList\.pending/);
  assert.match(writeBlock,/accountSyncProduct\.rebaseListEdit/);
  assert.match(writeBlock,/queueListEntryDiff\(type,u,cachedPrevious,list\|\|\{\}\)/);
  assert.doesNotMatch(writeBlock,/queueSync\(`\$\{type\}\/\$\{u\}`/);
});

function deferred(){
  let resolve,reject;
  const promise=new Promise((res,rej)=>{resolve=res;reject=rej;});
  return{promise,resolve,reject};
}
function queueRuntimeHarness({setAdapter=async()=>{},updateAdapter=async()=>{},saveQueueResult={ok:true}}={}){
  const window={};
  const context=vm.createContext({window});
  vm.runInContext(readFileSync(path.join(__dirname,'..','js/data/sessionCacheBoundary.js'),'utf8'),context);
  const boundary=window.PogoData.sessionCacheBoundary;
  Object.assign(context,{
    sessionCacheBoundaryData:boundary,
    providerOnlyIdentityActive:()=>false,
    managedSessionCache:{
      snapshot:()=>({activeOwner:{uid:'uid-a',username:'TrainerA'}}),
      quarantineQueueEntry:()=>({ok:true})
    },
    syncQueue:{},syncFlushTimer:null,fbOn:true,db:{},auth:{currentUser:{uid:'uid-a'}},cur:'TrainerA',accountSyncUiState:null,
    firebaseAuthConfigured:()=>false,setSyncStatus:()=>{},showSyncDot:()=>{},refreshSyncUi:()=>{},
    showSessionStorageNotices:()=>{},toast:()=>{},i18nCore:{t:key=>key},warnLocalOnlyMode:()=>{},
    clearTimeout:()=>{},setTimeout:()=>1,saveSyncQueue:()=>saveQueueResult,
    ref:(_db,target)=>target,set:setAdapter,update:updateAdapter,
    activePublicShareHydrationToken:null,publicShareSessionMatches:()=>false,
    inspectOwnPublicShareAfterHydration:()=>{},console
  });
  context.accountSyncRolloutEligible=async()=>false;
  context.accountSyncMarkMutationBlocked=()=>{};
  context.accountSyncMigratedLegacyQueueItem=()=>false;
  vm.runInContext(between('function isDerivedProfileQueuePath','async function accountSyncPreserveLegacyBoard'),context);
  vm.runInContext(between('function unsafeWholeListQueueEntry','function showSyncDot'),context);
  vm.runInContext(between('function listEntryValuesEqual','async function writeList(type,u,list,{previousList,orderModel,addOnly=false}={})'),context);
  return context;
}

test('enqueue refreshes once unless an eligible local receipt needs another check',async()=>{
  const enqueue=[
    h=>h.queueSync('users/TrainerA/lastSeen',10),
    h=>h.queueMyListUpdate('wishlist','TrainerA',{Pikachu:'H'}).ok,
    h=>h.queueAccountSyncProfileFields('TrainerA',{bio:'updated'})
  ];
  for(const submit of enqueue)for(const [eligible,hasReceipt] of [[false,true],[true,false],[true,true]]){
    const h=queueRuntimeHarness(),dots=[];
    let refreshes=0,reads=0,removed=0;
    const receipt={remove(){removed++;}};
    h.document={getElementById:id=>id==='sqd'?{classList:{toggle:(_name,show)=>dots.push(show)}}
      :id==='want-local-note'&&hasReceipt?receipt:null};
    h.accountSyncUiState={eligible,state:'saved',count:0};
    h.managedAccountSyncRuntime={async snapshot(){return {state:++reads===1?'offline':'saved'};}};
    h.refreshSyncUi=()=>{
      refreshes++;
      h.refreshWantReceipt(eligible?h.accountSyncUiState:null);
    };
    vm.runInContext([
      between('function showSyncDot',"window.addEventListener('online'"),
      between('function refreshWantReceipt','function appContentBounds'),
      between('function accountSyncQueuedProfileBoardItem','function acknowledgeAccountSyncProfileFields')
    ].join('\n'),h);
    assert.equal(submit(h),true);
    await Promise.resolve();
    assert.deepEqual(dots,[true]);
    const retry=eligible&&hasReceipt;
    assert.equal(refreshes,retry?2:1);
    assert.equal(reads,retry?2:0);
    assert.equal(removed,retry?1:0);
  }
});

test('profile edits and offline recovery never write the local Special trade order index',async()=>{
  const writes=[],record=async(path,data)=>writes.push([path,data]);
  const h=queueRuntimeHarness({setAdapter:record,updateAdapter:record});
  const user='users/TrainerA',index={'["wishlist","Pikachu"]':100000};
  const profile={bio:'Updated',specialOrders:index,'specialOrders/item':1};
  assert.deepEqual({...h.ordinaryProfileFields(profile)},{bio:'Updated'});
  assert.equal(profile.specialOrders,index);
  assert.equal(h.queueSync(user,{specialOrders:index}),false);
  assert.equal(h.queueSync(user+'/specialOrders',index),false);
  assert.equal(h.queueSync(user+'/specialOrders/item',1),false);
  h.queueSync(user,profile);
  assert.deepEqual({...h.syncQueue[user].data},{bio:'Updated'});
  // Simulate queued writes saved by an earlier build before the filter existed.
  for(const [path,data] of [[user,profile],[user+'/specialOrders',index],[user+'/specialOrders/item',1]]){
    h.syncQueue[path]={kind:'set',path,data,ts:1};
  }
  await h.flushSyncQueue();
  h.syncQueue[user]={kind:'set',path:user,data:{specialOrders:index},ts:2};
  await h.flushSyncQueue();
  assert.deepEqual(JSON.parse(JSON.stringify(writes)),[[user,{bio:'Updated'}]]);
  assert.deepEqual(Object.keys(h.syncQueue),[]);
});

test('multi-Pokemon action reaches Firebase as one atomic root update with null deletion',async()=>{
  const calls=[];
  const h=queueRuntimeHarness({updateAdapter:async(target,patch)=>calls.push({target,patch})});
  assert.deepEqual(JSON.parse(JSON.stringify(h.queueListEntryDiff('wishlist','TrainerA',
    {Pikachu:'M',Eevee:'L',Bulbasaur:'H'},
    {Pikachu:'H',Bulbasaur:'H',Squirtle:'M'}
  ))),{ok:true,status:'queued',changed:3});
  await h.flushSyncQueue();
  assert.deepEqual(JSON.parse(JSON.stringify(calls)),[{target:'wishlist/TrainerA',patch:{Pikachu:'H',Eevee:null,Squirtle:'M'}}]);
  assert.deepEqual(JSON.parse(JSON.stringify(h.syncQueue)),{});
});

test('list diff distinguishes no-op, validation failure, and queue persistence failure',()=>{
  const noOp=queueRuntimeHarness();
  assert.deepEqual(JSON.parse(JSON.stringify(noOp.queueListEntryDiff(
    'wishlist','TrainerA',{Pikachu:'H'},{Pikachu:'H'}
  ))),{ok:true,status:'no_changes',changed:0});

  const invalid=queueRuntimeHarness();
  assert.deepEqual(JSON.parse(JSON.stringify(invalid.queueMyListUpdate(
    'wishlist','TrainerA',{Pikachu:{priority:'H'}}
  ))),{ok:false,status:'validation_failed',changed:1});

  const failed=queueRuntimeHarness({saveQueueResult:{ok:false,error:{code:'storage/quota'}}});
  assert.deepEqual(JSON.parse(JSON.stringify(failed.queueListEntryDiff(
    'wishlist','TrainerA',{Pikachu:'M'},{Pikachu:'H'}
  ))),{ok:false,status:'persistence_failed',changed:1,errorCode:'storage/quota'});
  assert.deepEqual(failed.syncQueue,{});
});

function mutationHarness({queueResult={ok:true,status:'queued',changed:1},initialList={Pikachu:'M'},authority=async()=>Object.freeze({mode:'legacy'})}={}){
  let state={
    users:{TrainerA:{lastUpdated:10,lastSeen:11}},
    wishlist:{TrainerA:{...initialList}}
  };
  const effects={activity:[],queueSync:[],publication:[],notices:[],saves:0,syncs:0,refreshes:0};
  const context={
    fbOn:true,db:{},auth:{currentUser:{uid:'uid-a'}},
    requireOwnedListHydration:()=>true,
    providerOnlyIdentityActive:()=>false,
    accountSyncMutationAuthority:authority,
    accountSyncProduct,
    parsePri:value=>{const raw=String(value||'');if(raw.startsWith('{')){const parsed=JSON.parse(raw);return{p:parsed.priority||'',mod:parsed.variant||'',lucky:parsed.lucky===true,xxl:parsed.xxl===true,xxs:parsed.xxs===true,shiny:parsed.shiny===true,backgroundId:parsed.backgroundId||''};}return{p:['H','M','L'].includes(raw.charAt(0))?raw.charAt(0):'',mod:'',lucky:false,xxl:false,xxs:false,shiny:false,backgroundId:''};},
    priValue:(priority,variant,lucky,xxl,xxs,shiny,backgroundId)=>variant||lucky||xxl||xxs||shiny||backgroundId?JSON.stringify({priority,variant,lucky,xxl,xxs,shiny,backgroundId}):priority,
    getLocal:()=>JSON.parse(JSON.stringify(state)),
    queueListEntryDiff:()=>queueResult,
    recordActivityEvent:(...args)=>effects.activity.push(args),
    expandMyListPrioritiesReceivingEntries:()=>{},
    saveLocal:value=>{effects.saves++;state=JSON.parse(JSON.stringify(value));},
    queueSync:(...args)=>{effects.queueSync.push(args);return true;},
    requestPublicSharePublication:(...args)=>effects.publication.push(args),
    syncFromLocal:()=>{effects.syncs++;},
    refreshAddPokemonChoices:()=>{effects.refreshes++;},
    toast:message=>effects.notices.push(message),
    i18nCore:{t:key=>key},cur:'TrainerA',Date
  };
  vm.runInNewContext(
    between('async function writeList(type,u,list,{previousList,orderModel,addOnly=false}={})','function refreshAddPokemonChoices'),
    context
  );
  return{context,effects,state:()=>JSON.parse(JSON.stringify(state))};
}

test('list writes refresh the tray even without the legacy picker and search the current open input',()=>{
  const calls=[];
  let input=null, open=false;
  const context={
    cur:'TrainerA',myListType:'wishlist',
    document:{getElementById:id=>id==='ac-input'?input:id==='ac-dropdown'?{classList:{contains:()=>open}}:null},
    buildAcItems:()=>calls.push('build'),
    renderAddTray:()=>{
      calls.push('tray');
      if(input)input={value:'Eevee'};
    },
    acSearch:value=>calls.push(value)
  };
  vm.runInNewContext(between('function refreshAddPokemonChoices(', '// Bump last-seen timestamp'),context);
  const refresh=()=>context.refreshAddPokemonChoices('wishlist','TrainerA');
  context.refreshAddPokemonChoices('costumes','TrainerA');
  context.refreshAddPokemonChoices('wishlist','TrainerB');
  assert.deepEqual(calls,[]);
  refresh();
  assert.deepEqual(calls,['tray']);
  input={value:'Pikachu'};
  refresh();
  assert.deepEqual(calls,['tray','build','tray']);
  open=true;
  refresh();
  assert.deepEqual(calls,['tray','build','tray','build','tray','Eevee']);
});

test('failed queue persistence leaves whole-list and item writes completely unchanged',async()=>{
  const failed={ok:false,status:'persistence_failed',changed:1,errorCode:'storage/quota'};
  for(const operation of[
    h=>h.context.writeList('wishlist','TrainerA',{Pikachu:'H',Eevee:'L'}),
    h=>h.context.writeListItem('wishlist','TrainerA','Pikachu','H')
  ]){
    const h=mutationHarness({queueResult:failed});
    const before=h.state();
    assert.equal(await operation(h),false);
    assert.deepEqual(h.state(),before);
    assert.deepEqual(h.effects.activity,[]);
    assert.deepEqual(h.effects.queueSync,[]);
    assert.deepEqual(h.effects.publication,[]);
    assert.equal(h.effects.saves,0);
    assert.equal(h.effects.syncs,0);
    assert.equal(h.effects.refreshes,0);
    assert.deepEqual(h.effects.notices,['storage.offlineRecoveryUnavailable']);
  }
});

test('successfully persisted offline queue keeps optimistic list behavior',async()=>{
  const h=mutationHarness();
  assert.equal(await h.context.writeList('wishlist','TrainerA',{Pikachu:'H',Eevee:'L'}),true);
  assert.deepEqual(h.state().wishlist.TrainerA,{Pikachu:'H',Eevee:'L'});
  assert.deepEqual(h.effects.activity,[['TrainerA',1]]);
  assert.equal(h.effects.saves,1);
  assert.equal(h.effects.syncs,1);
  assert.equal(h.effects.refreshes,1);
  assert.equal(h.effects.publication.length,1);
  assert.deepEqual(h.effects.queueSync.map(entry=>entry[0]),[
    'users/TrainerA/lastUpdated','users/TrainerA/lastSeen'
  ]);
  assert.deepEqual(h.effects.notices,[]);
});

test('rapid disjoint qualifier edits serialize and rebase without losing either change',async()=>{
  const h=mutationHarness({initialList:{Pikachu:'H'}}),base={priority:'H',variant:'',lucky:false,xxl:false,xxs:false,shiny:false,backgroundId:''};
  const shiny=JSON.stringify({...base,shiny:true}),lucky=JSON.stringify({...base,lucky:true});
  const first=h.context.writeList('wishlist','TrainerA',{Pikachu:shiny}),second=h.context.writeList('wishlist','TrainerA',{Pikachu:lucky});
  assert.deepEqual(await Promise.all([first,second]),[true,true]);
  assert.deepEqual(JSON.parse(h.state().wishlist.TrainerA.Pikachu),{...base,lucky:true,shiny:true});assert.equal(h.effects.saves,2);
});

test('canonical list writes isolate queued edits, recover from rejection and accept direct calls',async()=>{
  const gate=deferred(),batches=[];
  const controller={mutateBatch(batch){
    batches.push(batch);
    return batches.length===1?gate.promise:Promise.resolve({ok:true});
  }};
  const {context,effects}=mutationHarness({authority:async()=>({mode:'canonical',controller})});
  Object.assign(context,{
    managedAccountSyncRuntime:null,
    accountSyncAuthorityCurrent:()=>true,
    accountSyncCanonicalEntities:[],
    accountSyncLegacyCatalogIdentity:(_lane,name)=>({catalogId:name}),
    entryGender:()=>'',
    currentMyListOrderModel:()=>({priorities:{}})
  });
  vm.runInNewContext(between('async function applyAccountSyncTradeMutations(', 'async function writeAccountSyncSpecialBoard('),context);
  const previousList={Pikachu:'M'},first={Pikachu:'H'},second={Pikachu:'L'};
  const failed=assert.rejects(context.writeList('wishlist','TrainerA',first,{previousList}),/dropped/);
  const queued=context.writeList('wishlist','TrainerA',second,{previousList});
  first.Pikachu='L';second.Pikachu='H';previousList.Pikachu='L';
  await new Promise(setImmediate);
  assert.equal(batches.length,1);
  assert.equal(batches[0][0].patch.priority,'H');
  gate.reject(new Error('dropped'));
  await failed;
  assert.equal(await queued,true);
  assert.equal(batches.length,2);
  assert.equal(batches[1][0].patch.priority,'L');
  const requested=Object.freeze({Pikachu:'H'});
  const options=Object.freeze({base:{Pikachu:'M'},session:{username:'TrainerA',uid:'uid-a'}});
  assert.equal(await context.writeListSerialized('wishlist','TrainerA',requested,options),true);
  assert.equal(batches.length,3);
  assert.equal(batches[2][0].patch.priority,'H');
  assert.equal(effects.refreshes,2);

  const trace={source:'direct'};
  assert.equal(await context.writeListSerialized('wishlist','TrainerA',requested,options,trace),true);
  assert.equal(batches.length,4);
  assert.equal(batches[3][0].patch.priority,'H');
  assert.deepEqual(trace,{source:'direct'});
});

test('a serialized My List write cannot cross an authentication-session boundary',async()=>{
  const waiting=deferred(),h=mutationHarness({authority:()=>waiting.promise});
  const pending=h.context.writeList('wishlist','TrainerA',{Pikachu:'H'});
  h.context.auth.currentUser={uid:'uid-b'};h.context.cur='TrainerB';waiting.resolve(Object.freeze({mode:'legacy'}));
  assert.equal(await pending,false);
  assert.deepEqual(h.state().wishlist.TrainerA,{Pikachu:'M'});
  assert.equal(h.effects.saves,0);assert.deepEqual(h.effects.queueSync,[]);assert.deepEqual(h.effects.publication,[]);
});

test('add, import, bulk, and delete UI state changes remain after the write-success boundary',()=>{
  const add=between('function addEntry(){','function allCostumeEntries');
  const tray=between('function confirmAddTray(){','document.addEventListener');
  const imported=between('function confirmImport(){','// ── GLOBAL KEYBOARD SHORTCUTS');
  const remove=between('function removeEntry(name){','// ── SEARCH STRINGS');
  // Check each path separately, including both add branches. Old comparisons
  // treated a missing synchronous guard (index -1) as a success.
  const listGuard='if(!await writeList(myListType,cur,list))return;';
  const clearInput="document.getElementById('ac-input').value='';";
  const guarded=(block,guard,effect)=>{
    const at=block.indexOf(guard);
    assert.ok(at>=0&&block.indexOf(effect)>at,`expected ${guard} before ${effect}`);
  };
  const ordinary=add.indexOf('list[name]=priValue(');
  assert.ok(ordinary>0);
  guarded(add.slice(0,ordinary),'if(!await addManagedIntentEntries(side,[entry]))return;',clearInput);
  guarded(add.slice(ordinary),listGuard,clearInput);
  guarded(tray,listGuard,'addTray=[];');
  // The modal owns its category. Require the asynchronous write, both guards
  // and the close itself. An absent substring must never count as "before".
  const write=imported.indexOf('saved=await writeList(importCategory,cur,list,{previousList,addOnly:true});');
  const valid=imported.indexOf('if(!current())return;');
  const check=imported.indexOf('if(!saved)');
  const close=imported.indexOf("closeModal('import-modal'");
  assert.ok(write>=0&&write<valid&&valid<check&&check<close);
  assert.match(imported.slice(check,close),/^if\(!saved\)\{[^{}]*return;\}\s*$/);
  assert.doesNotMatch(imported.slice(0,write),/closeModal|importMatches\s*=\s*\[\]/);
  const priority=between('function bulkSetPri(){','function bulkToggleFlag(');
  const change=priority.indexOf('bulkSelected.forEach(');
  assert.ok(change>0);
  guarded(priority.slice(change),listGuard,"sel.value='';");
  guarded(between('function bulkToggleFlag(','function bulkDelete('),listGuard,"toast(i18nCore.t(turnOn?");
  guarded(between('function bulkDelete(){','// ── VOICE INPUT'),listGuard,'undoStack=');
  assert.match(remove,/if\(!await writeListItem\(myListType,cur,name,null\)\)/);
  assert.doesNotMatch(remove,/writeList\(|undoStack|showUndo/);
  assert.match(remove,/else document\.getElementById\('mylist-filter'\)\?\.focus\(\)/);
  const confirmation=between('function confirmRemove(name,dn){','const canvasImageCache');
  assert.match(confirmation,/if\(!confirm\(message\)\)return false/);
  assert.match(confirmation,/removeEntry\(name\);\s*return true/);
  assert.match(confirmation,/myList\.confirmRemove/);
  assert.match(remove,/if\(row\)row\.style\.transform=''/);
  // The list no longer installs swipe removal. A swipe cannot bypass
  // the editor confirmation and a dismissed prompt cannot be replayed.
  assert.doesNotMatch(source,/function (?:attachSwipeHandlers|swipeEnd)\(/);
  const decision=between("actions.append(cancel,button('confirm-want-remove'","function exact(draft,authority,candidate)");
  assert.match(decision,/if\(!isCurrent\(draft\)\|\|draft\.saving\|\|!field\('confirm-want-remove'\)\)return;\s*clear\(\);saveCombinedEditor\(true\)/);
  assert.match(decision,/cancel\.focus\(\)/);
  assert.equal(source.match(/saveCombinedEditor\(true\)/g)?.length,1);
});

test('another-client Pokemon remains unchanged when this client updates a different Pokemon',async()=>{
  const server={Pikachu:'M',Eevee:'remote-new'};
  const h=queueRuntimeHarness({updateAdapter:async(_target,patch)=>{
    Object.entries(patch).forEach(([name,value])=>{if(value==null)delete server[name];else server[name]=value;});
  }});
  h.queueMyListUpdate('wishlist','TrainerA',{Pikachu:'H'});
  await h.flushSyncQueue();
  assert.deepEqual(server,{Pikachu:'H',Eevee:'remote-new'});
});

test('successive offline edits use explicit same-Pokemon last-write-wins semantics',()=>{
  const h=queueRuntimeHarness();
  h.queueMyListUpdate('wishlist','TrainerA',{Pikachu:'H',Eevee:'L'});
  h.queueMyListUpdate('wishlist','TrainerA',{Pikachu:'M'});
  const key=h.sessionCacheBoundaryData.myListUpdateQueueKey('wishlist/TrainerA');
  assert.deepEqual(JSON.parse(JSON.stringify(h.syncQueue[key].data)),{Pikachu:'M',Eevee:'L'});
});

test('a late transient failure cannot overwrite a newer queued value',async()=>{
  const pending=deferred();
  const h=queueRuntimeHarness({setAdapter:()=>pending.promise});
  h.queueSync('users/TrainerA/bio','old');
  const flushing=h.flushSyncQueue();
  await Promise.resolve();
  h.queueSync('users/TrainerA/bio','new');
  pending.reject(Object.assign(new Error('offline'),{code:'NETWORK_ERROR'}));
  await flushing;
  assert.equal(h.syncQueue['users/TrainerA/bio'].data,'new');
});

test('queue completion refreshes legacy UI once and preserves canonical and retry refreshes',async()=>{
  for(const [eligible,offline,expected] of [[false,false,2],[true,false,3],[false,true,1],[true,true,1]]){
    const h=queueRuntimeHarness({setAdapter:async()=>{if(offline)throw Error('offline');}});
    h.accountSyncUiState={eligible};
    const dots=[],refreshes=[],timers=[];
    h.document={getElementById:()=>({classList:{toggle:(_name,show)=>dots.push(show)}})};
    h.refreshSyncUi=()=>refreshes.push(Object.keys(h.syncQueue).length);
    h.setTimeout=(_fn,ms)=>timers.push(ms);
    vm.runInContext(between('function showSyncDot','window.addEventListener(\'online\''),h);
    h.syncQueue['users/TrainerA/lastSeen']={kind:'set',path:'users/TrainerA/lastSeen',data:10,ts:1};
    await h.flushSyncQueue();
    assert.deepEqual(dots,offline?[]:[false]);
    assert.deepEqual(timers,offline?[5000]:[]);
    assert.deepEqual(refreshes,Array(expected).fill(offline?1:0));
  }
});

test('a failed atomic list patch retries idempotently without widening its root',async()=>{
  const calls=[];
  let fail=true;
  const h=queueRuntimeHarness({updateAdapter:async(target,patch)=>{
    calls.push({target,patch:JSON.parse(JSON.stringify(patch))});
    if(fail){fail=false;throw Object.assign(new Error('offline'),{code:'NETWORK_ERROR'});}
  }});
  h.queueMyListUpdate('wishlist','TrainerA',{Pikachu:null});
  await h.flushSyncQueue();
  assert.equal(Object.keys(h.syncQueue).length,1);
  await h.flushSyncQueue();
  assert.deepEqual(calls,[
    {target:'wishlist/TrainerA',patch:{Pikachu:null}},
    {target:'wishlist/TrainerA',patch:{Pikachu:null}}
  ]);
  assert.equal(Object.keys(h.syncQueue).length,0);
});

test('an in-flight atomic patch cannot erase a newer merged patch',async()=>{
  const pending=deferred();
  const started=deferred();
  const h=queueRuntimeHarness({updateAdapter:()=>{started.resolve();return pending.promise;}});
  h.queueMyListUpdate('wishlist','TrainerA',{Pikachu:'H'});
  const flushing=h.flushSyncQueue();
  await started.promise;
  h.queueMyListUpdate('wishlist','TrainerA',{Eevee:'M'});
  pending.resolve();
  await flushing;
  const key=h.sessionCacheBoundaryData.myListUpdateQueueKey('wishlist/TrainerA');
  assert.deepEqual(JSON.parse(JSON.stringify(h.syncQueue[key].data)),{Pikachu:'H',Eevee:'M'});
});

test('malformed queue records fail closed before any Firebase adapter call',async()=>{
  let calls=0;
  const h=queueRuntimeHarness({setAdapter:async()=>{calls++;},updateAdapter:async()=>{calls++;}});
  h.syncQueue.bad={kind:'set',path:'wishlist/AnotherOwner/Pikachu',data:'H',ts:1};
  await h.flushSyncQueue();
  assert.equal(calls,0);
  assert.deepEqual(h.syncQueue,{});
});
