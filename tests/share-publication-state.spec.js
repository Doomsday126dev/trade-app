const{test,expect}=require('@playwright/test'),{fixture}=require('./helpers/usability-fixture.cjs'),fs=require('node:fs');
async function setup(page,remote=null){await fixture(page);await page.evaluate(remote=>{
 const username=cur,uid=auth.currentUser.uid;const activation=managedPublicSharePublication.activate({uid,username});activePublicShareHydrationToken=activation.token;for(const field of ['profile','wishlist','dynamax','gmax','costumes'])managedPublicSharePublication.markLoaded(activation.token,field);
 publicLinkConfirmation=null;publicLinkPublicationError=null;publicLinkBusy=null;accountSyncUiState=null;managedAccountSyncRuntime=null;accountSyncEligibleUid='';syncQueue={};fbOn=true;db={};lateLegacyPublicAcknowledgement=null;
 allData.users[cur].friendCode='1234 5678 9012';allData.users[cur].discord='share-fixture';allData.users[cur].bio='Synthetic profile';
 window.__linkRemote=remote;window.__linkAttempts=0;window.__linkWrites=0;window.__linkReads=0;window.__linkCopied=[];window.__failPublish=false;window.__failClipboard=false;
 ref=(_db,path)=>path;set=async(path,value)=>{if(path!==`publicShares/${username}`)throw Error('Unexpected test write path');__linkAttempts++;if(__failPublish)throw Error('synthetic publication failure');if(window.__writeGate)await __writeGate;__linkWrites++;__linkRemote=structuredClone(value);};get=async path=>{if(path!==`publicShares/${username}`)throw Error('Unexpected test read path');__linkReads++;return{exists:()=>__linkRemote!==null,val:()=>structuredClone(__linkRemote)};};
 saveSyncQueue=()=>true;showSyncDot=()=>{};managedPublicShareRepository={read:async name=>{if(name!==username)throw Error('Unexpected owner');return{ok:true,value:structuredClone(__linkRemote)};}};window.__realOwnerCopy=copyText;copyText=async text=>{if(__failClipboard)throw Error('synthetic clipboard failure');__linkCopied.push(text);window.__copiedText=text;};openProductShare('link');
 },remote);}
const action=page=>page.locator('#share-link-action');
const ownerNotice=page=>page.locator('#owner-share-notice');
const inspectOwner=page=>page.evaluate(()=>inspectOwnPublicShareAfterHydration());
const ownerState=page=>page.evaluate(()=>[ownerPublicShareReview.status,ownerPublicShareReview.republishRequired,ownerPublicShareReview.busy,!!currentPublicLinkConfirmation()]);
async function delayOwnerRead(page,interrupt=false){
  await page.evaluate(interrupt=>{
    const read=managedPublicShareRepository.read;
    managedPublicShareRepository.read=async name=>{
      managedPublicShareRepository.read=read;
      const earlier=await read(name);
      await new Promise(resolve=>{window.__releaseOwnerRead=resolve;});
      if(interrupt)throw Error('Interrupted owner lookup');
      return earlier;
    };
    window.__olderCheck=inspectOwnPublicShareAfterHydration();
  },interrupt);
  await page.waitForFunction(()=>typeof window.__releaseOwnerRead==='function');
}
const finishOwnerRead=page=>page.evaluate(()=>{__releaseOwnerRead();return __olderCheck;});

test('owner notice follows confirmed publication, survives a failed attempt and returns for a new missing share',async({page})=>{
  await setup(page);
  expect(await inspectOwner(page)).toMatchObject({status:'missing_projection',republishRequired:true});
  await expect(ownerNotice(page)).toHaveClass(/visible/);
  await page.evaluate(()=>__failPublish=true);
  await action(page).click();
  await expect(action(page)).toHaveText('Retry and copy link');
  await expect(ownerNotice(page)).toHaveClass(/visible/);
  expect(await ownerState(page)).toEqual(['missing_projection',true,false,false]);
  await page.evaluate(()=>__failPublish=false);
  await action(page).click();
  await expect(action(page)).toHaveText('Copy link');
  expect(await ownerState(page)).toEqual(['valid_complete_projection',false,false,true]);
  await expect(ownerNotice(page)).not.toHaveClass(/visible/);
  expect(await page.evaluate(()=>[__linkAttempts,__linkWrites,__linkCopied.length])).toEqual([2,1,1]);
  await page.evaluate(()=>__linkRemote=null);
  expect(await inspectOwner(page)).toMatchObject({status:'missing_projection',republishRequired:true});
  await expect(ownerNotice(page)).toHaveClass(/visible/);
  await expect(action(page)).toHaveText('Publish and copy link');
  await expect(page.locator('#share-public-url')).toBeHidden();
  await expect(page.locator('#share-link-status')).toHaveText('');
});

for(const outcome of ['missing','interrupted'])test('owner notice ignores a late '+outcome+' read after confirmed publication',async({page})=>{
  await setup(page);
  await delayOwnerRead(page,outcome==='interrupted');
  await action(page).click();
  await expect(action(page)).toHaveText('Copy link');
  const result=await finishOwnerRead(page);
  expect(await ownerState(page)).toEqual(['valid_complete_projection',false,false,true]);
  await expect(ownerNotice(page)).not.toHaveClass(/visible/);
  expect(result).toMatchObject({ok:false,status:'stale'});
  await action(page).click();
  expect(await page.evaluate(()=>[__linkWrites,__linkCopied.length])).toEqual([1,2]);
});

