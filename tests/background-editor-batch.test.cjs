'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const context=vm.createContext({structuredClone,crypto:require('node:crypto').webcrypto});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/domain/backgroundPersistence.js'),'utf8'),context);
const {createProtocol}=context.BackgroundProtocol;
const {createRepository}=context.BackgroundRepository;
const {createEditorAdapter}=context.BackgroundEditorAdapter;

test('Share skips the legacy index for V2 rows and restores the selector for mixed rows',()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  let builds=0,visible=true;
  const host={innerHTML:'stale',parentElement:{classList:{toggle:(_,value)=>{visible=value;}}}};
  const env={
    document:{getElementById:()=>host},
    productShareSnapshot:[{isBackgroundV2:true},{isBackgroundV2:true}],
    backgroundCatalogueReady:()=>true,
    createShareBackgroundIndex:()=>++builds,
    productShareBackgroundChoices:(entry,index)=>{
      assert.equal(index,1);
      return [{id:'bg-a',label:'Park'}];
    },
    productShareBackgroundSelections:new Map([['Pikachu','bg-a']]),
    productSelectionKey:entry=>entry.name,productShareDescription:entry=>entry.name,
    i18nCore:{t:key=>key},escHtml:String,escAttr:String
  };
  const render=vm.runInNewContext('('+appFunction('renderProductShareBackgroundChoices')+')',env);
  render();
  assert.equal(builds,0);
  assert.equal(host.innerHTML,'');
  assert.equal(host.hidden,true);
  assert.equal(visible,false);
  env.productShareSnapshot.push({name:'Pikachu'});
  render();
  assert.equal(builds,1);
  assert.equal(host.hidden,false);
  assert.equal(visible,true);
  assert.match(host.innerHTML,/selectProductShareBackground\(2,this.value\)/);
  assert.match(host.innerHTML,/value="bg-a" selected>Park/);
});

const clone=value=>structuredClone(value);
const token='bgs_'+'a'.repeat(32),root='backgroundStores/'+token;
const catalogId='pokemon:25:standard:legacy:Pikachu';
const journalKey='background-journal-v1:owner:'+token;
const value=(backgroundId,overrides={})=>({catalogId,backgroundId,p:'H',mod:'',gender:'',note:'Keep this note',shiny:false,lucky:false,xxl:false,xxs:false,qty:1,...overrides});
const row=(backgroundId,overrides={})=>({catalogId,backgroundId,priority:'H',variant:'',gender:'',note:'Keep this note',shiny:false,lucky:false,xxl:false,xxs:false,quantity:1,...overrides});
const three=()=>['bg-a','bg-b','bg-c'].map(id=>value(id));
const result=actual=>clone(actual);
function deferred(){let resolve;const promise=new Promise(r=>{resolve=r;});return{promise,resolve};}

// All owner data and transport are synthetic. Exercise the production protocol,
// repository, and adapter together without Firebase or a live account.
function fixture({entries=[],head=entries.length?1:0,isEligible=()=>true}={}){
  const store={head,snapshots:head?{['r'+head]:{entriesJson:JSON.stringify(entries)}}:{},snapshotSlots:head?{a:'r'+head}:{},published:{}};
  const journal=new Map(),journalWrites=[],requests=[];
  const session={uid:'owner',generation:1};
  const controls={patch:'success',releaseDenied:false,beforePatch:null,afterPatch:null,beforeGet:null};
  let replaceCalls=0;
  journal.set(journalKey,JSON.stringify({head,entries,pending:null}));
  const storage={getItem:key=>journal.get(key)||null,setItem:(key,data)=>{journalWrites.push(JSON.parse(data));journal.set(key,data);}};
  const read=relative=>relative.split('/').reduce((node,key)=>node?.[key],store)??null;
  const put=(relative,data)=>{const parts=relative.split('/'),last=parts.pop();let node=store;for(const part of parts)node=node[part]??={};if(data===null)delete node[last];else node[last]=clone(data);};
  const db=async(method,target,data)=>{
    assert.ok(target.startsWith(root+'/')||target===root);
    requests.push({method,target,data:clone(data)});
    const relative=target.slice(root.length+1);
    if(method==='GET'){
      const status=controls.beforeGet?.(relative);
      return{status:status??200,value:clone(read(relative))};
    }
    if(method==='DELETE'){if(controls.releaseDenied)return{status:403};put(relative,null);return{status:200};}
    assert.equal(method,'PATCH');assert.equal(target,root);
    if(controls.beforePatch)await controls.beforePatch();
    if(controls.patch==='offline')throw Error('offline');
    if(controls.patch==='denied')return{status:403};
    for(const [key,v]of Object.entries(data))put(key,v);
    if(controls.afterPatch)await controls.afterPatch();
    if(controls.patch==='lost-response')throw Error('receipt-lost');
    return{status:200};
  };
  const protocol=createProtocol({token,db,bounded:true,isEligible});
  const open=(activeProtocol=protocol)=>{
    const repository=createRepository({uid:'owner',token,protocol:activeProtocol,readHead:async()=>store.head,storage,currentSession:()=>({...session})});
    const observed={...repository,replace:async(...args)=>{replaceCalls++;return repository.replace(...args);}};
    const adapter=createEditorAdapter({repository:observed,uid:'owner',currentUid:()=>session.uid,catalogForId:id=>({name:id===catalogId?'Pikachu':'Other',category:'wishlist'})});
    return{repository,adapter};
  };
  return{...open(),open,store,journal,journalWrites,requests,session,controls,protocol,replaceCalls:()=>replaceCalls,patches:()=>requests.filter(r=>r.method==='PATCH'),remoteRows:()=>JSON.parse(store.snapshots['r'+store.head].entriesJson)};
}

