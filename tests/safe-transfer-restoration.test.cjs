const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.join(__dirname,'..');
function load(){
  const window={};window.window=window;
  const context=vm.createContext({window,URL,Set,Map,Object,Array,String,Number,JSON,Promise,AbortController});
  for(const file of ['js/domain/pokemonGoSearchSyntax.js','js/domain/safeTransferRestoration.js','js/domain/publicSharePublication.js'])vm.runInContext(readFileSync(path.join(root,file),'utf8'),context,{filename:file});
  return window.PogoDomain;
}
const domain=load(),safe=domain.safeTransferRestoration,syntax=domain.pokemonGoSearchSyntax;
const catalog=safe.createCatalog([
  {no:1,name:'Bulbasaur',catalogId:'pokemon:1:standard'},
  {no:4,name:'Charmander',catalogId:'pokemon:4:standard'},
  {no:7,name:'Squirtle',catalogId:'pokemon:7:standard'},
  {no:7,name:'Squirtle (Sunglasses)',catalogId:'pokemon:7:costume:sunglasses',legacyAliases:['Squirtle Sunglasses']},
  {no:10,name:'Caterpie',catalogId:'pokemon:10:standard'},
  {no:25,name:'Pikachu',catalogId:'pokemon:25:standard'},
  {no:122,name:'Mr_ Mime',displayName:'Mr. Mime',catalogId:'pokemon:122:standard',legacyAliases:['Mr_ Mime']},
  {no:131,name:'Lapras',catalogId:'pokemon:131:gmax'},
  {no:133,name:'Eevee',catalogId:'pokemon:133:standard'},
  {no:150,name:'Mewtwo',catalogId:'pokemon:150:standard'},
  {no:19,name:'Rattata',catalogId:'pokemon:19:standard'},
  {no:19,name:'A-Rattata',catalogId:'pokemon:19:alola'}
]);
const selection=Object.freeze([{id:'trainer-a',label:'Trainer A'}]);

function source(trainerId='trainer-a',declarations=[],overrides={}){
  return{
    trainerId,state:'complete',complete:true,freshness:'current',snapshotVersion:'public-share-v2',sourceVersion:`source-${trainerId}-1`,
    pagination:{complete:true,nextCursor:null},declarations,...overrides
  };
}
function snapshot(sources=[source()],overrides={}){
  return{
    contractVersion:1,
    account:{id:'account-a',version:'session-1'},
    scope:{id:'scope-a',version:'scope-1',displayedSelectionVersion:'scope-1',kind:'trainers',selected:selection},
    universe:{version:'catalog-119',policy:'reviewed-transfer-candidates',species:[1,4,7,10,25,122,131,133,150],excludedSpecies:[10]},
    sources,...overrides
  };
}
function evaluate(value){return safe.evaluate(value,{catalog});}
function plan(value,locale='en',characterBudget=1500){return safe.commandPlan(evaluate(value),{syntax,locale,characterBudget});}
function plain(value){return JSON.parse(JSON.stringify(value));}
function fresh(result,operationId='read-1',transport='rtdb-rest'){
  return result?.ok?{...result,evidence:{kind:'server-confirmed-public-share',transport,scope:'whole-projection',completed:true,operationId}}:result;
}

test('five-want audit fixture protects every ordinary, canonical, Max, and costume species',()=>{
  const declarations=[
    {intent:'lf',category:'wishlist',name:'Pikachu',p:'H'},
    {intent:'lf',category:'wishlist',name:'Eevee',catalogId:'pokemon:133:standard',p:'M'},
    {intent:'lf',category:'dynamax',name:'Bulbasaur'},
    {intent:'lf',category:'gmax',name:'Lapras'},
    {intent:'lf',category:'costumes',name:'Squirtle (Sunglasses)'}
  ];
  const result=evaluate(snapshot([source('trainer-a',declarations)]));
  assert.equal(result.ok,true);
  assert.deepEqual(plain(result.protectedSpecies),[1,7,25,131,133]);
  assert.deepEqual(plain(result.candidateSpecies),[4,122,150]);
  assert.equal(result.resolvedDeclarations.length,5);
});