test('owner notice for a newly missing share survives an older complete read',async({page})=>{
  await setup(page);
  await action(page).click();
  await expect(action(page)).toHaveText('Copy link');
  await delayOwnerRead(page);
  await page.evaluate(()=>__linkRemote=null);
  expect(await inspectOwner(page)).toMatchObject({status:'missing_projection',republishRequired:true});
  const result=await finishOwnerRead(page);
  expect(await ownerState(page)).toEqual(['missing_projection',true,false,false]);
  expect(result).toMatchObject({ok:false,status:'stale'});
  await expect(ownerNotice(page)).toHaveClass(/visible/);
  await expect(action(page)).toHaveText('Publish and copy link');
  await expect(page.locator('#share-public-url')).toBeHidden();
  await expect(page.locator('#share-link-status')).toHaveText('');
});

test('owner notice reports a current interruption without silently copying and recovers on a verified retry',async({page})=>{
  await setup(page);
  await action(page).click();
  await expect(action(page)).toHaveText('Copy link');
  await delayOwnerRead(page,true);
  expect(await finishOwnerRead(page)).toMatchObject({status:'transport_error',republishRequired:true});
  expect(await ownerState(page)).toEqual(['transport_error',true,false,false]);
  await expect(ownerNotice(page)).toHaveClass(/visible/);
  await expect(action(page)).not.toHaveText('Copy link');
  expect(await inspectOwner(page)).toMatchObject({status:'valid_complete_projection',republishRequired:false});
  await expect(action(page)).toHaveText('Copy link');
  await expect(ownerNotice(page)).not.toHaveClass(/visible/);
  expect(await page.evaluate(()=>[__linkWrites,__linkCopied.length])).toEqual([1,1]);
});

test('owner notice retry checks the new share, preserves the warning on failure and never copies automatically',async({page})=>{
  await setup(page);
  await page.locator('#product-share-modal .mact button').click();
  await inspectOwner(page);
  const retry=ownerNotice(page).getByRole('button');
  await expect(retry).toBeVisible();
  await page.evaluate(()=>__failPublish=true);
  await retry.click();
  await expect.poll(()=>page.evaluate(()=>__linkAttempts)).toBe(1);
  await expect(retry).toBeEnabled();
  expect(await ownerState(page)).toEqual(['missing_projection',true,false,false]);
  await page.evaluate(()=>{
    __failPublish=false;
    const read=managedPublicShareRepository.read;
    managedPublicShareRepository.read=async name=>{
      managedPublicShareRepository.read=read;
      return{ok:false};
    };
  });
  await retry.click();
  await expect.poll(()=>ownerState(page)).toEqual(['transport_error',true,false,false]);
  await expect(retry).toBeEnabled();
  await retry.click();
  await expect(ownerNotice(page)).toBeHidden();
  expect(await ownerState(page)).toEqual(['valid_complete_projection',false,false,true]);
  expect(await page.evaluate(()=>[__linkAttempts,__linkWrites,__linkCopied.length])).toEqual([3,2,0]);
});

test('owner notice cancels fallback copy when the share disappears during a clipboard prompt',async({page})=>{
  await setup(page);
  await page.evaluate(()=>{
    copyText=__realOwnerCopy;
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      writeText:async()=>{
        await new Promise(resolve=>{window.__finishClipboard=resolve;});
        throw Error('Clipboard prompt dismissed');
      }
    }});
    document.execCommand=command=>{__linkCopied.push(command);return true;};
  });
  await action(page).click();
  await expect(page.locator('#share-public-url')).toBeVisible();
  await page.evaluate(()=>__linkRemote=null);
  expect(await inspectOwner(page)).toMatchObject({status:'missing_projection',republishRequired:true});
  await page.evaluate(()=>__finishClipboard());
  await expect(action(page)).toHaveText('Publish and copy link');
  expect(await page.evaluate(()=>__linkCopied)).toEqual([]);
  await expect(page.locator('#share-public-url')).toBeHidden();
  await expect(page.locator('#share-link-status')).not.toHaveAttribute('data-state','product.publishedCopied');
});

test('owner notice and proof cannot follow a previous account into the active one',async({page})=>{
  await setup(page);
  await delayOwnerRead(page);
  await page.evaluate(()=>{
    const username='OtherAccount',uid='other-seeded-uid';
    cur=username;auth.currentUser.uid=uid;
    activePublicShareHydrationToken=managedPublicSharePublication.activate({uid,username}).token;
    ownerPublicShareReview={generation:activePublicShareHydrationToken.generation,status:'waiting_for_hydration',republishRequired:false,busy:false};
  });
  expect(await finishOwnerRead(page)).toMatchObject({ok:false,status:'stale'});
  expect(await ownerState(page)).toEqual(['waiting_for_hydration',false,false,false]);
  await expect(ownerNotice(page)).not.toHaveClass(/visible/);
});

