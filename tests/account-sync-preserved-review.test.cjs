const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');

const root=path.join(__dirname,'..');
const window={crypto:require('node:crypto').webcrypto};window.window=window;
vm.runInNewContext(fs.readFileSync(path.join(root,'js/domain/accountSyncModel.js'),'utf8'),{window,TextEncoder,crypto:window.crypto});
vm.runInNewContext(fs.readFileSync(path.join(root,'js/domain/accountSyncMigration.js'),'utf8'),{window});
const classify=window.PogoDomain.accountSyncMigration.classifyPreserved;

test('preserved fields compare typed values and retain canonical JSON equivalence',()=>{
  const identity={catalogId:'pokemon:25'};
  const values={priority:'H',note:'',shiny:false,sortOrder:0,optional:undefined,variant:null};
  const candidate={entityType:'tradeEntry',entityId:'entry',identity,values};
  const check=current=>classify([candidate],()=>({identity,values:current}));
  assert.equal(check({...values,sortOrder:-0,variant:NaN}).counts.equivalent,1);
  const result=check({...values,shiny:0,sortOrder:'0',optional:null,variant:undefined});
  assert.deepEqual([...result.items[0].fields],['optional','shiny','sortOrder','variant']);
});

test('shared objects still serialize and failures precede reading the current field',()=>{
  const identity={catalogId:'pokemon:25'};
  const compare=(earlier,current)=>classify(
    [{entityType:'tradeEntry',entityId:'entry',identity,values:earlier}],
    ()=>({identity,values:current})
  );
  const shared={nested:[{b:2,a:1}]};
  assert.equal(compare({note:shared},{note:shared}).counts.equivalent,1);
  assert.equal(compare({note:shared},{note:{nested:[{a:1,b:2}]}}).counts.equivalent,1);
  const invalid={get nested(){throw Error('nested serialization failed');}};
  assert.throws(()=>compare({note:invalid},{note:invalid}),/nested serialization failed/);
  let reads=0;
  assert.throws(()=>compare({note:1n},{get note(){reads++;return 1n;}}),{name:'TypeError'});
  assert.equal(reads,0);
});

test('duplicate requests keep their counts alongside resolved favorites and legacy order',()=>{
  const identity={surface:'my-list',lane:'wishlist',catalogId:'pokemon:25'};
  const current={identity,values:{sortOrder:3,priority:'M'}};
  const row={entityType:'tradeEntry',entityId:'entry',identity,values:{...current.values}};
  const removal={...row,reason:'queued-delete-requires-review'};
  const favorite={entityType:'favorite',entityId:'uid',identity:{targetUid:'uid'},values:{displayName:'Trainer'}};
  const result=classify([
    removal,{...removal},favorite,
    {...row,source:'legacy-remote',values:{...row.values,sortOrder:100000}},
    {...row,values:{...row.values,priority:'H'}},
    {...row,values:{...row.values,priority:'H'},resolved:true}
  ],type=>type==='favorite'?favorite:current);
  assert.deepEqual({...result.counts},{equivalent:1,olderOrder:1,needsReview:3});
  assert.deepEqual([...result.items].map(item=>[item.kind,item.copies,[...item.fields]]),[
    ['delete-request',2,[]],['different',1,['priority']]
  ]);
});

test('preserved review skips matching scalar serialization across a mixed list and still exposes the changed note',()=>{
  const model=window.PogoDomain.accountSyncModel;
  let scalarCalls=0;
  const measuredModel={...model,canonicalJson(value){
    if(value===null||typeof value!=='object')scalarCalls++;
    return model.canonicalJson(value);
  }};
  const probe={PogoDomain:{accountSyncModel:measuredModel}};
  vm.runInNewContext(fs.readFileSync(path.join(root,'js/domain/accountSyncMigration.js'),'utf8'),{window:probe});
  const migration=probe.PogoDomain.accountSyncMigration;
  const rows=Array.from({length:256},(_,i)=>({
    entityType:'tradeEntry',entityId:String(i),identity:{catalogId:'pokemon:'+i},
    values:migration.normalizeTradeValues({sortOrder:i,note:'old',shiny:i%2===0})
  }));
  const result=migration.classifyPreserved(rows,(_,id)=>({
    identity:{...rows[id].identity},values:{...rows[id].values,note:id==='255'?'new':'old'}
  }));
  assert.deepEqual({...result.counts},{equivalent:255,olderOrder:0,needsReview:1});
  assert.equal(result.items[0].candidate.entityId,'255');
  assert.deepEqual([...result.items[0].fields],['note']);
  assert.ok(scalarCalls<=2,`Unexpected serialization of matching fields (${scalarCalls} scalar calls)`);
});

test('older unknown order does not masquerade as unsaved content, but note and background differences remain visible',()=>{
  const identity={surface:'my-list',lane:'wishlist',catalogId:'pokemon:150'};
  const current={identity,values:{sortOrder:4,note:'current',backgroundId:'bg-b'},deleted:false};
  const candidate=(values,source='legacy-remote')=>({entityType:'tradeEntry',entityId:'entry',identity,values,source,resolved:false});
  const cases=[
    candidate({...current.values,sortOrder:100000}),
    candidate({...current.values,sortOrder:100000}),
    candidate({...current.values,note:'older',sortOrder:100000}),
    candidate({...current.values,backgroundId:'bg-a'}),
    candidate({...current.values,sortOrder:3},'legacy-remote-board'),
    candidate({...current.values})
  ];
  const result=classify(cases,()=>current);
  assert.equal(result.counts.olderOrder,2);
  assert.equal(result.counts.equivalent,1);
  assert.equal(result.counts.needsReview,3);
  assert.deepEqual([...result.items].map(item=>[item.kind,[...item.fields]]),[
    ['different',['note']],['different',['backgroundId']],['different',['sortOrder']]
  ]);
});