test('modern-only trainer, Mr. Mime display alias, forms, duplicates and independent special wants protect species conservatively',()=>{
  const selected=[{id:'modern',label:'Modern only'},{id:'alias',label:'Alias trainer'}];
  const value=snapshot([
    source('modern',[
      {intent:'lf',category:'special',name:'Rattata',lucky:true},
      {intent:'lf',category:'wishlist',name:'A-Rattata',shiny:true},
      {intent:'lf',category:'wishlist',name:'Pikachu',xxl:true},
      {intent:'lf',category:'wishlist',name:'Pikachu',xxs:true},
      {intent:'lf',category:'wishlist',name:'Pikachu',p:'H'}
    ]),
    source('alias',[{intent:'lf',category:'wishlist',name:'Mr. Mime'}])
  ],{scope:{id:'group-favorites',version:'membership-7',displayedSelectionVersion:'membership-7',kind:'group',selected}});
  const result=evaluate(value);
  assert.equal(result.ok,true);
  assert.deepEqual(plain(result.protectedSpecies),[19,25,122]);
  assert.deepEqual(plain(result.scope.selected),selected);
});

test('securely established species protects an unresolved form while an unresolved species fails closed',()=>{
  const established=evaluate(snapshot([source('trainer-a',[{intent:'lf',category:'costumes',name:'Uncatalogued Costume',speciesId:25,speciesEvidence:'canonical-catalog'}]) ]));
  assert.equal(established.ok,true);assert.deepEqual(plain(established.protectedSpecies),[25]);
  const unresolved=evaluate(snapshot([source('trainer-a',[{intent:'lf',category:'wishlist',name:'Unknownmon'}])]));
  assert.equal(unresolved.ok,false);assert.equal(unresolved.error.code,'unresolved_identity');assert.equal(unresolved.executable,false);
});

test('a complete available empty shared snapshot is qualified and is not treated as missing',()=>{
  const result=evaluate(snapshot([source('trainer-a',[])]));
  assert.equal(result.ok,true);assert.deepEqual(plain(result.protectedSpecies),[]);
  assert.deepEqual(plain(result.candidateSpecies),[1,4,7,25,122,131,133,150]);
  assert.equal(result.completeness[0].state,'complete');
});

test('current complete public-share v2 projections and reviewed catalog exclusions adapt without private reads',()=>{
  const projection={
    version:2,username:'Trainer A',profile:{friendCode:'',bio:'',discord:'',avatarPokemon:'',lastUpdated:0},
    publishedListTypes:['wishlist','dynamax','gmax','costumes'],lists:{wishlist:{},dynamax:{},gmax:{},costumes:{}},updatedAt:119,
    declarations:[
      {intent:'lf',category:'wishlist',name:'Pikachu',p:'H',mod:'',gender:'',backgroundId:'',note:'',lucky:false,shiny:false,xxl:false,xxs:false},
      {intent:'lf',category:'dynamax',name:'Bulbasaur',p:'',mod:'',gender:'',backgroundId:'',note:'',lucky:true,shiny:false,xxl:false,xxs:false}
    ],declarationCount:2
  };
  const adapted=safe.sourceFromRepositoryResult({trainerId:'trainer-a',label:'Trainer A',result:fresh({ok:true,value:projection})},{
    validateProjection:domain.publicSharePublication.publicShareProjectionStatus,
    intentEntries:domain.publicSharePublication.intentEntries
  });
  assert.equal(adapted.state,'complete');assert.equal(adapted.declarations.length,2);assert.match(adapted.sourceVersion,/^public-share:/);
  const universe=safe.createReviewedUniverse({version:'release-119',reviewedEntries:[{no:1},{no:4},{no:25},{no:151}],candidateEntries:[{no:1},{no:4},{no:25}]});
  assert.deepEqual(plain(universe),{version:'release-119',species:[1,4,25,151],excludedSpecies:[151],policy:'existing-tradeable-wishlist-catalog-exclusions'});
});

test('repository evidence, not caller defaults, establishes current complete source state',()=>{
  const dependencies={validateProjection:domain.publicSharePublication.publicShareProjectionStatus,intentEntries:domain.publicSharePublication.intentEntries};
  const projection={version:2,username:'Trainer A',profile:{},publishedListTypes:['wishlist','dynamax','gmax','costumes'],lists:{wishlist:{},dynamax:{},gmax:{},costumes:{}},updatedAt:1,declarations:[],declarationCount:0};
  const unproven=safe.sourceFromRepositoryResult({trainerId:'trainer-a',label:'Trainer A',result:{ok:true,value:projection}},dependencies);
  assert.equal(unproven.state,'stale');assert.equal(unproven.complete,false);assert.equal(unproven.freshness,'unverified');
  const cases=[
    [{ok:true,value:null},'missing'],
    [{ok:false,error:{code:'permission-denied'}},'inaccessible'],
    [{ok:false,error:{code:'deadline-exceeded'}},'timeout'],
    [{ok:false,error:{code:'cache-obsolete'}},'stale'],
    [{ok:true,value:{version:2,username:'Trainer A',profile:{},publishedListTypes:['wishlist','dynamax','gmax','costumes'],lists:{wishlist:{},dynamax:{},gmax:{},costumes:{}},declarations:[],declarationCount:1}},'partial'],
    [{ok:true,value:{version:99,username:'Trainer A'}},'malformed']
  ];
  for(const [result,state] of cases)assert.equal(safe.sourceFromRepositoryResult({trainerId:'trainer-a',label:'Trainer A',result:fresh(result,'read-2')},dependencies).state,state);
});