test('an incomplete publication readback never authorizes copy or dismisses the owner notice',async({page})=>{
  await setup(page);
  await inspectOwner(page);
  await page.evaluate(()=>{
    const read=get;
    get=async path=>{
      if(path!=='publicShares/'+cur)return read(path);
      get=read;
      const result=await read(path);
      const partial=result.val();
      window.__receiptTypes=partial.publishedListTypes;
      delete partial.publishedListTypes;
      return{exists:()=>true,val:()=>partial};
    };
  });
  await action(page).click();
  await expect.poll(()=>page.evaluate(()=>__linkReads)).toBe(1);
  await expect.poll(()=>page.evaluate(()=>publicLinkBusy===null)).toBe(true);
  expect(await page.evaluate(()=>__receiptTypes.slice().sort())).toEqual(['costumes','dynamax','gmax','wishlist']);
  expect(await page.evaluate(()=>[__linkWrites,__linkCopied.length])).toEqual([1,0]);
  await expect(action(page)).toHaveText('Retry and copy link');
  await expect(ownerNotice(page)).toHaveClass(/visible/);
  expect(await inspectOwner(page)).toMatchObject({status:'valid_complete_projection',republishRequired:false});
  await expect(action(page)).toHaveText('Copy link');
  await action(page).click();
  expect(await page.evaluate(()=>[__linkWrites,__linkCopied.length])).toEqual([1,1]);
});

test('background share proof uses the stored reference and revision, never the desired local values',async({page})=>{
  await setup(page);
  await page.evaluate(()=>{
    const runtime={
      uid:auth.currentUser.uid,generation:_sessionTransientGeneration,active:true,
      token:'bgs_'+'f'.repeat(32),remoteHead:2,
      repository:{snapshot:()=>({head:2,entries:[],pending:null})}
    };
    backgroundOwnerRuntime=runtime;
    const publicGet=get;
    window.__ownerVisibilityReads=0;
    get=async path=>{
      if(path!=='backgroundStores/'+runtime.token+'/visible')return publicGet(path);
      __ownerVisibilityReads++;
      return {val:()=>true};
    };
    __linkRemote=structuredClone(publicShareSnapshotForUser(cur).snapshot);
  });
  // An emptied, still-active background collection must publish its new
  // head. An older link might otherwise continue to present removed wants.
  for(const version of ['absent','earlier','different','current']){
    await page.evaluate(version=>{
      if(version==='absent')return;
      __linkRemote={...__linkRemote,version:3,backgroundRef:version==='different'?'bgs_'+'e'.repeat(32):backgroundOwnerRuntime.token,backgroundRevision:version==='earlier'?'r1':'r2'};
    },version);
    expect(await inspectOwner(page)).toMatchObject({status:'valid_complete_projection',republishRequired:false});
    expect(await action(page).textContent(),version).toBe(version==='current'?'Copy link':'Update and copy link');
  }
  await action(page).click();
  expect(await page.evaluate(()=>[__linkWrites,__linkCopied.length])).toEqual([0,1]);
  await page.evaluate(()=>__linkRemote.backgroundRevision='r1');
  await inspectOwner(page);
  await expect(action(page)).toHaveText('Update and copy link');
  await expect(page.locator('#share-public-url')).toBeHidden();
  await expect(page.locator('#share-link-status')).toHaveText('');
  // Two earlier revisions and one current revision use this exact owner
  // token. Neither the plain snapshot nor a different reference may use it.
  expect(await page.evaluate(()=>__ownerVisibilityReads)).toBe(3);
});

async function setupBackgroundShare(page){
  await setup(page);
  await page.evaluate(()=>{
    const token='bgs_'+'f'.repeat(32);
    window.__head=2;
    window.__visible=false;
    backgroundOwnerRuntime={
      uid:auth.currentUser.uid,generation:_sessionTransientGeneration,active:true,token,
      get remoteHead(){return __head;},
      repository:{snapshot:()=>({head:__head,entries:[],pending:null})},
      adapter:{shareReference:async()=>({backgroundRef:token,backgroundRevision:'r'+__head})}
    };
    const shareGet=get,shareSet=set,visiblePath='backgroundStores/'+token+'/visible';
    get=async path=>path===visiblePath?{val:()=>__visible}:shareGet(path);
    set=async(path,value)=>{
      if(path===visiblePath){__visible=value;return;}
      return shareSet(path,value);
    };
  });
}

test('a missing owner lookup cannot drop the last verified public background reference',async({page})=>{
  await setupBackgroundShare(page);
  await page.evaluate(()=>{
    window.__availableBackgrounds=backgroundOwnerRuntime;
    __linkRemote={...publicShareSnapshotForUser(cur).snapshot,version:3,backgroundRef:backgroundOwnerRuntime.token,backgroundRevision:'r1'};
    backgroundOwnerRuntime=null;
    const normalRead=get;
    get=async path=>{
      if(path==='backgroundOwnerIndex/'+auth.currentUser.uid+'/token')throw Error('Owner lookup interrupted');
      return normalRead(path);
    };
  });
  expect(await inspectOwner(page)).toMatchObject({status:'valid_complete_projection'});
  await expect(action(page)).toHaveText('Update and copy link');
  await action(page).click();
  await expect.poll(()=>page.evaluate(()=>publicLinkBusy===null)).toBe(true);
  const evidence=()=>page.evaluate(()=>[__linkWrites,__linkCopied.length,__linkRemote.backgroundRevision]);
  expect(await evidence()).toEqual([0,0,'r1']);
  await expect(action(page)).toHaveText('Retry and copy link');
  await page.evaluate(()=>{backgroundOwnerRuntime=__availableBackgrounds;refreshPublicLinkAction();});
  await expect(action(page)).toHaveText('Update and copy link');
  await action(page).click();
  await expect(action(page)).toHaveText('Copy link');
  expect(await evidence()).toEqual([1,1,'r2']);
});

