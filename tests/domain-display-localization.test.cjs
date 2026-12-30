const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {gzipSync,brotliCompressSync}=require('node:zlib');
const {performance}=require('node:perf_hooks');
const path=require('node:path');
const vm=require('node:vm');

const root=path.join(__dirname,'..');
const html=require('../scripts/lib/frontend-source.cjs').readFrontendSource(root);
function source(file){return readFileSync(path.join(root,file),'utf8');}
function load(files){
  const window={};const context=vm.createContext({window,Intl,URL});
  for(const file of files)vm.runInContext(source(file),context,{filename:file});
  return window;
}
const window=load([
  'js/i18n/pokemonNames/catalog.js','js/i18n/pokemonNames/variants.js','js/i18n/pokemonNames/structuredForms.js','js/i18n/pokemonNames/core.js','js/i18n/eventLabels/currentTitles.js','js/i18n/eventLabels/core.js',
  'js/domain/autocompleteText.js','js/domain/autocompleteMatching.js','js/domain/eventPresentation.js'
]);
const pokemon=window.PogoI18n.pokemonNames;
const events=window.PogoI18n.eventLabels;
const matching=window.PogoDomain.autocompleteMatching;
const dataWindow={};vm.runInNewContext(source('data.js'),{window:dataWindow});
const appEntries=['wishlist','dynamax','gmax','costumes'].flatMap(key=>dataWindow.POGO_TRADE_DB[key]);
const appSpeciesIds=[...new Set(appEntries.map(entry=>Number(entry.no)))].sort((a,b)=>a-b);

test('Pokemon display lookup uses stable species and variant identity',()=>{
  const entry={no:25,name:'Pikachu',displayName:'Pikachu'};
  assert.deepEqual(JSON.parse(JSON.stringify(pokemon.identity(entry))),{speciesId:25,variantId:'Pikachu'});
  assert.equal(pokemon.displayName(entry,{locale:'ja'}),'ピカチュウ');
  assert.equal(pokemon.displayName(entry,{locale:'es-MX'}),'Pikachu');
  assert.equal(pokemon.displayName(entry,{locale:'de-DE'}),'Pikachu');
  assert.deepEqual(entry,{no:25,name:'Pikachu',displayName:'Pikachu'});
});

test('Pokemon names fall back through base locale, English, and safe original labels',()=>{
  assert.equal(pokemon.displayName({no:150,name:'Mewtwo',displayName:'Mewtwo'},{locale:'de-AT'}),'Mewtu');
  assert.equal(pokemon.displayName({no:999,name:'FutureMon',displayName:'Future Mon'},{locale:'ja'}),'Future Mon');
  assert.equal(pokemon.displayName({no:25,name:'Pikachu Costume 2020',displayName:'Pikachu Costume 2020'},{locale:'ja'}),'Pikachu Costume 2020');
  assert.equal(pokemon.displayName({no:25,name:'Pikachu',displayName:'Pikachu'},{locale:'fr'}),'Pikachu');
});

test('regional forms use locale-aware templates without changing canonical keys',()=>{
  const alolan={no:37,name:'A-Vulpix',displayName:'A-Vulpix'};
  assert.equal(pokemon.displayName(alolan,{locale:'ja'}),'アローラのすがた ロコン');
  assert.equal(pokemon.displayName(alolan,{locale:'es'}),'Vulpix (forma de Alola)');
  assert.equal(pokemon.displayName(alolan,{locale:'de'}),'Vulpix (Alola-Form)');
  assert.equal(pokemon.identity(alolan).variantId,'A-Vulpix');
});

test('structured official variants localize while app-specific costumes preserve canonical descriptors',()=>{
  const examples=[
    [{no:666,name:'Garden',displayName:'Vivillon (Garden)'},'ja','ビビヨン（ていえんのもよう）','full'],
    [{no:978,name:'Tatsugiri (Curly)',displayName:'Tatsugiri (Curly)'},'ja','シャリタツ（そったすがた）','full'],
    [{no:741,name:"Oricorio (Pa'u)",displayName:"Oricorio (Pa'u)"},'es','Oricorio (Estilo Plácido)','full'],
    [{no:676,name:'Furfrou (Heart)',displayName:'Furfrou (Heart)'},'de','Coiffwaff (Herzchenschnitt)','full'],
    [{no:479,name:'Rotom (Wash)',displayName:'Rotom (Wash)'},'ja','ウォッシュロトム','full'],
    [{no:201,name:'Unown (A)',displayName:'Unown (A)'},'de','Icognito (A)','full'],
    [{no:25,name:'Pikachu (Ethan)',displayName:'Pikachu (Ethan)'},'ja','ピカチュウ（Ethan）','partial']
  ];
  for(const[entry,locale,label,status]of examples){
    const before=JSON.stringify(entry),resolved=pokemon.resolveDisplayName(entry,{locale});
    assert.equal(resolved.text,label,`${locale} ${entry.name}`);assert.equal(resolved.status,status);assert.equal(JSON.stringify(entry),before);
  }
});

