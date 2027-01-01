const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const window={};vm.runInNewContext(fs.readFileSync('js/domain/tradeListComparison.js','utf8'),{window});
const {groupWants}=window.PogoDomain.tradeListComparison,now=2000000000000;

test('Favorite overview skips aggregation for identical declarations and retains the original comparison for changed and unsupported rows',()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  const host={
    querySelectorAll:()=>[],contains:()=>false,setAttribute(){},
    closest:()=>({classList:{toggle(){}},dataset:{}})
  };
  const favorite={displayName:'Alice',key:'alice',targetUid:'alice-id',tagIds:[]};
  const state={owner:{uid:'uid',username:'Owner'},favorites:[favorite],tags:{},snapshots:{}};
  const context=vm.createContext({
    window:{},auth:{currentUser:{uid:'uid'}},cur:'Owner',trainerDiscoveryMode:'favorites',trainerGroupState:{id:''},
    document:{getElementById:()=>host,querySelectorAll:()=>[]},ensureTrainerHistoryStore:()=>({read:()=>state}),
    pokemonCatalogDomain:{catalogKey:String},
    normalizeTradeQualifier:String,groupText:String,i18nCore:{formatNumber:String},escAttr:String,escHtml:String,
    uiIconMarkup:()=>'',accountSyncProjectionReady:()=>true,renderTrainerGroupResults:()=>{},Date:{now:()=>now},
    trainerPreferencesDomain:{MAX_TAG_LABEL_LENGTH:40}
  });
  for(const file of ['js/domain/publicSharePublication.js','js/domain/tradeListComparison.js']){
    vm.runInContext(fs.readFileSync(file,'utf8'),context);
  }
  context.publicSharePublicationDomain=context.window.PogoDomain.publicSharePublication;
  context.tradeListComparisonDomain=context.window.PogoDomain.tradeListComparison;
  vm.runInContext(['samePublishedDeclarations','matchesCheckedListSnapshot','renderTrainerGroups'].map(appFunction).join('\n'),context);
  const current=vm.runInContext(`({
    declarations:publicSharePublicationDomain.publicDeclarations([{intent:'lf',category:'wishlist',name:'Pikachu',p:'H'}]),
    updatedAt:1
  })`,context);
  const record={status:'published',targetUid:favorite.targetUid,fetchedAt:now,listSnapshot:current};
  context.ensureFavoriteShareSessionCache=()=>({peek:()=>record});
  context.saved=JSON.stringify(current);
  state.snapshots.alice={targetUid:favorite.targetUid,snapshot:vm.runInContext('JSON.parse(saved)',context)};
  let projections=0;
  context.groupSnapshotEntries=(_,snapshot)=>{
    projections++;
    return snapshot.declarations.map(entry=>({...entry,type:entry.category}));
  };
  const original=context.tradeListComparisonDomain;
  let grouped;
  context.tradeListComparisonDomain={...original,groupWants(members,options){grouped=members.length;return original.groupWants(members,options);}};
  const render=(expectedCalls,updated,expectedGrouped=1)=>{
    projections=0;
    context.renderTrainerGroups(state);
    assert.equal(projections,expectedCalls);
    assert.equal(grouped,expectedGrouped);
    assert.equal(host.innerHTML.includes('class="group-update"'),updated);
  };
  render(2,false,0);
  current.declarations[0].p='L';
  render(2,true);
  record.fetchedAt=now-300000;
  render(2,true);
  record.fetchedAt=now-300001;
  render(0,false);
  record.fetchedAt=now;
  current.declarations[0].p='H';
  record.targetUid='different-id';
  render(0,false);
  record.targetUid=favorite.targetUid;
  // The projection owns its values. A second read of this accessor would
  // return the checked name and hide the update.
  let reads=0;
  Object.defineProperty(current.declarations[0],'name',{enumerable:true,get:()=>++reads===1?'Eevee':'Pikachu'});
  render(2,true);
  assert.equal(reads,1);
  Object.defineProperty(current.declarations[0],'name',{enumerable:true,get:()=> 'Eevee'});
  render(2,true);
});