test('a new account cannot resume the previous owner’s delayed background visibility check',async({page})=>{
  await setupBackgroundShare(page);
  await page.evaluate(()=>{
    const read=get;
    get=async path=>{
      if(path.endsWith('/visible'))await new Promise(resolve=>{window.__allowVisibility=resolve;});
      return read(path);
    };
  });
  await action(page).click();
  await page.waitForFunction(()=>typeof window.__allowVisibility==='function');
  await page.evaluate(()=>{
    cur='OtherAccount';auth.currentUser.uid='other-seeded-uid';
    activePublicShareHydrationToken=managedPublicSharePublication.activate({uid:auth.currentUser.uid,username:cur}).token;
    __allowVisibility();
  });
  await expect.poll(()=>page.evaluate(()=>publicLinkBusy===null)).toBe(true);
  expect(await page.evaluate(()=>[__linkWrites,__linkCopied.length,__visible,currentPublicLinkConfirmation()])).toEqual([0,0,false,null]);
});

test('unpublishing in background recovery retires the verified URL, while cancel leaves it current',async({page})=>{
  await page.addInitScript(()=>{window.__nativeConfirm=window.confirm;});
  await setupBackgroundShare(page);
  await page.evaluate(()=>{window.confirm=__nativeConfirm;});
  await action(page).click();
  await expect(action(page)).toHaveText('Copy link');
  await page.locator('#product-share-modal .mact button').click();
  await page.evaluate(()=>{backgroundOwnerRuntime.paused=true;renderMyList();});
  const recovery=page.locator('#background-recovery');
  await recovery.locator('summary').click();
  const remove=recovery.getByRole('button',{name:'Unpublish shared list',exact:true});
  const state=()=>page.evaluate(()=>[__visible,!!__linkRemote,!!currentPublicLinkConfirmation(),__linkCopied.length]);
  expect(await state()).toEqual([true,true,true,1]);
  for(const accept of [false,true]){
    const confirm=page.waitForEvent('dialog').then(async d=>{
      const message=d.message();
      await (accept?d.accept():d.dismiss());
      return message;
    });
    await remove.click();
    expect(await confirm).toContain('whole shared list');
    await expect.poll(()=>page.evaluate(()=>!!backgroundOwnerRuntime.busy)).toBe(false);
    if(!accept)expect(await state()).toEqual([true,true,true,1]);
  }
  expect(await state()).toEqual([false,false,false,1]);
  await expect(page.locator('#toast')).toHaveText('Your list is no longer shared.');
  await expect(ownerNotice(page)).not.toHaveClass(/visible/);
  await page.locator('.wants-list-toolbar button[onclick="openProductShare()"]').click();
  await expect(action(page)).toHaveText('Publish and copy link');
  await expect(page.locator('#share-public-url')).toBeHidden();
});

test('a late visibility response cannot undo withdrawal, and ordinary edits respect an exited list',async({page})=>{
  await setupBackgroundShare(page);
  await action(page).click();
  await expect(action(page)).toHaveText('Copy link');
  await page.locator('#product-share-modal .mact button').click();
  await page.evaluate(()=>{
    backgroundOwnerRuntime.paused=true;
    renderMyList();
    const read=get;
    get=async path=>{
      const record=await read(path);
      if(!path.endsWith('/visible'))return record;
      get=read;
      const earlier=record.val();
      await new Promise(resolve=>{window.__returnEarlierVisibility=resolve;});
      return {val:()=>earlier};
    };
    const ordinary=publicShareSnapshotForUser(cur,allData,'owned_list_edit');
    if(!ordinary.ok)throw Error('Fixture needs the accepted list.');
    window.__ordinary=ordinary.snapshot;
    window.__delayed=writeVerifiedLegacyPublicSnapshot(cur,__ordinary).then(()=>'completed',()=> 'cancelled');
  });
  await page.waitForFunction(()=>typeof window.__returnEarlierVisibility==='function');
  const recovery=page.locator('#background-recovery');
  await recovery.locator('summary').click();
  await recovery.getByRole('button',{name:'Unpublish shared list',exact:true}).click();
  await expect(page.locator('#toast')).toHaveText('Your list is no longer shared.');
  expect(await page.evaluate(()=>{__returnEarlierVisibility();return __delayed;})).toBe('cancelled');
  const status=()=>page.evaluate(()=>[__visible,__linkRemote?.version||0,__linkWrites,!!currentPublicLinkConfirmation()]);
  expect(await status()).toEqual([false,0,2,false]);
  await page.evaluate(()=>backgroundOwnerRuntime.active=false);
  expect(await page.evaluate(()=>writeVerifiedLegacyPublicSnapshot(cur,__ordinary))).toBeNull();
  expect(await status()).toEqual([false,0,2,false]);
  await page.locator('.wants-list-toolbar button[onclick="openProductShare()"]').click();
  await expect(action(page)).toHaveText('Publish and copy link');
  await action(page).click();
  await expect(action(page)).toHaveText('Copy link');
  expect(await status()).toEqual([false,2,3,true]);
  // A newly published plain list keeps updating without exposing the former backgrounds.
  expect(await page.evaluate(async()=>(await writeVerifiedLegacyPublicSnapshot(cur,__ordinary))?.version)).toBe(2);
  expect(await status()).toEqual([false,2,4,true]);
});