test('v2 compatibility lists cannot hide wants omitted from declarations',()=>{
  const dependencies={validateProjection:domain.publicSharePublication.publicShareProjectionStatus,intentEntries:domain.publicSharePublication.intentEntries};
  const projection={
    version:2,username:'Trainer A',profile:{},publishedListTypes:['wishlist','dynamax','gmax','costumes'],
    lists:{wishlist:{Pikachu:{p:'H'}},dynamax:{},gmax:{},costumes:{}},declarations:[],declarationCount:0,updatedAt:2
  };
  const result=safe.sourceFromRepositoryResult({trainerId:'trainer-a',label:'Trainer A',result:fresh({ok:true,value:projection},'read-hidden')},dependencies);
  assert.equal(result.state,'partial');assert.equal(result.complete,false);assert.deepEqual(plain(result.declarations),[]);
});

test('missing, inaccessible, stale, partial, error and timeout inputs are non-executable',()=>{
  for(const state of ['missing','inaccessible','stale','partial','error','timeout']){
    const result=evaluate(snapshot([source('trainer-a',[],{state,complete:false})]));
    assert.equal(result.ok,false,state);assert.equal(result.error.code,`${state}_source`,state);assert.equal(result.commands.length,0,state);
  }
});

test('incomplete pagination, selection/source mismatch and displayed selection drift fail closed',()=>{
  let result=evaluate(snapshot([source('trainer-a',[],{pagination:{complete:false,nextCursor:'page-2'}})]));
  assert.equal(result.error.code,'incomplete_pagination');
  result=evaluate(snapshot([source('someone-else',[])]));assert.equal(result.error.code,'source_scope_mismatch');
  result=evaluate(snapshot([source()],{scope:{id:'scope-a',version:'scope-2',displayedSelectionVersion:'scope-1',kind:'trainers',selected:selection}}));
  assert.equal(result.error.code,'displayed_scope_mismatch');
});

test('complete EN/JA/ES/DE commands are literal, independent serializer outputs',()=>{
  const value=snapshot([source('trainer-a',[
    {intent:'lf',category:'dynamax',name:'Bulbasaur'},
    {intent:'lf',category:'costumes',name:'Squirtle (Sunglasses)'},
    {intent:'lf',category:'wishlist',name:'Pikachu'},
    {intent:'lf',category:'gmax',name:'Lapras'},
    {intent:'lf',category:'wishlist',name:'Eevee'}
  ])]);
  const expected={
    en:'!favorite&!4*&!shiny&!shadow&!purified&!background&!traded&!legendary&!mythical&CP-2500&4,122,150',
    ja:'!お気に入り&!4*&!色違い&!しゃどう&!らいと&!はいけい&!こうかん&!伝説のポケモン&!まぼろし&cp-2500&4,122,150',
    es:'!favorito&!4*&!variocolor&!oscuro&!purificado&!fondo&!intercambiados&!legendario&!singular&PC-2500&4,122,150',
    de:'!Favorit&!4*&!Schillernd&!Crypto&!Erlöst&!hintergrund&!getauscht&!Legendär&!Mysteriös&WP-2500&4,122,150'
  };
  for(const [locale,command] of Object.entries(expected)){
    const result=plan(value,locale);assert.equal(result.commands.length,1,locale);assert.equal(result.commands[0].value,command,locale);
  }
});

test('empty candidates produce no protection-only command',()=>{
  const declarations=[1,4,7,25,122,131,133,150].map(no=>({intent:'lf',category:'wishlist',speciesId:no,speciesEvidence:'source-species-id'}));
  const result=plan(snapshot([source('trainer-a',declarations)]));
  assert.equal(result.status,'empty_candidates');assert.equal(result.executable,false);assert.deepEqual(plain(result.commands),[]);
});

