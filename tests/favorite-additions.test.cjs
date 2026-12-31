'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
function load(){const window={crypto:webcrypto,btoa:v=>Buffer.from(v,'binary').toString('base64'),navigator:{onLine:true}};const context=vm.createContext({window,Uint8Array,unescape,encodeURIComponent,decodeURIComponent,queueMicrotask,structuredClone,console,setTimeout,clearTimeout,AbortController});for(const name of['js/domain/productLimits.js','js/domain/accountSyncModel.js','js/domain/accountSyncMerge.js','js/data/accountSyncController.js','js/testing/accountSyncHarness.js','js/data/favoriteAdditions.js','js/services/favoriteResolverClient.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',name),'utf8'),context);return window;}
async function fixture({resolver:provided,online=true,state}={}){const w=load(),h=w.PogoTesting.accountSyncHarness.createMultiDeviceHarness(),device=h.createDevice('one',{online,...(state?{state}:{})});await device.start();let current=true,calls=[];const resolver=provided||{resolve:async handles=>{calls.push([...handles]);return handles.map(handle=>({handle,status:'resolved',targetUid:'uid-'+handle,canonicalHandle:handle}));}};const additions=w.PogoData.favoriteAdditions.createFavoriteAdditions({ownerUid:h.ownerUid,journal:device.journal,controller:device.controller,resolver,sessionCurrent:()=>current,now:h.clock});return{w,h,device,resolver,additions,calls,switchAccount(){current=false;additions.close();}};}
const last=(value,handle)=>[...value.rows].reverse().find(row=>row.handle===handle);
test('admission uses the active favorites after the operation read, including reservations',async t=>{
 const f=await fixture({online:false}),{controller,journal}=f.device;
 t.after(()=>controller.deactivate());
 for(let i=0;i<99;i++){
  const result=await controller.ensureFavorite({targetUid:'uid-'+i,displayName:'User'+i});
  assert.equal(result.ok,true);
 }
 let change;
 const additions=f.w.PogoData.favoriteAdditions.createFavoriteAdditions({
  ownerUid:f.h.ownerUid,controller,resolver:f.resolver,sessionCurrent:()=>true,now:f.h.clock,
  journal:{...journal,async listOperations(options){
   const update=change;change=null;
   if(update)await update();
   return journal.listOperations(options);
  }}
 });
 await assert.rejects(additions.ensure(['Target','Target']),e=>e.code==='favorite/request-invalid');
 change=()=>controller.ensureFavorite({targetUid:'uid-Extra',displayName:'Extra'});
 await assert.rejects(additions.ensure(['Target']),e=>e.code==='favorite/capacity-exceeded');
 assert.equal(controller.activeEntities('favorite').length,100);
 assert.equal(f.calls.length,0);assert.equal((await additions.snapshot()).rows.length,0);
 change=()=>controller.deleteEntity({entityType:'favorite',entityId:'uid-Extra'});
 const added=await additions.ensure(['Target']);
 assert.equal(last(added,'Target').state,'pending');assert.equal(added.activeCount,100);
 assert.deepEqual(f.calls,[['Target']]);
 await controller.deleteEntity({entityType:'favorite',entityId:'uid-Target'});
 const id='op_1234567890123456';
 await journal.setMeta('favorite-add-intent-v1:'+id,{ownerUid:f.h.ownerUid,operationId:id,version:1,handle:'Reserved',targetUid:'uid-Reserved',state:'ready',expectedGeneration:0,createdAt:1});
 assert.equal((await additions.snapshot()).remaining,0);
 await assert.rejects(additions.ensure(['Other']),e=>e.code==='favorite/capacity-exceeded');
 assert.deepEqual(f.calls,[['Target']]);
});
async function checkSharedAdmission(t,{reserve,arrival}){
 const f=await fixture(),{h,device}=f;
 t.after(()=>device.controller.deactivate());
 for(let i=0;i<100;i++){
  const result=await device.controller.ensureFavorite({targetUid:'uid-'+i,displayName:'User'+i});
  assert.equal(result.ok,true);
  await h.settle();
 }
 const journal=device.journal;
 assert.equal((await journal.listOperations({statuses:['acknowledged']})).length,100);
 await device.setOnline(false);
 const other=h.createDevice('other',{state:device.state,online:false});
 await other.start();
 t.after(()=>other.controller.deactivate());
 const operationId='op_1234567890123456',createdAt=h.clock();
 if(reserve)await journal.setMeta('favorite-add-intent-v1:'+operationId,{
  ownerUid:h.ownerUid,operationId,version:1,handle:'Reserved',targetUid:'uid-Reserved',
  state:'ready',expectedGeneration:0,createdAt
 });
 const remove=controller=>controller.deleteEntity({entityType:'favorite',entityId:'uid-99'});
 let reads=0;
 const additions=f.w.PogoData.favoriteAdditions.createFavoriteAdditions({
  ownerUid:h.ownerUid,controller:device.controller,resolver:f.resolver,sessionCurrent:()=>true,now:h.clock,
  journal:{...journal,async listOperations(options){
   reads++;
   if(reads===arrival){
    assert.equal((await remove(other.controller)).ok,true);
    const reserved=await other.controller.ensureFavorite({targetUid:'uid-Reserved',displayName:'Reserved',operationId,clientAt:createdAt});
    assert.equal(reserved.ok,true);
   }
   if(reads===(reserve?2:1)){
    assert.equal((await remove(device.controller)).ok,true);
   }
   return journal.listOperations(options);
  }}
 });
 await assert.rejects(additions.ensure(['New']),e=>e.code==='favorite/capacity-exceeded');
 assert.equal(reads,reserve?2:1);
 assert.deepEqual(f.calls,[]);
 const replay=h.createDevice('replay',{state:device.state,online:false});
 await replay.start();
 t.after(()=>replay.controller.deactivate());
 assert.equal(replay.controller.activeEntities('favorite').length,100);
 assert.equal(replay.controller.getEntity('favorite','uid-Reserved').deleted,false);
 assert.equal(replay.controller.getEntity('favorite','uid-New'),null);
}
test('admission does not count the same removal twice across writers',async t=>{
 await t.test('ready intent already pending at first read',t=>checkSharedAdmission(t,{reserve:true,arrival:1}));
 await t.test('ready intent becomes pending during the second read',t=>checkSharedAdmission(t,{reserve:true,arrival:2}));
 await t.test('pending add without an intent record',t=>checkSharedAdmission(t,{reserve:false,arrival:1}));
});
test('a pending add followed by a local delete permits a replacement',async t=>{
 const {additions,device}=await fixture({online:false});
 t.after(()=>device.controller.deactivate());
 const handles=Array.from({length:100},(_,i)=>'User'+i);
 assert.equal((await additions.ensure(handles)).activeCount,100);
 assert.equal((await device.controller.deleteEntity({entityType:'favorite',entityId:'uid-User99'})).ok,true);
 const result=await additions.ensure(['New']);
 assert.equal(last(result,'New').state,'pending');
 assert.equal(result.activeCount,100);
});
test('empty intent refresh skips operation history but subsequent intents and actions still require it',async()=>{
 const f=await fixture(),journal=f.device.journal,updates=[];
 const additions=f.w.PogoData.favoriteAdditions.createFavoriteAdditions({
  ownerUid:f.h.ownerUid,controller:f.device.controller,resolver:f.resolver,sessionCurrent:()=>true,
  journal:{...journal,async listOperations(){throw Error('operation history unavailable');}},
  onChange:value=>updates.push(value)
 });
 const refresh=additions.refresh();
 assert.equal(refresh,additions.refresh());
 const empty=await refresh;
 assert.equal(empty.rows.length,0);assert.equal(empty.remaining,100);assert.equal(updates.length,1);
 await assert.rejects(additions.ensure(['Target']),/operation history unavailable/);
 assert.equal(f.device.state.meta.size,0);assert.equal(f.calls.length,0);
 await f.additions.ensure(['Target']);
 await assert.rejects(additions.refresh(),/operation history unavailable/);
 assert.equal(updates.length,1);
});
test('ensure repeated on an existing Favorite preserves tags and never toggles or creates another operation',async()=>{
 const f=await fixture();await f.additions.ensure(['Target']);await f.h.settle();const saved=f.h.server.snapshot().favorites['uid-Target'];
 await f.device.controller.patchEntity({entityType:'favorite',entityId:'uid-Target',patch:{'tagIds/tag_group':true}});await f.h.settle();const tagged=JSON.stringify(f.h.server.snapshot().favorites['uid-Target']),operations=f.device.state.operations.size;
 await f.additions.ensure(['Target']);await f.additions.retry(['Target']);await f.h.settle();assert.equal(f.device.state.operations.size,operations);assert.equal(JSON.stringify(f.h.server.snapshot().favorites['uid-Target']),tagged);assert.equal(last(await f.additions.snapshot(),'Target').state,'confirmed');assert.equal(saved.deleted,false);await f.device.controller.deactivate();
});
test('ensure after removal starts a new add from the current tombstone generation',async()=>{
 const f=await fixture();await f.additions.ensure(['Target']);await f.h.settle();const first=f.h.server.snapshot().favorites['uid-Target'],firstOperation=first.lifecycleMutation;
 await f.device.controller.deleteEntity({entityType:'favorite',entityId:'uid-Target'});await f.h.settle();const tombstone=f.h.server.snapshot().favorites['uid-Target'];
 const removed=last(await f.additions.snapshot(),'Target');assert.equal(removed.state,'unsuccessful');assert.equal(removed.code,'favorite/removed');
 await f.additions.ensure(['Target']);await f.h.settle();const restored=f.h.server.snapshot().favorites['uid-Target'],rows=(await f.additions.snapshot()).rows.filter(row=>row.handle==='Target');
 assert.equal(first.deleted,false);assert.equal(tombstone.deleted,true);assert.equal(restored.deleted,false);assert.equal(restored.generation,tombstone.generation+1);assert.notEqual(restored.lifecycleMutation,firstOperation);assert.equal(last({rows},'Target').state,'confirmed');assert.deepEqual(f.calls,[['Target'],['Target']]);await f.device.controller.deactivate();
});
test('100 selected targets use two bounded batches and queue through the same path',async()=>{
 const f=await fixture();await f.additions.ensure(Array.from({length:100},(_,i)=>'T'+i));await f.h.settle();assert.deepEqual(f.calls.map(x=>x.length),[50,50]);assert.equal(f.h.server.entities.size,100,JSON.stringify((await f.additions.snapshot()).rows.filter(row=>row.state==='unsuccessful').map(row=>row.code)));assert.equal((await f.additions.snapshot()).remaining,0);await assert.rejects(f.additions.ensure(['Extra']),{code:'favorite/capacity-exceeded'});await f.device.controller.deactivate();
});
test('partial resolution failure retains only unsuccessful work for retry',async()=>{
 let fail=true;const calls=[];const f=await fixture({resolver:{resolve:async handles=>{calls.push([...handles]);return handles.map(handle=>fail&&handle==='Later'?{handle,status:'unavailable'}:{handle,status:'resolved',targetUid:'uid-'+handle,canonicalHandle:handle});}}});
 await f.additions.ensure(['Now','Later']);await f.h.settle();assert.equal(last(await f.additions.snapshot(),'Later').state,'unsuccessful');const id=f.h.server.snapshot().favorites['uid-Now'].lifecycleMutation;
 fail=false;await f.additions.ensure(['Later']);await f.h.settle();assert.deepEqual(calls,[['Now','Later'],['Later']]);assert.equal(f.h.server.snapshot().favorites['uid-Now'].lifecycleMutation,id);assert.equal(f.h.server.entities.size,2);await f.device.controller.deactivate();
});
test('an unsuccessful intent surviving restart keeps its generation on retry and a deliberate Add creates fresh intent',async()=>{
 let available=false;const f=await fixture({resolver:{resolve:async handles=>handles.map(handle=>available?{handle,status:'resolved',targetUid:'uid-'+handle,canonicalHandle:handle}:{handle,status:'unavailable'})}});
 await f.additions.ensure(['Target']);const stale=last(await f.additions.snapshot(),'Target');assert.equal(stale.state,'unsuccessful');f.additions.close();await f.device.controller.deactivate();
 const other=f.h.createDevice('other');await other.start();await other.controller.ensureFavorite({targetUid:'uid-Target',displayName:'Target'});await f.h.settle();await other.controller.deleteEntity({entityType:'favorite',entityId:'uid-Target'});await f.h.settle();const tombstone=f.h.server.snapshot().favorites['uid-Target'];
 const restarted=f.h.createDevice('restarted',{state:f.device.state});await restarted.start();available=true;const additions=f.w.PogoData.favoriteAdditions.createFavoriteAdditions({ownerUid:f.h.ownerUid,journal:restarted.journal,controller:restarted.controller,resolver:f.resolver,sessionCurrent:()=>true,now:f.h.clock});
 await additions.retry(['Target']);const retried=last(await additions.snapshot(),'Target');assert.equal(retried.operationId,stale.operationId);assert.equal(retried.code,'account-sync/lifecycle-conflict');assert.equal(f.h.server.snapshot().favorites['uid-Target'].deleted,true);
 await additions.ensure(['Target']);await f.h.settle();const restored=f.h.server.snapshot().favorites['uid-Target'];assert.equal(restored.deleted,false);assert.equal(restored.generation,tombstone.generation+1);assert.notEqual(last(await additions.snapshot(),'Target').operationId,stale.operationId);await restarted.controller.deactivate();await other.controller.deactivate();
});
test('offline durable operation survives a new addition runtime and retains its exact operation id',async()=>{
 const f=await fixture({online:false});await f.additions.ensure(['Offline']);assert.equal(last(await f.additions.snapshot(),'Offline').state,'pending');assert.equal(f.h.server.entities.size,0);const id=[...f.device.state.operations.keys()][0];f.additions.close();await f.device.controller.deactivate();
 const second=f.h.createDevice('restarted',{state:f.device.state});await second.start();const additions=f.w.PogoData.favoriteAdditions.createFavoriteAdditions({ownerUid:f.h.ownerUid,journal:second.journal,controller:second.controller,resolver:f.resolver,sessionCurrent:()=>true,now:f.h.clock});await additions.resume();await f.h.settle();assert.equal(f.h.server.snapshot().favorites['uid-Offline'].lifecycleMutation,id);assert.equal(last(await additions.snapshot(),'Offline').state,'confirmed');await second.controller.deactivate();
});
test('a removal during resolution rejects retry but a later deliberate Add uses the current tombstone',async()=>{
 const f=await fixture();await f.device.controller.ensureFavorite({targetUid:'uid-Target',displayName:'Target'});await f.h.settle();
 let release;const response=new Promise(r=>release=r);const resolver={resolve:()=>response};const additions=f.w.PogoData.favoriteAdditions.createFavoriteAdditions({ownerUid:f.h.ownerUid,journal:f.device.journal,controller:f.device.controller,resolver,sessionCurrent:()=>true,now:f.h.clock});
 const adding=additions.ensure(['Target']);for(let i=0;i<20&&!f.device.state.meta.size;i++)await new Promise(r=>setImmediate(r));
 await f.device.controller.deleteEntity({entityType:'favorite',entityId:'uid-Target'});await f.h.settle();const tombstone=f.h.server.snapshot().favorites['uid-Target'];release([{handle:'Target',status:'resolved',targetUid:'uid-Target',canonicalHandle:'Target'}]);await adding;const stale=last(await additions.snapshot(),'Target');assert.equal(stale.state,'unsuccessful');assert.equal(stale.code,'account-sync/lifecycle-conflict');assert.equal(f.h.server.snapshot().favorites['uid-Target'].deleted,true);
 await additions.retry(['Target']);assert.equal(f.h.server.snapshot().favorites['uid-Target'].deleted,true);assert.equal(last(await additions.snapshot(),'Target').operationId,stale.operationId);
 await additions.ensure(['Target']);await f.h.settle();const restored=f.h.server.snapshot().favorites['uid-Target'];assert.equal(restored.deleted,false);assert.equal(restored.generation,tombstone.generation+1);assert.notEqual(last(await additions.snapshot(),'Target').operationId,stale.operationId);await f.device.controller.deactivate();
});
test('a deliberate resolved add coexists with same-name preserved Favorite and leaves its tags untouched',async()=>{
 const f=await fixture();await f.device.journal.putRecoveryCandidate({ownerUid:f.h.ownerUid,schemaVersion:1,candidateId:'candidate-preserved',entityType:'favorite',entityId:'unresolved',values:{displayName:'Old',tagIds:['tag_old']},createdAt:1});
 const before=JSON.stringify((await f.device.journal.listRecoveryCandidates())[0]);await f.additions.ensure(['Old','New']);await f.h.settle();assert.equal(last(await f.additions.snapshot(),'Old').state,'confirmed');assert.equal(last(await f.additions.snapshot(),'New').state,'confirmed');assert.equal(f.h.server.entities.size,2);assert.equal(JSON.stringify((await f.device.journal.listRecoveryCandidates())[0]),before);assert.equal(f.h.server.snapshot().favorites['uid-Old'].values.tagIds,undefined);await f.device.controller.deactivate();
});
test('same-name preserved evidence does not block valid rows when another selected identity is unavailable',async()=>{
 const f=await fixture({resolver:{resolve:async handles=>handles.map(handle=>handle==='Missing'?{handle,status:'unavailable'}:{handle,status:'resolved',targetUid:'uid-'+handle,canonicalHandle:handle})}});await f.device.journal.putRecoveryCandidate({ownerUid:f.h.ownerUid,schemaVersion:1,candidateId:'candidate-preserved',entityType:'favorite',entityId:'unresolved',values:{displayName:'Old',tagIds:['tag_old']},createdAt:1});
 await f.additions.ensure(['Old','Missing','New']);await f.h.settle();assert.equal(last(await f.additions.snapshot(),'Old').state,'confirmed');assert.equal(last(await f.additions.snapshot(),'Missing').code,'favorite/identity-unavailable');assert.equal(last(await f.additions.snapshot(),'New').state,'confirmed');assert.deepEqual(Object.keys(f.h.server.snapshot().favorites).sort(),['uid-New','uid-Old']);assert.equal((await f.device.journal.listRecoveryCandidates())[0].resolved,undefined);await f.device.controller.deactivate();
});
test('account change discards presentation and a late resolver response cannot enqueue under any account',async()=>{
 let release;const response=new Promise(r=>release=r);const f=await fixture({resolver:{resolve:()=>response}});const adding=f.additions.ensure(['Target']);for(let i=0;i<20&&!f.device.state.meta.size;i++)await new Promise(r=>setImmediate(r));f.switchAccount();release([{handle:'Target',status:'resolved',targetUid:'uid-Target',canonicalHandle:'Target'}]);await assert.rejects(adding,{code:'favorite/session-changed'});assert.equal(f.device.state.operations.size,0);assert.equal(f.h.server.entities.size,0);await f.device.controller.deactivate();
});
test('cancel during resolution prevents unsent additions and never undoes confirmed additions',async()=>{
 const f=await fixture();await f.additions.ensure(['Saved']);await f.h.settle();await f.additions.cancel(['Saved']);assert.equal(f.h.server.snapshot().favorites['uid-Saved'].deleted,false);
 let release;f.resolver.resolve=()=>new Promise(r=>release=r);const adding=f.additions.ensure(['Later']);for(let i=0;i<20&&!release;i++)await new Promise(r=>setImmediate(r));const cancelling=f.additions.cancel(['Later']);release([{handle:'Later',status:'resolved',targetUid:'uid-Later',canonicalHandle:'Later'}]);await adding;await cancelling;assert.equal(last(await f.additions.snapshot(),'Later').state,'cancelled');assert.equal(f.h.server.entities.size,1);await f.device.controller.deactivate();
});
test('resolver client rejects mismatched identities, extra data and self targets',()=>{
 const api=load().PogoServices.favoriteResolverClient;
 for(const row of[{handle:'X',status:'resolved',targetUid:'owner',canonicalHandle:'X'},{handle:'X',status:'resolved',targetUid:'target',canonicalHandle:'x'},{handle:'X',status:'resolved',targetUid:'target',canonicalHandle:'X',privateNote:'secret'}])assert.throws(()=>api.validateResponse({version:1,results:[row]},['X'],'owner'),{code:'favorite/response-invalid'});
});