test('pending group review uses current bindings without projecting saved lists',()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  const favorites=['Alice','Bob','Cora','Drew','Eve'].map(displayName=>({
    key:displayName.toLowerCase(),displayName,targetUid:displayName,tagIds:displayName==='Eve'?[]:['team']
  }));
  const snapshots={alice:{targetUid:'Alice',snapshot:{lists:{wishlist:{Pikachu:'H'}}}}};
  const records=[
    {key:'alice',targetUid:'old',status:'published'},
    {key:'bob',targetUid:'Bob',status:'loading'},
    {key:'cora',targetUid:'Cora',status:'loading',displayName:'New name'},
    {key:'drew',targetUid:'Drew',status:'transport_error'}
  ];
  const host={innerHTML:'',querySelector:()=>({open:true})},status={};
  let projections=0;
  const context=vm.createContext({
    trainerGroupState:{id:'team',busy:true,records},trainerDiscoveryMode:'favorites',
    ensureTrainerHistoryStore:()=>({read:()=>({favorites,snapshots})}),
    document:{getElementById:id=>id==='trainer-group-results'?host:status},
    tradeListComparisonDomain:window.PogoDomain.tradeListComparison,
    pokemonCatalogDomain:{},normalizeTradeQualifier:String,
    groupSnapshotEntries:()=>{projections++;return[];},
    groupText:String,i18nCore:{t:String},escHtml:String,escAttr:String
  });
  const names=['trainerGroupMembers','trainerGroupRecord','trainerGroupModel','renderTrainerGroupResults'];
  vm.runInContext(names.map(appFunction).join('\n'),context);
  context.renderTrainerGroupResults();
  assert.equal(status.textContent,'prep.loading');
  assert.match(host.innerHTML,/<details class="group-review" open>/);
  assert.deepEqual([...host.innerHTML.matchAll(/data-pending-member="([^"]+)">([^<]+)/g)].map(match=>match.slice(1)),[
    ['alice','Alice'],['bob','Bob'],['cora','New name']
  ]);
  assert.equal(projections,0);
  context.trainerGroupState.busy=false;
  assert.equal(context.trainerGroupModel().members[0].status,'unavailable');
  assert.equal(projections,1);
});
const entry=(extra={})=>({intent:'lf',name:'Pikachu',type:'wishlist',p:'H',...extra});
const member=(key,extra={})=>({key,displayName:key,status:'published',fetchedAt:now,updatedAt:now,entries:[entry()],...extra});
test('overview updates agree with full comparisons on duplicates, ordering, flags and late edits',()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  const same=vm.runInNewContext('('+appFunction('samePublishedDeclarations')+')');
  const before=Array.from({length:60},(_,i)=>entry({name:'Name '+i,note:'Original'}));
  const compare=(current,previous,updated)=>{
    const rows=[member('A',{entries:current,previous})],options={now,membersOnly:true};
    const full=groupWants(rows,options).members[0].changes;
    const badge=groupWants(rows,{...options,updateBadgeOnly:true}).members[0].changes;
    assert.equal(full.updated,updated);
    assert.equal(badge.updated,full.updated);
    assert.equal(badge.first,full.first);
    if(updated)assert.equal(same(current,previous),false);
  };
  assert.equal(same(before,before.map(row=>({...row}))),true);
  compare(before,null,false);
  compare(before,[],true);
  compare([],before,true);
  compare([...before].reverse(),before,false);
  compare([...before,before[0]],before,false);
  compare(before,[...before,entry({name:'Name 0',note:'Other'})],true);
  compare([...before,entry({intent:'ft'})],before,false);
  compare([entry({name:'PIKACHU'})],[entry()],false);
  for(const change of [{name:'Eevee'},{note:'Changed'},{type:'gmax'},{p:'L'},{mod:'hat'},
    {gender:'f'},{lucky:true},{shiny:true},{xxl:true},{xxs:true},{isBackgroundV2:true,backgroundId:'art'}]){
    const current=before.slice();
    current[59]={...current[59],...change};
    compare(current,before,true);
  }
});
test('group overview skips expired pairs and rechecks freshness across clock changes',()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  const favorite={key:'alice',displayName:'Alice',targetUid:'uid',tagIds:[]};
  const state={favorites:[favorite],tags:{},snapshots:{alice:{targetUid:'uid',snapshot:[entry({p:'L'})]}}};
  const record={targetUid:'uid',status:'published',listSnapshot:[entry()]};
  const host={setAttribute(){},querySelectorAll:()=>[],contains:()=>false,
    closest:()=>({classList:{toggle(){}},dataset:{}})};
  let times,projections;
  const context=vm.createContext({
    auth:{currentUser:{uid:'owner'}},cur:'Owner',accountSyncProjectionReady:()=>false,
    trainerPreferencesDomain:{MAX_TAG_LABEL_LENGTH:80},
    Date:{now:()=>times.shift()},trainerGroupState:{id:''},trainerDiscoveryMode:'favorites',
    ensureTrainerHistoryStore:()=>({read:()=>state}),ensureFavoriteShareSessionCache:()=>({peek:()=>record}),
    document:{getElementById:()=>host,querySelectorAll:()=>[]},renderTrainerGroupResults(){},
    groupSnapshotEntries:(name,rows)=>{projections++;return rows;},
    tradeListComparisonDomain:window.PogoDomain.tradeListComparison,
    pokemonCatalogDomain:{catalogKey:String},normalizeTradeQualifier:String,
    groupText:String,i18nCore:{t:String,formatNumber:String},escHtml:String,escAttr:String,uiIconMarkup:String
  });
  vm.runInContext(appFunction('matchesCheckedListSnapshot'),context);
  vm.runInContext(appFunction('renderTrainerGroups'),context);
  for(const [fetchedAt,start,end,expected,updated] of [
    [now-300001,now,now,0,false],
    [now-300000,now,now,2,true],
    [now-300000,now,now+1,2,false],
    [now+1,now,now+1,2,true],
    [now-300001,now,now-1,2,true]
  ]){
    record.fetchedAt=fetchedAt;times=[start,end];projections=0;
    context.renderTrainerGroups();
    assert.equal(projections,expected);
    assert.equal(host.innerHTML.includes('group-update'),updated);
  }
  // A damaged saved list cannot contribute an update after its share expires.
  state.snapshots.alice.snapshot=[null];
  times=[now,now];record.fetchedAt=now-300001;projections=0;
  context.renderTrainerGroups();
  assert.equal(projections,0);
  assert.doesNotMatch(host.innerHTML,/group-update/);
  times=[now,now];record.fetchedAt=now;
  assert.throws(()=>context.renderTrainerGroups(),{name:'TypeError'});
});
test('who wants separates explicit species breadth from exact published variants without fallback',()=>{
  const {whoWants,wantedIntentKey}=window.PogoDomain.tradeListComparison;
  const entries=[entry({no:25}),entry({no:25,shiny:true,gender:'f'}),entry({no:25,type:'gmax'}),entry({no:25,name:'Pikachu (Costume)',mod:'unknown detail'}),entry({no:133,name:'Eevee'}),entry({no:25,intent:'ft'})];
  const broad=whoWants(entries,{selected:{name:'Pikachu',no:25}});assert.equal(broad.entries.length,4);assert.equal(broad.exact,false);
  const key=wantedIntentKey(entries[1]);const exact=whoWants(entries,{selected:{no:25},variantKey:key});assert.equal(exact.entries.length,1);assert.equal(exact.entries[0].gender,'f');
  assert.equal(whoWants(entries.filter(e=>!e.shiny),{selected:{no:25},variantKey:key}).entries.length,0);
  assert.equal(whoWants(entries).entries.length,0);
  assert.equal(whoWants(entries,{selected:{name:'Unknown'}}).entries.length,0);
  const permitted=groupWants([member('private',{status:'not_published',entries}),member('expired',{fetchedAt:now-300001,entries}),member('old',{updatedAt:now-31*86400000,entries})],{now});
  assert.equal(whoWants(permitted.entries,{selected:{no:25}}).entries.every(e=>e.members.length===1&&e.members[0].key==='old'),true);
});
test('only projected trainer views skip changes for excluded members',()=>{
  const expired=member('expired',{fetchedAt:now-300001,previous:[entry({p:'L'})]});
  const current=member('current',{previous:[entry({p:'L'})]});
  const expected=groupWants([expired,current],{now,scope:'newTop'});
  const seen=[];
  const result=groupWants([expired,current],{now,scope:'newTop',skipUnavailableChanges:true,
    nameKey:name=>{seen.push(name);return name.toLowerCase();}});
  assert.deepEqual(result,expected);
  assert.equal(result.members[0].changes,null);
  assert.equal(result.members[1].changes.updated,true);
  assert.equal(seen.length,3);
  const failure=new Error('invalid comparison');
  assert.throws(()=>groupWants([expired],{now,nameKey:()=>{throw failure;}}),error=>error===failure);
  assert.throws(()=>groupWants([{...expired,entries:[null]}],{now}),{name:'TypeError'});
});
test('group overview can keep member changes without building aggregate wants',()=>{
  const members=[
    member('Alice',{previous:[entry({p:'L'})]}),
    member('Bob',{previous:[entry()]}),
    member('Cora',{fetchedAt:now-300001,previous:[]})
  ];
  const full=groupWants(members,{now});
  const summary=groupWants(members,{now,membersOnly:true});
  assert.deepEqual(summary.members,full.members);
  assert.equal(summary.members[0].changes.updated,true);
  assert.equal(summary.members[1].changes.updated,false);
  assert.equal(summary.members[2].status,'stale');
  assert.equal(summary.entries.length,0);
  assert.equal(full.entries.length,1);
  assert.equal(full.entries[0].members.length,2);
});
test('aggregate preserves exact variants and trainer attribution, excludes FT and inactive BG',()=>{
  const result=groupWants([member('A',{entries:[entry(),entry({shiny:true}),entry({intent:'ft',name:'Mewtwo'})]}),member('B',{entries:[entry({p:'M',backgroundId:'old-test-bg'})]})],{now});
  assert.equal(result.entries.length,2);assert.equal(result.entries[0].members.length,2);assert.equal(result.entries[0].backgroundId,'');
  const top=groupWants([member('A'),member('B',{entries:[entry({p:'M'})]})],{now,scope:'top'});
  assert.equal(top.entries[0].members.length,1);assert.equal(top.entries[0].members[0].key,'A');
});
test('group rename checks fresh tags after authority and skips stale sessions',async()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  vm.runInNewContext(fs.readFileSync('js/domain/trainerPreferences.js','utf8'),{window});
  const calls=[],group={id:'tag_a',generation:1};
  let tags={},beforeAuthority=()=>{};
  const store={
    readOrganization(){calls.push('organization');return{tags};},
    read(){calls.push('full');return{tags};}
  };
  const context=vm.createContext({
    auth:{currentUser:{uid:'uid-a'}},cur:'Alice',_sessionTransientGeneration:1,_settingsDraftGeneration:1,
    trainerGroupState:group,trainerPreferencesDomain:window.PogoDomain.trainerPreferences,
    ensureTrainerHistoryStore:()=>store,
    accountSyncMutationAuthority:async()=>{
      beforeAuthority();
      return{mode:'canonical',controller:{patchEntity:async({entityId,patch})=>{
        calls.push([entityId,patch.label]);return{ok:true};
      }}};
    },
    accountSyncAuthorityCurrent:()=>true,
    renderTrainerQuickLists:()=>calls.push('render')
  });
  vm.runInContext(['captureSettingsMutationSession','saveTrainerGroup'].map(appFunction).join('\n'),context);
  const rename=()=>context.saveTrainerGroup('rename','Changed');
  beforeAuthority=()=>{tags={tag_a:{normalizedLabel:'old'}};};
  assert.equal(await rename(),true);
  assert.deepEqual(calls.splice(0),['organization',['tag_a','Changed'],'render']);
  beforeAuthority=()=>{tags.tag_b={normalizedLabel:'changed'};};
  assert.equal(await rename(),false);
  assert.deepEqual(calls.splice(0),['organization']);
  delete store.readOrganization;
  beforeAuthority=()=>{tags={};};
  assert.equal(await rename(),false);
  assert.deepEqual(calls.splice(0),['full']);
  beforeAuthority=()=>{group.generation++;};
  assert.equal(await rename(),false);
  beforeAuthority=()=>{context._sessionTransientGeneration++;};
  assert.equal(await rename(),false);
  assert.deepEqual(calls,[]);
});