test('split commands retain the complete protection prefix and represent exactly the candidates',()=>{
  const universe=Array.from({length:35},(_,index)=>index+1);
  const value=snapshot([source('trainer-a',[])],{universe:{version:'split-v1',policy:'fixture',species:universe,excludedSpecies:[]}});
  const result=plan(value,'en',120);
  assert.equal(result.ok,true);assert.ok(result.commands.length>1);
  const prefix='!favorite&!4*&!shiny&!shadow&!purified&!background&!traded&!legendary&!mythical&CP-2500&';
  assert.ok(result.commands.every(part=>part.value.startsWith(prefix)&&part.value.length<=120));
  assert.deepEqual(plain(result.commands.flatMap(part=>part.species)),universe);
});

test('command boundaries use the localized protection prefix and exact dex digit lengths',()=>{
  const species=[1,9,10,99,100,999,1000,9999];
  const qualified=evaluate(snapshot([source()],{universe:{version:'boundary',policy:'fixture',species,excludedSpecies:[]}}));
  for(const locale of syntax.SUPPORTED_LOCALES){
    const serialize=ids=>syntax.serializeQuery(syntax.safeTransferQuery(ids),locale);
    const exact=serialize(species).length;
    const result=safe.commandPlan(qualified,{syntax,locale,characterBudget:exact});
    assert.deepEqual(plain(result.commands),[{index:0,species,value:serialize(species)}]);
    const split=safe.commandPlan(qualified,{syntax,locale,characterBudget:exact-1});
    const groups=[species.slice(0,-1),[9999]];
    assert.deepEqual(plain(split.commands),groups.map((ids,index)=>({index,species:ids,value:serialize(ids)})));
    const tooSmall=safe.commandPlan(qualified,{syntax,locale,characterBudget:serialize([9999]).length-1});
    assert.equal(tooSmall.error.code,'character_budget_too_small');
    assert.equal(tooSmall.error.speciesId,1000);
    assert.equal(tooSmall.executable,false);
    assert.equal(tooSmall.commands.length,0);
  }
});

test('a serializer without prefix metadata still measures each candidate command',()=>{
  const qualified=evaluate(snapshot());
  const custom={safeTransferQuery:syntax.safeTransferQuery,serializeQuery:syntax.serializeQuery};
  const characterBudget=syntax.serializeQuery(syntax.safeTransferQuery([1,4]),'en').length;
  assert.deepEqual(
    plain(safe.commandPlan(qualified,{syntax:custom,characterBudget})),
    plain(safe.commandPlan(qualified,{syntax,characterBudget}))
  );
});

test('set invariants hold for added wants, aliases, delivery order and duplicates',()=>{
  const base=[{intent:'lf',category:'wishlist',name:'Pikachu'}];
  const baseCandidates=new Set(plain(evaluate(snapshot([source('trainer-a',base)])).candidateSpecies));
  const added=evaluate(snapshot([source('trainer-a',[...base,{intent:'lf',category:'wishlist',name:'Eevee'}])])).candidateSpecies;
  assert.ok(plain(added).every(id=>baseCandidates.has(id)),'adding a want cannot expand candidates');
  const aliasA=evaluate(snapshot([source('trainer-a',[{intent:'lf',category:'wishlist',name:'Mr. Mime'}])])).candidateSpecies;
  const aliasB=evaluate(snapshot([source('trainer-a',[{intent:'lf',category:'wishlist',name:'Mr_ Mime'}])])).candidateSpecies;
  assert.deepEqual(plain(aliasA),plain(aliasB));
  const ordered=evaluate(snapshot([source('trainer-a',[...base,{intent:'lf',category:'wishlist',name:'Eevee'}])])).candidateSpecies;
  const reversed=evaluate(snapshot([source('trainer-a',[{intent:'lf',category:'wishlist',name:'Eevee'},...base,...base])])).candidateSpecies;
  assert.deepEqual(plain(ordered),plain(reversed));
  const multiScope={id:'scope-order',version:'scope-order-1',displayedSelectionVersion:'scope-order-1',kind:'trainers',selected:[{id:'trainer-a',label:'A'},{id:'trainer-b',label:'B'}]};
  const sourceA=source('trainer-a',[{intent:'lf',category:'wishlist',name:'Pikachu'}]),sourceB=source('trainer-b',[{intent:'lf',category:'wishlist',name:'Eevee'}]);
  const forward=evaluate(snapshot([sourceA,sourceB],{scope:multiScope})),backward=evaluate(snapshot([sourceB,sourceA],{scope:multiScope}));
  assert.deepEqual(plain(forward.candidateSpecies),plain(backward.candidateSpecies));
  assert.equal(forward.bindingFingerprint,backward.bindingFingerprint);
});