test('an interrupted visibility check cannot claim an unpublished or currently copyable link',async({page})=>{
  await setupBackgroundShare(page);
  await action(page).click();
  await expect(action(page)).toHaveText('Copy link');
  await page.evaluate(()=>{
    const read=get;
    get=async path=>{
      if(path!=='backgroundStores/'+backgroundOwnerRuntime.token+'/visible')return read(path);
      get=read;
      throw new Error('Interrupted visibility check');
    };
  });
  expect(await inspectOwner(page)).toMatchObject({status:'transport_error',republishRequired:true});
  expect(await page.evaluate(()=>!!currentPublicLinkConfirmation())).toBe(false);
  await expect(action(page)).not.toHaveText('Copy link');
  expect(await inspectOwner(page)).toMatchObject({status:'valid_complete_projection',republishRequired:false});
  await expect(action(page)).toHaveText('Copy link');
  expect(await page.evaluate(()=>[__linkWrites,__linkCopied.length])).toEqual([1,1]);
});

test('only a confirmed withdrawal hides a missing share warning, and a late lookup cannot undo a publication',async({page})=>{
  await setupBackgroundShare(page);
  await page.evaluate(()=>{__visible=null;});
  expect(await inspectOwner(page)).toMatchObject({status:'missing_projection',republishRequired:true});
  await expect(ownerNotice(page)).toBeVisible();
  await page.evaluate(()=>{__visible=false;});
  expect(await inspectOwner(page)).toMatchObject({status:'unpublished',republishRequired:false});
  await expect(ownerNotice(page)).toBeHidden();
  await expect(action(page)).toHaveText('Publish and copy link');
  expect(await page.evaluate(()=>[__linkWrites,__linkCopied.length])).toEqual([0,0]);

  await page.evaluate(()=>{
    const previous=get;
    get=async path=>{
      if(path!=='backgroundStores/'+backgroundOwnerRuntime.token+'/visible')return previous(path);
      get=previous;
      await new Promise(resolve=>{window.__resumeHiddenCheck=resolve;});
      return {val:()=>false};
    };
    window.__checkingVisibility=inspectOwnPublicShareAfterHydration();
  });
  await page.waitForFunction(()=>typeof window.__resumeHiddenCheck==='function');
  await action(page).click();
  await expect(action(page)).toHaveText('Copy link');
  expect(await page.evaluate(()=>{__resumeHiddenCheck();return __checkingVisibility;})).toMatchObject({ok:false,status:'stale'});
  expect(await page.evaluate(()=>[__visible,!!currentPublicLinkConfirmation(),__linkWrites,__linkCopied.length])).toEqual([true,true,1,1]);
});

test('an unfinished withdrawal across hydration offers a confirmed retry instead of a stale copy',async({page})=>{
  await setupBackgroundShare(page);
  await action(page).click();
  await expect(action(page)).toHaveText('Copy link');
  await page.evaluate(()=>{__visible=false;});
  expect(await inspectOwner(page)).toMatchObject({status:'withdrawal_incomplete',republishRequired:false});
  await expect(action(page)).toHaveText('Publish and copy link');
  await page.locator('#product-share-modal .mact button').click();
  const notice=ownerNotice(page);
  await expect(notice).toContainText('Your link may still work.');
  const retry=notice.getByRole('button',{name:'Unpublish shared list',exact:true});
  await page.evaluate(()=>{window.__attempts=0;window.confirm=()=>++__attempts===2;});
  await retry.click();
  expect(await page.evaluate(()=>[!!__linkRemote,__linkWrites,!!currentPublicLinkConfirmation()])).toEqual([true,1,false]);
  await retry.click();
  await expect(notice).toBeHidden();
  await expect(page.locator('#toast')).toHaveText('Your list is no longer shared.');
  expect(await page.evaluate(()=>[__linkRemote,__linkWrites,__attempts,__linkCopied.length])).toEqual([null,2,2,1]);
});

test('a partial unpublish shows the remaining risk and does not reuse a stale copy action',async({page})=>{
  await setupBackgroundShare(page);
  await action(page).click();
  await expect(action(page)).toHaveText('Copy link');
  await page.locator('#product-share-modal .mact button').click();
  await page.evaluate(()=>{__failPublish=true;backgroundOwnerRuntime.paused=true;renderMyList();});
  const recovery=page.locator('#background-recovery');
  await recovery.locator('summary').click();
  const remove=recovery.getByRole('button',{name:'Unpublish shared list',exact:true});
  await remove.click();
  await expect(page.locator('#toast')).toContainText('Your link may still work.');
  const receipt=()=>page.evaluate(()=>[__visible,!!__linkRemote,!!currentPublicLinkConfirmation(),__linkCopied.length]);
  expect(await receipt()).toEqual([false,true,false,1]);
  await page.evaluate(()=>__failPublish=false);
  const before=await page.evaluate(()=>__linkWrites);
  expect(await page.evaluate(()=>{
    const ordinary=publicShareSnapshotForUser(cur,allData,'owned_list_edit');
    return writeVerifiedLegacyPublicSnapshot(cur,ordinary.snapshot);
  })).toBeNull();
  expect(await page.evaluate(()=>__linkWrites)).toBe(before);
  expect(await receipt()).toEqual([false,true,false,1]);
  await remove.click();
  await expect(page.locator('#toast')).toHaveText('Your list is no longer shared.');
  expect(await receipt()).toEqual([false,false,false,1]);
});

