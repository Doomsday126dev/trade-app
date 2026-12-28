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