test('anonymous V3 resolves exact artwork before neutral fallback and validates every catalog record',async()=>{
  const publicApp=fs.readFileSync(path.join(__dirname,'../js/app/publicShareApp.js'),'utf8');
  const base={id:'bg-a',catalogId,category:'wishlist',shiny:false};
  const art=(label,gender,hex)=>({...base,label,gender,sha256:hex.repeat(64),url:'assets/backgrounds/'+hex.repeat(64)+'.png'});
  const neutral=art('Neutral','','a'),female=art('Female','f','b');
  const rows=['f','m'].map(gender=>row(base.id,{gender}));
  const reads=[];
  let fetches=0;
  const context=vm.createContext({structuredClone,fetch:async()=>{
    fetches++;
    const records=fetches===1?[neutral,female,{...neutral,id:'other',sha256:'invalid'}]:[neutral,female];
    return{ok:true,json:async()=>({schemaVersion:1,coverageComplete:false,releaseScope:'verified-subset',records})};
  }});
  context.window=context;
  for(const file of ['backgroundPersistence','publicSharePublication']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/domain/'+file+'.js'),'utf8'),context);
  }
  const source=publicApp.slice(publicApp.indexOf('function backgroundName('),publicApp.indexOf('function spriteHtml('));
  vm.runInContext('const global=window,diagnostics={events:[]};let backgroundCatalogPromise=null;'+source,context);
  const sdk={ref:(_,key)=>key,get:async key=>{
    reads.push(key);
    return{exists:()=>true,val:()=>({entriesJson:JSON.stringify(rows)})};
  }};
  const read=()=>context.resolveBackgroundRows({version:3,backgroundRef:token,backgroundRevision:'r1'},sdk,{});
  await assert.rejects(read(),/background-catalogue-record-invalid/);
  assert.deepEqual(reads,[]);
  const result=await read();
  assert.deepEqual(Array.from(result,item=>[item.backgroundArt.label,item.backgroundArt.url]),[['Female',female.url],['Neutral',neutral.url]]);
  assert.deepEqual(reads,[root+'/snapshots/r1']);
  assert.equal(fetches,2);
});

test('three backgrounds append in one replace, one durable operation, and one snapshot revision',async()=>{
  const existing=row('bg-existing',{priority:'L',note:'Original',quantity:4,mirror:true,sortOrder:8,plainIdentity:{surface:'my-list',lane:'wishlist',catalogId}});
  const f=fixture({entries:[existing]});
  const selected=three().map(v=>({...v,p:'M',shiny:true,qty:3,mirror:true,sortOrder:9}));
  const before=clone(selected);
  assert.deepEqual(result(await f.adapter.addMany('owner',selected)),{added:3,skipped:0});
  assert.deepEqual(selected,before,'caller values stay untouched');
  assert.equal(f.replaceCalls(),1);assert.equal(f.patches().length,1);assert.equal(f.store.head,2);
  const intents=f.journalWrites.filter(s=>s.pending);
  assert.equal(intents.length,1);assert.equal(intents[0].pending.base,1);assert.ok(intents[0].pending.opId);
  assert.equal(intents[0].pending.entries.length,4);assert.equal(f.repository.snapshot().pending,null);
  assert.deepEqual(f.remoteRows(),[existing,...['bg-a','bg-b','bg-c'].map(id=>row(id,{priority:'M',shiny:true,quantity:3,mirror:true,sortOrder:9}))]);
  assert.equal(f.adapter.list('owner').length,4);
});