test('structured form supplements localize official terminology without changing identity',()=>{
  const examples=[
    [{no:128,name:'P-Tauros (Aqua)',displayName:'P-Tauros (Aqua)'},'ja','ケンタロス（パルデアのすがた・ウォーター種）'],
    [{no:128,name:'P-Tauros (Blaze)',displayName:'P-Tauros (Blaze)'},'es','Tauros (Forma de Paldea · variedad ardiente)'],
    [{no:128,name:'P-Tauros (Combat)',displayName:'P-Tauros (Combat)'},'de','Tauros (Paldea-Form · Kampfvariante)'],
    [{no:978,name:'Tatsugiri (Droopy)',displayName:'Tatsugiri (Droopy)'},'es','Tatsugiri (Forma Lánguida)'],
    [{no:978,name:'Tatsugiri (Stretchy)',displayName:'Tatsugiri (Stretchy)'},'de','Nigiragi (Langgestreckte Form)'],
    [{no:854,name:'Sinistea (Antique)',displayName:'Sinistea (Antique)'},'ja','ヤバチャ（しんさくフォルム）'],
    [{no:386,name:'Deoxys (Attack)',displayName:'Deoxys (Attack)'},'es','Deoxys (Forma Ataque)'],
    [{no:487,name:'Giratina (Origin)',displayName:'Giratina (Origin)'},'de','Giratina (Urform)'],
    [{no:492,name:'Shaymin (Sky)',displayName:'Shaymin (Sky)'},'ja','シェイミ（スカイフォルム）'],
    [{no:720,name:'Hoopa (Unbound)',displayName:'Hoopa (Unbound)'},'es','Hoopa Desatado'],
    [{no:745,name:'Lycanroc (Dusk)',displayName:'Lycanroc (Dusk)'},'de','Wolwerock (Zwielichtform)']
  ];
  for(const[entry,locale,label]of examples){
    const identity=JSON.parse(JSON.stringify(pokemon.identity(entry)));
    assert.equal(pokemon.resolveDisplayName(entry,{locale}).text,label,`${locale} ${entry.name}`);
    assert.deepEqual(JSON.parse(JSON.stringify(pokemon.identity(entry))),identity);
    assert.equal(identity.variantId,entry.name);
  }
  assert.equal(pokemon.structuredFormSource.kind,'curated-official-form-supplement');
});

test('all 1523 canonical entries have measurable full partial and fallback coverage',()=>{
  const expected={ja:{full:1252,partial:271,fallback:0},es:{full:1211,partial:312,fallback:0},de:{full:1248,partial:275,fallback:0}};
  for(const locale of ['ja','es','de']){
    const report=JSON.parse(JSON.stringify(pokemon.variantCoverage(appEntries,locale)));
    assert.equal(report.total,1523);assert.deepEqual({full:report.full,partial:report.partial,fallback:report.fallback},expected[locale]);
    assert.equal(report.categories['app-specific-costume'].partial,269);
    assert.equal(report.categories['vivillon-pattern'].total,20);
    assert.equal(report.categories['gigantamax'].total,31);
  }
  assert.equal(pokemon.variantSource.mappedEntries,143);
  assert.equal(pokemon.variantSource.gitBlobShas.names,'b178676a000d8e162536a7270961a8083096ba2d');
});

test('ordinary display shortcuts respect locale subtags, exact species, normalized aliases and changed entries',()=>{
  const checks=[
    [{no:1,name:'Bulbasaur'},'Bisasam'],
    [{no:1,name:'alias',dn:'Bulbasaur'},'Bisasam'],
    [{no:1,name:'ＢＵＬＢＡＳＡＵＲ'},'Bisasam'],
    [{no:83,name:'Farfetch’d'},'Porenta'],
    [{no:29,name:'Nidoran_F'},'Nidoran♀'],
    [{no:32,name:'Nidoran-M'},'Nidoran♂']
  ];
  for(const [entry,name] of checks){
    for(const locale of ['de','de-DE',' DE_at ']){
      const resolved=pokemon.resolveDisplayName(entry,{locale});
      assert.equal(resolved.category,'ordinary-species',entry.name);
      assert.equal(resolved.status,'full');
      assert.equal(resolved.text,name);
      assert.equal(pokemon.searchLabels(entry,{locale})[0],name);
    }
    assert.equal(pokemon.displayName(entry,{locale:'unknown'}),entry.dn||entry.name);
  }
  const entry={no:83,name:'Farfetch’d'};
  assert.equal(pokemon.displayName(entry,{locale:'de'}),'Porenta');
  entry.name='G-Farfetchd';
  assert.equal(pokemon.displayName(entry,{locale:'de'}),'Porenta (Galar-Form)');
  entry.name='Unlisted';
  assert.equal(pokemon.resolveDisplayName(entry,{locale:'de'}).status,'fallback');
  assert.equal(pokemon.displayName(entry,{locale:'de'}),'Unlisted');
});

