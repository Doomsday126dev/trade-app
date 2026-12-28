const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {appFunction}=require('./helpers/application-source.cjs');

function fixture(){
  const status={},batches=[];
  const window={btoa:value=>Buffer.from(value,'binary').toString('base64')};
  const ctx=vm.createContext({
    window,cur:'Owner',auth:{currentUser:{uid:'owner'}},_sessionTransientGeneration:1,
    combinedSelection:new Set(),OWNED_MY_LIST_TYPES:['wishlist'],wantsPriorityFilter:'ALL',
    document:{getElementById:id=>id==='wants-removal-status'?status:null,querySelectorAll:()=>[]},
    i18nCore:{t:key=>key},confirm:()=>true,productShareDescription:entry=>entry.name,
    accountSyncCatalogEntryForName:(_type,name)=>({name,catalogId:name}),
    accountSyncCatalogEntryForId:name=>({name,catalogId:name}),
    maxTypeForEntry:()=> 'wishlist',pokemonDisplayName:entry=>entry.name,
    pokemonCatalogDomain:{catalogKey:name=>name.toLowerCase()},backgroundCatalogueReady:()=>false,
    accountSyncMutationAuthority:async()=>({mode:'canonical'}),accountSyncAuthorityCurrent:()=>true,
    applyAccountSyncTradeMutations:async batch=>{batches.push(Array.from(batch));return{ok:true};},
    renderMyList(){},reconcileUpdateNotice(){},backgroundOwnerRuntime:null,backgroundV2PrototypeAdapter:null
  });
  for(const file of ['accountSyncModel','accountSyncProduct','priorityValues','tradeListComparison','autocompleteText']){
    vm.runInContext(readFileSync(path.join(__dirname,'../js/domain',file+'.js'),'utf8'),ctx);
  }
  const {accountSyncModel,accountSyncProduct,priorityValues,tradeListComparison,autocompleteText}=window.PogoDomain;
  Object.assign(ctx,{accountSyncModel,priorityValueDomain:priorityValues,tradeListComparisonDomain:tradeListComparison,
    normalizeAcText:autocompleteText.normalizeAcText,...priorityValues});
  for(const name of ['accountSyncCatalogIdentity','productDeclarations','productSelectionKey','combinedKey',
    'combinedGroups','combinedSourceEntity','selectAllMatchingWants','removeSelectedWants','removeWantsGroups']){
    vm.runInContext(appFunction(name),ctx);
  }
  vm.runInContext('let wantsRemovalBusy=false,wantsSelectionMode=false;',ctx);
  const entities=[];
  for(let i=0;i<512;i++)for(const lane of ['looking-for','wishlist']){
    const identity={surface:'my-list',lane,catalogId:'species-'+i};
    entities.push({identity,entityType:'tradeEntry',ownerUid:'owner',entityId:accountSyncModel.tradeEntryId(identity),
      generation:2,revision:i+1,values:{priority:'H',sortOrder:i}});
  }
  const projection=accountSyncProduct.projectTradeEntities({entities,catalogEntryForId:ctx.accountSyncCatalogEntryForId,
    encodePriority:values=>values.priority});
  ctx.allData={users:{Owner:{intentDeclarations:projection.intentDeclarations}},wishlist:{Owner:projection.lists.wishlist}};
  ctx.accountSyncCanonicalEntities=entities.slice().reverse();
  ctx.selectAllMatchingWants();
  assert.equal(ctx.combinedSelection.size,512);
  return{ctx,status,batches,entities};
}

test('bulk removal keeps exact alias order and the first live source revision',async()=>{
  const {ctx,entities,batches,status}=fixture();
  const first=entities[0];
  ctx.accountSyncCanonicalEntities.unshift({...first,deleted:true},{...first,revision:7});
  await ctx.removeSelectedWants();
  assert.equal(status.textContent,'removal.queued');
  assert.equal(ctx.combinedSelection.size,0);
  const order=[];
  for(let i=0;i<entities.length;i+=2)order.push(entities[i+1],entities[i]);
  const expected=order.map(entity=>({kind:'delete',entityType:'tradeEntry',entityId:entity.entityId,
    expectedGeneration:entity.generation,expectedRevision:entity===first?7:entity.revision}));
  assert.equal(batches.length,1);
  assert.equal(batches[0].length,expected.length);
  for(const [index,mutation] of batches[0].entries())assert.deepEqual({...mutation},expected[index]);
});

test('missing sources and a changed list retain selection for a fresh retry',async()=>{
  const {ctx,entities,batches,status}=fixture();
  ctx.accountSyncCanonicalEntities=entities.slice(1);
  await ctx.removeSelectedWants();
  assert.equal(status.textContent,'removal.changed');
  assert.equal(ctx.combinedSelection.size,512);
  assert.equal(batches.length,0);
  ctx.accountSyncCanonicalEntities=entities;
  const draft=ctx.allData.users.Owner.intentDeclarations[0];
  ctx.accountSyncMutationAuthority=async()=>{
    await Promise.resolve();
    draft.p='M';
    return{mode:'canonical'};
  };
  await ctx.removeSelectedWants();
  assert.equal(status.textContent,'removal.changed');
  assert.equal(ctx.combinedSelection.size,512);
  assert.equal(batches.length,0);
  draft.p='H';
  ctx.accountSyncCanonicalEntities=[{...entities[0],revision:23},...entities];
  ctx.accountSyncMutationAuthority=async()=>({mode:'canonical'});
  await ctx.removeSelectedWants();
  assert.equal(status.textContent,'removal.queued');
  assert.equal(batches.length,1);
  assert.equal(batches[0].length,1024);
  assert.equal(batches[0][1].expectedRevision,23);
  assert.equal(ctx.combinedSelection.size,0);
});