test('exact duplicates are skipped without changing metadata and repeated selections keep the first new record',async()=>{
  const existing=row('bg-a',{priority:'L',note:'Saved metadata',quantity:7,mirror:true,sortOrder:12,plainIdentity:{surface:'my-list',lane:'wishlist',catalogId}});
  const f=fixture({entries:[existing]});
  const selected=[value('bg-a',{p:'H',note:'Must not replace',qty:1,mirror:false,sortOrder:0}),value('bg-b',{p:'M',note:'First selected',qty:2}),value('bg-b',{p:'L',note:'Repeated selection',qty:9}),value('bg-c')];
  assert.deepEqual(result(await f.adapter.addMany('owner',selected)),{added:2,skipped:2});
  assert.equal(f.replaceCalls(),1);
  assert.deepEqual(f.remoteRows(),[existing,row('bg-b',{priority:'M',note:'First selected',quantity:2}),row('bg-c')]);
});

test('all eight protocol identity fields distinguish variants without merging normal and shiny entries',async()=>{
  const f=fixture({entries:[row('bg-a')]});
  const distinct=[{catalogId:'pokemon:26:standard:legacy:Raichu'},{backgroundId:'bg-b'},{shiny:true},{gender:'f'},{mod:'female'},{lucky:true},{xxl:true},{xxs:true}];
  const selected=[value('bg-a'),...distinct.map(fields=>value('bg-a',fields))];
  assert.deepEqual(result(await f.adapter.addMany('owner',selected)),{added:8,skipped:1});
  assert.equal(f.remoteRows().length,9);assert.equal(f.store.head,2);assert.equal(f.patches().length,1);
  assert.equal(f.protocol.validate(f.remoteRows()).length,9);
});

for(const name of ['empty','already saved'])test(`${name} selection is a no-op with no revision, journal, or network write`,async()=>{
  const f=fixture({entries:[row('bg-a')]});const before=f.journal.get(journalKey);
  assert.deepEqual(result(await f.adapter.addMany('owner',name==='empty'?[]:[value('bg-a'),value('bg-a')])),{added:0,skipped:name==='empty'?0:2});
  assert.equal(f.replaceCalls(),0);assert.equal(f.requests.length,0);assert.equal(f.journalWrites.length,0);
  assert.equal(f.store.head,1);assert.equal(f.journal.get(journalKey),before);
});

for(const [name,invalid]of Object.entries({note:{note:'x'.repeat(501)},priority:{p:'INVALID'},quantity:{qty:1000},gender:{gender:'invalid'},variant:{mod:'x'.repeat(161)},mirror:{mirror:'yes'},sortOrder:{sortOrder:-1},plainIdentity:{plainIdentity:{surface:'my-list',lane:'wishlist',catalogId:'wrong'}}}))test(`invalid ${name} anywhere in a batch rejects before journaling or dispatch`,async()=>{
  const f=fixture({entries:[row('bg-existing')]});
  const before=f.journal.get(journalKey);
  await assert.rejects(f.adapter.addMany('owner',[...three(),value('bg-invalid',invalid)]),/invalid-record/);
  assert.equal(f.journal.get(journalKey),before);assert.equal(f.journalWrites.length,0);assert.equal(f.requests.length,0);
  assert.deepEqual(f.remoteRows(),[row('bg-existing')]);
});

for(const selected of [null,{},'bg-a'])test(`non-array batch input ${JSON.stringify(selected)} cannot mutate the repository`,async()=>{
  const f=fixture();await assert.rejects(f.adapter.addMany('owner',selected),/invalid-records/);
  assert.equal(f.journalWrites.length,0);assert.equal(f.requests.length,0);
});

for(const invalid of [null,undefined,[],false,'bg-invalid'])test(`invalid candidate ${JSON.stringify(invalid)} rejects the entire batch`,async()=>{
  const f=fixture();await assert.rejects(f.adapter.addMany('owner',[...three(),invalid]),/invalid-record/);
  assert.equal(f.journalWrites.length,0);assert.equal(f.requests.length,0);
});

test('invalid exact duplicates are validated even when they would otherwise be skipped',async()=>{
  const f=fixture({entries:[row('bg-a')]});
  await assert.rejects(f.adapter.addMany('owner',[value('bg-b'),value('bg-a',{note:'x'.repeat(501)})]),/invalid-record/);
  await assert.rejects(f.adapter.addMany('owner',[value('bg-b'),value('bg-b',{qty:1000})]),/invalid-record/);
  assert.equal(f.replaceCalls(),0);assert.equal(f.journalWrites.length,0);assert.equal(f.requests.length,0);
});

test('eligibility validation rejects the whole batch before creating a local intent',async()=>{
  const f=fixture({isEligible:r=>r.backgroundId!=='bg-ineligible'});
  await assert.rejects(f.adapter.addMany('owner',[...three(),value('bg-ineligible')]),/invalid-record/);
  assert.equal(f.journalWrites.length,0);assert.equal(f.requests.length,0);
});