function controllerFixture({loader,copy=async()=>{},revalidateBeforeCopy=false,planner=plan}={}){
  const qualified=plan(snapshot([source('trainer-a',[{intent:'lf',category:'wishlist',name:'Pikachu'}])]));
  let live=plain(qualified.binding);
  const controller=safe.createController({
    loadSnapshot:loader||(async()=>snapshot([source('trainer-a',[{intent:'lf',category:'wishlist',name:'Pikachu'}])])),
    plan:value=>planner(value),currentBinding:()=>live,copy,revalidateBeforeCopy
  });
  return{controller,qualified,get live(){return live;},set live(value){live=value;}};
}

test('direct copy handler is inert before readiness and source changes invalidate before copy',async()=>{
  let copies=0;const fixture=controllerFixture({copy:async()=>{copies++;}});
  assert.deepEqual(plain(await fixture.controller.copyPart(0)),{ok:false,status:'not_ready'});assert.equal(copies,0);
  await fixture.controller.start({binding:plain(fixture.qualified.binding),selection});
  fixture.live={...plain(fixture.live),sourceVersions:{'trainer-a':'source-trainer-a-2'}};
  const copied=await fixture.controller.copyPart(0);
  assert.equal(copied.status,'stale');assert.equal(copies,0);assert.equal(fixture.controller.snapshot().phase,'invalidated');
});

test('account switch, group membership change and late responses cannot repopulate obsolete results',async()=>{
  let resolveFirst;const first=new Promise(resolve=>{resolveFirst=resolve;});let calls=0;
  const fixture=controllerFixture({loader:async()=>++calls===1?first:snapshot([source('trainer-a',[])])});
  const request={binding:plain(fixture.qualified.binding),selection};
  const old=fixture.controller.start(request);
  fixture.live={...plain(fixture.live),account:{id:'account-b',version:'session-2'}};
  resolveFirst(snapshot([source('trainer-a',[{intent:'lf',category:'wishlist',name:'Pikachu'}])]));
  await old;assert.equal(fixture.controller.snapshot().phase,'invalidated');
  fixture.live=plain(fixture.qualified.binding);
  const loading=fixture.controller.start(request);
  fixture.live={...plain(fixture.live),scope:{...plain(fixture.live.scope),version:'membership-8'}};
  await loading;assert.equal(fixture.controller.snapshot().phase,'invalidated');
});

test('clipboard failure preserves only the qualified current command for manual recovery and never reports copied',async()=>{
  const fixture=controllerFixture({copy:async()=>{throw Object.assign(new Error('both methods failed'),{code:'clipboard-unavailable'});}});
  await fixture.controller.start({binding:plain(fixture.qualified.binding),selection});
  const expected=fixture.controller.snapshot().plan.commands[0].value;
  const result=await fixture.controller.copyPart(0),state=fixture.controller.snapshot();
  assert.equal(result.status,'copy_failed');assert.equal(state.phase,'copy_failed');assert.equal(state.manualCommand,expected);assert.equal(state.error.code,'clipboard-unavailable');
});

test('copy-time read and planning failures cannot expose the old command for manual copy',async()=>{
  const initial=snapshot([source('trainer-a',[{intent:'lf',category:'wishlist',name:'Pikachu'}])]);
  for(const scenario of ['read-throws','read-rejects','plan-throws','structured-failure']){
    let planningCount=0,copies=0;
    const loader=(_request,{reason})=>{
      if(reason!=='copy')return initial;
      if(scenario==='read-throws')throw Error('unexpected source failure');
      if(scenario==='read-rejects')return Promise.reject(Error('unexpected source rejection'));
      return initial;
    };
    const planner=value=>{
      if(++planningCount>1&&scenario==='plan-throws')throw Error('unavailable planner');
      if(planningCount>1&&scenario==='structured-failure')return {ok:false,executable:false};
      return plan(value);
    };
    const fixture=controllerFixture({loader,planner,revalidateBeforeCopy:true,copy:async()=>{copies++;}});
    await fixture.controller.start({binding:plain(fixture.qualified.binding),selection});
    assert.equal(fixture.controller.snapshot().phase,'ready',scenario);
    const result=await fixture.controller.copyPart(0),state=fixture.controller.snapshot();
    assert.equal(result.status,'stale',scenario);assert.equal('value' in result,false,scenario);
    assert.equal(state.phase,'invalidated',scenario);assert.equal(state.plan,null,scenario);assert.equal(state.manualCommand,'',scenario);
    assert.equal(copies,0,scenario);
  }
});
test('only a clipboard failure after successful revalidation offers manual copy',async()=>{
  let reads=0,copies=0;
  const fixture=controllerFixture({revalidateBeforeCopy:true,loader:()=>{reads++;return snapshot([source('trainer-a',[{intent:'lf',category:'wishlist',name:'Pikachu'}])]);},copy:async()=>{copies++;throw Error('clipboard denied');}});
  await fixture.controller.start({binding:plain(fixture.qualified.binding),selection});
  const command=fixture.controller.snapshot().plan.commands[0].value;
  const result=await fixture.controller.copyPart(0);
  assert.equal(reads,2);assert.equal(copies,1);assert.equal(result.status,'copy_failed');assert.equal(fixture.controller.snapshot().manualCommand,command);
});