test('acknowledged background removal is not repeated after the trade journal rejects a large batch',async t=>{
  const {ctx,status,entities}=fixture();
  const {webcrypto:crypto}=require('node:crypto');
  Object.assign(ctx,{crypto,structuredClone,queueMicrotask,TextEncoder,setTimeout,clearTimeout});
  for(const file of ['domain/backgroundPersistence','domain/accountSyncMerge','data/accountSyncController','testing/accountSyncHarness']){
    vm.runInContext(readFileSync(path.join(__dirname,'../js',file+'.js'),'utf8'),ctx);
  }
  const {accountSyncModel,accountSyncMerge}=ctx.window.PogoDomain;
  const {createMemoryJournal,createDeterministicServer}=ctx.window.PogoTesting.accountSyncHarness;
  const clock=()=>10_000,server=createDeterministicServer({ownerUid:'owner',clock});
  const journal=createMemoryJournal('owner',undefined,clock);
  const calls=[];
  let reject=true;
  const controller=ctx.window.PogoData.accountSyncController.createAccountSyncController({
    ownerUid:'owner',repository:server,enabled:true,writesEnabled:true,admitted:true,online:()=>false,crypto,clock,
    journal:{...journal,enqueueOperations:async(...args)=>{
      calls.push('journal');
      if(reject)throw Error('journal unavailable');
      return journal.enqueueOperations(...args);
    }}
  });
  t.after(()=>controller.deactivate());
  // The sync model validates plain objects in the application's realm.
  const identityFor=vm.runInContext('identity=>({...identity})',ctx);
  for(const [index,row] of entities.entries()){
    const identity=identityFor(row.identity);
    const operation=await accountSyncModel.createOperation({
      ownerUid:'owner',entityType:'tradeEntry',entityId:row.entityId,identity,kind:'add',baseGeneration:0,generation:1,
      clientAt:index+1,patch:{priority:'H',sortOrder:row.values.sortOrder},baseFieldRevisions:{priority:0,sortOrder:0}
    },{crypto});
    assert.ok(operation.ok);
    server.entities.set('tradeEntry|'+row.entityId,accountSyncMerge.mergeOperation(null,operation.value).value);
  }
  await controller.activate();
  assert.ok((await controller.waitForListenerReady()).ok);
  ctx.accountSyncCanonicalEntities=controller.activeEntities();
  ctx.accountSyncMutationAuthority=async()=>({mode:'canonical',controller});
  vm.runInContext(appFunction('applyAccountSyncTradeMutations'),ctx);

  const token='bgs_'+'a'.repeat(32),storage=new Map(),slots={};
  let head=0;
  const protocol=ctx.BackgroundProtocol.createProtocol({token,bounded:true,isEligible:()=>true,db:async(method,target,changes)=>{
    if(method==='GET'&&target.endsWith('/snapshotSlots'))return{status:200,value:slots};
    assert.equal(method,'PATCH');
    head=changes.head;
    for(const key of Object.keys(changes))if(key.startsWith('snapshotSlots/'))slots[key.split('/')[1]]=changes[key];
    calls.push('background');
    return{status:200};
  }});
  const repository=ctx.BackgroundRepository.createRepository({
    uid:'owner',token,protocol,readHead:async()=>head,currentSession:()=>({uid:'owner',generation:1}),
    storage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)}
  });
  const adapter=ctx.BackgroundEditorAdapter.createEditorAdapter({
    repository,uid:'owner',currentUid:()=>ctx.auth.currentUser.uid,catalogForId:ctx.accountSyncCatalogEntryForId
  });
  await adapter.addMany('owner',[{catalogId:'species-0',backgroundId:'bg-1',shiny:true}]);
  assert.equal(head,1);
  calls.length=0;
  Object.assign(ctx,{backgroundCatalogueReady:()=>true,backgroundV2PrototypeAdapter:adapter,
    backgroundOwnerRuntime:{uid:'owner'},publishSavedBackgroundChange:async()=>{}});
  // Mirror the redraw's removal of selected keys that disappeared from the list.
  ctx.renderMyList=()=>{
    const visible=new Set(ctx.productDeclarations().entries.map(ctx.productSelectionKey));
    for(const key of ctx.combinedSelection)if(!visible.has(key))ctx.combinedSelection.delete(key);
  };
  ctx.selectAllMatchingWants();
  assert.equal(ctx.combinedSelection.size,513);
  await ctx.removeSelectedWants();
  assert.equal(status.textContent,'removal.incomplete');
  assert.equal(ctx.combinedSelection.size,512);
  assert.equal(repository.snapshot().head,2);
  assert.equal(repository.snapshot().pending,null);
  assert.equal(adapter.list('owner').length,0);
  assert.equal((await journal.listOperations()).length,0);
  assert.equal(controller.activeEntities().length,1024);
  assert.deepEqual(calls,['background','journal']);

  reject=false;
  await ctx.removeSelectedWants();
  assert.equal(status.textContent,'removal.queued');
  assert.equal(ctx.combinedSelection.size,0);
  assert.equal(head,2);
  assert.deepEqual(calls,['background','journal','journal']);
  const operations=await journal.listOperations();
  assert.equal(operations.length,1024);
  assert.equal(controller.activeEntities().length,0);
  assert.deepEqual(new Set(operations.map(row=>row.operation.entityId)),new Set(entities.map(row=>row.entityId)));
  assert.ok(operations.every(row=>row.operation.kind==='delete'));
});
