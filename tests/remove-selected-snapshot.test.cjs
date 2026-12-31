const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const read=file=>fs.readFileSync(path.join(__dirname,'..','js',file+'.js'),'utf8');
const app=read('app/application');
const block=(start,end)=>app.slice(app.indexOf(start),app.indexOf(end,app.indexOf(start)));

function fixture(){
  const context=vm.createContext({
    window:{},cur:'Owner',auth:{currentUser:{uid:'uid'}},_sessionTransientGeneration:1,
    combinedSelection:new Set(),entries:[{key:'one',name:'Pikachu',type:'wishlist',ref:{entityId:'one',managed:true}}],
    accountSyncCanonicalEntities:[{ownerUid:'uid',entityId:'one',generation:1,revision:2}],
    reads:0,mutations:[],confirmations:[],status:{},
    document:{getElementById:()=>context.status,querySelectorAll:()=>[]},
    confirm(message){context.confirmations.push({message,reads:context.reads});return true;},
    productDeclarations(){context.reads++;return {entries:context.entries};},
    async accountSyncMutationAuthority(){context.duringAuthority?.();return {mode:'canonical',controller:{}};},
    accountSyncAuthorityCurrent:()=>true,
    async applyAccountSyncTradeMutations(items){context.mutations.push(...items);return {ok:true};},
    backgroundOwnerRuntime:null,backgroundV2PrototypeAdapter:null,
    reconcileUpdateNotice(){},renderMyList(){}
  });
  for(const file of ['i18n/locales/en','i18n/core','domain/pokemonKeys','domain/priorityValues','domain/tradeListComparison','domain/publicSharePublication']){
    vm.runInContext(read(file),context);
  }
  vm.runInContext([
    'const i18nCore=window.PogoI18n.core;',
    'const {pokemonCatalog:pokemonCatalogDomain,tradeListComparison:tradeListComparisonDomain,publicSharePublication:publicSharePublicationDomain,priorityValues:{normalizeTradeQualifier}}=window.PogoDomain;',
    block('function combinedKey(', 'const combinedRowCache='),
    block('function productSelectionKey(', 'function productScopeEntries('),
    block('function productShareCategoryLabel(', 'function refreshProductShare('),
    block('function catalogueVariantReleaseLabel(', 'function editorBackgroundOptions('),
    block('const PUBLIC_SHARE_PRIORITY_KEYS=', 'function publicationLabel('),
    block('function combinedSourceEntity(', 'const wantDecision='),
    block('let wantsRemovalBusy=', 'function refreshCombinedSearch(')
  ].join('\n'),context);
  context.combinedSelection.add(context.productSelectionKey(context.entries[0]));
  return context;
}

test('selected removal projects once before confirming and checks fresh declarations after authority',async()=>{
  const f=fixture();
  await f.removeSelectedWants();
  assert.deepEqual(f.confirmations,[{
    message:'Remove these list entries (1)? Only the exact variants below will be removed. Other versions of these Pokémon will stay. This cannot be undone here.\n\n• Pikachu',
    reads:1
  }]);
  assert.equal(f.reads,3);
  assert.equal(f.mutations.length,1);
  assert.equal(f.mutations[0].entityId,'one');
  assert.equal(f.mutations[0].expectedGeneration,1);
  assert.equal(f.mutations[0].expectedRevision,2);
  assert.equal(f.combinedSelection.size,0);
});

test('direct removal still resolves the requested key from the latest list',async()=>{
  const f=fixture();
  const key=f.combinedKey(f.entries[0]);
  f.entries[0].note='Changed';
  await f.removeWantsGroup(key);
  assert.equal(f.reads,1);
  assert.equal(f.confirmations.length,0);
  assert.equal(f.mutations.length,0);
});

test('selection is preserved if the account or the source changes while waiting for authority',async()=>{
  for(const change of [f=>{f.auth.currentUser={uid:'other'};},f=>{f.entries[0].note='Changed';}]){
    const f=fixture();
    f.duringAuthority=()=>change(f);
    await f.removeSelectedWants();
    assert.equal(f.confirmations.length,1);
    assert.equal(f.mutations.length,0);
    assert.equal(f.combinedSelection.size,1);
  }
});
