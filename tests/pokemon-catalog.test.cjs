const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {performance}=require('node:perf_hooks');
const path=require('node:path');
const vm=require('node:vm');

const root=path.join(__dirname,'..');
const source=file=>readFileSync(path.join(root,file),'utf8');
const html=require('../scripts/lib/frontend-source.cjs').readFrontendSource(root);

function load(files){
  const window={};
  const context=vm.createContext({window,Intl,URL,encodeURIComponent});
  for(const file of files)vm.runInContext(source(file),context,{filename:file});
  return window;
}

const window=load([
  'js/i18n/pokemonNames/catalog.js',
  'js/i18n/pokemonNames/variants.js',
  'js/i18n/pokemonNames/structuredForms.js',
  'js/i18n/pokemonNames/core.js',
  'js/domain/pokemonKeys.js',
  'js/domain/username.js',
  'js/domain/autocompleteText.js',
  'js/domain/autocompleteMatching.js',
  'js/domain/autocompleteRanking.js',
  'js/domain/priorityValues.js',
  'js/domain/favoritePokemonBrowse.js'
]);
const catalog=window.PogoDomain.pokemonCatalog;
const ranking=window.PogoDomain.autocompleteRanking;
const matching=window.PogoDomain.autocompleteMatching;
const browse=window.PogoDomain.favoritePokemonBrowse;

const dataWindow={};
vm.runInNewContext(source('data.js'),{window:dataWindow});
const dbPikachu=dataWindow.POGO_TRADE_DB.costumes.filter(entry=>entry.no===25);
const extraCostumes=JSON.parse(html.match(/const EXTRA_COSTUME_ENTRIES=(\[.*?\]);\n/s)[1]);
const extraPikachu=extraCostumes.filter(entry=>entry.no===25);
const selectablePikachu=catalog.canonicalizeEntries([...dbPikachu,...extraPikachu,...catalog.verifiedMissingEntries]);

test('nameless catalog singletons still normalize and freeze their alias arrays',()=>{
  const aliases=['old','old'];
  const [entry,missing]=catalog.canonicalizeEntries([
    {name:'',catalogId:'old',legacyAliases:aliases,searchAliases:aliases,spriteLookupKeys:aliases},
    {catalogId:'missing'}
  ]);
  aliases.push('changed');
  for(const key of ['legacyAliases','searchAliases','spriteLookupKeys']){
    assert.deepEqual(Array.from(entry[key]),['old']);
    assert.ok(Object.isFrozen(entry[key]));
    assert.ok(Object.isFrozen(missing[key]));
  }
  assert.deepEqual(Array.from(missing.legacyAliases),[undefined]);
  assert.deepEqual(Array.from(missing.searchAliases),[]);
  assert.deepEqual(Array.from(missing.spriteLookupKeys),[undefined]);
});

test('reviewed duplicate inventory has the exact accepted relationship counts',()=>{
  const groups=catalog.VERIFIED_IDENTITIES.filter(def=>def.aliases.length>1);
  const pairRelationships=groups.reduce((sum,def)=>sum+(def.aliases.length*(def.aliases.length-1))/2,0);
  const redundantRows=groups.reduce((sum,def)=>sum+def.aliases.length-1,0);
  assert.equal(groups.length,49);
  assert.equal(pairRelationships,58);
  assert.equal(redundantRows,53);
});

test('canonical IDs and aliases are unique and display-name independent',()=>{
  const ids=catalog.VERIFIED_IDENTITIES.map(def=>def.catalogId);
  assert.equal(new Set(ids).size,ids.length);
  const aliases=catalog.VERIFIED_IDENTITIES.flatMap(def=>def.aliases.map(alias=>catalog.normalizeCatalogKey(alias)));
  assert.equal(new Set(aliases).size,aliases.length);
  const base={no:999,name:'Stable Legacy Key',displayName:'English label'};
  assert.equal(catalog.fallbackCatalogId(base),catalog.fallbackCatalogId({...base,displayName:'日本語の表示名'}));
  assert.notEqual(catalog.fallbackCatalogId(base),catalog.fallbackCatalogId({...base,name:'Another Stable Key'}));
});