test('record capacity is checked for the final deduplicated collection before any mutation',async()=>{
  // Keep this fixture inside the independent entriesJson limit. The previous
  // notes alone pushed a valid 1,000-row collection above 200,000 characters.
  const entries=Array.from({length:998},(_,i)=>row('bg-'+i,{note:'Keep note'}));const f=fixture({entries});
  await assert.rejects(f.adapter.addMany('owner',[value('bg-0'),...three()]),/invalid-records/);
  assert.equal(f.store.head,1);assert.equal(f.journalWrites.length,0);assert.equal(f.requests.length,0);
  assert.deepEqual(result(await f.adapter.addMany('owner',[value('bg-0'),value('bg-a'),value('bg-b'),value('bg-a')])),{added:2,skipped:2});
  assert.equal(f.remoteRows().length,1000);assert.equal(f.store.head,2);assert.equal(f.patches().length,1);
  assert.deepEqual(f.remoteRows().slice(0,998),entries);
  assert.ok(JSON.stringify(f.remoteRows()).length<=200000);
});

test('1,000 requests must independently fit the stored snapshot, even after deduplication',async()=>{
  const original=Array.from({length:998},(_,i)=>row('bg-'+i));
  assert.ok(JSON.stringify(original).length>200000);
  const f=fixture({entries:original});
  await assert.rejects(f.adapter.addMany('owner',[value('bg-0'),value('bg-a'),value('bg-b'),value('bg-a')]),/snapshot-too-large/);
  assert.equal(f.store.head,1);assert.equal(f.journalWrites.length,0);assert.equal(f.requests.length,0);
  assert.deepEqual(f.remoteRows(),original);
  assert.deepEqual(JSON.parse(f.repository.exportData()).backgroundRequests,original);
});

test('the exact 200,000-character snapshot can be saved and read, one extra character cannot',async()=>{
  const rows=Array.from({length:1000},(_,i)=>row('bg-'+i,{note:'Keep note'}));
  let remaining=200000-JSON.stringify(rows).length;
  for(const r of rows){
    const n=Math.min(remaining,500-r.note.length);
    r.note+='日'.repeat(n);remaining-=n;
    if(!remaining)break;
  }
  assert.equal(JSON.stringify(rows).length,200000);
  const f=fixture();
  assert.equal((await f.repository.replace(rows)).ok,true);
  assert.deepEqual(f.remoteRows(),rows);
  const overflow=clone(rows);overflow.at(-1).note+='!';
  await assert.rejects(f.repository.replace(overflow),/snapshot-too-large/);
  assert.deepEqual(f.remoteRows(),rows);
  assert.equal(f.patches().length,1);
  assert.equal(f.open().repository.snapshot().pending,null);
});

for(const [mode,code]of [['offline','transport-unknown'],['denied','conflict-or-denied']])test(`${mode} preserves the entire draft; retry reuses one operation and commits every entry together`,async()=>{
  const f=fixture({entries:[row('bg-existing')]});f.controls.patch=mode;
  await assert.rejects(f.adapter.addMany('owner',three()),error=>error.code===code);
  assert.deepEqual(f.remoteRows(),[row('bg-existing')]);assert.equal(f.store.head,1);
  const pending=f.repository.snapshot().pending;assert.equal(pending.entries.length,4);assert.equal(pending.base,1);
  assert.deepEqual(f.open().repository.snapshot().pending,pending);
  await assert.rejects(f.adapter.addMany('owner',[value('bg-later')]),/pending-intent/);
  f.controls.patch='success';const reopened=f.open();assert.equal((await reopened.repository.flush()).ok,true);
  assert.equal(f.store.head,2);assert.equal(f.remoteRows().length,4);assert.equal(reopened.repository.snapshot().pending,null);
  assert.equal(f.patches().length,2);assert.equal(f.patches()[0].data['snapshots/r2'].opId,f.patches()[1].data['snapshots/r2'].opId);
  assert.deepEqual(result(await reopened.adapter.addMany('owner',three())),{added:0,skipped:3});
  assert.equal(f.patches().length,2);
});

test('uncertain commit is recovered by the exact receipt after restart without appending or dispatching twice',async()=>{
  const f=fixture();f.controls.patch='lost-response';
  await assert.rejects(f.adapter.addMany('owner',three()),error=>error.code==='transport-unknown');
  assert.equal(f.store.head,1);assert.equal(f.remoteRows().length,3);assert.equal(f.repository.snapshot().entries.length,0);
  const pending=f.repository.snapshot().pending;assert.equal(pending.entries.length,3);
  f.controls.patch='success';const reopened=f.open();const start=f.requests.length;
  const retries=await Promise.all([reopened.repository.flush(),reopened.repository.flush()]);
  assert.deepEqual(result(retries),[{ok:true,recovered:true},{ok:true,recovered:true}]);
  assert.deepEqual(f.requests.slice(start).map(r=>r.target),[root+'/snapshots/r1',root+'/snapshots/r1/opId']);
  assert.equal(f.patches().length,1);assert.equal(reopened.repository.snapshot().pending,null);
  assert.deepEqual(result(await reopened.adapter.addMany('owner',three())),{added:0,skipped:3});
  assert.equal(f.patches().length,1);assert.equal(f.store.head,1);
});