test('background share proof checks the actual first write and the readback after a late acknowledgement',async({page})=>{
  await setupBackgroundShare(page);
  await action(page).click();
  await expect(action(page)).toHaveText('Copy link');
  const record=()=>page.evaluate(()=>[__visible,__linkWrites,__linkCopied.length,__linkRemote?.backgroundRevision]);
  expect(await record()).toEqual([true,1,1,'r2']);
  for(const current of [false,true]){
    await page.evaluate(current=>{
      lateLegacyPublicAcknowledgement={uid:auth.currentUser.uid,username:cur,runtime:managedAccountSyncRuntime,expiresAt:Date.now()+60000,snapshot:structuredClone(__linkRemote)};
      if(!current)__linkRemote.backgroundRevision='r1';
      publicLinkConfirmation=null;
      refreshPublicLinkAction();
    },current);
    await expect(action(page)).toHaveText('Publish and copy link');
    await action(page).click();
    await expect(action(page)).toHaveText('Copy link');
    expect(await record()).toEqual([true,2,current?3:2,'r2']);
  }
});

test('background share proof cannot confirm a newer head during a pending write',async({page})=>{
  await setupBackgroundShare(page);
  await page.evaluate(()=>{
    __visible=true;
    window.__writeGate=new Promise(resolve=>{window.__finishWrite=resolve;});
  });
  await action(page).click();
  await expect.poll(()=>page.evaluate(()=>__linkAttempts)).toBe(1);
  await page.evaluate(()=>{__head=3;__finishWrite();});
  await expect.poll(()=>page.evaluate(()=>__linkWrites)).toBe(1);
  expect(await page.evaluate(()=>[__linkRemote.backgroundRevision,__linkCopied.length])).toEqual(['r2',0]);
  await expect(action(page)).toHaveText('Update and copy link');
  await action(page).click();
  await expect(action(page)).toHaveText('Copy link');
  expect(await page.evaluate(()=>[__linkRemote.backgroundRevision,__linkWrites,__linkCopied.length])).toEqual(['r3',2,1]);
});