test('trainer-first display transformations stay within conservative timing budgets',t=>{
  const measure=fn=>{const started=performance.now();fn();return performance.now()-started;};
  const myListMs=measure(()=>appEntries.map(entry=>({
    name:pokemon.displayName(entry,{locale:'ja'}),
    search:pokemon.searchLabels(entry,{locale:'ja'}).join(' ')
  })).sort((a,b)=>a.name.localeCompare(b.name,'ja')));
  const localeSwitchMs=measure(()=>{
    for(const locale of ['en','ja','de','es'])appEntries.map(entry=>pokemon.displayName(entry,{locale}));
  });
  const now=Date.now(),eventsFixture=Array.from({length:180},(_,index)=>({
    eventID:`fixture-${index}`,
    eventType:index%3===0?'raid-hour':index%3===1?'max-battles':'research',
    name:`Fixture ${index}`,
    start:new Date(now+(index-20)*3600000).toISOString(),
    end:new Date(now+(index-19)*3600000).toISOString()
  }));
  const eventsMs=measure(()=>window.PogoDomain.eventPresentation.prepareEvents(eventsFixture,{now,filter:'all'}));
  assert.ok(myListMs<250,`My List display model took ${myListMs.toFixed(2)}ms`);
  assert.ok(eventsMs<100,`Events presentation model took ${eventsMs.toFixed(2)}ms`);
  assert.ok(localeSwitchMs<250,`four-locale switch model took ${localeSwitchMs.toFixed(2)}ms`);
  t.diagnostic(`My List display/search/sort model: ${myListMs.toFixed(2)}ms`);
  t.diagnostic(`Events grouping/sort model: ${eventsMs.toFixed(2)}ms`);
  t.diagnostic(`four-locale active-label model: ${localeSwitchMs.toFixed(2)}ms`);
});

test('Max search markers stay distinct across localized spellings and adjacent Japanese names',()=>{
  const d={no:6,name:'Charizard (Dynamax)',dn:'リザードン（Dynamax）'};
  const g={no:6,name:'Charizard (Gigantamax)',dn:'リザードン（キョダイマックスのすがた）'};
  for(const text of ['d-max charizard','Charizard Dinamax','ダイマックスリザードン','リザードン ダイマックス']){
    assert.ok(matching.acMatchScore(d,text)>=0,text);
    assert.equal(matching.acMatchScore(g,text),-1,text);
  }
  for(const text of ['G-Max Charizard','Charizard Gigamax','Gigadynamax Charizard','キョダイマックスリザードン']){
    assert.ok(matching.acMatchScore(g,text)>=0,text);
    assert.equal(matching.acMatchScore(d,text),-1,text);
  }
});

test('localized and English Pokemon names remain searchable together',()=>{
  const entry={no:1,name:'Bulbasaur',displayName:'Bulbasaur'};
  const item={name:entry.name,dn:pokemon.displayName(entry,{locale:'ja'}),no:entry.no};
  item.search=window.PogoDomain.autocompleteText.normalizeAcText(pokemon.searchLabels(entry,{locale:'ja'}).join(' '));
  assert.notEqual(matching.acMatchScore(item,'フシギダネ'),-1);
  assert.notEqual(matching.acMatchScore(item,'Bulbasaur'),-1);
  assert.equal(item.name,'Bulbasaur');
});

test('localized variants remain searchable by localized label species English canonical and dex',()=>{
  const entry={no:666,name:'Garden',displayName:'Vivillon (Garden)'},labels=pokemon.searchLabels(entry,{locale:'ja'});
  const item={name:entry.name,dn:pokemon.displayName(entry,{locale:'ja'}),no:entry.no,search:window.PogoDomain.autocompleteText.normalizeAcText(labels.join(' '))};
  for(const query of ['ビビヨン','ていえんのもよう','Vivillon','Garden','666'])assert.notEqual(matching.acMatchScore(item,query),-1,query);
});