test('an identical remote collection with another operation receipt remains a conflict',async()=>{
  const f=fixture();f.controls.patch='lost-response';await assert.rejects(f.adapter.addMany('owner',three()),/transport-unknown/);
  const pending=f.repository.snapshot().pending;f.store.snapshots.r1.opId='another-operation';
  const reopened=f.open();assert.deepEqual(result(await reopened.repository.flush()),{ok:false,code:'conflict',pending:true});
  assert.deepEqual(reopened.repository.snapshot().pending,pending);assert.equal(f.patches().length,1);
});

test('a matching operation ID cannot recover different or invalid remote rows',async()=>{
  const f=fixture();f.controls.patch='lost-response';
  await assert.rejects(f.adapter.addMany('owner',three()),/transport-unknown/);
  const reopened=f.open(),pending=reopened.repository.snapshot().pending;
  f.store.snapshots.r1.entriesJson='[]';
  assert.deepEqual(result(await reopened.repository.flush()),{ok:false,code:'conflict',pending:true});
  f.store.snapshots.r1.entriesJson='[{}]';
  await assert.rejects(reopened.repository.flush(),/invalid-record$/);
  assert.deepEqual(reopened.repository.snapshot().pending,pending);
  assert.equal(f.patches().length,1);
});

test('the second receipt read preserves pending work on retirement, denial, disconnection or session loss',async()=>{
  for(const mode of ['retired','missing','denied','offline','session']){
    const f=fixture();f.controls.patch='lost-response';
    await assert.rejects(f.adapter.addMany('owner',three()),/transport-unknown/);
    const reopened=f.open(),pending=reopened.repository.snapshot().pending,start=f.requests.length;
    f.controls.beforeGet=path=>{
      if(path!=='snapshots/r1/opId')return;
      if(mode==='retired')delete f.store.snapshots.r1;
      if(mode==='missing')delete f.store.snapshots.r1.opId;
      if(mode==='denied')return 403;
      if(mode==='offline')throw Error('offline');
      if(mode==='session')f.session.generation++;
    };
    if(mode==='offline'||mode==='session'){
      await assert.rejects(reopened.repository.flush(),mode==='offline'?/offline/:/session-changed/);
    }else{
      assert.deepEqual(result(await reopened.repository.flush()),{ok:false,code:'conflict',pending:true});
    }
    assert.deepEqual(f.requests.slice(start).map(r=>r.target),[root+'/snapshots/r1',root+'/snapshots/r1/opId']);
    assert.deepEqual(reopened.repository.snapshot().pending,pending);
    assert.equal(f.patches().length,1);
  }
});

test('older journals and custom protocols retain the full receipt read',async()=>{
  for(const mode of ['legacy','custom']){
    const f=fixture();f.controls.patch='lost-response';
    await assert.rejects(f.adapter.addMany('owner',three()),/transport-unknown/);
    const protocol={...f.protocol};
    if(mode==='custom')delete protocol.receiptId;
    if(mode==='legacy'){
      const saved=JSON.parse(f.journal.get(journalKey));
      delete saved.pending.opId;
      f.journal.set(journalKey,JSON.stringify(saved));
      delete f.store.snapshots.r1.opId;
    }
    const start=f.requests.length;
    assert.deepEqual(result(await f.open(protocol).repository.flush()),{ok:true,recovered:true});
    assert.deepEqual(f.requests.slice(start).map(r=>r.target),[root+'/snapshots/r1',root+'/snapshots/r1']);
  }
});

test('a stale collection retains the whole batch for review without overwriting remote entries',async()=>{
  const f=fixture({entries:[row('bg-existing')]});
  f.store.head=2;f.store.snapshots.r2={entriesJson:JSON.stringify([row('bg-remote')]),opId:'remote-operation'};f.store.snapshotSlots.b='r2';
  await assert.rejects(f.adapter.addMany('owner',three()),error=>error.code==='conflict');
  assert.equal(f.patches().length,0);assert.deepEqual(f.remoteRows(),[row('bg-remote')]);
  assert.deepEqual(f.repository.snapshot().pending.entries,[row('bg-existing'),...three().map(v=>row(v.backgroundId))]);
});

test('bounded snapshot capacity preserves every selected entry and retries atomically when a slot is available',async()=>{
  const f=fixture({entries:[row('bg-existing')],head:3});
  f.store.snapshotSlots={a:'r1',b:'r2',c:'r3'};f.controls.releaseDenied=true;
  await assert.rejects(f.adapter.addMany('owner',three()),error=>error.code==='background-capacity');
  assert.equal(f.patches().length,0);assert.equal(f.repository.snapshot().pending.entries.length,4);
  assert.deepEqual(f.remoteRows(),[row('bg-existing')]);
  f.controls.releaseDenied=false;assert.equal((await f.repository.flush()).ok,true);
  assert.equal(f.store.head,4);assert.equal(f.remoteRows().length,4);assert.equal(f.patches().length,1);
  assert.equal(Object.keys(f.store.snapshotSlots).length,3);
});