test('removed entries, missing entries, unresolved favorites and genuine identity changes require review',()=>{
  const cases=[
    {entityType:'tradeEntry',entityId:'removed',identity:{catalogId:'a'},values:{note:'older'}},
    {entityType:'tradeEntry',entityId:'absent',identity:{catalogId:'b'},values:{note:'older'}},
    {entityType:'favorite',entityId:'unknown',identity:{targetUid:''},values:{displayName:'Trainer'}}
  ];
  const result=classify(cases,(type,id)=>id==='removed'?{deleted:true}:null);
  assert.equal(result.counts.needsReview,3);
  assert.deepEqual([...result.items].map(item=>item.kind),['removed','missing','unresolved-favorite']);
});

test('retained list and board deletion requests remain visible even when values match',()=>{
  const identity={surface:'my-list',lane:'wishlist',catalogId:'pokemon:25'};
  const current={identity,values:{priority:'H',sortOrder:4},deleted:false};
  const candidate=reason=>({entityType:'tradeEntry',entityId:'entry',identity,values:{...current.values},source:'legacy-queue',reason,resolved:false});
  const result=classify([candidate('queued-delete-requires-review'),candidate('queued-board-delete-requires-review')],()=>current);
  assert.equal(result.counts.equivalent,0);assert.equal(result.counts.needsReview,2);
  assert.deepEqual([...result.items].map(item=>item.kind),['delete-request','delete-request']);
});

const {appFunction}=require('./helpers/application-source.cjs');
const BackgroundEditorAdapter=require('../js/domain/backgroundPersistence.js');
const identity={surface:'my-list',lane:'wishlist',catalogId:'pokemon:150'};
const sha256='a'.repeat(64);
const record={catalogId:identity.catalogId,id:'bg-a',label:'City lights',category:'wishlist',shiny:false,
  sha256,url:'assets/backgrounds/'+sha256+'.png'};
const catalog=BackgroundEditorAdapter.readCatalogue({schemaVersion:1,coverageComplete:true,records:[record]},
  {resolveEntry:()=>true});

function reviewContext(){
  const context=vm.createContext({window,BackgroundEditorAdapter,backgroundExportCatalog:catalog,
    accountSyncCatalogEntryForId:id=>id===identity.catalogId?{name:'Mewtwo'}:null,
    accountSyncConflictItemName:()=> 'Mewtwo',
    i18nCore:{formatNumber:String,t:(key,args)=>args?.field?args.older+' → '+args.current:key}});
  vm.runInContext(['backgroundCatalogueReady','productShareBackgroundChoices','accountSyncPreservedBackgroundLabel',
    'renderAccountSyncPreservedDetails'].map(appFunction).join('\n'),context);
  const choices=context.productShareBackgroundChoices;
  context.lookups=0;
  context.productShareBackgroundChoices=entry=>{
    context.lookups++;
    return choices(entry);
  };
  return context;
}

test('preserved review skips impossible matches and resolves valid category and type labels',()=>{
  const ctx=reviewContext();
  const label=(values,id=record.id)=>ctx.accountSyncPreservedBackgroundLabel(identity,values,id);
  assert.equal(label({backgroundId:record.id}),record.id);
  assert.equal(ctx.lookups,0);
  assert.equal(label({category:'wishlist'}),record.label);
  assert.equal(label({type:'wishlist'}),record.label);
  assert.equal(label({category:'wishlist',shiny:true}),record.id);
  assert.equal(label({category:'wishlist'},'missing'),'missing');
  assert.equal(ctx.lookups,4);
  assert.equal(ctx.accountSyncPreservedBackgroundLabel({catalogId:'unknown'}, {},record.id),record.id);
  ctx.productShareBackgroundChoices=()=>{throw Error('unavailable');};
  assert.equal(label({category:'wishlist'}),record.id);
});

test('unloaded and mutable catalogs retain the existing lookup',()=>{
  const ctx=reviewContext();
  for(const backgroundExportCatalog of [{...catalog,loaded:false},{...catalog,records:[record]}]){
    ctx.backgroundExportCatalog=backgroundExportCatalog;
    assert.equal(ctx.accountSyncPreservedBackgroundLabel(identity,{},record.id),record.id);
  }
  assert.equal(ctx.lookups,2);
});

test('review shows both IDs for canonical values and ignores stale authority',async()=>{
  const ctx=reviewContext();
  const host={replaceChildren(...nodes){this.nodes=nodes;}};
  ctx.document={getElementById:id=>id.endsWith('-details')?{open:true}:host,
    createElement:()=>({children:[],append(child){this.children.push(child);}})};
  const candidate={entityType:'tradeEntry',entityId:'entry',identity,values:{backgroundId:'bg-old'}};
  const saved={identity,values:{backgroundId:record.id}};
  ctx.accountSyncPreservedReviewAuthority=async()=>({mode:'canonical-review',candidateIds:['entry'],
    runtime:{listRecoveryCandidates:async()=>[candidate]},controller:{getEntity:()=>saved}});
  ctx.accountSyncPreservedReviewAuthorityCurrent=()=>true;
  await ctx.renderAccountSyncPreservedDetails();
  assert.equal(host.nodes[1].children[2].textContent,'bg-old → bg-a');
  assert.equal(ctx.lookups,0);
  ctx.accountSyncPreservedReviewAuthorityCurrent=()=>false;
  await ctx.renderAccountSyncPreservedDetails();
  assert.equal(host.textContent,'accountSync.preservedReviewUnavailable');
  assert.equal(ctx.lookups,0);
});
