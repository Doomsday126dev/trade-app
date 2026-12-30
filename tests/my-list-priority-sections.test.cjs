const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
const window={};window.window=window;
for(const file of ['js/domain/priorityValues.js','js/domain/tradeListComparison.js','js/domain/pokemonKeys.js','js/domain/publicPokemonDex.js','js/i18n/pokemonNames/catalog.js','js/i18n/pokemonNames/variants.js','js/i18n/pokemonNames/structuredForms.js','js/i18n/pokemonNames/core.js','js/domain/pokemonGoSearchSyntax.js','js/domain/searchStrings.js'])vm.runInNewContext(fs.readFileSync(path.join(root,file),'utf8'),{window});
const {priorityValues:priority,tradeListComparison:declarations,searchStrings:search}=window.PogoDomain;
const plain=value=>JSON.parse(JSON.stringify(value));

test('unclassified owner and recipient labels differ without creating a priority or changing special labels',()=>{
  const t=key=>key,legacy=priority.wantSections([{name:'Psyduck',p:''}])[0];
  assert.equal(priority.wantSectionLabel(legacy,t),'workflow.needsPriority');
  assert.equal(priority.wantSectionLabel(legacy,t,{recipient:true}),'workflow.priorityNotSet');
  assert.equal(legacy.priority,'');
  for(const entry of [{lucky:true},{shiny:true},{xxl:true},{xxs:true},{lucky:true,xxl:true}]){
    const section=priority.wantSections([{name:'Want',p:'',...entry}])[0];
    assert.equal(priority.wantSectionLabel(section,t),priority.wantSectionLabel(section,t,{recipient:true}));
  }
});

test('stored H/M/L and each priority-free special want have distinct presentation without coercion',()=>{
  const entries=['H','M','L','[lucky]','[shiny]','[xxl]','[xxs]','[lucky][xxl]','', '(F)','(Antique)'].map((value,index)=>({name:'Want '+index,value,...priority.parsePri(value)}));
  const original=JSON.stringify(entries),sections=priority.wantSections(entries);
  assert.deepEqual(plain(sections.map(section=>section.key)),['H','M','L','LUCKY','LUCKY+XXL','SHINY','XXL','XXS','NEEDS_PRIORITY']);
  assert.equal(sections.find(section=>section.key==='NEEDS_PRIORITY').entries.length,3);
  assert.equal(sections.flatMap(section=>section.entries).length,entries.length);
  assert.equal(JSON.stringify(entries),original);
  assert.equal(sections.some(section=>/other|^U$/i.test(section.key)),false);
  assert.equal(priority.priValue('','',true),'[lucky]');
});

test('priority plus special qualifiers keeps both meanings, while special combinations stay intact',()=>{
  const special={name:'Pikachu',p:'',lucky:true,xxl:true,gender:'f'},normal={name:'Pikachu',p:'H',shiny:true};
  const sections=priority.wantSections([special,normal]);
  assert.equal(sections[0].key,'H');assert.equal(sections[0].entries[0].shiny,true);
  assert.equal(sections[1].key,'LUCKY+XXL');assert.equal(sections[1].entries[0].gender,'f');
  assert.equal(priority.wantSectionLabel(sections[1],key=>({'myList.lucky':'Lucky'}[key]||key)),'Lucky · XXL');
});

test('same species priority changes affect only the chosen declaration, preserving special references and aliases',()=>{
  const original=[{name:'Pikachu',intent:'lf',p:'H',type:'wishlist',ref:{surface:'my-list',type:'wishlist'}},
    {name:'Pikachu',intent:'lf',p:'',lucky:true,type:'wishlist',ref:{surface:'special-board',index:0}},
    {name:'Pikachu',intent:'lf',p:'H',type:'wishlist',ref:{surface:'my-list',managed:true}}];
  const unified=declarations.unifyDeclarations(original);
  assert.equal(unified.entries.length,2);assert.equal(unified.entries[0].aliases.length,1);
  const specialBefore=JSON.stringify(unified.entries[1]);
  const moved=unified.entries.map(entry=>entry.p==='H'?{...entry,p:'M'}:entry);
  assert.deepEqual(plain(priority.wantSections(moved).map(section=>section.key)),['M','LUCKY']);
  assert.equal(JSON.stringify(moved[1]),specialBefore);assert.equal(moved.length,2);
  assert.notEqual(declarations.wantedIntentKey(moved[0]),declarations.wantedIntentKey(moved[1]));
});