test('pending drafts block new, duplicate-only, and empty batch calls without replacing their journal',async()=>{
  const f=fixture({entries:[row('bg-existing')]});f.controls.patch='offline';
  await assert.rejects(f.adapter.addMany('owner',three()),/transport-unknown/);const before=f.journal.get(journalKey);
  for(const selected of [[value('bg-next')],[value('bg-existing')],[]])await assert.rejects(f.adapter.addMany('owner',selected),/pending-intent/);
  assert.equal(f.journal.get(journalKey),before);assert.equal(f.replaceCalls(),1);assert.equal(f.patches().length,1);
});

for(const changed of ['owner','uid','generation'])test(`${changed} changes reject even a no-op batch without writing`,async()=>{
  const f=fixture({entries:[row('bg-a')]});
  if(changed==='uid')f.session.uid='other';if(changed==='generation')f.session.generation++;
  for(const selected of [three(),[value('bg-a')],[]])await assert.rejects(f.adapter.addMany(changed==='owner'?'other':'owner',selected),/session-changed/);
  assert.equal(f.journalWrites.length,0);assert.equal(f.requests.length,0);assert.equal(f.replaceCalls(),0);
});

test('session change during a committed save cannot claim success or clear the original owner draft',async()=>{
  const f=fixture();const entered=deferred(),release=deferred();
  f.controls.afterPatch=async()=>{entered.resolve();await release.promise;};
  const saving=f.adapter.addMany('owner',three());await entered.promise;
  f.session.uid='other';f.session.generation++;release.resolve();await assert.rejects(saving,/session-changed/);
  assert.equal(f.store.head,1);assert.equal(f.remoteRows().length,3);assert.equal(f.repository.snapshot().pending.entries.length,3);
  await assert.rejects(f.repository.flush(),/session-changed/);
  f.session.uid='owner';const reopened=f.open();assert.deepEqual(result(await reopened.repository.flush()),{ok:true,recovered:true});
  assert.equal(f.patches().length,1);assert.equal(reopened.repository.snapshot().pending,null);
});

test('concurrent batch submissions cannot replace the first in-flight batch',async()=>{
  const f=fixture();const entered=deferred(),release=deferred();
  f.controls.beforePatch=async()=>{entered.resolve();await release.promise;};
  const saving=f.adapter.addMany('owner',three());await entered.promise;
  await assert.rejects(f.adapter.addMany('owner',[value('bg-later')]),/pending-intent/);
  release.resolve();assert.deepEqual(result(await saving),{added:3,skipped:0});
  assert.equal(f.replaceCalls(),1);assert.equal(f.patches().length,1);assert.deepEqual(f.remoteRows(),three().map(v=>row(v.backgroundId)));
});

test('single-record save still rejects duplicates and enforces stale edit revisions',async()=>{
  const f=fixture({entries:[row('bg-a')]});const existing=f.adapter.list('owner')[0];
  await assert.rejects(f.adapter.save('owner',value('bg-a'),{}),/duplicate/);
  await assert.rejects(f.adapter.save('owner',value('bg-a',{note:'Edited'}),{expectedKey:existing.key,expectedRevision:0}),/stale-entry/);
  assert.equal(f.replaceCalls(),0);
  await f.adapter.save('owner',value('bg-a',{note:'Edited',p:'L'}),{expectedKey:existing.key,expectedRevision:1});
  assert.deepEqual(f.remoteRows(),[row('bg-a',{note:'Edited',priority:'L'})]);assert.equal(f.store.head,2);
});