test('coverage reports are explicit and do not claim a complete catalog',()=>{
  const entries=[{no:1},{no:25},{no:2000}];
  for(const locale of ['en','ja','es','de']){
    const report=pokemon.coverage(entries,locale);
    assert.equal(report.translatedSpecies,2);
    assert.equal(report.totalSpecies,3);
    assert.equal(report.complete,false);
  }
});

test('generated catalogs completely cover every stable species ID in data.js',()=>{
  assert.equal(appEntries.length,1523);
  const evolved=dataWindow.POGO_TRADE_DB.dynamax.filter(e=>e.no===678);
  assert.equal(evolved.length,1);
  assert.equal(evolved[0].name,'Meowstic');
  for(const [locale,label] of Object.entries({en:'Meowstic',ja:'ニャオニクス',es:'Meowstic',de:'Psiaugon'})){
    assert.equal(pokemon.displayName(evolved[0],{locale}),label);
    assert.ok(pokemon.searchLabels(evolved[0],{locale}).includes(label));
  }
  assert.equal(appSpeciesIds.length,943);
  assert.equal(appEntries.filter(entry=>!Number.isInteger(Number(entry.no))||Number(entry.no)<=0).length,0);
  for(const locale of ['en','ja','es','de']){
    const catalog=window.PogoPokemonNameCatalogs[locale],keys=Object.keys(catalog);
    assert.equal(keys.length,1025,`${locale} source catalog`);
    assert.equal(new Set(keys).size,keys.length,`${locale} duplicate mapping`);
    assert.equal(appSpeciesIds.filter(id=>!String(catalog[id]||'').trim()).length,0,`${locale} missing app species`);
    assert.deepEqual(JSON.parse(JSON.stringify(pokemon.coverage(appEntries,locale))),{locale,translatedSpecies:943,totalSpecies:943,fallbackSpecies:0,complete:true});
  }
  assert.deepEqual(JSON.parse(JSON.stringify(window.PogoPokemonNameCatalogSource)),{
    repository:'PokeAPI/pokeapi',path:'data/v2/csv/pokemon_species_names.csv',gitBlobSha:'44954a1248493d8cc336f121ce5cce394cee9ac0',retrievedAt:'2026-08-06',sourceSpecies:1025,languageIds:{ja:1,de:6,es:7,en:9}
  });
});

test('official examples, accents, gender symbols, aliases, and numeric lookup remain searchable',()=>{
  const examples=[
    [{no:1,name:'Bulbasaur',displayName:'Bulbasaur'},'ja','フシギダネ','Bulbasaur'],
    [{no:635,name:'Hydreigon',displayName:'Hydreigon'},'de','Trikephalo','Hydreigon'],
    [{no:669,name:'Flabébé',displayName:'Flabébé'},'es','Flabébé','Flabebe'],
    [{no:29,name:'Nidoran-F',displayName:'Nidoran-F'},'ja','ニドラン♀','Nidoran-F']
  ];
  for(const[entry,locale,localized,englishQuery]of examples){
    const search=window.PogoDomain.autocompleteText.normalizeAcText(pokemon.searchLabels(entry,{locale}).join(' '));
    const item={name:entry.name,dn:pokemon.displayName(entry,{locale}),no:entry.no,search};
    assert.equal(item.dn,localized);
    assert.notEqual(matching.acMatchScore(item,localized),-1);
    assert.notEqual(matching.acMatchScore(item,englishQuery),-1);
    assert.notEqual(matching.acMatchScore(item,String(entry.no)),-1);
  }
});

test('repeated locale switching changes labels but never stable Pokemon identity',()=>{
  const entry={no:150,name:'Mewtwo',displayName:'Mewtwo'},identity=JSON.stringify(pokemon.identity(entry));
  const labels=['en','ja','de','es','en'].map(locale=>pokemon.displayName(entry,{locale}));
  assert.deepEqual(labels,['Mewtwo','ミュウツー','Mewtu','Mewtwo','Mewtwo']);
  for(const locale of ['en','ja','de','es','en'])assert.equal(JSON.stringify(pokemon.identity(entry)),identity);
  assert.deepEqual(entry,{no:150,name:'Mewtwo',displayName:'Mewtwo'});
});