test('verified duplicate source rows expose one selectable identity and preserve every legacy alias',()=>{
  for(const def of catalog.VERIFIED_IDENTITIES.filter(item=>item.aliases.length>1)){
    const matches=selectablePikachu.filter(entry=>entry.catalogId===def.catalogId);
    assert.equal(matches.length,1,def.catalogId);
    for(const alias of def.aliases){
      const resolved=catalog.resolveLegacyKey(alias);
      assert.equal(resolved.catalogId,def.catalogId,alias);
      assert.equal(resolved.canonicalKey,def.primary,alias);
      assert.ok(matches[0].legacyAliases.includes(alias),alias);
    }
  }
});

test('Professor Willow Assistant is present and distinct from WCS 2025',()=>{
  const willow=catalog.resolveLegacyKey("Pikachu (Professor Willow's Assistant)");
  const varsity=catalog.resolveLegacyKey('Pikachu Varsity Jacket');
  assert.equal(willow.catalogId,'pokemon:25:costume:PIKACHU_ANNIVERSARY_2026');
  assert.equal(varsity.catalogId,'pokemon:25:costume:PIKACHU_WCS_2025');
  assert.notEqual(willow.catalogId,varsity.catalogId);
  assert.equal(selectablePikachu.filter(entry=>entry.catalogId===willow.catalogId).length,1);
});

test('the two Worlds 2026 Pikachu are selectable, distinct identities',()=>{
  const spacesuit=catalog.resolveLegacyKey('Cosmog-themed Spacesuit Pikachu');
  const worlds=catalog.resolveLegacyKey('World Championships 2026 Pikachu');
  assert.equal(spacesuit.catalogId,'pokemon:25:costume:PIKACHU_PXP_2026');
  assert.equal(worlds.catalogId,'pokemon:25:costume:PIKACHU_WCS_2026');
  assert.notEqual(spacesuit.catalogId,worlds.catalogId);
  assert.equal(selectablePikachu.filter(entry=>entry.catalogId===spacesuit.catalogId).length,1);
  assert.equal(selectablePikachu.filter(entry=>entry.catalogId===worlds.catalogId).length,1);
});

test('all seven Flying Pikachu identities remain distinct',()=>{
  const keys=[
    'Pikachu (Flying)','Pikachu (Flying 5th Anniversary)','Pikachu (Fly Okinawa)',
    'Pikachu Flying 01','Pikachu Flying 02','Pikachu Flying 03','Pikachu Flying 04'
  ];
  const ids=keys.map(key=>catalog.resolveLegacyKey(key)?.catalogId);
  assert.ok(ids.every(Boolean));
  assert.equal(new Set(ids).size,7);
});

test('the four identity-unresolved rows remain separate and are never guessed as aliases',()=>{
  assert.equal(catalog.UNRESOLVED_COSTUME_KEYS.length,4);
  const rows=selectablePikachu.filter(entry=>catalog.UNRESOLVED_COSTUME_KEYS.includes(entry.name));
  assert.equal(rows.length,4);
  assert.equal(new Set(rows.map(entry=>entry.catalogId)).size,4);
  for(const key of catalog.UNRESOLVED_COSTUME_KEYS)assert.equal(catalog.resolveLegacyKey(key),null,key);
});

test('unknown historical values fail safely while known aliases round trip',()=>{
  assert.equal(catalog.resolveLegacyKey('Pikachu (Unknown Future Costume)'),null);
  const legacy='Pikachu Varsity Jacket';
  const resolved=catalog.resolveLegacyKey(legacy);
  const entry=catalog.entryForLegacyKey(selectablePikachu,legacy);
  assert.equal(entry.catalogId,resolved.catalogId);
  assert.equal(entry.name,'Pikachu (Worlds 2025)');
  assert.ok(entry.legacyAliases.includes(legacy));
});