test('removeMany removes only exact keys in one revision and preserves unrelated metadata',async()=>{
 const f=fixture({entries:[row('a'),row('b'),row('a',{shiny:true,note:'Keep shiny',quantity:3})]});
 const entries=f.adapter.list('owner');
 assert.deepEqual(result(await f.adapter.removeMany('owner',entries.slice(0,2))),{removed:2});
 assert.equal(f.replaceCalls(),1);assert.equal(f.store.head,2);
 assert.deepEqual(f.remoteRows(),[row('a',{shiny:true,note:'Keep shiny',quantity:3})]);
});
test('removeMany counts repeated targets once and keeps survivors in their original order',async()=>{
 const rows=Array.from({length:100},(_,index)=>row('bg-'+index));
 const f=fixture({entries:rows}),entries=f.adapter.list('owner');
 const targets=entries.filter((_,index)=>index%3!==0).reverse();
 assert.deepEqual(result(await f.adapter.removeMany('owner',[...targets,targets[0]])),{removed:targets.length});
 assert.equal(f.replaceCalls(),1);
 assert.deepEqual(f.remoteRows(),rows.filter((_,index)=>index%3===0));
});
test('removeMany rejects stale revisions, missing keys, and wrong owner before writing',async()=>{
 const f=fixture({entries:[row('a'),row('b')]});const entries=f.adapter.list('owner');
 await assert.rejects(f.adapter.removeMany('other',entries),/session-changed/);
 await assert.rejects(f.adapter.removeMany('owner',[entries[0],{...entries[1],revision:0}]),/stale-entry/);
 await assert.rejects(f.adapter.removeMany('owner',[{...entries[0],key:'missing'}]),/stale-entry/);
 assert.equal(f.replaceCalls(),0);
});
test('removeMany offline batch stays durable and flushes once without erasing unrelated variants',async()=>{
 const f=fixture({entries:[row('a'),row('b'),row('keep')]});const targets=f.adapter.list('owner').slice(0,2);
 f.controls.patch='offline';await assert.rejects(f.adapter.removeMany('owner',targets));
 assert.equal(f.store.head,1);assert.deepEqual(result(f.repository.snapshot().pending.entries),[row('keep')]);
 await assert.rejects(f.adapter.removeMany('owner',targets),/pending-intent/);
 f.controls.patch='success';assert.equal((await f.repository.flush()).ok,true);
 assert.deepEqual(f.remoteRows(),[row('keep')]);assert.equal(f.store.head,2);
});

test('a retry cannot dispatch twice or discard a draft while its first save is unresolved',async()=>{
  const opened=deferred(),release=deferred(),f=fixture();
  f.controls.beforePatch=()=>{opened.resolve();return release.promise;};
  const request=[row('bg-a')],saving=f.repository.replace(request);
  await opened.promise;
  const retry=f.repository.flush();
  const discard=await f.repository.keepRemote();
  const during=f.open().repository.snapshot();
  release.resolve();
  const results=await Promise.all([saving,retry]);
  assert.equal(discard.ok,false);
  assert.equal(discard.code,'save-in-flight');
  assert.deepEqual(clone(during.pending.entries),request);
  assert.equal(f.patches().length,1);
  assert.ok(results.every(r=>r.ok));
  assert.deepEqual(clone(f.open().repository.snapshot()),{head:1,entries:request,pending:null});
});

test('an interrupted retry leaves an exportable draft until the owner chooses the cloud version',async()=>{
  const existing=[row('bg-a')],f=fixture({entries:existing});
  f.controls.patch='offline';
  const wanted=[...existing,row('bg-b')];
  assert.equal((await f.repository.replace(wanted)).ok,false);
  const opened=deferred(),release=deferred();
  f.controls.beforePatch=()=>{opened.resolve();return release.promise;};
  const retry=f.repository.flush();
  await opened.promise;
  const during=await f.repository.keepRemote();
  release.resolve();
  assert.equal((await retry).ok,false);
  assert.equal(during.ok,false);
  assert.deepEqual(JSON.parse(f.open().repository.exportData({includePending:true})).backgroundRequests,wanted);
  assert.equal((await f.repository.keepRemote()).ok,true);
  assert.deepEqual(clone(f.open().repository.snapshot()),{head:1,entries:existing,pending:null});
});

test('the snapshot limit applies to the combined list before making a durable import or sending a patch',async()=>{
  const set=(start,count)=>Array.from({length:count},(_,i)=>row('bg-'+(start+i),{note:'x'.repeat(482)}));
  const existing=set(0,190),incoming=set(190,135);
  assert.ok(JSON.stringify(existing).length<200000);
  const file=JSON.stringify({schemaVersion:1,backgroundRequests:incoming});
  assert.ok(file.length<200000);
  assert.ok(JSON.stringify(existing.concat(incoming)).length>200000);
  const f=fixture({entries:existing});
  await assert.rejects(f.repository.importData(file),/snapshot-too-large/);
  await assert.rejects(f.repository.replace(existing.concat(incoming)),/snapshot-too-large/);
  assert.deepEqual(clone(f.repository.snapshot()),{head:1,entries:existing,pending:null});
  assert.equal(f.journalWrites.length,0);
  assert.equal(f.patches().length,0);
});