test('all section combinations retain exact manual checks and unknown variants in every query locale',()=>{
  const entries=[{name:'Pikachu',no:25,p:'H',shiny:true},{name:'Pikachu',no:25,p:'',lucky:true},
    {name:'Eevee',no:133,p:'M',gender:'f'},{name:'Exact unknown',no:null,p:'',xxs:true,mod:'Antique'}];
  for(const locale of ['en','ja','es','de']){
    const plan=search.contextualSearchPlan(entries,{locale});
    assert.equal(plan.total,4);assert.equal(plan.manual.length,4);assert.equal(plan.unresolved,1);
    assert.equal(plan.speciesOnly,true);assert.equal(plan.manual[3].mod,'Antique');
    const expected={en:'!4*&!traded&CP-2500&!shadow&!purified&!background&25,133',ja:'!4*&!こうかん&cp-2500&!しゃどう&!らいと&!はいけい&25,133',es:'!4*&!intercambiados&PC-2500&!oscuro&!purificado&!fondo&25,133',de:'!4*&!getauscht&WP-2500&!Crypto&!Erlöst&!hintergrund&25,133'};
    assert.deepEqual(plain(plan.parts),[expected[locale]]);
    assert.deepEqual(plain(plan.partPolicies),['section']);
  }
});

test('a 1,000-want section splits safely and preserves every manual declaration',()=>{
  const entries=Array.from({length:1000},(_,index)=>({no:index+1,p:'H'}));
  const plan=search.contextualSearchPlan(entries,{locale:'ja'});
  assert.equal(plan.total,1000);assert.equal(plan.manual.length,1000);assert.ok(plan.parts.length>1);
  assert.ok(plan.parts.every(part=>part.length<=1500));
  assert.equal(priority.wantSections(entries)[0].entries.length,1000);
});

 test('regular legendary and shiny requests share Special trades, sorted by dex without mutation',()=>{
 const entries=[{name:'Groudon',no:383,p:'',shiny:false,backgroundId:'chicago'},{name:'Charmander',no:4,p:'',shiny:true},{name:'Kyogre',no:382,p:'',shiny:false},{name:'Pikachu',no:25,p:'H'},{name:'Bulbasaur',no:1,p:'H'}];
 const before=JSON.stringify(entries),sections=priority.wantSections(entries);
 assert.deepEqual(plain(sections.map(s=>s.key)),['H','SHINY']);
 assert.deepEqual(plain(sections[0].entries.map(e=>e.no)),[1,25]);
 assert.deepEqual(plain(sections[1].entries.map(e=>e.no)),[4,382,383]);
 assert.equal(priority.wantSectionLabel(sections[1],key=>key),'workflow.specialTrades');
 assert.equal(sections[1].entries[2].shiny,false);assert.equal(JSON.stringify(entries),before);
 assert.equal(priority.wantSectionKey({no:25,shiny:false}),'NEEDS_PRIORITY');
 });

test('trade presentation retains legacy priorities without duplicating special requests',()=>{
  const normal={no:25,p:'H'},specials=[{no:150},{no:793},{no:808},{no:809},{no:25,category:'gmax'},
    {no:133,backgroundId:'boston'},{no:94,shiny:true},{no:25,purified:true},{no:25,unregistered:true}].map(e=>({...e,p:'H'}));
  const all=[normal,...specials],before=JSON.stringify(all);
  assert.deepEqual(plain(priority.tradeSections(all).map(s=>[s.key,s.entries.length])),[['H',1],['SHINY',9]]);
  for(const e of specials){
    assert.equal(priority.tradeFilter(e,'SHINY'),true);
    assert.equal(priority.tradeFilter(e,'EVERYDAY'),false);
    assert.equal(priority.tradeFilter(e,'H'),false);
  }
  for(const qualifier of [{gender:'f'},{xxs:true},{lucky:true},{category:'dynamax'},{category:'costumes'}]){
    assert.equal(priority.tradeFilter({...normal,...qualifier},'EVERYDAY'),true);
  }
  assert.equal(JSON.stringify(all),before);
});
test('order uses prior priority then dex, explicit positions, and merges separate background projections',()=>{
  const entries=[{no:150,p:'L'},{no:384,p:'H'},{no:382,p:'H'},{no:383}];
  const ids=a=>Array.from(a,e=>e.no);
  assert.deepEqual(ids(priority.orderSpecial(entries)),[382,384,150,383]);
  entries[0].sortOrder=50000;
  assert.deepEqual(ids(priority.orderSpecial(entries)),[150,382,384,383]);
  const published=priority.mergePublished([{no:384},{no:150},{no:25,isBackgroundV2:true,sortOrder:50001},{no:133,isBackgroundV2:true,sortOrder:50000}]);
  assert.deepEqual(ids(priority.tradeSections(published)[0].entries),[133,25,384,150]);
});

