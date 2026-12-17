const {expect}=require('@playwright/test');

async function loadFullApp(page,reason){
  await page.waitForFunction(()=>typeof window.__pogoEnsureFullApp==='function');
  await page.evaluate(value=>window.__pogoEnsureFullApp(value),reason);
  await page.waitForFunction(()=>(
    typeof renderMyList==='function'&&
    typeof renderShareView==='function'&&
    typeof openSpecialTradeBoard==='function'&&
    window.__pogoStartup?.authStateKnownAt!==null&&
    window.__pogoStartup?.firebaseStartupSettledAt!==null
  ));
}

async function installTrustedFixture(page,favorite='Mazer',recent='RecentTrainer'){
  await loadFullApp(page,'trusted-readiness');
  await page.evaluate(({favorite,recent})=>{
    managedSubscriptions?.unsubscribeByKey?.('public:loginDirectory');
    managedListenerLifecycle?.deactivateSession?.('trusted_readiness_fixture');
    managedListenerLifecycle?.clearSelectedTrainer?.('trusted_readiness_fixture');
    managedOwnedDataCoordinator?.reset?.();
    db=null;fbOn=false;managedFirebaseClient=null;
    cur='TrustedTester';auth={currentUser:{uid:'uid-trusted-tester',providerData:[{providerId:'password'}]}};
    accountSyncUiState=null;managedAccountSyncRuntime=null;accountSyncEligibleUid='';
    localStorage.clear();sessionStorage.clear();trainerHistoryStore=null;favoriteShareSessionCache=null;
    const nyc='location-gofestnewyorkcity';
    allData=normalizeData({
      users:{
        TrustedTester:{authUid:'uid-trusted-tester',pin:'123456',isOwner:true,specialTradeBoard:{lf:[{name:'Pikachu',dn:'Pikachu',no:25,backgroundId:nyc,shiny:true,mirror:false}],ft:[{name:'Eevee',dn:'Eevee',no:133,backgroundId:'',shiny:false,mirror:false,qty:2}]}},
        [favorite]:{specialTradeBoard:{lf:[],ft:[]}},
        [recent]:{specialTradeBoard:{lf:[],ft:[]}}
      },
      loginDirectory:{[favorite]:{ready:true},[recent]:{ready:true}},
      have:{TrustedTester:{Eevee:{qty:2}},[favorite]:{Pikachu:{qty:1}}},
      wishlist:{
        TrustedTester:{Pikachu:`H[shiny][bg:${nyc}]`,Eevee:'M',Bulbasaur:'L',Mew:'H'},
        [favorite]:{Pikachu:`H[shiny][bg:${nyc}]`,Charmander:'M',Mew:'H'}
      },
      dynamax:{TrustedTester:{}},gmax:{TrustedTester:{}},costumes:{TrustedTester:{}}
    });
    _pathLoadState={have:'loaded',wishlist:'loaded',dynamax:'loaded',gmax:'loaded',costumes:'loaded'};
    const publication=managedPublicSharePublication.activate({uid:auth.currentUser.uid,username:cur});activePublicShareHydrationToken=publication.token;
    for(const surface of ['profile','wishlist','dynamax','gmax','costumes'])managedPublicSharePublication.markLoaded(publication.token,surface);
    const save=(type,username,list)=>{
      if(!allData[type])allData[type]={};
      allData[type][username]={...(list||{})};
      window.__trustedWrites=(window.__trustedWrites||[]).concat({kind:'list',type,username});
      renderMyList();
      return true;
    };
    writeList=async(type,username,list)=>save(type,username,list);
    writeListItem=async(type,username,name,value)=>{
      const list={...(allData[type]?.[username]||{})};
      if(value==null)delete list[name];else list[name]=value;
      window.__trustedWrites=(window.__trustedWrites||[]).concat({kind:'entity',type,username,name,value});
      return save(type,username,list);
    };
    requireOwnedListHydration=()=>true;
    writeSpecialBoard=async board=>{allData.users[cur].specialTradeBoard=structuredClone(board);renderSpecialBoard();return true;};
    accountSyncCanonicalEntities=[];
    const controller={getEntity:(type,id)=>accountSyncCanonicalEntities.find(e=>e.entityType===type&&e.entityId===id),
      mutateBatch:async mutations=>{
      for(const mutation of mutations){
        let entity=accountSyncCanonicalEntities.find(item=>item.entityId===mutation.entityId);
        if(mutation.kind==='add'){
          entity={ownerUid:auth.currentUser.uid,generation:1,revision:1,entityType:'tradeEntry',entityId:mutation.entityId,identity:mutation.identity,values:structuredClone(mutation.patch),deleted:false};
          accountSyncCanonicalEntities.push(entity);
        }else{
          if(mutation.intentExpectedGeneration!==entity.generation)throw Error('Stale generation in trusted fixture');
          if(mutation.kind==='patch')Object.assign(entity.values,mutation.patch);
          if(mutation.kind==='delete'){
            if(mutation.intentExpectedRevision!==entity.revision)throw Error('Stale removal in trusted fixture');
            entity.deleted=true;
          }
          entity.revision++;
        }
      }
      const projection=accountSyncProduct.projectTradeEntities({entities:accountSyncCanonicalEntities,catalogEntryForId:accountSyncCatalogEntryForId,encodePriority:accountSyncEncodedPriority});
      allData.users[cur].intentDeclarations=structuredClone(projection.intentDeclarations);
      return{ok:true};
    }};
    accountSyncMutationAuthority=async()=>({mode:'canonical',uid:auth.currentUser.uid,username:cur,controller});
    accountSyncAuthorityCurrent=()=>true;
    document.getElementById('login-pg').style.display='none';
    document.getElementById('app').style.display='flex';
    document.getElementById('my-un').textContent='TrustedTesterWithALongTrainerName';
    document.getElementById('share-view').classList.remove('active');
    switchTab('mylist',{render:false});
    const store=PogoData.trainerHistoryStore.createTrainerHistoryStore({storage:localStorage,identity:{uid:'uid-trusted-tester',username:'TrustedTester'}});
    store.clear();store.toggleFavorite(favorite);store.toggleFavorite(recent);
    store.rememberOpened(favorite,{lists:{wishlist:{}}},Date.now()-60_000);
    store.rememberOpened(recent,{lists:{wishlist:{}}},Date.now()-120_000);
    renderMyList();setSyncStatus('online');
  },{favorite,recent});
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#slbl')).toContainText(/Saved/i);
  await expect(page.locator('#nav-mylist')).toHaveAttribute('aria-selected','true');
  await expect(page.locator('#toast')).toBeHidden({timeout:5_000});
}

module.exports={loadFullApp,installTrustedFixture};