test('single trainer Quick Copy projects only the selected plan and rejects stale bindings',()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  const now=Date.now();
  const favorites=['alice','bob'].map(key=>({key,displayName:key,targetUid:key,tagIds:['team']}));
  const records=favorites.map(item=>member(item.key,{...item,fetchedAt:now,listSnapshot:{name:'Pikachu'}}));
  const snapshots=Object.fromEntries(records.map(row=>[row.key,{targetUid:row.targetUid,snapshot:{name:'Eevee'}}]));
  const projections=[];
  const context=vm.createContext({
    Date:{now:()=>now},
    trainerGroupState:{id:'team',scope:'new',records},
    ensureTrainerHistoryStore:()=>({read:()=>({favorites,snapshots})}),
    tradeListComparisonDomain:window.PogoDomain.tradeListComparison,
    pokemonCatalogDomain:{},normalizeTradeQualifier:String,
    groupSnapshotEntries:(name,snapshot)=>{projections.push(name);return[entry({name:snapshot.name})];}
  });
  const names=['trainerGroupMembers','trainerGroupRecord','trainerGroupInputs','trainerGroupModel','trainerGroupModelFromInputs','trainerGroupCopyMembers'];
  vm.runInContext(names.map(appFunction).join('\n'),context);
  const model=context.trainerGroupModel();
  projections.length=0;
  const app=fs.readFileSync('js/app/application.js','utf8');
  const slice=(start,end)=>app.slice(app.indexOf(start),app.indexOf(end,app.indexOf(start)));
  const guard=slice('const latest=trainerGroupCopyMembers().find','try{');
  const live={...records[0]};
  Object.assign(context,{
    m:model.members[0],filter:'*',index:0,part:'Pikachu',t:String,feedback:()=>{},
    ensureFavoriteShareSessionCache:()=>({peek:()=>live}),
    searchStringDomain:{contextualSearchPlan:rows=>({parts:rows.map(row=>row.name)})},
    pokemonGoSearchLocale:()=>'en'
  });
  vm.runInContext(slice('function planFor(member,scope)','function quickGroup(host,model)')+
    'function canCopy(){'+guard+'return true;}',context);
  assert.equal(context.canCopy(),true);
  assert.deepEqual(projections,['alice']);
  live.status='transport_error';
  assert.equal(context.canCopy(),undefined);
  live.status='published';
  records[0].fetchedAt=now-300001;
  assert.equal(context.canCopy(),undefined);
  records[0].fetchedAt=now;
  records[0].listSnapshot={name:'Eevee'};
  assert.equal(context.canCopy(),undefined);
  records[0].listSnapshot=live.listSnapshot;
  context.part='obsolete';
  assert.equal(context.canCopy(),undefined);
  context.part='Pikachu';
  context.Date.now=()=>now+300001;
  assert.equal(context.canCopy(),undefined);
  context.Date.now=()=>now;
  favorites[0].targetUid='replacement';
  assert.equal(context.canCopy(),undefined);
  assert.deepEqual(projections,['alice','alice','alice']);
  favorites[0].targetUid='alice';
  context.groupSnapshotEntries=(name,snapshot)=>{
    if(name==='bob'&&!snapshot.name)throw Error('Invalid saved projection');
    return[entry({name:snapshot.name})];
  };
  for(const snapshot of [
    {declarations:[null]},
    {declarations:[entry({mod:{toString:null}})]},
    {declarations:[entry({category:{toString:null}})]},
    {lists:{wishlist:{Pikachu:{toString:null}}}}
  ]){
    snapshots.bob.snapshot=snapshot;
    assert.throws(()=>context.canCopy(),/Invalid saved projection/);
  }
  snapshots.bob.snapshot={name:'Eevee'};
  records[1].entries=[null];
  assert.throws(()=>context.canCopy(),/intent/);
  records[1].entries=[entry({mod:{toString:null}})];
  assert.throws(()=>context.canCopy(),/primitive value/);
});
test('access expiration excludes results but publication age does not revoke public wants',()=>{
  const result=groupWants([member('private',{status:'not_published'}),member('expired',{fetchedAt:now-300001}),member('old',{updatedAt:now-31*86400000}),member('unknown',{updatedAt:null}),member('future',{updatedAt:now+1})],{now});
  assert.equal(result.members.length,5);assert.equal(result.entries.length,1);
  assert.equal(result.entries[0].members.length,3);
  assert.equal(result.members.filter(member=>member.status==='available'&&member.aged).length,3);
});
test('new scopes distinguish first check, additions, promotions, removals and exact variants',()=>{
  const {wantsChanges}=window.PogoDomain.tradeListComparison;
  const currentFirst=[entry()];
  let lookups=0;
  const options={nameKey:name=>{lookups++;return name;}};
  const first=wantsChanges(currentFirst,null,options);
  assert.deepEqual(JSON.parse(JSON.stringify(first)),{first:true,added:[],newTop:[],changed:[],removed:0,updated:false});
  assert.equal(lookups,0);
  const emptyBaseline=wantsChanges(currentFirst,[],options);
  assert.equal(emptyBaseline.first,false);
  assert.equal(emptyBaseline.added[0],currentFirst[0]);
  assert.equal(emptyBaseline.newTop[0],currentFirst[0]);
  assert.equal(emptyBaseline.updated,true);
  const members=[member('first'),member('empty',{previous:[]})];
  for(const scope of ['new','newTop']){
    const {entries}=groupWants(members,{now,scope});
    assert.equal(entries[0].members.length,1);
    assert.equal(entries[0].members[0].key,'empty');
  }
  assert.equal(groupWants(members,{now}).entries[0].members.length,2);
  const before=[entry({p:'L'}),entry({name:'Snom'})];
  const current=[entry(),entry({shiny:true})];
  const result=wantsChanges(current,before);
  assert.equal(result.added.length,1);assert.equal(result.newTop.length,2);assert.equal(result.removed,1);
  assert.equal(groupWants([member('A',{entries:current,previous:before})],{now,scope:'new'}).entries.length,2);
  assert.equal(wantsChanges(current,current).updated,false);
});
test('partial removal compares semantic signatures without counting exact aliases twice',()=>{
  const {wantsChanges}=window.PogoDomain.tradeListComparison;
  const saturday=entry({note:'Saturday'}),sunday=entry({note:'Sunday'}),saturdayAlias=entry({name:'PIKACHU',note:'Saturday'});
  const result=wantsChanges([saturday],[saturday,saturdayAlias,sunday,sunday]);
  assert.equal(result.updated,true);assert.equal(result.removed,1);
  assert.equal(result.changed.length,0);assert.equal(result.added.length,0);assert.equal(result.newTop.length,0);
  const exact=wantsChanges([saturday,saturdayAlias],[saturday]);
  assert.equal(exact.updated,false);assert.equal(exact.removed,0);assert.equal(exact.changed.length,0);
});
test('existing history retains Favorite baselines beyond recents, fences target identity and does not advance on open',()=>{
  for(const file of ['js/domain/productLimits.js','js/data/trainerHistoryStore.js'])vm.runInNewContext(fs.readFileSync(file,'utf8'),{window});
  const values=new Map(),storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
  const store=window.PogoData.trainerHistoryStore.createTrainerHistoryStore({storage,identity:{uid:'owner',username:'Owner'},now:()=>now});
  store.saveFavoriteOrganization('A',{targetUid:'target'});
  const snapshot={lists:{wishlist:{Pikachu:'H'}},updatedAt:now};
  assert.equal(store.rememberChecked('A',snapshot,{seenAt:now,targetUid:'wrong'}).ok,false);
  assert.equal(store.rememberChecked('A',snapshot,{seenAt:now,targetUid:'target'}).ok,true);
  for(let n=0;n<8;n++)store.rememberOpened('Other'+n,snapshot,now+n);
  store.rememberOpened('A',{lists:{wishlist:{Snom:'L'}}},now+10);
  assert.equal(store.snapshotFor('A').snapshot.lists.wishlist.Pikachu,'H');
  assert.equal(store.rememberChecked('A',snapshot,{seenAt:now-1,targetUid:'target'}).ok,false);
  const other=window.PogoData.trainerHistoryStore.createTrainerHistoryStore({storage,identity:{uid:'other',username:'Other'}});
  assert.equal(other.snapshotFor('A'),null);
});
test('group checks save eligible snapshots once and report rejected or unsaved checks',()=>{
  for(const file of ['js/domain/productLimits.js','js/data/trainerHistoryStore.js'])vm.runInNewContext(fs.readFileSync(file,'utf8'),{window});
  const values=new Map();
  let writes=0,fail=false;
  const storage={getItem:key=>values.get(key),setItem:(key,value)=>{
    writes++;
    if(fail)throw new Error('quota');
    values.set(key,value);
  }};
  const store=window.PogoData.trainerHistoryStore.createTrainerHistoryStore({storage,identity:{uid:'batch',username:'Owner'}});
  for(const username of ['A','B','C','D'])store.saveFavoriteOrganization(username,{targetUid:username});
  const check=username=>({username,targetUid:username,seenAt:now,snapshot:{lists:{wishlist:{Pikachu:'H'}}}});
  assert.equal(store.rememberCheckedBatch([check('A'),check('B')]).ok,true);
  writes=0;
  assert.equal(store.rememberCheckedBatch([
    {...check('A'),seenAt:now-1},{...check('B'),targetUid:'wrong'},
    {...check('C'),snapshot:{}},check('D'),check('Missing')
  ]).ok,false);
  assert.equal(writes,1);
  const saved=store.read().snapshots;
  assert.equal(saved.a.seenAt,now);
  assert.equal(saved.b.targetUid,'B');
  assert.equal(saved.c,undefined);
  assert.equal(saved.d.seenAt,now);
  const before=values.get(store.key);
  fail=true;
  assert.equal(store.rememberCheckedBatch([check('C'),{...check('D'),seenAt:now+1}]).ok,false);
  assert.equal(values.get(store.key),before);
});
test('Mark Checked validates saved projections before writing and refreshes the full comparison',()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  const favorites=['Alice','Bob'].map(displayName=>({
    key:displayName.toLowerCase(),displayName,targetUid:displayName,tagIds:[]
  }));
  const records=favorites.map(favorite=>member(favorite.key,{
    ...favorite,listSnapshot:{lists:{wishlist:{Pikachu:'H'}}}
  }));
  const snapshots=Object.fromEntries(favorites.map(({key,targetUid})=>[key,{
    targetUid,snapshot:{lists:{wishlist:{Pikachu:'L'}}}
  }]));
  const host={},views=new Map(),calls=[];
  let clock=now,refreshed;
  const store={
    read:()=>({favorites,snapshots}),
    rememberCheckedBatch(checks){
      calls.push('write');
      for(const {username,targetUid,snapshot} of checks)snapshots[username.toLowerCase()]={targetUid,snapshot};
      return {ok:true};
    }
  };
  const context=vm.createContext({
    cur:'Owner',auth:{currentUser:{uid:'owner'}},trainerDiscoveryMode:'compare',trainerGroupViews:views,
    trainerGroupState:{id:'favorites',generation:1,busy:false,scope:'all',records},
    document:{getElementById:()=>host},ensureTrainerHistoryStore:()=>store,
    groupSnapshotEntries(name,snapshot){
      calls.push(name);
      return snapshot.declarations||[entry({p:snapshot.lists.wishlist.Pikachu})];
    },
    tradeListComparisonDomain:{groupWants(members,options){
      calls.push(members[0].entries.length?'full':'review');
      return groupWants(members,{...options,now:clock});
    }},
    pokemonCatalogDomain:{catalogKey:String},normalizeTradeQualifier:String,
    renderTrainerGroupResults:()=>calls.push('render'),announceFeedback(){},groupText:String
  });
  const names=['trainerGroupMembers','trainerGroupRecord','trainerGroupModel','trainerGroupReviewSignature','markTrainerWantsChecked'];
  vm.runInContext(names.map(appFunction).join('\n'),context);
  views.set(host,{review:context.trainerGroupReviewSignature(context.trainerGroupModel()),refresh:model=>{refreshed=model;}});

  for(const bad of [null,Array(1),[null],[entry({mod:{toString:null}})]]){
    calls.length=0;
    records[1].entries=bad;
    assert.throws(()=>context.markTrainerWantsChecked('Alice'),{name:'TypeError'});
    assert.ok(!calls.includes('write'));
  }
  records[1].entries=[entry()];
  snapshots.bob.snapshot={declarations:[null]};
  calls.length=0;
  assert.throws(()=>context.markTrainerWantsChecked('Alice'),{name:'TypeError'});
  assert.ok(!calls.includes('write'));
  snapshots.bob.snapshot={lists:{wishlist:{Pikachu:'L'}}};
  clock=now+300001;
  calls.length=0;
  context.markTrainerWantsChecked('Alice');
  assert.deepEqual(calls,['Alice','Bob','review','render']);

  clock=now+300000;
  calls.length=0;
  context.markTrainerWantsChecked('Alice');
  assert.deepEqual(calls,['Alice','Bob','review','write','Alice','Bob','full']);
  assert.equal(refreshed.entries[0].members.length,2);
  assert.equal(refreshed.members[0].changes.updated,false);
  assert.equal(refreshed.members[1].changes.updated,true);
});
test('Favorite history stays bounded and quota failures cannot acknowledge unseen data',()=>{
  const values=new Map();let fail=false;
  const storage={getItem:key=>values.get(key),setItem:(key,value)=>{if(fail)throw new Error('quota');values.set(key,value);}};
  const store=window.PogoData.trainerHistoryStore.createTrainerHistoryStore({storage,identity:{uid:'bounded',username:'Owner'},now:()=>now});
  const snapshot={lists:{wishlist:{Pikachu:'H'}},padding:'x'.repeat(500000)};
  for(let n=0;n<5;n++){store.saveFavoriteOrganization('T'+n);assert.equal(store.rememberChecked('T'+n,snapshot,{seenAt:now+n}).ok,true);}
  assert.equal(Object.keys(store.read().snapshots).length,4);assert.equal(store.snapshotFor('T0'),null);
  const checks=Array.from({length:5},(_,n)=>({username:'T'+n,snapshot,seenAt:now+10+n}));
  assert.equal(store.rememberCheckedBatch(checks).ok,false);
  assert.equal(Object.keys(store.read().snapshots).length,4);assert.equal(store.snapshotFor('T0'),null);
  const before=JSON.stringify(store.snapshotFor('T4'));fail=true;
  assert.equal(store.rememberChecked('T4',{lists:{}},{seenAt:now+20}).ok,false);
  assert.equal(JSON.stringify(store.snapshotFor('T4')),before);
});
test('snapshot byte limit survives a partial UTF-8 count and encoder failure',()=>{
  const historySource=fs.readFileSync('js/data/trainerHistoryStore.js','utf8');
  const limits=fs.readFileSync('js/domain/productLimits.js','utf8');
  const cap=512*1024;
  const note='a'.repeat(4086)+'😀'+'あ'.repeat(150000);
  const padding=cap-Buffer.byteLength(JSON.stringify({note}));
  const snapshot={note:note+'x'.repeat(padding)};
  assert.equal(Buffer.byteLength(JSON.stringify(snapshot)),cap);
  for(const failure of ['none','throw','stall']){
    let calls=0;
    class Encoder extends TextEncoder{
      encodeInto(value,buffer){
        calls++;
        if(calls===2&&failure==='throw')throw new Error('encoder failed');
        if(calls===2&&failure==='stall')return{read:0,written:0};
        return super.encodeInto(value,buffer);
      }
    }
    const window={},storage=new Map();
    vm.runInNewContext(limits+'\n'+historySource,{window,TextEncoder:Encoder});
    const store=window.PogoData.trainerHistoryStore.createTrainerHistoryStore({
      identity:{uid:'owner',username:'Owner'},
      storage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)}
    });
    store.saveFavoriteOrganization('A');
    assert.equal(store.rememberChecked('A',snapshot,{seenAt:now}).ok,true);
    assert.ok(calls>=2);
    calls=0;
    assert.equal(store.rememberChecked('A',{note:snapshot.note+'x'},{seenAt:now+1}).ok,false);
    assert.equal(store.snapshotFor('A').seenAt,now);
  }
});
test('group copy validates the live aggregate after projection and skips only unused change comparisons',async()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  const source=fs.readFileSync('js/app/application.js','utf8');
  const start=source.indexOf("document.getElementById('trainer-groups')?.addEventListener('click',event=>{");
  const end=source.indexOf('let favoriteSavedPromptTimer=',start);
  assert.ok(start>=0&&end>start);
  const host={},writes=[],listeners={},redraws=[];
  let time=now,advance=0,lookups=0,projections=0;
  const state={id:'favorites',scope:'all',records:[]};
  const history={
    favorites:[{key:'alice',targetUid:'alice',displayName:'Alice'}],
    snapshots:{alice:{targetUid:'alice',snapshot:{declarations:[entry({category:'wishlist',p:'M'})]}}}
  };
  const document={addEventListener:(type,fn)=>{listeners[type]=fn;},getElementById:id=>id==='trainer-groups'
    ?{addEventListener(type,fn,capture){assert.equal(capture,true);listeners.capture=fn;}}:host};
  const window={document,navigator:{clipboard:{writeText:async value=>writes.push(value)}}};
  const context=vm.createContext({window,document,Date:{now:()=>time},setTimeout:()=>0});
  for(const file of ['domain/priorityValues','domain/pokemonKeys','domain/publicPokemonDex','domain/pokemonGoSearchSyntax',
    'domain/searchStrings','domain/tradeListComparison','utils/textSafety','i18n/locales/en','i18n/core','ui/stringHtml']){
    vm.runInContext(fs.readFileSync('js/'+file+'.js','utf8'),context);
  }
  const domain=window.PogoDomain,priority=domain.priorityValues;
  Object.assign(context,{
    trainerGroupState:state,trainerGroupViews:new Map(),ensureTrainerHistoryStore:()=>({read:()=>history}),
    tradeListComparisonDomain:domain.tradeListComparison,priorityValueDomain:priority,searchStringDomain:domain.searchStrings,
    i18nCore:window.PogoI18n.core,cur:'Owner',PUBLIC_SHARE_TYPES:['wishlist','dynamax','gmax','costumes'],
    pokemonGoSearchLocale:()=>'en',pokemonDisplayName:item=>item.name,
    accountSyncCatalogEntryForName:(_,name)=>{projections++;time+=advance;return{name,no:25};},
    pokemonCatalogDomain:{catalogKey(name){lookups++;return domain.pokemonCatalog.catalogKey(name);}},
    normalizeTradeQualifier:priority.normalizeTradeQualifier,renderTrainerGroupResults:()=>redraws.push('redraw'),
    toast:()=>redraws.push('toast'),groupText:String
  });
  const names=['trainerGroupMembers','trainerGroupRecord','trainerGroupModel','groupSnapshotEntries','productDeclarations','contextualIntentSearchHtml'];
  if(source.includes('function trainerGroupInputs()'))names.push('trainerGroupInputs','trainerGroupModelFromInputs');
  vm.runInContext(names.map(appFunction).join('\n')+'\n'+source.slice(start,end),context);
  const record=member('alice',{targetUid:'alice',entries:[entry({no:25})]});
  state.records=[record];
  const paint=scope=>{
    state.scope=scope;
    const model=context.trainerGroupModel();
    context.trainerGroupViews.set(host,{entries:JSON.stringify(model.entries)});
    const markup=context.contextualIntentSearchHtml(model.entries,'Favorites');
    const value=markup.match(/data-contextual-copy="([^"]+)"/)[1].replaceAll('&amp;','&');
    const panel={querySelector:()=>({isConnected:true,classList:{add(){},remove(){}}}),append(){},querySelectorAll:()=>[]};
    return {dataset:{contextualCopy:value},classList:{add(){},remove(){}},closest:selector=>selector==='[data-contextual-copy]'?button:panel};
  };
  let button;
  const click=async()=>{
    const event={target:button,preventDefault(){this.defaultPrevented=true;},stopImmediatePropagation(){this.stopped=true;}};
    listeners.capture(event);
    if(!event.stopped)await listeners.click(event);
    return !!event.defaultPrevented;
  };
  for(const scope of ['all','top','new','newTop']){
    button=paint(scope);
    lookups=projections=0;
    assert.equal(await click(),false);
    assert.equal(writes.at(-1),button.dataset.contextualCopy);
    assert.equal(projections,1);
    assert.equal(lookups,scope==='all'||scope==='top'?1:3);
    assert.equal(state.scope,scope);
  }
  assert.equal(writes.length,4);
  button=paint('top');
  record.entries[0].note='Changed';
  assert.equal(await click(),true);
  record.entries[0].note='';
  time=now+299999;advance=2;
  assert.equal(await click(),true);
  assert.deepEqual(redraws,['redraw','toast','redraw','toast']);
  time=now;advance=0;
  history.snapshots.alice.snapshot.declarations[0].mod={toString:null};
  await assert.rejects(click(),/Cannot convert object to primitive value/);
  history.snapshots.alice.snapshot.declarations[0].mod='';
  record.entries.push(entry({p:'M',mod:{toString:null}}));
  await assert.rejects(click(),/Cannot convert object to primitive value/);
  assert.equal(writes.length,4);

  // An older domain without the copy scope helper still performs full validation.
  record.entries.pop();
  context.tradeListComparisonDomain={groupWants:domain.tradeListComparison.groupWants};
  button=paint('top');
  lookups=projections=0;
  assert.equal(await click(),false);
  assert.equal(lookups,3);
  assert.equal(projections,1);
  assert.equal(writes.at(-1),button.dataset.contextualCopy);
  assert.equal(state.scope,'top');
});