test('displayed, computed and copied scope share one exact versioned binding',async()=>{
  let copied='';const fixture=controllerFixture({copy:async value=>{copied=value;}});
  await fixture.controller.start({binding:plain(fixture.qualified.binding),selection});
  const result=await fixture.controller.copyPart(0),state=fixture.controller.snapshot();
  assert.equal(state.plan.scope.version,state.plan.binding.scope.version);
  assert.deepEqual(plain(state.plan.scope.selected.map(item=>item.id)),plain(state.plan.binding.scope.selectedIds));
  assert.deepEqual(plain(result.binding),plain(state.plan.binding));assert.equal(copied,result.value);
});

test('game language participates in readiness and copy binding',async()=>{
  const fixture=controllerFixture();
  await fixture.controller.start({binding:plain(fixture.qualified.binding),selection});
  fixture.live={...plain(fixture.live),gameLocale:'ja'};
  const result=await fixture.controller.copyPart(0);
  assert.equal(result.status,'stale');assert.equal(fixture.controller.snapshot().phase,'invalidated');
});

test('deferred copy completion cannot restore an obsolete plan or manual command',async()=>{
  const scenarios=['account','selection','source','close','identical_generation'];
  for(const outcome of ['resolve','reject'])for(const scenario of scenarios){
    let settle;const deferred=new Promise((resolve,reject)=>{settle=outcome==='resolve'?resolve:reject;});
    const fixture=controllerFixture({copy:()=>deferred});
    const request={binding:plain(fixture.qualified.binding),selection};
    await fixture.controller.start(request);
    const pending=fixture.controller.copyPart(0);
    if(scenario==='account')fixture.live={...plain(fixture.live),account:{id:'account-b',version:'session-2'}};
    if(scenario==='selection'){fixture.live={...plain(fixture.live),scope:{...plain(fixture.live.scope),version:'scope-2'}};fixture.controller.invalidate('selection_changed');}
    if(scenario==='source'){fixture.live={...plain(fixture.live),sourceVersions:{'trainer-a':'source-trainer-a-2'}};fixture.controller.invalidate('source_refreshed');}
    if(scenario==='close')fixture.controller.invalidate('closed');
    if(scenario==='identical_generation')await fixture.controller.start(request);
    settle(outcome==='resolve'?undefined:Object.assign(new Error('clipboard failed'),{code:'clipboard-unavailable'}));
    const result=await pending,state=fixture.controller.snapshot();
    assert.equal(result.status,'stale',`${scenario}/${outcome}`);
    assert.notEqual(state.phase,'copied',`${scenario}/${outcome}`);
    assert.notEqual(state.phase,'copy_failed',`${scenario}/${outcome}`);
    assert.equal(state.manualCommand,'',`${scenario}/${outcome}`);
  }
});