test('event localization uses stable IDs and selected, base, English, then source fallback',()=>{
  const event={id:'community-day-2026-08',title:{en:'August Community Day',ja:'8月のコミュニティ・デイ'},summary:{en:'Official source summary'},eventType:'community-day'};
  assert.equal(events.eventId(event),'community-day-2026-08');
  assert.equal(events.title(event,'ja-JP'),'8月のコミュニティ・デイ');
  assert.equal(events.title(event,'de-DE'),'August Community Day');
  assert.equal(events.summary(event,'es'),'Official source summary');
  assert.equal(events.title({eventID:'source-1',name:'English source title'},'ja'),'English source title');
});

test('event type and structured bonus labels localize without rewriting prose',()=>{
  assert.equal(events.typeLabel('raid-day','ja'),'レイド・デイ');
  assert.equal(events.typeLabel('spotlight hour','es'),'Hora del Pokémon destacado');
  assert.equal(events.bonusLabel('stardust-bonus','de'),'Sternenstaub-Bonus');
  const sourceEvent={eventID:'one',name:'Source title',description:'Untranslated source prose'};
  assert.equal(events.localizeEvent(sourceEvent,'ja').localizedSummary,'Untranslated source prose');
  assert.equal(events.bonusLabel('unknown_future_bonus','ja'),'');
});

test('recurring event titles compose only from exact species and locale templates',()=>{
  const spotlight={eventID:'spotlight-1',eventType:'pokemon-spotlight-hour',name:'Delibird Spotlight Hour'};
  assert.equal(events.title(spotlight,'ja'),'デリバードのスポットライトアワー');
  assert.equal(events.title(spotlight,'es'),'Hora del Pokémon destacado: Delibird');
  assert.equal(events.title(spotlight,'de'),'Rampenlicht-Stunde mit Botogel');
  assert.equal(events.title({eventID:'cd-1',eventType:'community-day',name:'Nickit Community Day'},'de'),'Community Day mit Kleptifux');
  assert.equal(events.title({eventID:'max-1',eventType:'max-mondays',name:'Dynamax Beldum during Max Monday'},'ja'),'マックスマンデー：ダイマックスダンバル');
  assert.equal(events.title({eventID:'unique-1',eventType:'pokemon-go-fest',name:'Pokémon GO Fest 2026: Mega Finale'},'ja'),'Pokémon GO Fest 2026: Mega Finale');
  assert.equal(events.title({eventID:'multi-1',eventType:'raid-hour',name:'Uxie, Mesprit, and Azelf Raid Hour'},'de'),'Raid-Stunde mit Selfe, Vesprit und Tobutz');
});

test('official event maps win while English-only maps and prose fall back cleanly',()=>{
  const official={eventID:'mapped',title:{en:'Official English',ja:'公式タイトル'},summary:{en:'English prose',de:'Deutscher Text'}};
  assert.deepEqual(JSON.parse(JSON.stringify(events.titleResolution(official,'ja'))),{text:'公式タイトル',status:'official-localized',stableId:'mapped',ambiguous:false});
  assert.deepEqual(JSON.parse(JSON.stringify(events.titleResolution(official,'es'))),{text:'Official English',status:'english-fallback',stableId:'mapped',ambiguous:false});
  assert.equal(events.summary(official,'de'),'Deutscher Text');
  assert.equal(events.summary(official,'es'),'English prose');
});