test('empty scopes and source data remain unchanged',()=>{
  const data=[member('A',{entries:[entry({p:'L'})]})],before=JSON.stringify(data);
  assert.equal(groupWants(data,{now,scope:'top'}).entries.length,0);assert.equal(JSON.stringify(data),before);
});

test('active published backgrounds remain separate in groups and exact lookup',()=>{
  const a=entry({isBackgroundV2:true,no:25,backgroundId:'chicago'});
  const b={...a,backgroundId:'tokyo'};
  const result=groupWants([member('A',{entries:[a]}),member('B',{entries:[b]})],{now});
  const {whoWants,wantedIntentKey,wantsChanges}=window.PogoDomain.tradeListComparison;
  assert.equal(result.entries.length,2);
  const exact=whoWants(result.entries,{selected:{no:25},variantKey:wantedIntentKey(a)});
  assert.equal(exact.entries.length,1);
  assert.equal(exact.entries[0].members[0].key,'A');
  assert.equal(wantsChanges([a],[b]).added.length,1);
});

test('expiry with no live records shows unavailable trainers even with damaged saved wants',()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  for(const file of ['js/domain/productLimits.js','js/data/trainerHistoryStore.js'])vm.runInNewContext(fs.readFileSync(file,'utf8'),{window});
  let saved,writes=0;
  const store=window.PogoData.trainerHistoryStore.createTrainerHistoryStore({
    identity:{uid:'owner',username:'Owner'},
    storage:{getItem:()=>saved,setItem(key,value){writes++;saved=value}}
  });
  store.saveFavoriteOrganization('Alice',{targetUid:'target'});
  const host={innerHTML:'',querySelector:()=>null,contains:()=>false};
  const context=vm.createContext({
    window:{},cur:'Owner',auth:{currentUser:{uid:'owner'}},
    trainerGroupState:{id:'favorites',busy:false,records:[],generation:1},
    trainerGroupViews:new Map(),document:{getElementById:()=>host},
    ensureTrainerHistoryStore:()=>store,tradeListComparisonDomain:window.PogoDomain.tradeListComparison,
    groupText:String,escHtml:String,escAttr:String,i18nCore:{getLocale:()=>'en'},
    groupWantRow:()=>assert.fail('Expired review must not show wants'),
    trainerGroupModel:()=>assert.fail('Expired review must not project saved wants')
  });
  const functions=['trainerGroupMembers','groupChangeLabel','groupMemberStatus','groupUpdateCount',
    'trainerGroupReviewSignature','renderTrainerGroupResults'];
  vm.runInContext(functions.map(appFunction).join('\n'),context);
  let model;
  context.window.ApriPrep={group:(host,value)=>{model=value}};
  for(const snapshot of [{declarations:[null]},{lists:{wishlist:{Pikachu:{toString:null}}}}]){
    assert.equal(store.rememberChecked('Alice',snapshot,{seenAt:now,targetUid:'target'}).ok,true);
    const original=saved;
    writes=0;
    for(const mode of ['compare','favorites']){
      context.trainerDiscoveryMode=mode;
      context.renderTrainerGroupResults({expired:true});
      assert.match(host.innerHTML,/Alice.*unavailable/);
      assert.doesNotMatch(host.innerHTML,/data-group-checked-trainer|data-group-action="checked"|Pikachu/);
      if(mode==='compare'){
        assert.equal(model.members[0].status,'unavailable');
        assert.equal(model.members[0].listSnapshot,undefined);
        assert.equal(model.entries.length,0);
      }else assert.equal(context.trainerGroupViews.get(host).entries,'[]');
    }
    assert.equal(writes,0);
    assert.equal(saved,original);
  }
  let fullReads=0;
  context.trainerGroupModel=()=>{fullReads++;return{members:[],entries:[]}};
  context.trainerDiscoveryMode='compare';
  context.renderTrainerGroupResults();
  context.trainerGroupState.records=[{key:'alice'}];
  context.renderTrainerGroupResults({expired:true});
  context.trainerGroupState.records=[];
  context.ensureTrainerHistoryStore=()=>({read:store.read});
  context.renderTrainerGroupResults({expired:true});
  assert.equal(fullReads,3);
});
test('completed group review reuses one date formatter per locale and skips invalid dates',()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  let count=0;
  const host={innerHTML:'',querySelector:()=>null};
  const model={members:[
    member('A',{status:'available',aged:true}),
    member('B',{status:'stale',updatedAt:now-86400000}),
    member('C',{status:'unavailable',updatedAt:'invalid'}),
    member('D',{status:'unavailable',updatedAt:null})
  ]};
  const context=vm.createContext({
    window:{},Intl:{DateTimeFormat:function(...args){count++;return new Intl.DateTimeFormat(...args);}},
    document:{getElementById:()=>host},trainerDiscoveryMode:'compare',trainerGroupState:{busy:false},
    trainerGroupViews:new Map(),trainerGroupModel:()=>model,trainerGroupReviewSignature:()=>'',escHtml:String,escAttr:String
  });
  for(const file of ['js/i18n/locales/en.js','js/i18n/locales/ja.js','js/i18n/core.js'])vm.runInContext(fs.readFileSync(file,'utf8'),context);
  const core=context.i18nCore=context.window.PogoI18n.core;
  const functions=['groupText','groupChangeLabel','groupAgeLabel','groupMemberStatus','groupUpdateCount','renderTrainerGroupResults'];
  vm.runInContext(functions.map(appFunction).join('\n'),context);
  for(const locale of ['en','ja']){
    core.setLocale(locale,{persist:false});
    count=0;
    context.renderTrainerGroupResults();
    assert.equal(count,1);
    for(const row of model.members){
      const expected=context.groupMemberStatus(row);
      assert.ok(host.innerHTML.includes('<span>'+expected+'</span>'));
    }
  }
  for(const row of model.members)row.updatedAt='invalid';
  count=0;
  context.renderTrainerGroupResults();
  assert.equal(count,0);
});