test('transfer bindings read the current roster once per check, including legacy stores',()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  const auth={currentUser:{uid:'owner-a'}};
  let acquisitions=0,fullReads=0,organizationReads=0;
  let roster={favorites:[{key:'trainer',displayName:'Trainer',targetUid:'target-a',tagIds:[]}],tags:{}};
  const store={
    read(){fullReads++;return roster;},
    readOrganization(){organizationReads++;return roster;}
  };
  const binding=vm.runInNewContext([
    '_safeTransferScopeModel','_safeTransferMemberKey','_safeTransferSelectedMembers','_safeTransferScope',
    '_safeTransferAccount','_safeTransferOwnerRequest','_safeTransferCurrentBinding'
  ].map(appFunction).join('\n')+'\n_safeTransferCurrentBinding',{
    auth,trainerGroupState:{id:'favorites'},groupText:key=>key,_sessionTransientGeneration:1,
    _safeTransferSelected:new Set(['trainer']),_safeTransferLiveSourceVersions:{},
    _safeTransferUniverse:()=>({version:'catalog'}),pokemonGoSearchLocale:()=>'en',
    safeTransferRestorationDomain:safe,ensureTrainerHistoryStore:()=>{acquisitions++;return store;}
  });
  const first=binding();
  assert.deepEqual(plain(first.scope.selectedIds),['uid:target-a']);
  assert.deepEqual([acquisitions,organizationReads,fullReads],[1,1,0]);
  roster.favorites[0].targetUid='target-b';
  const changed=binding();
  assert.deepEqual(plain(changed.scope.selectedIds),['uid:target-b']);
  assert.notEqual(changed.scope.version,first.scope.version);
  delete store.readOrganization;
  auth.currentUser={uid:'owner-b'};
  roster={favorites:[],tags:{}};
  const switched=binding();
  assert.equal(switched.account.id,'owner-b');
  assert.deepEqual(plain(switched.scope.selectedIds),[]);
  assert.deepEqual([acquisitions,organizationReads,fullReads],[3,2,1]);
});

test('copy checks reuse only an unchanged catalog and re-read in-place identity and eligibility edits',()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  const DB={wishlist:[{name:'Pikachu',no:25}],dynamax:[],gmax:[],costumes:[]};
  const mythical=new Set(),extra=[],forms=[],missing=[],legendary=[];
  const all=()=>[...DB.wishlist,...DB.dynamax,...DB.gmax,...DB.costumes,...extra,...forms,...missing,...legendary];
  let builds=0;
  const read=vm.runInNewContext([
    'let safeTransferUniverseCache=null;',
    appFunction('safeTransferCatalogUnchanged'),appFunction('_safeTransferUniverse'),'_safeTransferUniverse'
  ].join('\n'),{
    DB,EXTRA_COSTUME_ENTRIES:extra,EXTRA_FORM_ENTRIES:forms,LEGENDARY_AVATAR_ENTRIES:legendary,
    pokemonCatalogDomain:{verifiedMissingEntries:missing},MAX_TYPE_LABELS:{dynamax:'Dynamax'},
    i18nCore:{getLocale:()=>'en'},UNTRADEABLE_MYTHICAL_NAMES:mythical,safeTransferRestorationDomain:safe,
    _safeTransferCatalogEntries:()=>{builds++;return all().map(row=>({...row,catalogId:row.name}));},
    listSource:()=>all().filter(row=>!mythical.has(row.name))
  });
  const first=read();
  assert.equal(read(),first);
  assert.equal(builds,1);
  DB.wishlist[0].no=26;
  const changed=read();
  assert.notEqual(changed.version,first.version);
  assert.deepEqual(plain(changed.species),[26]);
  mythical.add('Pikachu');
  assert.deepEqual(plain(read().excludedSpecies),[26]);
  for(const rows of [DB.wishlist,DB.dynamax,DB.gmax,DB.costumes,extra,forms,missing,legendary]){
    rows.push({name:'Squirtle',no:7});
    assert.deepEqual(plain(read().species),[7,26]);
    rows.pop();
    assert.deepEqual(plain(read().species),[26]);
  }
});