test('preview checks the production schema and exact identities without writing or changing older requests',async()=>{
  const existing=[row('bg-a')],f=fixture({entries:existing});
  const incoming=[row('bg-b',{shiny:true}),row('bg-c',{gender:'f'})];
  const file=rows=>JSON.stringify({schemaVersion:1,backgroundRequests:rows});
  const text=file(incoming);
  assert.equal(f.repository.previewImport(text),2);
  assert.throws(()=>f.repository.previewImport(file(existing)),/duplicate/);
  assert.throws(()=>f.repository.previewImport(file([])),/invalid-import/);
  assert.throws(()=>f.repository.previewImport(file([{...incoming[0],quantity:0}])),/invalid-record/);
  assert.throws(()=>f.repository.previewImport(JSON.stringify({schemaVersion:2,backgroundRequests:incoming})),/invalid-import/);
  assert.equal(f.journalWrites.length+f.patches().length,0);
  assert.equal((await f.repository.importData(text)).ok,true);
  assert.deepEqual(clone(f.open().repository.snapshot().entries),[...existing,...incoming]);
  assert.throws(()=>f.repository.previewImport(text),/duplicate/);
  assert.equal(f.patches().length,1);
});

test('the batch picker matches committed identities without copying the journal or exposing mutable rows',async()=>{
  const other='pokemon:383:standard:legacy:Groudon';
  const entries=[row('bg-a'),row('bg-a',{shiny:true}),row('bg-b',{catalogId:other})];
  const f=fixture({entries}),keys=ids=>f.repository.activeRequestKeysForCatalogIds(ids);
  const expected=entries.slice(0,2).map(context.BackgroundTransitions.recordKey);
  assert.deepEqual([...keys([catalogId,catalogId])],expected);
  assert.deepEqual([...keys([other])],[context.BackgroundTransitions.recordKey(entries[2])]);
  assert.equal(keys([]).size,0);
  assert.equal(keys([42]),null);
  keys([catalogId]).clear();
  const transitions=context.BackgroundTransitions;
  try{
    context.BackgroundTransitions={recordKey(item){
      const result=transitions.recordKey(item);
      item.variant='mutated';
      return result;
    }};
    assert.deepEqual([...keys([catalogId])],expected);
    assert.deepEqual(clone(f.repository.snapshot().entries),entries);
    context.BackgroundTransitions=undefined;
    assert.equal(keys([catalogId]),null);
  }finally{context.BackgroundTransitions=transitions;}
  f.controls.patch='offline';
  assert.equal((await f.repository.replace([row('bg-c')])).pending,true);
  assert.deepEqual([...keys([catalogId])],expected);
  f.controls.patch='success';
  assert.equal((await f.repository.flush()).ok,true);
  assert.deepEqual([...keys([catalogId])],[transitions.recordKey(row('bg-c'))]);
  f.session.generation++;
  assert.equal(keys([catalogId]),null);
  assert.throws(()=>f.repository.validate([]),/session-changed/);
  f.session.generation--;
  f.session.uid='other';
  assert.equal(keys([catalogId]),null);
});

test('the picker uses exact keys for dense lists and the original snapshot path for older and malformed journals',()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  const entries=Array.from({length:900},(_,i)=>row('bg-a',{variant:'v'+i}));
  entries[0].variant='';
  const f=fixture({entries});
  f.protocol.validate(entries);
  const draft={uid:'owner',backgroundChoices:[{catalogId,id:'bg-a'},{catalogId,id:'bg-b'}]};
  const runtime={uid:'owner',repository:f.repository};
  const result=vm.runInNewContext(appFunction('backgroundChoiceValue')+'\n'+appFunction('combinedBackgroundBatchRows')+'\ncombinedBackgroundBatchRows',{
    combinedEditor:draft,backgroundOwnerRuntime:runtime,BackgroundTransitions:context.BackgroundTransitions,
    BackgroundEditorAdapter:context.BackgroundEditorAdapter,document:{getElementById:()=>({value:'',checked:false})}
  });
  let snapshots=0;
  const snapshot=()=>{snapshots++;return f.repository.snapshot();};
  runtime.repository={...f.repository,snapshot};
  assert.deepEqual(Array.from(result(),item=>item.exists),[true,false]);
  assert.equal(snapshots,0);
  runtime.repository={snapshot};
  assert.deepEqual(Array.from(result(),item=>item.exists),[true,false]);
  assert.equal(snapshots,1);
  runtime.uid='other';
  assert.deepEqual(Array.from(result(),item=>item.exists),[false,false]);
  assert.equal(snapshots,1);
  runtime.uid='owner';
  f.session.generation++;
  runtime.repository={...f.repository,snapshot};
  assert.deepEqual(Array.from(result(),item=>item.exists),[true,false]);
  assert.equal(snapshots,2);
  f.session.generation--;
  for(const invalid of [[null],[row('bg-a',{shiny:'no'})],{broken:true}]){
    f.journal.set(journalKey,JSON.stringify({head:1,entries:invalid,pending:null}));
    const {repository}=f.open();
    assert.equal(repository.activeRequestKeysForCatalogIds([catalogId]),null);
    runtime.repository=repository;
    if(invalid[0]===null)assert.throws(result,/catalogId/);
    else if(Array.isArray(invalid))assert.equal(result()[0].exists,false);
    else assert.throws(result,/records\.map is not a function/);
  }
});