test('pending Favorites reads fresh bindings for the shell, pending list and cache',async()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  const host={setAttribute(){},querySelector:()=>null,querySelectorAll:()=>[],contains:()=>false,
    closest:()=>({classList:{toggle(){}},dataset:{}})};
  const pending={querySelector:()=>null};
  const nodes={'trainer-groups':host,'trainer-group-results':pending,'trainer-group-status':{}};
  const owner={uid:'owner',username:'Owner'};
  const reads=[],requested=[];
  let pendingHtml;
  const roster=targetUid=>({favorites:[{key:targetUid,displayName:targetUid,targetUid,tagIds:[]}],tags:{}});
  const store={
    read(){reads.push('full');return {...roster('fallback'),owner,snapshots:{}};},
    readOrganization(){
      reads.push('organization');
      return roster(['shell','pending','cache'][reads.length-1]);
    }
  };
  const context=vm.createContext({
    auth:{currentUser:owner},cur:owner.username,trainerGroupState:{generation:0},trainerDiscoveryMode:'favorites',
    trainerGroupExpiry:null,clearTimeout(){},ensureTrainerHistoryStore:()=>store,
    document:{getElementById:id=>nodes[id],querySelector:()=>null,querySelectorAll:()=>[]},
    groupText:String,i18nCore:{t:String,formatNumber:String},uiIconMarkup:String,escHtml:String,escAttr:String,
    trainerGroupViews:new Map(),trainerGroupModel:()=>({members:[],entries:[]}),trainerGroupReviewSignature:String,groupWantRow:String,
    ensureFavoriteShareSessionCache:()=>({
      syncFavorites(){pendingHtml=pending.innerHTML;},
      readFavorite(item){requested.push(item.targetUid);return {status:'unavailable'};}
    })
  });
  const names=['renderTrainerGroups','trainerGroupMembers','trainerGroupRecord','renderTrainerGroupResults','openTrainerGroup'];
  vm.runInContext(names.map(appFunction).join('\n'),context);
  await context.openTrainerGroup('favorites');
  assert.deepEqual(reads,['organization','organization','organization','full']);
  assert.deepEqual(requested,['cache']);
  assert.match(pendingHtml,/data-pending-member="pending">pending</);

  reads.length=0;
  context.trainerGroupState.busy=true;
  context.renderTrainerGroups({owner,favorites:[],tags:{}});
  assert.doesNotMatch(host.innerHTML,/group-actions/);
  assert.deepEqual(reads,['organization']);
  assert.match(pending.innerHTML,/data-pending-member="shell"/);

  reads.length=0;
  context.renderTrainerGroups({owner:{...owner,uid:'other'},favorites:[],tags:{}});
  assert.match(host.innerHTML,/group-actions/);
  assert.deepEqual(reads,['organization','organization']);
  assert.match(pending.innerHTML,/data-pending-member="pending"/);

  reads.length=0;
  delete store.readOrganization;
  await context.openTrainerGroup('favorites');
  assert.deepEqual(reads,['full','full','full','full']);
  assert.deepEqual(requested,['cache','fallback']);
});