test('clearing during copy drops unstarted identity reads and a fresh retry still revalidates',async()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  const window={},batches=[],reads=[];
  let release,copies=0;
  const context=vm.createContext({
    window,AbortSignal,PROVIDER_CAPABILITIES:{providerPublicReadSupport:false},
    resolveBackgroundConsumerResult:result=>result,
    managedPublicShareRepository:{readFresh:async(name,options)=>{
      if(options.signal.aborted)return{ok:false,error:{code:'firebase/server-read-cancelled'}};
      reads.push(name);
      return fresh({ok:true,value:{version:1,username:name,lists:{wishlist:{Pikachu:'H'}}}},options.operationId);
    }}
  });
  vm.runInContext(readFileSync(path.join(root,'js/services/favoriteResolverClient.js'),'utf8'),context);
  window.PogoDomain={favoriteCapabilities:{resolverEnabled:true}};
  const queue=window.PogoServices.favoriteResolverClient.createSessionIdentityQueue({
    sessionCurrent:()=>true,
    resolve:async handles=>{
      batches.push(handles.length);
      if(batches.length===3)await new Promise(resolve=>{release=resolve;});
      return handles.map(handle=>({handle,status:'resolved',targetUid:'uid-'+handle,canonicalHandle:handle}));
    }
  });
  context.favoriteIdentityResolverSession={current:()=>true,queue};
  const read=vm.runInContext([
    appFunction('resolveFavoriteIdentityForSession'),appFunction('_safeTransferReadPublicShare'),
    '_safeTransferReadPublicShare'
  ].join('\n'),context);
  const names=Array.from({length:100},(_,i)=>'Trainer'+i);
  const fixture=controllerFixture({
    revalidateBeforeCopy:true,copy:async()=>{copies++;},
    loader:async(_request,operation)=>{
      const results=await Promise.all(names.map((displayName,i)=>read(
        {displayName,targetUid:'uid-'+displayName},{...operation,operationId:String(i)}
      )));
      if(!operation.signal.aborted)assert.ok(results.every(result=>result.ok));
      return snapshot([source('trainer-a',[{intent:'lf',category:'wishlist',name:'Pikachu'}])]);
    }
  });
  const request={binding:plain(fixture.qualified.binding),selection};
  await fixture.controller.start(request);
  const pending=fixture.controller.copyPart(0);
  await new Promise(setImmediate);
  fixture.controller.invalidate('selection_changed');
  release();
  assert.equal((await pending).status,'stale');
  assert.deepEqual(batches,[50,50,50]);
  assert.equal(reads.length,100);
  assert.equal(copies,0);
  await fixture.controller.start(request);
  assert.equal((await fixture.controller.copyPart(0)).status,'copied');
  assert.deepEqual(batches,[50,50,50,50,50,50,50]);
  assert.equal(reads.length,300);
  assert.equal(copies,1);
});

test('production integration uses literal reviewed enablement and shared cancellable copyText',()=>{
  const application=readFileSync(path.join(root,'js/app/application.js'),'utf8');
  assert.match(application,/const SAFE_TRANSFER_GENERATION_ENABLED=true/);
  assert.match(application,/async function copyText\(str,\{signal=null,isCurrent=null\}=\{\}\)[\s\S]*navigator\.clipboard\.writeText\(str\)[\s\S]*isCurrent\(\)[\s\S]*document\.execCommand\('copy'\)/);
  assert.doesNotMatch(application,/SAFE_TRANSFER_GENERATION_ENABLED\s*=\s*(?:false|window|localStorage|location)/);
});

test('empty or unavailable transfer scope retires source versions without overwriting a subscriber restart',async()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  const held=Promise.withResolvers();
  const request={account:{},universe:{},selection:[{id:'old'}],ownerFingerprint:'owner'};
  const context={
    SAFE_TRANSFER_GENERATION_ENABLED:true,_safeTransferSelected:new Set(['old']),
    _safeTransferLiveSourceVersions:{old:'prior'},_safeTransferLoadGeneration:7,
    _safeTransferOwnerRequest:()=>request,
    _safeTransferReadPublicShare:()=>held.promise,
    safeTransferRestorationDomain:{sourceFromRepositoryResult:({result})=>result},
    publicSharePublicationDomain:{}
  };
  vm.runInNewContext([appFunction('_safeTransferLoadSnapshot'),appFunction('_refreshSafeTransferCandidate')].join('\n'),context);
  const pending=context._safeTransferLoadSnapshot(request,{generation:7});
  const reasons=[];
  context._safeTransferController={invalidate:reason=>reasons.push(reason)};
  context._safeTransferSelected.clear();
  assert.equal(await context._refreshSafeTransferCandidate(),null);
  held.resolve({state:'complete',trainerId:'old',sourceVersion:'late'});
  await pending;
  assert.equal(context._safeTransferLoadGeneration,0);
  assert.deepEqual(Object.keys(context._safeTransferLiveSourceVersions),[]);

  context._safeTransferSelected.add('old');
  for(const missing of [{account:null},{universe:null},{selection:[]}]){
    context._safeTransferOwnerRequest=()=>({...request,...missing});
    context._safeTransferLiveSourceVersions={old:'prior'};
    context._safeTransferLoadGeneration=9;
    assert.equal(await context._refreshSafeTransferCandidate(),null);
    assert.equal(context._safeTransferLoadGeneration,0);
    assert.deepEqual(Object.keys(context._safeTransferLiveSourceVersions),[]);
  }
  assert.deepEqual(reasons,Array(4).fill('explicit_scope_required'));

  const fresh={new:'current'};
  context._safeTransferController.invalidate=()=>{
    context._safeTransferLoadGeneration=11;
    context._safeTransferLiveSourceVersions=fresh;
  };
  await context._refreshSafeTransferCandidate();
  assert.equal(context._safeTransferLoadGeneration,11);
  assert.equal(context._safeTransferLiveSourceVersions,fresh);
});