test('priority expansion skips only unchanged own strings and reads each entry once',()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  const parsed=[],collapsed=new Set();
  const context=vm.createContext({
    myListCollapsedPrioritySections:collapsed,
    parsePri:value=>{parsed.push(value);return priority.parsePri(value);}
  });
  vm.runInContext(['myListPriorityCollapseKey','expandMyListPrioritiesReceivingEntries'].map(appFunction).join('\n'),context);
  const key=p=>context.myListPriorityCollapseKey(p,'wishlist','Owner');
  const expand=(before,after)=>context.expandMyListPrioritiesReceivingEntries('wishlist','Owner',before,after);
  for(const p of ['H','M','L'])collapsed.add(key(p));
  const before=Object.create({inherited:'M'});
  Object.assign(before,{unchanged:'H[xxl]',changed:'H',toString:'H'});
  const after={unchanged:'H[xxl]',changed:'L',inherited:'M',toString:'H', ['__proto__']:'M'};
  expand(before,after);
  assert.deepEqual([...collapsed],[key('H')]);
  assert.deepEqual(parsed.splice(0),['L','H','M','M']);

  const reads=[];
  expand({get name(){reads.push('before');return 'H';}}, {get name(){reads.push('after');return 'M';}});
  assert.deepEqual(reads,['after','before']);
  assert.deepEqual(parsed.splice(0),['M','H']);
  const old={name:'H'};
  expand(old,{name:{toString(){old.name='L';return 'L';}}});
  assert.deepEqual(parsed.slice(-1),['L']);
  assert.throws(()=>expand({name:'H'},{name:{toString:null}}),{name:'TypeError'});
});

test('Select all matching preserves grouped order and skips grouping only for unique local wants',()=>{
  vm.runInNewContext(fs.readFileSync(path.join(root,'js/domain/autocompleteText.js'),'utf8'),{window});
  const app=fs.readFileSync(path.join(root,'js/app/application.js'),'utf8');
  const block=(start,end)=>app.slice(app.indexOf(start),app.indexOf(end,app.indexOf(start)));
  const pokemonCatalogDomain=window.PogoDomain.pokemonCatalog;
  const context={
    allData:{users:{Owner:{}}},cur:'Owner',combinedSelection:new Set(),
    wantsRemovalBusy:false,wantsSelectionMode:false,wantsPriorityFilter:'ALL',
    document:{getElementById:()=>({value:context.query})},query:'',
    priorityValueDomain:priority,tradeListComparisonDomain:declarations,pokemonCatalogDomain,
    normalizeTradeQualifier:priority.normalizeTradeQualifier,
    normalizeAcText:window.PogoDomain.autocompleteText.normalizeAcText,
    productShareDescription:()=>'',pokemonNamesI18n:window.PogoI18n.pokemonNames,
    productDeclarations:()=>context.model,renderMyList:()=>{context.renders++;}
  };
  vm.runInNewContext(
    block('function combinedKey(', 'const combinedRowCache=')+
    block('function productSelectionKey(', 'function productScopeEntries(')+
    block('function selectAllMatchingWants(', 'async function removeWantsGroups('),context);
  const groups=context.combinedGroups;
  context.combinedGroups=(...args)=>{context.groupings++;return groups(...args);};
  const rows=['Pikachu','Eevee','Pikachu'].map((name,i)=>({name,key:String(i),intent:'lf',type:'wishlist',p:'H'}));
  const local=entries=>declarations.unifyDeclarations(entries,{
    nameKey:pokemonCatalogDomain.catalogKey,normalizeQualifier:priority.normalizeTradeQualifier
  });
  const select=(model,indices,groupings)=>{
    context.model=model;context.groupings=context.renders=0;context.combinedSelection.clear();
    context.selectAllMatchingWants();
    assert.deepEqual([...context.combinedSelection],indices.map(i=>context.productSelectionKey(rows[i])));
    assert.equal(context.groupings,groupings);
    assert.equal(context.renders,1);
    assert.equal(context.wantsSelectionMode,true);
  };
  select(local(rows),[0,1],0);
  for(const variant of [{qty:2},{mirror:true}]){
    select(local([rows[0],rows[1],{...rows[2],...variant}]),[0,2,1],1);
  }
  context.allData.users.Owner.publicDeclarations=rows;
  select({entries:rows.map(row=>({...row,declarationKey:row.key}))},[0,2,1],1);
  delete context.allData.users.Owner.publicDeclarations;
  context.query=' ＰＩＫＡ ';
  select(local(rows),[0],1);
  context.query='';context.wantsPriorityFilter='M';
  select(local(rows),[],1);
  context.wantsRemovalBusy=true;
  context.selectAllMatchingWants();
  assert.equal(context.renders,1);
});
