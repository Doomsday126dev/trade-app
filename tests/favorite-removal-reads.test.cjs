const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const {appFunction}=require('./helpers/application-source.cjs');

test('Favorite removal checks the current binding after confirmation and refreshes the cache after acknowledgement',async()=>{
  const window={},context=vm.createContext({window});
  for(const file of ['js/domain/productLimits.js','js/data/trainerHistoryStore.js','js/domain/favoritePokemonBrowse.js']){
    vm.runInContext(readFileSync(file,'utf8'),context);
  }
  for(const legacy of [false,true]){
    const identity={uid:'owner',username:'Owner'};
    let stored,reads=0,queued,cached;
    const storage={getItem(){reads++;return stored;},setItem(key,value){stored=value;}};
    const history=window.PogoData.trainerHistoryStore.createTrainerHistoryStore({storage,identity});
    const state=history.read();
    const bind=targetUid=>{stored=JSON.stringify({...state,favorites:[{displayName:'Alice',targetUid}]});};
    bind('before-confirmation');
    reads=0;
    let rosterReads=0;
    const store={...history,readOrganization:legacy?undefined:()=>{
      rosterReads++;
      return history.readOrganization();
    }};
    const controller={async deleteEntity(request){
      queued=request;
      bind('after-queue');
      return {ok:true};
    }};
    Object.assign(context,{
      favoritePokemonBrowseDomain:window.PogoDomain.favoritePokemonBrowse,
      ensureTrainerHistoryStore:()=>store,
      captureSettingsMutationSession:()=>({current:()=>true}),
      confirm(){bind('after-confirmation');return true;},
      accountSyncMutationAuthority:async()=>({mode:'canonical',controller}),
      accountSyncAuthorityCurrent:()=>true,
      favoriteShareSessionCache:{syncFavorites(rows){cached=rows;}},
      toast(){},favoritePersistenceKey:()=>'',renderFavoriteBrowseResults(){},renderTrainerQuickLists(){},
      i18nCore:{t:key=>key},_activeShareView:null
    });
    vm.runInContext(appFunction('removeTrainerFavorite'),context);
    await context.removeTrainerFavorite(' ＡＬＩＣＥ ');
    assert.equal(queued.entityType,'favorite');
    assert.equal(queued.entityId,'after-confirmation');
    assert.equal(cached[0].targetUid,'after-queue');
    assert.equal(reads,3);
    assert.equal(rosterReads,legacy?0:3);
  }
});
