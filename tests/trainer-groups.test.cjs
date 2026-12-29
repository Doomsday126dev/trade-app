const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const window={};vm.runInNewContext(fs.readFileSync('js/domain/tradeListComparison.js','utf8'),{window});
const {groupWants}=window.PogoDomain.tradeListComparison,now=2000000000000;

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
test('aggregate preserves exact variants and trainer attribution, excludes FT and inactive BG',()=>{
  const result=groupWants([member('A',{entries:[entry(),entry({shiny:true}),entry({intent:'ft',name:'Mewtwo'})]}),member('B',{entries:[entry({p:'M',backgroundId:'old-test-bg'})]})],{now});
  assert.equal(result.entries.length,2);assert.equal(result.entries[0].members.length,2);assert.equal(result.entries[0].backgroundId,'');
  const top=groupWants([member('A'),member('B',{entries:[entry({p:'M'})]})],{now,scope:'top'});
  assert.equal(top.entries[0].members.length,1);assert.equal(top.entries[0].members[0].key,'A');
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