test('a lifecycle change during asynchronous admission cannot rebase an older add intent',async()=>{
 const w=load(),h=w.PogoTesting.accountSyncHarness.createMultiDeviceHarness(),other=h.createDevice('other');await other.start();
 const state=h.createMemoryJournalState(),original=w.PogoTesting.accountSyncHarness.createMemoryJournal(h.ownerUid,state,h.clock);let armed=false,controller;
 const journal={...original,async listRecoveryCandidates(options){if(armed){armed=false;
   await other.controller.ensureFavorite({targetUid:'uid-Target',displayName:'Target'});await h.settle();
   await other.controller.deleteEntity({entityType:'favorite',entityId:'uid-Target'});await h.settle();
   await controller.acceptRemote(h.server.snapshot());
 }return original.listRecoveryCandidates(options);}};
 controller=w.PogoData.accountSyncController.createAccountSyncController({journal,repository:h.server,ownerUid:h.ownerUid,enabled:true,writesEnabled:true,allowlistedUids:[h.ownerUid],online:()=>true,clock:h.clock,crypto:webcrypto});
 await controller.activate();await controller.waitForListenerReady({timeoutMs:1000});armed=true;
 const result=await controller.ensureFavorite({targetUid:'uid-Target',displayName:'Target',expectedGeneration:0});
 assert.equal(result.ok,false);assert.equal(result.error.code,'account-sync/lifecycle-conflict');assert.equal(state.operations.size,0);assert.equal(h.server.snapshot().favorites['uid-Target'].deleted,true);
 await controller.deactivate();await other.controller.deactivate();
});
