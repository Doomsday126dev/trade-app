const {test,expect}=require('@playwright/test');

test.use({serviceWorkers:'block'});

test('Groups reports a partial removal among same-identity notes',async({page,baseURL})=>{
  await fixture(page,baseURL);
  await page.evaluate(()=>{
    const store=ensureTrainerHistoryStore();store.saveFavoriteOrganization('AuditFriend');
    window.__shareIntegrityEntries=[
      {intent:'lf',category:'wishlist',name:'Pikachu',p:'H',note:'Saturday'},
      {intent:'lf',category:'wishlist',name:'Pikachu',p:'H',note:'Sunday'}
    ];
    const cache=favoriteShareSessionCacheData.createFavoriteShareSessionCache({repository:{read:async name=>{
      const declarations=publicSharePublicationDomain.publicDeclarations(window.__shareIntegrityEntries);
      return{ok:true,value:{version:2,username:name,profile:{friendCode:'',lastUpdated:Date.now()},lists:{wishlist:{},dynamax:{},gmax:{},costumes:{}},publishedListTypes:['wishlist','dynamax','gmax','costumes'],declarations,declarationCount:declarations.length,updatedAt:Date.now()}};
    }},validateProjection:publicSharePublicationDomain.publicShareProjectionStatus,projectSnapshot:favoritePokemonBrowseDomain.projectSnapshot});
    cache.activate({uid:'local-share-integrity',username:cur});ensureFavoriteShareSessionCache=()=>cache;
    switchTab('find',{render:false});setTrainerDiscoveryMode('favorites');document.querySelector('.favorite-groups-disclosure').open=true;renderTrainerQuickLists();
  });
  await page.evaluate(()=>openTrainerGroup('favorites'));
  await expect(page.locator('.group-want')).toHaveCount(2);
  await page.evaluate(()=>markTrainerWantsChecked());
  await page.evaluate(()=>{window.__shareIntegrityEntries=window.__shareIntegrityEntries.slice(0,1);});
  await page.evaluate(()=>openTrainerGroup('favorites'));
  await expect(page.locator('.group-want')).toHaveCount(1);
  const changes=await page.evaluate(()=>trainerGroupModel().members[0].changes);
  expect(changes.updated).toBe(true);expect(changes.removed).toBe(1);
  await expect(page.locator('.group-availability')).not.toContainText('No changes');
});

test('Share publishes a multiline note and copied text distinguishes Max categories once',async({page,baseURL})=>{
  await require('./helpers/share-application.cjs').installShareApplication(page,{allowRemoteArtwork:false});
  await page.evaluate(()=>{
    allData.users.LocalTrainer.intentDeclarations[0].note='Saturday\nAfter 3 pm';
    renderMyList();
  });
  await page.locator('.wants-list-toolbar [onclick*="openProductShare"]').click();
  await page.locator('#product-share-link button').click();
  await expect(page.locator('#share-link-status')).toHaveAttribute('data-state','product.publishedCopied');
  const publication=await page.evaluate(()=>({note:__shareTest.stored.declarations.find(e=>e.name==='Spinda (Form 7)').note,copied:__shareTest.copies[0]}));
  expect(publication.note).toBe('Saturday\u2028After 3 pm');
  expect(publication.copied).toContain('?view=LocalTrainer&list=wishlist');

  await page.keyboard.press('Escape');
  await page.evaluate(()=>{
    allData=normalizeData({users:{LocalTrainer:{authUid:'synthetic-share-owner'}},wishlist:{LocalTrainer:{Bulbasaur:'H'}},dynamax:{LocalTrainer:{Bulbasaur:'H'}},gmax:{LocalTrainer:{'Gigantamax Charizard':'M'}},costumes:{}});
    renderMyList();
  });
  await page.locator('.wants-list-toolbar [onclick*="openProductShare"]').click();await page.locator('#product-share-format').selectOption('text');
  await page.locator('#product-share-text button').click();
  const copied=await page.evaluate(()=>__shareTest.copies.at(-1));
  expect(copied).toContain('- Bulbasaur · High');
  expect(copied).toContain('- Bulbasaur · Dynamax · High');
  expect(copied).toContain('- Gigantamax Charizard · Medium');
  expect(copied).not.toContain('Gigantamax Charizard · Gigantamax');
});

async function fixture(page,baseURL){
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  const origin=new URL(baseURL).origin;
  await page.route('**/*',route=>{
    let sameOrigin=false;try{sameOrigin=new URL(route.request().url()).origin===origin;}catch{}
    return sameOrigin?route.continue():route.abort();
  });
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__copied=text;}}}));
  await page.goto('./?share-integrity-browser');
  await page.waitForFunction(()=>typeof __pogoEnsureFullApp==='function');await page.evaluate(()=>__pogoEnsureFullApp('share-integrity-browser'));
  await page.waitForFunction(()=>typeof renderProductShareImage==='function'&&window.__pogoStartup?.firebaseStartupSettledAt>0);
  await page.evaluate(()=>{
    managedListenerLifecycle?.deactivateSession?.('share_integrity_browser');managedListenerLifecycle?.clearSelectedTrainer?.('share_integrity_browser');managedSubscriptions?.unsubscribeByKey?.('public:loginDirectory');managedOwnedDataCoordinator?.reset?.();
    db=null;fbOn=false;managedFirebaseClient=null;managedAccountSyncRuntime=null;accountSyncUiState=null;
    cur='AuditViewer';auth={currentUser:{uid:'local-share-integrity'}};allData=normalizeData({users:{AuditViewer:{authUid:'local-share-integrity'}}});
    document.getElementById('login-pg').style.display='none';document.getElementById('app').style.display='flex';
  });
  expect(errors).toEqual([]);
}