test('all twelve reported historical Pikachu keys remain owner-visible without rewriting storage',()=>{
  const historical=[
    'Pikachu (Pop Star)','Pikachu (Brendan)','Pikachu (Dawn)','Pikachu (Ethan)',
    'Pikachu (Fossil)','Pikachu (Shaymin Scarf)','Pikachu (Kariyushi Shirt)',
    'Pikachu (Hilda)','Pikachu (Top Hat)','Pikachu (Leaf)','Pikachu (Lyra)','Pikachu (May)'
  ];
  const stored=Object.fromEntries(historical.map((name,index)=>[name,index?'M':'H']));
  const before=JSON.stringify(stored);
  for(const name of historical){
    const entry=catalog.entryForLegacyKey(selectablePikachu,name);
    assert.ok(entry,name);
    assert.ok(entry.legacyAliases.includes(name),name);
  }
  const viewModel=html.slice(html.indexOf('function myListViewModel('),html.indexOf('const MY_LIST_ORDER_PREFIX'));
  const ownerEntries=html.slice(html.indexOf('function currentListEntries('),html.indexOf('function scheduleMyListFilter('));
  assert.match(ownerEntries,/Object\.entries\(list\)\.map\(\(\[name,val\]\)/);
  assert.match(ownerEntries,/return myListViewModel\(type,cur,name,val,srcMap\)/);
  assert.match(viewModel,/const model=\{\s*name,dn,/);
  assert.doesNotMatch(`${viewModel}\n${ownerEntries}`,/delete |queueSync|writeList|set\(ref/);
  assert.equal(JSON.stringify(stored),before);
});

test('localized labels and legacy aliases search the same locale-independent identity',()=>{
  const entry=catalog.entryForLegacyKey(selectablePikachu,'Pikachu Varsity Jacket');
  const labels=window.PogoI18n.pokemonNames.searchLabels(entry,{locale:'ja'});
  assert.ok(labels.includes('ピカチュウ（Worlds 2025）'));
  assert.ok(labels.includes('Pikachu Varsity Jacket'));
  assert.equal(window.PogoI18n.pokemonNames.identity(entry).variantId,'pokemon:25:costume:PIKACHU_WCS_2025');
});

test('public-share projection and lookup reconcile legacy aliases without writes',()=>{
  const snapshot={lists:{costumes:{'Pikachu Varsity Jacket':'H','Pikachu (Worlds 2025)':'M'}}};
  const projected=browse.projectSnapshot(snapshot);
  assert.equal(projected.length,1);
  assert.equal(projected[0].pokemonKey,'pokemon:25:costume:PIKACHU_WCS_2025');
  assert.equal(projected[0].priority,'H');
  const records=new Map([['owner',{status:'published',trainerKey:'owner',displayName:'Owner',entries:projected}]]);
  const index=browse.buildIndex(records);
  assert.equal(browse.resultsForPokemon(index,'Pikachu (Worlds 2025)',{favorites:[{displayName:'Owner'}]}).length,1);
  assert.equal(browse.resultsForPokemon(index,'Pikachu Varsity Jacket',{favorites:[{displayName:'Owner'}]}).length,1);
  assert.deepEqual(snapshot,{lists:{costumes:{'Pikachu Varsity Jacket':'H','Pikachu (Worlds 2025)':'M'}}});
});

test('autocomplete renders beyond eight with deterministic canonical deduplication',()=>{
  const items=Array.from({length:30},(_,index)=>({
    name:`Pikachu Variant ${index+1}`,
    dn:`Pikachu Variant ${index+1}`,
    no:25,
    catalogId:`pokemon:25:test:${index+1}`
  }));
  items.push({...items[0],name:'Old Pikachu Variant One',legacyAliases:['Old Pikachu Variant One']});
  const results=ranking.rankAutocompleteItems(items,'pika');
  assert.equal(matching.AC_RESULT_LIMIT,200);
  assert.equal(results.length,30);
  assert.equal(results.filter(item=>item.catalogId===items[0].catalogId).length,1);
  assert.ok(results[8]);
  assert.ok(results[29]);
});

test('autocomplete ranks exact display, exact alias, prefix, word-prefix, then substring',()=>{
  const items=[
    {name:'one',dn:'Pikachu',catalogId:'one'},
    {name:'two',dn:'Raichu',catalogId:'two',searchAliases:['Pikachu']},
    {name:'three',dn:'Pikachu Libre',catalogId:'three'},
    {name:'four',dn:'Costume Pikachu',catalogId:'four'},
    {name:'five',dn:'Superpikachu',catalogId:'five'}
  ];
  assert.deepEqual(JSON.parse(JSON.stringify(ranking.rankAutocompleteItems(items,'pikachu').map(item=>item.catalogId))),['one','two','three','four','five']);
});

test('numeric, alias and name searches keep priority, natural order and per-query isolation',()=>{
  const items=[
    {name:'Moon 10',dn:'Moon 10',no:251},
    {name:'Moon 2',dn:'Moon 2',no:251},
    {name:'Moon',dn:'Moon',no:25},
    {name:'Sunny',dn:'Sunny',legacyAliases:['Moon'],no:9},
    {name:'Year 25',dn:'Year 25',no:14},
    {name:'Éclair',dn:'Éclair',no:5,searchAliases:['Lune 2']}
  ];
  const ids=(query,options)=>Array.from(ranking.rankAutocompleteItems(items,query,options),v=>v.name);
  assert.deepEqual(ids('25'),['Moon','Moon 2','Moon 10','Year 25']);
  assert.deepEqual(ids('moon'),['Moon','Sunny','Moon 2','Moon 10']);
  assert.deepEqual(ids('moOn',{alphaTieBreak:false}),['Moon','Sunny','Moon 10','Moon 2']);
  assert.deepEqual(ids('moon',{limit:2}),['Moon','Sunny']);
  assert.deepEqual(ids('LUNE 2'),['Éclair']);
  assert.deepEqual(ids('eclair'),['Éclair']);
  assert.deepEqual(ids('  '),[]);
  items[3].legacyAliases=['Sun'];
  assert.deepEqual(ids('moon'),['Moon','Moon 2','Moon 10']);
  assert.deepEqual(ids('sun'),['Sunny']);
  assert.deepEqual(ids('25'),['Moon','Moon 2','Moon 10','Year 25']);
});

test('numbered forms match complete tokens while localized Dex numbers select the species',()=>{
  const rows=[
    {no:2,name:'Ivysaur',dn:'Ivysaur'},
    {no:327,name:'Spinda',dn:'Spinda'},
    ...[1,2,3,7].map(n=>({no:327,name:'Spinda (Form '+n+')',dn:'Spinda (Form '+n+')'})),
    {no:25,name:'Pikachu',dn:'Pikachu'},
    {no:25,name:'Pikachu (Worlds 2025)',dn:'Pikachu (Worlds 2025)'},
    {no:233,name:'Porygon2',dn:'Porygon2'}
  ];
  const result=q=>Array.from(ranking.rankAutocompleteItems(rows,q),row=>row.name);
  for(const query of ['Spinda2','Spinda 2','2 Spinda','Spinda Form 2'])assert.deepEqual(result(query),['Spinda (Form 2)'],query);
  assert.deepEqual(result('Spinda 7'),['Spinda (Form 7)']);
  assert.deepEqual(result('spinda 9'),[]);
  assert.deepEqual(result('notlisted 25'),[]);
  assert.deepEqual(result('porygon2'),['Porygon2']);
  assert.deepEqual(result('pika 2025'),['Pikachu (Worlds 2025)']);
  for(const q of ['#0025','No. 025','Nr. 025','Nº 025','図鑑番号２５','Pokédex 025','25 Pika','Pikachu #25','Pikachu0025']){
    assert.deepEqual(result(q),['Pikachu','Pikachu (Worlds 2025)'],q);
  }
});

test('autocomplete stays bounded and fast for a realistic broad result set',t=>{
  const items=Array.from({length:1000},(_,index)=>({name:`Pikachu ${index}`,dn:`Pikachu ${index}`,no:25,catalogId:`test:${index}`}));
  const started=performance.now(),results=ranking.rankAutocompleteItems(items,'pika'),elapsed=performance.now()-started;
  assert.equal(results.length,200);
  assert.ok(elapsed<100,`ranking took ${elapsed.toFixed(2)}ms`);
  t.diagnostic(`1,000-item broad query: ${elapsed.toFixed(2)}ms`);
});

test('Find by Pokemon keyboard contract traverses and scrolls the full rendered set',()=>{
  const start=html.indexOf('function favoriteBrowseCatalog'),end=html.indexOf('function favoriteLookupModel',start);
  assert.ok(start>=0&&end>start);
  const block=html.slice(start,end);
  assert.doesNotMatch(block,/limit\s*:\s*8/);
  assert.match(block,/rankAutocompleteItems\(favoriteBrowseCatalog\(\),query\)/);
  assert.match(block,/event\.key==='Enter'/);
  assert.match(block,/event\.key==='Escape'/);
  assert.match(block,/data-favorite-action="select-browse" data-favorite-index="\$\{index\}"/);
  assert.match(html,/favoriteAction==='select-browse'/);
  const menuRules=source('css/app.css').match(/\.favorite-browse-search \.ac-dropdown\s*\{([^{}]*)\}/);
  assert.ok(menuRules,'missing Pokémon search menu rule');
  const props=Object.fromEntries(menuRules[1].split(';').filter(Boolean).map(rule=>rule.split(':').map(s=>s.trim())));
  assert.equal(props['z-index'],'350');
  assert.equal(props['max-height'],'var(--trainer-suggestion-max-height,min(420px,52vh))');
  assert.equal(props['overscroll-behavior'],'contain');
  assert.match(html,/\.ac-dropdown\{[^}]*overflow-y:auto/);

  // Run the actual combobox and its renderer. The list should scroll within
  // its viewport in both directions, including a wrap past either end.
  const {appFunction}=require('./helpers/application-source.cjs');
  const suggestions=Array.from({length:200},(_,i)=>({dn:'Pikachu '+i}));
  const state={suggestions,focusIndex:0},input={setAttribute(key,value){this[key]=value;}};
  const heights=suggestions.map((_,i)=>i%3===0?64:48);
  const positions=[0];
  for(const h of heights)positions.push(positions.at(-1)+h);
  const menu={
    clientTop:1,clientHeight:145,scrollTop:0,
    getBoundingClientRect:()=>({top:100}),
    querySelector(selector){
      assert.equal(selector,'[aria-selected="true"]');
      const selected=this.innerHTML.match(/<button [^>]*aria-selected="true"[^>]*>/g);
      assert.equal(selected?.length,1);
      const id=selected[0].match(/\bid="([^"]+)"/)[1];
      assert.equal(id,input['aria-activedescendant']);
      const i=state.focusIndex,top=101+positions[i]-this.scrollTop;
      return {getBoundingClientRect:()=>({top,bottom:top+heights[i]})};
    }
  };
  let picked=-1,closed=false;
  const context=vm.createContext({
    favoriteBrowseState:state,escHtml:String,
    document:{getElementById:id=>{assert.equal(id,'favorite-browse-suggestions');return menu;}},
    selectFavoriteBrowsePokemon:i=>{picked=i;},closeFavoriteBrowseSuggestions:()=>{closed=true;}
  });
  const keydown=vm.runInContext(['favoriteBrowseSuggestionHtml','revealSelectedSuggestion','favoriteBrowseKeydown']
    .map(appFunction).join('\n')+'\nfavoriteBrowseKeydown',context);
  function press(key){
    let prevented=false;
    keydown({key,currentTarget:input,preventDefault(){prevented=true;}});
    assert.ok(prevented,key);
  }
  function move(key,i){
    press(key);
    assert.equal(state.focusIndex,i);
    assert.equal(input['aria-activedescendant'],'favorite-browse-option-'+i);
    assert.equal(menu.innerHTML.match(/role="option"/g).length,suggestions.length);
    assert.ok(positions[i]>=menu.scrollTop,key+' clipped the top of '+i);
    assert.ok(positions[i+1]<=menu.scrollTop+menu.clientHeight,key+' clipped the bottom of '+i);
    assert.ok(menu.scrollTop>=0&&menu.scrollTop<=positions.at(-1)-menu.clientHeight);
  }
  for(let i=1;i<suggestions.length;i++)move('ArrowDown',i);
  press('Enter');assert.equal(picked,199);
  move('ArrowDown',0);
  for(let i=suggestions.length-1;i>=0;i--)move('ArrowUp',i);
  press('Escape');assert.ok(closed);
});

test('Favorites arrows preserve loaded options and rebuild stale or failed suggestions',()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  const suggestions=[{dn:'Pikachu'},{dn:'Raichu'}];
  const state={suggestions,focusIndex:0};
  const option=index=>{
    const classes=new Set(index===0?['focused']:[]);
    return {
      id:'favorite-browse-option-'+index,dataset:{favoriteIndex:String(index)},
      classList:{contains:name=>classes.has(name),add:name=>classes.add(name),remove:name=>classes.delete(name)},
      selected:String(index===0),getAttribute(){return this.selected;},
      setAttribute(name,value){assert.equal(name,'aria-selected');this.selected=value;}
    };
  };
  const options=suggestions.map((_,index)=>option(index));
  const box={children:options,querySelector:selector=>selector==='.pc-sprite-placeholder.load-failed'&&box.failed};
  const input={setAttribute(name,value){this[name]=value;}};
  const locale={getLocale:()=>'en'};
  const context=vm.createContext({
    favoriteBrowseState:state,favoriteBrowseCatalogCache:{locale:'en'},i18nCore:locale,escHtml:String,
    document:{getElementById:()=>box},revealSelectedSuggestion:()=>{}
  });
  const keydown=vm.runInContext(['favoriteBrowseSuggestionHtml','favoriteBrowseKeydown']
    .map(appFunction).join('\n')+'\nfavoriteBrowseKeydown',context);
  const press=key=>keydown({key,currentTarget:input,preventDefault(){}});
  for(const [key,index] of [['ArrowUp',1],['ArrowDown',0]]){
    press(key);
    assert.equal(box.innerHTML,undefined);
    assert.equal(input['aria-activedescendant'],options[index].id);
    assert.deepEqual(options.map(row=>row.selected),index?['false','true']:['true','false']);
    assert.deepEqual(options.map(row=>row.classList.contains('focused')),index?[false,true]:[true,false]);
  }
  for(const stale of ['failed','locale','selection','count']){
    state.focusIndex=0;
    box.children=[option(0),option(1)];
    box.failed=stale==='failed';
    locale.getLocale=()=>stale==='locale'?'ja':'en';
    if(stale==='selection')box.children[1].selected='true';
    if(stale==='count')box.children.pop();
    box.innerHTML='';
    press('ArrowDown');
    assert.match(box.innerHTML,/id="favorite-browse-option-1" aria-selected="true"/,stale);
    assert.equal(box.innerHTML.match(/aria-selected="true"/g).length,1);
  }
});

test('indexed legacy alias lookups preserve every reviewed stored ID and return independent arrays',()=>{
 const rows=JSON.parse(source('js/domain/pokemonKeys.js').match(/const REVIEWED_PICKER_ALIASES=Object.freeze\((\[.*?\])\);/s)[1]);
 for(const row of rows){
  assert.deepEqual(Array.from(catalog.legacyCatalogIds(row.id)),Object.values(row.old));
  const copy=catalog.legacyCatalogIds(row.id);copy.length=0;assert.equal(catalog.legacyCatalogIds(row.id).length,Object.keys(row.old).length);
  for(const [name,id] of Object.entries(row.old)){assert.equal(catalog.legacyCatalogIdForName(name),id);assert.equal(catalog.legacyCatalogIdForName(' '+name.toUpperCase()+' '),id);}
  const entries=Object.keys(row.old).map(name=>({no:row.no,name})),merged=catalog.canonicalizeEntries(entries);assert.equal(merged.length,1);assert.equal(merged[0].name,row.primary);assert.equal(merged[0].catalogId,row.id);
 }
 assert.equal(catalog.legacyCatalogIdForName('Unreviewed future costume'),'');assert.deepEqual(Array.from(catalog.legacyCatalogIds('unknown')),[]);
});

test('locale-independent catalogue normalization preserves previous English casing',()=>{
 const names=Object.values(dataWindow.POGO_TRADE_DB).filter(Array.isArray).flatMap(rows=>rows.flatMap(e=>[e.name,e.displayName])).concat(['İstanbul','IıΣςßẞKＦＯＯ','  ピカチュウ  ',null,0]);
 for(const value of names)assert.equal(catalog.normalizeCatalogKey(value),String(value||'').normalize('NFKC').trim().toLocaleLowerCase('en-US'));
});