test('verified current payload copies without publication; changes, pending and clipboard failure stay truthful',async({page})=>{
 await setup(page);await expect(action(page)).toHaveText('Publish and copy link');await action(page).click();await expect(action(page)).toHaveText('Copy link');expect(await page.evaluate(()=>[__linkWrites,__linkCopied.length])).toEqual([1,1]);
 await action(page).click();expect(await page.evaluate(()=>[__linkAttempts,__linkWrites,__linkCopied.length])).toEqual([1,1,2]);
 await page.evaluate(()=>{__failClipboard=true;});await action(page).click();await expect(page.locator('#share-link-status')).toHaveAttribute('data-state','product.publishedCopyFailed');await expect(page.locator('#share-public-url')).toBeVisible();expect(await page.evaluate(()=>__linkWrites)).toBe(1);
 await page.evaluate(()=>{__failClipboard=false;});await action(page).click();expect(await page.evaluate(()=>[__linkWrites,__linkCopied.length])).toEqual([1,3]);
 await page.evaluate(()=>{allData.users[cur].discord='Changed contact';refreshPublicLinkAction();});await expect(action(page)).toHaveText('Update and copy link');
 await page.evaluate(()=>{syncQueue[`wishlist/${cur}`]={path:`wishlist/${cur}`,data:{Eevee:'H'}};refreshPublicLinkAction();});await expect(action(page)).toBeDisabled();await expect(action(page)).toHaveText('Waiting for sync…');expect(await page.evaluate(()=>__linkWrites)).toBe(1);
 await page.evaluate(()=>{syncQueue={};refreshPublicLinkAction();});await action(page).click();expect(await page.evaluate(()=>[__linkWrites,__linkCopied.length,__linkRemote.profile.discord])).toEqual([2,4,'Changed contact']);await expect(action(page)).toHaveText('Copy link');
});
test('publication failure retries; stale current label never silently republishes and payload version matters',async({page})=>{
 await setup(page);await page.evaluate(()=>__failPublish=true);await action(page).click();await expect(page.locator('#share-link-status')).toContainText('could not be confirmed');await expect(action(page)).toHaveText('Retry and copy link');expect(await page.evaluate(()=>[__linkAttempts,__linkWrites,__linkCopied.length])).toEqual([1,0,0]);
 await page.evaluate(()=>__failPublish=false);await action(page).click();expect(await page.evaluate(()=>[__linkAttempts,__linkWrites,__linkCopied.length])).toEqual([2,1,1]);
 await page.evaluate(()=>{allData.wishlist[cur].Eevee='H';});await action(page).click();expect(await page.evaluate(()=>__linkWrites)).toBe(1);await expect(action(page)).toHaveText('Update and copy link');await action(page).click();expect(await page.evaluate(()=>__linkWrites)).toBe(2);
 await page.evaluate(()=>{const older=structuredClone(__linkRemote);delete older.declarations;delete older.declarationCount;older.version=1;rememberPublicLinkConfirmation(older);});await expect(action(page)).toHaveText('Update and copy link');
});
test('fresh document rechecks actual owner publication instead of trusting a persisted confirmation',async({page})=>{
 await setup(page);await action(page).click();const remote=await page.evaluate(()=>__linkRemote);await page.reload();await setup(page,remote);await expect(action(page)).toHaveText('Publish and copy link');await page.evaluate(()=>inspectOwnPublicShareAfterHydration());await expect(action(page)).toHaveText('Copy link');await action(page).click();expect(await page.evaluate(()=>[__linkWrites,__linkCopied.length])).toEqual([0,1]);
});
test('account switch or dismissal during a pending publication never copies for the previous session',async({page})=>{
 await setup(page);await page.evaluate(()=>{window.__writeGate=new Promise(resolve=>window.__finishWrite=resolve);});await action(page).click();await expect(action(page)).toBeDisabled();await page.evaluate(()=>{cur='OtherShareTrainer';auth={currentUser:{uid:'other-share-uid'}};activePublicShareHydrationToken=managedPublicSharePublication.activate({uid:auth.currentUser.uid,username:cur}).token;publicLinkConfirmation=null;__finishWrite();});await expect.poll(()=>page.evaluate(()=>__linkWrites)).toBe(1);expect(await page.evaluate(()=>[__linkCopied.length,currentPublicLinkConfirmation()])).toEqual([0,null]);
 await setup(page);await page.evaluate(()=>{window.__writeGate=new Promise(resolve=>window.__finishWrite=resolve);});await action(page).click();await page.locator('#product-share-modal .mact button').click();await page.evaluate(()=>__finishWrite());await expect.poll(()=>page.evaluate(()=>__linkWrites)).toBe(1);expect(await page.evaluate(()=>__linkCopied.length)).toBe(0);
});
test('one format selector preserves scope, full-list-only exports and contact disclosure',async({page},info)=>{
 await setup(page);await page.setViewportSize({width:390,height:844});await expect(page.locator('#product-share-format option')).toHaveCount(6);await expect(page.locator('.share-more-formats')).toHaveCount(0);await expect(page.locator('#product-share-modal')).not.toContainText(/no account needed/i);
 await page.locator('#product-share-format').selectOption('text');await page.locator('#product-share-scope').selectOption('top');await page.locator('#product-share-text button').click();const plain=await page.evaluate(()=>__copiedText);expect(plain).toContain('Mew · High');expect(plain).not.toContain('Pikachu'); // Shiny wants belong to Special trades.
 expect(plain).not.toContain('Eevee');expect(plain).not.toContain('Synthetic profile');expect(plain).not.toMatch(/^## /);
 await page.locator('#product-share-format').selectOption('markdown');await expect(page.locator('#product-share-scope')).toHaveValue('top');await expect(page.locator('#product-share-markdown button')).toBeDisabled();await expect(page.locator('#share-full-format-scope-help')).toBeVisible();await page.evaluate(()=>exportFullProductFormat('markdown'));expect(await page.evaluate(()=>__copiedText)).toBe(plain);
 await page.locator('#product-share-scope').selectOption('full');await expect(page.locator('#product-share-markdown')).toContainText('profile contact details');await page.locator('#product-share-markdown button').click();const md=await page.evaluate(()=>__copiedText);expect(md).toMatch(/^## TrustedTester/);expect(md).toContain('Pikachu');expect(md).toContain('Eevee');expect(md).toContain('Synthetic profile');expect(md).toContain('share-fixture');expect(md).toContain('1234 5678 9012');
 await page.locator('#product-share-format').selectOption('csv');const download=page.waitForEvent('download');await page.locator('#product-share-csv button').click();const csv=fs.readFileSync(await(await download).path(),'utf8');expect(csv).toContain('Eevee');expect(csv).not.toContain('Synthetic profile');expect(await page.evaluate(()=>__linkWrites)).toBe(0);
 const {expectFieldFocus}=require('./helpers/field-focus.cjs');
 const field=page.locator('#product-share-format');
 await page.evaluate(async()=>{
  __linkRemote=structuredClone(publicShareSnapshotForUser(cur).snapshot);
  await inspectOwnPublicShareAfterHydration();
 });
 await expect(action(page)).toHaveText('Copy link');
 await expect(page.locator('#toast')).not.toHaveClass(/show/,{timeout:10000});
 for(const width of [390,1440])for(const theme of ['light','dark']){
  await page.setViewportSize({width,height:width<700?844:1000});
  await page.evaluate(theme=>{applyTheme(theme);setProductShareMode('link');},theme);
  await expect(field).toHaveCSS('background-color',theme==='dark'?'rgb(25, 27, 32)':'rgb(250, 247, 239)');
  await expectFieldFocus(field);
  await page.screenshot({path:info.outputPath(`share-${width}-${theme}.png`),animations:'disabled'});
  const clearance=await field.evaluate(el=>{
    const b=el.getBoundingClientRect(),frame=el.closest('.modal').getBoundingClientRect();
    return Math.min(b.top-frame.top,frame.bottom-b.bottom,b.left-frame.left,frame.right-b.right);
  });
  expect(clearance).toBeGreaterThanOrEqual(4);}
});

test('a payload change during publication never copies the older snapshot as current',async({page})=>{await setup(page);await page.evaluate(()=>{window.__writeGate=new Promise(resolve=>window.__finishWrite=resolve);});await action(page).click();await page.evaluate(()=>{allData.wishlist[cur].Eevee='H';__finishWrite();});await expect.poll(()=>page.evaluate(()=>__linkWrites)).toBe(1);await expect(action(page)).toHaveText('Update and copy link');expect(await page.evaluate(()=>__linkCopied.length)).toBe(0);await action(page).click();expect(await page.evaluate(()=>[__linkWrites,__linkCopied.length])).toEqual([2,1]);});


test('copy feedback and selectable URL expire after profile, list, scope or identity changes',async({page},info)=>{
 await setup(page);const status=page.locator('#share-link-status'),url=page.locator('#share-public-url');
 await action(page).click();await expect(status).toHaveText('Link copied.');await expect(url).toBeVisible();
 await page.evaluate(()=>{allData.users[cur].bio='Changed after copy';refreshPublicLinkAction();});await expect(action(page)).toHaveText('Update and copy link');await expect(status).toBeEmpty();await expect(url).toBeHidden();await expect(url).toHaveValue('');
 await action(page).click();await expect(status).toHaveText('Link copied.');
 await page.evaluate(()=>{allData.wishlist[cur].Eevee='H';refreshSyncUi();});await expect(action(page)).toHaveText('Update and copy link');await expect(status).toBeEmpty();await expect(url).toBeHidden();expect(await page.evaluate(()=>__linkWrites)).toBe(2);
 await action(page).click();await expect(status).toHaveText('Link copied.');await page.locator('#product-share-scope').selectOption('top');await expect(status).toBeEmpty();await expect(url).toBeHidden();await page.locator('#product-share-scope').selectOption('full');
 await action(page).click();expect(await page.evaluate(()=>__linkWrites)).toBe(3);await page.evaluate(()=>{auth.currentUser={uid:'different-fixture-owner'};refreshPublicLinkAction();});await expect(status).toBeEmpty();await expect(url).toBeHidden();await expect(url).toHaveValue('');expect(await page.evaluate(()=>__linkWrites)).toBe(3);
 await setup(page);await page.setViewportSize({width:390,height:844});await action(page).click();await page.evaluate(()=>{allData.users[cur].bio='Changed after copy';refreshPublicLinkAction();applyTheme('dark');});await expect(page.locator('#product-share-format')).toHaveCSS('background-color','rgb(25, 27, 32)');await page.screenshot({path:info.outputPath('share-stale-cleared.png'),animations:'disabled'});
});

test('first publication clipboard failure retains the verified manual-copy URL',async({page})=>{
 await setup(page);await page.evaluate(()=>__failClipboard=true);const expected=await page.evaluate(()=>`${location.origin}${location.pathname}?view=${encodeURIComponent(cur)}&list=wishlist`);await action(page).click();await expect(page.locator('#share-link-status')).toHaveAttribute('data-state','product.publishedCopyFailed');await expect(page.locator('#share-public-url')).toBeVisible();await expect(page.locator('#share-public-url')).toHaveValue(expected);await page.evaluate(()=>__failClipboard=false);await action(page).click();expect(await page.evaluate(()=>[__linkWrites,__linkCopied.length])).toEqual([1,1]);
});
for(const cancel of ['scope','reopen'])test('publication completion releases the matching busy action after '+cancel,async({page})=>{
 await setup(page);await page.evaluate(()=>{window.__writeGate=new Promise(resolve=>window.__finishWrite=resolve);});await action(page).click();await expect(action(page)).toBeDisabled();
 if(cancel==='scope'){await page.locator('#product-share-scope').selectOption('top');await page.locator('#product-share-scope').selectOption('full');}else{await page.locator('#product-share-modal .mact button').click();await page.evaluate(()=>openProductShare('link'));}
 await page.evaluate(()=>__finishWrite());await expect.poll(()=>page.evaluate(()=>__linkWrites)).toBe(1);await expect(action(page)).toBeEnabled();await expect(action(page)).toHaveText('Copy link');expect(await page.evaluate(()=>__linkCopied.length)).toBe(0);await action(page).click();expect(await page.evaluate(()=>[__linkWrites,__linkCopied.length])).toEqual([1,1]);
});


test('a payload change during failed clipboard access cannot restore stale fallback feedback',async({page})=>{
 await setup(page);await page.evaluate(()=>{window.__clipboardGate=new Promise(resolve=>window.__finishClipboard=resolve);copyText=async()=>{await __clipboardGate;throw Error('synthetic clipboard failure');};});await action(page).click();await expect(page.locator('#share-link-status')).toHaveAttribute('data-state','product.published');
 await page.evaluate(()=>{allData.users[cur].bio='Changed while clipboard was pending';refreshPublicLinkAction();__finishClipboard();});await expect(action(page)).toHaveText('Update and copy link');await expect(page.locator('#share-link-status')).toHaveAttribute('data-state','share.publicationPending');await expect(page.locator('#share-public-url')).toBeHidden();await expect(page.locator('#share-public-url')).toHaveValue('');expect(await page.evaluate(()=>__linkWrites)).toBe(1);
});