test('locale switching rerenders active shares and never publishes or mutates stored identities',()=>{
  const change=html.slice(html.indexOf('function changeInterfaceLocale'),html.indexOf('let trainerSuggestionTimer'));
  const share=html.slice(html.indexOf('function refreshSharedLanguage()'),html.indexOf('function changePokemonGoSearchLocale('));
  assert.match(change,/refreshSharedLanguage\(\);/);
  assert.match(share,/if\(!view\.notice\)return renderShareView\(view\.username,view\.type\)/);
  assert.match(change,/active==='mylist'.*renderMyList\(\)/s);
  assert.match(change,/active==='schedule'.*renderEventsOnly\(\)/s);
  assert.doesNotMatch(change,/renderBrowse\(\)/);
  assert.doesNotMatch(change,/eventTypeFilter\s*=/);
  assert.match(change,/trainer-organizer-modal[\s\S]*renderTrainerOrganizer\(\)/);
  assert.doesNotMatch(change,/resetTrainerOrganizerState\(\)/);
  assert.doesNotMatch(change+share,/loadPublicShareData|ensureShareViewSubscriptions|requestPublicSharePublication|publishPublicShareNow|writeList|queueSync|set\(ref/);
  assert.match(html,/function addPokemonEntryAliases[\s\S]*entry\.legacyAliases/);
  assert.match(html,/srcArr\.forEach\(e=>addPokemonEntryAliases\(e,dispMap,noMap\)\)/);
});

test('My List refreshes after locale loading and rebuilds only a mounted legacy picker',async()=>{
  const calls=[];
  let input=null,active='mylist';
  const context={
    window:{__pogoEnsureLocale:async()=>{await Promise.resolve();input={};}},
    document:{getElementById:id=>id==='ac-input'?input:null},
    i18nCore:{setLocale:locale=>calls.push(locale)},
    draftRecovery:{render(){}},cur:'Trainer',activeTabName:()=>active,
    _activeDiff:null,_activeTradeMatch:null,
    buildAcItems:()=>calls.push('picker'),renderMyList:()=>calls.push('list'),
    renderEventsOnly:()=>calls.push('schedule'),
    requestFormOpen:()=>false,loginUserSuggestionsShouldOpen:()=>false,
    populateLoginUsers:()=>calls.push('login'),
    renderInterimProductLabels(){},updateAvatarPreview(){},renderSafeTransferOutput(){},
    refreshSyncUi(){},refreshSharedLanguage(){},requestAnimationFrame(){},reportLanguageChoice(){}
  };
  const change=html.slice(html.indexOf('async function changeInterfaceLocale'),html.indexOf('let trainerSuggestionTimer'));
  vm.runInNewContext(change,context);
  await context.changeInterfaceLocale('ja');
  assert.deepEqual(calls,['ja','picker','list']);
  context.window.__pogoEnsureLocale=async()=>{input=null;};
  await context.changeInterfaceLocale('de');
  assert.deepEqual(calls,['ja','picker','list','de','list']);
  context.window.__pogoEnsureLocale=async()=>{input={};active='schedule';};
  await context.changeInterfaceLocale('es');
  context.cur=null;
  await context.changeInterfaceLocale('en');
  assert.deepEqual(calls,['ja','picker','list','de','list','es','schedule','en','login']);
});

test('event cache stays source-faithful and locale changes neither refetch nor rewrite it',()=>{
  const fetchBlock=html.slice(html.indexOf('async function fetchPogoEvents'),html.indexOf('function currentEvents'));
  const change=html.slice(html.indexOf('function changeInterfaceLocale'),html.indexOf('let trainerSuggestionTimer'));
  assert.match(fetchBlock,/localStorage\.setItem\(EVENT_CACHE_KEY,JSON\.stringify\(\{t:Date\.now\(\),data:next\}\)\)/);
  assert.doesNotMatch(fetchBlock,/eventLabelsI18n|localizedTitle|pokemonDisplayName/);
  assert.doesNotMatch(change,/fetchPogoEvents|EVENT_CACHE_KEY|localStorage\.setItem/);
  assert.match(html,/eventAllSchedule\?eventPresentationDomain\.prepareEvents\(allEvents,\{filter:eventTypeFilter\}\):eventSelectedDaySections\(allEvents\)/);
  const {appFunction}=require('./helpers/application-source.cjs');
  const badges=appFunction('eventBadgeForPokemon');
  const banner=appFunction('renderEventBanner');
  assert.match(badges,/eventLabelsI18n\.typeLabel/);
  assert.doesNotMatch(badges,/>⚔ Raid<|>⏰ Spotlight<|>🎉 Event</);
  assert.match(banner,/i18nCore\.formatRelativeTime\(daysLeft,'day'\)/);
  assert.doesNotMatch(banner,/day\$\{daysLeft===1/);
});

test('all Pokemon render surfaces route displayed labels through the resolver',()=>{
  for(const pattern of [
    /function pokemonDisplayName[\s\S]*pokemonNamesI18n\.displayName/,
    /buildAcItems[\s\S]*pokemonSearchLabels/,
    /renderMyList[\s\S]*pokemonDisplayName/,
    /renderBrowse[\s\S]*pokemonDisplayName/,
    /renderShareView[\s\S]*pokemonDisplayName/,
    /function productShareImageDetails[\s\S]*entry\.dn\|\|entry\.name/,
    /function productDeclarations[\s\S]*pokemonDisplayName/,
    /function addPokemonEntryAliases[\s\S]*pokemonDisplayName\(entry\)/
  ])assert.match(html,pattern);
});

test('catalog asset remains bounded and offline-precacheable',()=>{
  const catalog=Buffer.from(source('js/i18n/pokemonNames/catalog.js'));
  const release=source('js/domain/clientRelease.js').match(/RELEASE_ID='([^']+)'/)?.[1];
  assert.ok(catalog.length<100000,`catalog bytes ${catalog.length}`);
  assert.ok(gzipSync(catalog).length<45000);
  assert.ok(brotliCompressSync(catalog).length<40000);
  assert.match(source('sw.js'),/'js\/i18n\/pokemonNames\/catalog\.js'/);
  assert.match(source('sw.js'),/'js\/i18n\/pokemonNames\/variants\.js'/);
  assert.ok(release);
  assert.ok(html.includes(`js/i18n/pokemonNames/catalog.js?v=${release}`));
  assert.ok(html.includes(`js/i18n/pokemonNames/variants.js?v=${release}`));
});

test('generated Pokemon GO strings preserve canonical data while localizing only final command syntax',()=>{
  // .99 removed the old Have renderer and renderMyStrings sentinel. Read the
  // actual function boundary so unrelated later UI code cannot enter this check.
  const application=source('js/app/application.js');
  const node=require('acorn').parse(application,{ecmaVersion:'latest'}).body.find(node=>node.type==='FunctionDeclaration'&&node.id.name==='buildStrings');
  assert.ok(node,'the current Copy Search builder exists');
  const strings=application.slice(node.start,node.end);
  assert.doesNotMatch(strings,/pokemonDisplayName|pokemonNamesI18n|PogoLocales/);
  assert.match(strings,/const options=\{locale:pokemonGoSearchLocale\(\)\}/);
  for(const file of ['js/i18n/pokemonNames/catalog.js','js/i18n/pokemonNames/variants.js','js/i18n/pokemonNames/core.js','js/i18n/eventLabels/currentTitles.js','js/i18n/eventLabels/core.js','js/domain/pokemonGoSearchSyntax.js']){
    assert.doesNotMatch(source(file),/localStorage|sessionStorage|firebase|firebaseio|queueSync|fetch\(|XMLHttpRequest|\.set\(|\.update\(/i,file);
  }
});

test('trainer organizer v3 remains locale-independent and strips former note fields',()=>{
  const store=source('js/data/trainerHistoryStore.js');
  assert.match(store,/const VERSION=3/);
  assert.doesNotMatch(store,/pokemonNames|eventLabels/);
  assert.match(html,/tag\.label/);
  assert.doesNotMatch(store,/MAX_NOTE_LENGTH|setFavoriteNote|item\.note/);
  assert.doesNotMatch(html,/createTrainerPreferencesRepository|managedTrainerPreferencesRepository/);
});

test('reviewed costume presentation consistently wraps descriptors without changing saved identities or forms',()=>{
 const w=load(['js/i18n/pokemonNames/catalog.js','js/i18n/pokemonNames/variants.js','js/i18n/pokemonNames/structuredForms.js','js/domain/costumeSpriteCatalog.js','js/i18n/pokemonNames/core.js']);const names=w.PogoI18n.pokemonNames;
 let reviewed=0;for(const row of w.PogoDomain.costumeSpriteCatalog.records){
  const entry={no:row.no,name:row.names[0]},result=names.costumeDisplayName(entry);if(!result)continue;reviewed++;
  assert.match(result.text,/^.+ \(.+\)$/u,row.names[0]);for(const alias of row.names)assert.equal(names.displayName({no:row.no,name:alias}),result.text,alias);assert.equal(entry.name,row.names[0]);
 }
 assert.ok(reviewed>300);for(const alias of ['Hoothoot (New Year)','Hoothoot New Years']){assert.equal(names.displayName({no:163,name:alias}),'Hoothoot (New Year Hat)');assert.equal(names.displayName({no:163,name:alias},{locale:'ja'}),'ホーホー（New Year Hat）');assert.equal(names.resolveDisplayName({no:163,name:alias},{locale:'ja'}).status,'partial');}
 for(const entry of [{no:201,name:'Unown (A)'},{no:327,name:'Spinda (Form 1)'},{no:774,name:'Minior (Green Core)'},{no:815,name:'Cinderace (Gigantamax)'}])assert.equal(names.costumeDisplayName(entry),null);
});

test('reviewed costume formatting preserves existing full Japanese labels and translated descriptors',()=>{
 const w=load(['js/i18n/pokemonNames/catalog.js','js/i18n/pokemonNames/variants.js','js/i18n/pokemonNames/structuredForms.js','js/domain/costumeSpriteCatalog.js','js/i18n/pokemonNames/core.js']),names=w.PogoI18n.pokemonNames;
 for(const [descriptor,ja]of [['Libre','マスクド・ピカチュウ'],['Pop Star','アイドル・ピカチュウ'],['Rock Star','ハードロック・ピカチュウ'],['Ph_D','ドクター・ピカチュウ']]){
  const input={no:25,name:`Pikachu (${descriptor})`},before=JSON.stringify(input);const result=names.resolveDisplayName(input,{locale:'ja'});assert.equal(result.text,ja);assert.equal(result.status,'full');assert.equal(names.displayName(input,{locale:'en'}),`Pikachu (${descriptor})`);assert.equal(names.displayName(input,{locale:'de'}),'Pikachu (Cosplayform)');assert.equal(JSON.stringify(input),before);
 }
 assert.equal(names.resolveDisplayName({no:163,name:'Hoothoot New Years'},{locale:'ja'}).status,'partial');
});

test('costume labels follow catalog availability, locale and updated translations',()=>{
  const w=load(['js/i18n/pokemonNames/catalog.js','js/i18n/pokemonNames/variants.js','js/domain/costumeSpriteCatalog.js','js/i18n/pokemonNames/core.js']);
  const names=w.PogoI18n.pokemonNames,entry={no:25,name:'Pikachu (Libre)'};
  const catalog=w.PogoDomain.costumeSpriteCatalog;
  const read=locale=>names.costumeDisplayName(entry,{locale});
  assert.equal(names.compareDisplay(entry,entry,{locale:'ja'}),0);
  const japanese=read('ja');
  assert.equal(japanese.text,'マスクド・ピカチュウ');
  assert.ok(Object.isFrozen(japanese));
  assert.notEqual(read('ja'),japanese);
  assert.equal(read('en').text,'Pikachu (Libre)');
  assert.equal(read('ja').text,japanese.text);
  w.PogoPokemonVariantCatalog.entries['25|Pikachu (Libre)'].labels.ja='新しいピカチュウ';
  assert.equal(read('ja').text,'新しいピカチュウ');
  delete w.PogoDomain.costumeSpriteCatalog;
  assert.equal(read('ja'),null);
  w.PogoDomain.costumeSpriteCatalog=catalog;
  assert.equal(read('ja').text,'新しいピカチュウ');
});

test('reused locale collators preserve full catalogue order and numeric/case behavior',()=>{
 for(const locale of ['en','ja','es','de']){
  const entries=[...appEntries,{no:25,name:'Pikachu (Test 2)'},{no:25,name:'Pikachu (Test 10)'}],reference=new Intl.Collator(locale,{numeric:true,sensitivity:'base'});
  const expected=entries.slice().sort((a,b)=>reference.compare(pokemon.displayName(a,{locale}),pokemon.displayName(b,{locale}))).map(e=>e.name);
  assert.deepEqual(entries.slice().sort((a,b)=>pokemon.compareDisplay(a,b,{locale})).map(e=>e.name),expected,locale);
 }
});

test('regional search labels retain form details and do not rewrite canonical entries',()=>{
  for(const [name,alias] of [
    ['P-Tauros (Aqua)','Paldean Tauros (Aqua)'],['G_ Ponyta (Meloetta Hat)','Galarian Ponyta (Meloetta Hat)'],
    ['H-Braviary','Hisuian Braviary'],['A-Vulpix','Alolan Vulpix']
  ]){
    const entry=Object.freeze({name});
    for(const locale of ['en','de','es','ja']){
      const labels=pokemon.searchLabels(entry,{locale});
      assert.ok(labels.includes(alias));
      assert.equal(labels[0],name);
      assert.equal(entry.name,name);
    }
  }
  for(const name of ['Tauros','Aegislash','Pikachu (Aqua)','Giratina','Houndour'])assert.equal(pokemon.regionalSearchName({name}),'');
});

test('split Dapper costume descriptors keep one wrapper, including legacy aliases',()=>{
 const w=load(['js/i18n/pokemonNames/catalog.js','js/i18n/pokemonNames/variants.js','js/i18n/pokemonNames/structuredForms.js','js/domain/costumeSpriteCatalog.js','js/i18n/pokemonNames/core.js']);
 const names=w.PogoI18n.pokemonNames;
 let count=0;
 for(const row of w.PogoDomain.costumeSpriteCatalog.records){
  const match=row.names[0].match(/^Pikachu \(Dapper\) (Goggles|Monocle) - (Red|Yellow|Blue)$/);
  if(!match)continue;
  count++;
  for(const name of row.names){
   const entry=Object.freeze({no:25,name});
   assert.equal(names.displayName(entry),'Pikachu (Dapper '+match[1]+' - '+match[2]+')');
   for(const locale of ['de','es','ja'])assert.doesNotMatch(names.displayName(entry,{locale}),/[(（]\(Dapper\)/);
   assert.equal(w.PogoDomain.costumeSpriteCatalog.resolve({names:[name]}).names[0],row.names[0]);
  }
 }
 assert.equal(count,6);
});
