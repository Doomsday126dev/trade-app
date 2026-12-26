const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=require('../scripts/lib/frontend-source.cjs').readFrontendSource(path.join(__dirname,'..'));
const applicationSource=readFileSync(path.join(__dirname,'..','js/app/application.js'),'utf8');

function load({languages=['en-US'],storedLocale=''}={}){
  const values=new Map(storedLocale?[['pogoUiLocale:v1',storedLocale]]:[]);
  const window={navigator:{languages,language:languages[0]},localStorage:{getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)}};
  const context=vm.createContext({window});
  for(const file of ['js/i18n/locales/en.js','js/i18n/locales/ja.js','js/i18n/locales/es.js','js/i18n/locales/de.js','js/i18n/core.js']){
    vm.runInContext(readFileSync(path.join(__dirname,'..',file),'utf8'),context);
  }
  return{core:window.PogoI18n.core,catalogs:window.PogoLocales,values};
}

test('the current update lists every new reviewed background choice in every locale',()=>{
  // The current review retains the complete .194 prefix, including its stable IDs.
  const added=require('../data/background-runtime-catalog.json').records.length-3749;
  const {catalogs}=load();
  assert.ok(added>0);
  for(const locale of ['en','de','ja','es']){
    const text=catalogs[locale]['updates.choices'];
    assert.deepEqual(text.match(/\d+/g),[String(added)],locale);
  }
});

test('background recovery, destructive prompts and backup actions resolve without a fallback',()=>{
  // These names also drive action buttons and asynchronous status messages.
  const keys=[
    'title','draft','help','retry','retryRead','export',
    'useCloud','discardPrompt','discard','keep','cloudSaved','retryError',
    'saved','transition','moveHelp','original','both','pause',
    'paused','resume','unpublish','unpublishPrompt','unpublished','unpublishFailed','exit','exitPrompt',
    'transfer','reviewFirst','import','preview','add','duplicate',
    'invalid','limit','stale','working','busy','rescue',
    'reviewNote'
  ];
  const {catalogs}=load();
  for(const locale of ['en','de','es','ja']){
    for(const name of keys){
      const key='requests.'+name;
      const value=catalogs[locale][key];
      assert.ok(typeof value==='string'&&value.trim(),locale+' '+key);
      assert.deepEqual(value.match(/\{\w+\}/g)||[],name==='preview'?['{count}']:[],locale+' '+key);
    }
  }
});

test('English fallback works for future and region-specific locales',()=>{
  const {createTranslator}=load().core;
  const translator=createTranslator({catalogs:{en:{hello:'Hello'},ja:{hello:'こんにちは'}},locale:'ja-JP'});
  assert.equal(translator.t('hello'),'こんにちは');
  translator.setLocale('de-DE');
  assert.equal(translator.t('hello'),'Hello');
});

test('a locale registered after core startup becomes available without recreating the translator',()=>{
  const window={navigator:{languages:['en'],language:'en'},localStorage:{getItem(){return null;},setItem(){}}};
  window.window=window;
  const context=vm.createContext({window});
  for(const file of ['js/i18n/locales/en.js','js/i18n/core.js'])vm.runInContext(readFileSync(path.join(__dirname,'..',file),'utf8'),context);
  assert.equal(window.PogoI18n.core.t('events.groupNow'),'Happening Now');
  vm.runInContext(readFileSync(path.join(__dirname,'..','js/i18n/locales/ja.js'),'utf8'),context);
  window.PogoI18n.core.setLocale('ja',{persist:false});
  assert.equal(window.PogoI18n.core.t('events.groupNow'),'開催中');
  assert.equal(window.PogoI18n.core.t('status.localOnlyTitle'),'端末内モード');
});

test('complete messages interpolate named parameters',()=>{
  const {createTranslator}=load().core;
  const translator=createTranslator({catalogs:{en:{count:'Found {count} trainers for {query}.'}}});
  assert.equal(translator.t('count',{count:2,query:'Pika'}),'Found 2 trainers for Pika.');
});

test('missing keys remain stable and are reported without hardcoded replacement text',()=>{
  const {createTranslator}=load().core;
  const missing=[];
  const translator=createTranslator({catalogs:{en:{}},locale:'es',onMissing:item=>missing.push(item)});
  assert.equal(translator.t('profile.missing'),'profile.missing');
  assert.deepEqual(missing.map(item=>[item.key,item.locale,item.kind]),[['profile.missing','es','ui']]);
});

test('Pokemon-name localization stays separate from interface catalogs',()=>{
  const {createTranslator}=load().core;
  const translator=createTranslator({
    catalogs:{en:{pikachu:'Interface label'}},
    pokemonCatalogs:{en:{pikachu:'Pikachu'},ja:{pikachu:'ピカチュウ'}},
    locale:'ja'
  });
  assert.equal(translator.t('pikachu'),'Interface label');
  assert.equal(translator.pokemonName('pikachu'),'ピカチュウ');
});

test('the default catalog provides parameterized data-state keys',()=>{
  const {core}=load();
  assert.equal(core.t('data.loading',{resource:'trainer'}),'Loading trainer…');
  assert.equal(core.t('data.empty',{resource:'trainers'}),'No trainers found.');
});

test('session ownership warnings use stable translation keys with English fallback',()=>{
  const {core}=load();
  assert.match(core.t('storage.pendingChangesDiscarded'),/ownership could not be verified/);
  assert.match(core.t('storage.cacheReset'),/Cached session data was reset/);
  assert.match(core.t('storage.sessionOwnershipMismatch'),/does not match the authenticated account/);
  assert.match(core.t('storage.offlineRecoveryUnavailable'),/securely verified again/);
  assert.match(core.t('storage.listHydrationRequired'),/still loading from the server/);
  assert.match(core.t('storage.pendingListQuarantined'),/preserved but not synced/);
  assert.match(core.t('data.ownedReadUnavailable'),/verified offline cache remains available/);
});

test('English, Japanese, Spanish, and German expose the same UI key set',()=>{
  const {catalogs}=load();
  const expected=Object.keys(catalogs.en).sort();
  assert.ok(expected.includes('share.searchScope'));
  assert.ok(expected.includes('share.searchUnresolved'));
  for(const locale of ['ja','es','de'])assert.deepEqual(Object.keys(catalogs[locale]).sort(),expected,locale);
});

test('Connected Accounts states are complete and localized',()=>{
  const {catalogs}=load(),required=[
    'security.connectedAccounts','security.connectedAccountsHelp','security.usernamePin','security.usernamePinHelp',
    'security.connected','security.notConnected','security.connecting','security.googleReady','security.googleReadyHelp','security.waitingBrowser','security.needsAttention',
    'security.reauthenticate','security.disconnecting','security.unavailable','security.providerDevelopmentOnly','security.foundationNotice'
  ];
  for(const key of required){
    for(const locale of['en','ja','es','de'])assert.ok(String(catalogs[locale][key]||'').trim(),`${locale}:${key}`);
    for(const locale of['ja','es','de'])assert.notEqual(catalogs[locale][key],catalogs.en[key],`${locale}:${key}`);
  }
});

test('fieldless account-sync conflict recovery is complete in every supported locale',()=>{
  const {catalogs}=load(),required=['accountSync.itemState','accountSync.earlierDeviceAction','accountSync.currentSavedItem','accountSync.savedOnlyConflictHelp'];
  for(const key of required){
    for(const locale of ['en','ja','es','de'])assert.ok(String(catalogs[locale][key]||'').trim(),`${locale}:${key}`);
    for(const locale of ['ja','es','de'])assert.notEqual(catalogs[locale][key],catalogs.en[key],`${locale}:${key}`);
  }
});

test('Browse Favorites states are complete and localized',()=>{
  const {catalogs}=load();
  const required=[
    'favoriteBrowse.title','favoriteBrowse.placeholder','favoriteBrowse.loading','favoriteBrowse.clear',
    'favoriteBrowse.suggestionsLabel','favoriteBrowse.noFavoritesTitle','favoriteBrowse.noFavoritesBody',
    'favoriteBrowse.retry','favoriteBrowse.partial','who.checkFailed','who.unconfirmed','favoriteBrowse.priority.none',
    'who.scope','who.variant','who.broad','who.broadNote','who.exact','who.missing','who.noMatch','who.search'
  ];
  for(const key of required){
    for(const locale of ['en','ja','es','de'])assert.ok(String(catalogs[locale][key]||'').trim(),`${locale}:${key}`);
    for(const locale of ['ja','es','de'])assert.notEqual(catalogs[locale][key],catalogs.en[key],`${locale}:${key}`);
  }
  for(const locale of ['en','ja','es','de']){
    const keys=Object.keys(catalogs[locale]).filter(key=>key.startsWith('favoriteBrowse.'));
    assert.deepEqual(keys.sort(),required.filter(key=>key.startsWith('favoriteBrowse.')).sort());
    assert.match(catalogs[locale]['favoriteBrowse.partial'],/\{failed\}/);
    assert.match(catalogs[locale]['favoriteBrowse.partial'],/\{total\}/);
  }
});

test('Recent Trainer recency uses natural Viewed copy in every supported locale',()=>{
  const {core,catalogs}=load();
  const expected={
    en:['Viewed 12m ago','Viewed 3h ago','Viewed 2d ago','Viewed 3w ago'],
    ja:['12分前に閲覧','3時間前に閲覧','2日前に閲覧','3週間前に閲覧'],
    es:['Visto hace 12 min','Visto hace 3 h','Visto hace 2 d','Visto hace 3 sem'],
    de:['Vor 12 Min. angesehen','Vor 3 Std. angesehen','Vor 2 T. angesehen','Vor 3 Wo. angesehen']
  };
  for(const [locale,values] of Object.entries(expected)){
    const translator=core.createTranslator({catalogs,locale});
    assert.deepEqual([
      translator.t('trainer.viewedMinutes',{count:12}),
      translator.t('trainer.viewedHours',{count:3}),
      translator.t('trainer.viewedDays',{count:2}),
      translator.t('trainer.viewedWeeks',{count:3})
    ],values,locale);
  }
});

test('My List category context is complete and localized',()=>{
  const {catalogs}=load();
  const required=[
    'myList.categories','myList.categoryTabLabel','myList.categoryCount','myList.filteredCategoryCount',
    'myList.empty.wishlistTitle','myList.empty.dynamaxTitle','myList.empty.gigantamaxTitle','myList.empty.othersTitle',
    'myList.empty.othersHelp','myList.viewCategory','myList.viewCategoryLabel','strings.categoryTitle','strings.emptyCategoryTitle'
  ];
  for(const key of required){
    for(const locale of ['en','ja','es','de'])assert.ok(String(catalogs[locale][key]||'').trim(),`${locale}:${key}`);
  }
  for(const locale of ['ja','es','de'])assert.notEqual(catalogs[locale]['myList.empty.othersHelp'],catalogs.en['myList.empty.othersHelp'],locale);
});

test('active setup, Admin, profile, import, export, and safety surfaces use catalog keys',()=>{
  const required=[
    'setup.title','setup.failed','request.sendFailed','admin.pendingRequests','admin.memberAddFailed',
    'profile.title','profile.friendCodeInvalid','health.title','import.summary','export.shareCopyFailed',
    'safeTransfer.limitWarning','specialBoard.description','shortcuts.title','bulk.deleteConfirm'
  ];
  const {catalogs}=load();
  for(const key of required){
    for(const locale of ['en','ja','es','de'])assert.ok(String(catalogs[locale][key]||'').trim(),`${locale}:${key}`);
    for(const locale of ['ja','es','de'])assert.notEqual(catalogs[locale][key],catalogs.en[key],`${locale}:${key}`);
  }
  for(const marker of [
    'data-i18n="setup.title"','data-i18n="request.title"','data-i18n="admin.pendingRequests"',
    'data-i18n="settings.sectionProfile"','data-i18n="health.title"','data-i18n="import.title"',
    'data-i18n="safeTransfer.title"','data-i18n="product.board"','data-i18n="specialBoard.description"','data-i18n="shortcuts.title"'
  ])assert.match(html,new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
});

test('active runtime feedback does not expose raw Firebase errors',()=>{
  const requestBlock=html.slice(html.indexOf('async function submitRequest'),html.indexOf('// ── PROFILE'));
  const profileBlock=html.slice(html.indexOf('async function saveProfile'),html.indexOf('// ── UI HELPERS'));
  const setupBlock=html.slice(html.indexOf('async function connectFirebase'),html.indexOf('function applyDataPath'));
  for(const block of [requestBlock,profileBlock,setupBlock]){
    assert.match(block,/i18nCore\.t\(/);
    assert.doesNotMatch(block,/textContent\s*=\s*['"`]❌?\s*['"`]\s*\+\s*e\.message/);
  }
  assert.match(setupBlock,/console\.warn\('Firebase setup failed'\);/);
  assert.doesNotMatch(setupBlock,/console\.warn\('Firebase setup failed',/);
});

test('covered active runtime surfaces use locale keys instead of English-only feedback',()=>{
  for(const literal of [
    "toast('✅ Backup downloaded!')","toast('⚠️ Admin only')",
    "emptyHtml('No search strings yet'","emptyHtml('No matching Pokémon'",
    "toast('⚠️ Select a Pokémon from the list')","toast('✅ App installed!')",
    "confirm('Wipe all LF and FT entries from this board?')","toast('No variants found')",
    "toast('Pick another trainer')","toast('🎤 Voice input requires HTTPS')",
    "textContent=`${haveBulkSelected.size} selected`"
  ])assert.ok(!html.includes(literal),literal);
  for(const key of [
    'common.noResults','myList.queueAdded','browse.noMatches','strings.noSearchStrings',
    'backup.downloaded','health.clearCacheConfirm',
    'specialBoard.emptyExport','removal.confirm','install.unavailable','myList.addAllVariantsTitle',
    'compare.pickAnother','voice.requiresHttps'
  ])assert.ok(html.includes(`i18nCore.t('${key}'`)||html.includes(`i18nCore.t(\`${key}\``),key);
  assert.doesNotMatch(html,/specialBoard\.(?:clearConfirm|bulkInventory|forTrade|pickPokemon)/);
  assert.doesNotMatch(html,/i18nCore\.t\(['"`]backup\.restore/);
  assert.match(html,/pill\.title=detail/);
  assert.match(html,/toast\(saveStatusDetail\(/);
});

test('save help selects the localized idle or queued detail for each connection state',()=>{
  const source=applicationSource.slice(applicationSource.indexOf('function saveStatusDetail('),applicationSource.indexOf('function refreshSyncUi('));
  const queued={online:'syncing',syncing:'syncing',offline:'offline',localOnly:'localOnly'};
  for(const storedLocale of ['en','es','de','ja']){
    const {core,catalogs}=load({storedLocale});
    const detail=vm.runInNewContext('('+source+')',{i18nCore:core});
    for(const [status,pending]of Object.entries(queued)){
      for(const [count,key]of [[0,'saveStatus.'+status+'Help'],[12,'saveStatus.'+pending+'Detail']]){
        assert.ok(catalogs[storedLocale][key],storedLocale+' '+key);
        assert.equal(detail(status,count),core.t(key,{count:core.formatNumber(count)}),storedLocale+' '+key);
      }
    }
    assert.equal(detail('waiting',0),core.t('saveStatus.unknownDetail',{status:'waiting'}));
  }
});

test('canonical and private values remain outside interface translation',()=>{
  const safeTransferDomain=readFileSync(path.join(__dirname,'../js/domain/safeTransferRestoration.js'),'utf8');
  assert.match(html,/placeholder="https:\/\/your-project-default-rtdb\.firebaseio\.com"/);
  assert.doesNotMatch(html,/const SAFE_TRANSFER_PREFILTER=/);
  assert.match(safeTransferDomain,/safeTransferQuery\(ids\)/);
  assert.match(safeTransferDomain,/serializeQuery\(syntax\.safeTransferQuery\(ids\),gameLocale\)/);
  assert.match(html,/tag\.label/);
  assert.doesNotMatch(html,/favorite\.note|organizer-note/);
  const exportBlock=html.slice(html.indexOf('function exportMyListMarkdown'),html.indexOf('// ── SPECIAL TRADE BOARD'));
  assert.doesNotMatch(exportBlock,/trainerPreferences|trainerHistoryStore|favorite\.note|tag\.label|organizer/);
});

test('retired trade-offer surfaces stay classified and unreachable in trainer-first mode',()=>{
  assert.match(html,/const TRAINER_FIRST_INTERIM_ENABLED=true/);
  assert.doesNotMatch(html,/id="accept-offer-modal"/);
  assert.doesNotMatch(html,/function openOfferModal\(/);
  const interim=readFileSync(path.join(__dirname,'trainer-first-interim.test.cjs'),'utf8');
  assert.match(interim,/retired records remain present and no deletion migration is introduced/);
});

test('browser locale detection uses a supported base language and stored choice wins',()=>{
  assert.equal(load({languages:['fr-FR','ja-JP']}).core.getLocale(),'ja');
  assert.equal(load({languages:['ja-JP'],storedLocale:'de-DE'}).core.getLocale(),'de');
  assert.equal(load({languages:['fr-FR']}).core.getLocale(),'en');
});

test('manual locale selection persists only the supported device locale',()=>{
  const {core,values}=load();
  assert.equal(core.setLocale('es-MX'),'es');
  assert.equal(values.get(core.LOCALE_STORAGE_KEY),'es');
});

test('Intl date, number, and relative-time formatting follow the active locale',()=>{
  const {core}=load({storedLocale:'de'});
  assert.match(core.formatNumber(1234.5),/1[.\s]234,5/);
  assert.match(core.formatDate(new Date('2026-08-05T12:00:00Z'),{timeZone:'UTC',month:'long'}),/August/);
  assert.match(core.formatRelativeTime(-3,'day'),/3 Tagen/);
});

test('relative times follow locale changes and mutable explicit options',()=>{
  const {core}=load();
  const options={numeric:'always'};
  for(const requested of ['de','ja','es-MX','unsupported','en']){
    const locale=core.setLocale(requested,{persist:false});
    const expected=new Intl.RelativeTimeFormat(locale,{numeric:'auto'});
    assert.equal(core.formatRelativeTime(-1,'day'),expected.format(-1,'day'));
    assert.equal(core.formatRelativeTime(1,'day'),expected.format(1,'day'));
    options.numeric='always';
    assert.equal(core.formatRelativeTime(0,'day',options),new Intl.RelativeTimeFormat(locale,options).format(0,'day'));
    options.numeric='auto';
    assert.equal(core.formatRelativeTime(0,'day',options),expected.format(0,'day'));
    assert.equal(core.formatRelativeTime(-1,'day'),expected.format(-1,'day'));
  }
});

test('active Japanese, Spanish, and German labels are natural overrides rather than Pokemon-name data',()=>{
  const {catalogs}=load();
  assert.equal(catalogs.ja['trainer.findTitle'],'トレーナーを探す');
  assert.equal(catalogs.es['settings.languageTitle'],'Idioma');
  assert.equal(catalogs.de['myList.addTitle'],'Pokémon hinzufügen');
  assert.equal(catalogs.ja['account.openMenu'],'アカウントメニューを開く');
  assert.equal(catalogs.es['account.signOut'],'Cerrar sesión');
  assert.equal(catalogs.de['account.languageSettings'],'Spracheinstellungen');
  for(const locale of ['en','ja','es','de'])assert.equal(Object.hasOwn(catalogs[locale],'pokemon.pikachu'),false);
});

test('active recovery, sharing, trainer-tag, and My List accessibility copy never falls back to English',()=>{
  const {catalogs}=load();
  const keys=[
    'admin.loading','admin.securityTitle','data.ownedReadUnavailable',
    'myList.confirmDelete','myList.confirmRemove','myList.dragEntry','myList.notesFor','myList.remove','myList.removeEntry','myList.selectEntry','myList.setPriority','myList.toggleFlag',
    'share.anonymous.approved_viewers','share.anonymous.private','share.anonymous.public','share.approvedViewersTitle',
    'share.mode.approved_viewers','share.mode.private','share.mode.public','share.ownerReadError','share.publicationPending',
    'share.visibilityIncomplete','share.visibilityPrivate','share.visibilityPublic','share.visibilityRestricted','share.visibilityUnpublished',
    'storage.cacheReset','storage.offlineRecoveryUnavailable','storage.pendingChangesDiscarded','storage.sessionOwnershipMismatch',
    'trainer.changesTitle','trainer.migrationFailed','trainer.migrationReady','trainer.migrationVerifying','trainer.publicHint','trainer.publicInvalid',
    'trainer.syncLoading','trainer.syncOffline','trainer.syncUnavailable','trainer.tagsAssign','trainer.tagsCreate','trainer.tagsDelete',
    'trainer.tagsDialogLabel','trainer.tagsFilter','trainer.tagsFilterLabel','trainer.tagsRemove','trainer.tagsRename','trainer.tagsSearch','trainer.tagsTitle',
    'accountSync.fieldLucky','myList.lucky','myList.luckyDex','myList.shinyDex','myList.xxlDex','myList.xxsDex'
  ];
  for(const key of keys){
    for(const locale of ['ja','es','de'])assert.notEqual(catalogs[locale][key],catalogs.en[key],`${locale}:${key}`);
  }
});

test('static translation attributes and literal renderer keys resolve in the canonical catalog',()=>{
  const {catalogs}=load();
  const attributeKeys=[...html.matchAll(/data-i18n(?:-placeholder|-aria-label|-title)?="([A-Za-z0-9_.-]+)"/g)].map(match=>match[1]);
  const rendererKeys=[...applicationSource.matchAll(/i18nCore\.t\(['"`]([A-Za-z0-9_.-]+)['"`]/g)].map(match=>match[1]);
  for(const key of new Set([...attributeKeys,...rendererKeys]))assert.ok(Object.hasOwn(catalogs.en,key),key);
});

test('dynamic product renderers do not reintroduce known English-only recovery copy',()=>{
  const {catalogs}=load();
  for(const key of [
    'data.ownedReadUnavailable','share.publicationPending','storage.sessionOwnershipMismatch',
    'trainer.migrationFailed','trainer.migrationVerifying','trainer.syncOffline','trainer.tagsFilterLabel'
  ])assert.equal(applicationSource.includes(catalogs.en[key]),false,key);
});

test('pre-trusted dynamic product corrections have complete localized renderer keys',()=>{
  const {catalogs}=load();
  const keys=[
    'events.boundaryHours','events.timedLegend','events.dayPlanner','events.plannerDate','events.timedDay',
    'events.startingDay','events.endingDay','events.uncertainDay','events.noTimedDay','events.alsoOngoing',
    'trainer.syncHydrating','trainer.syncHydratingHelp',
    'trainer.profileLoading','trainer.profileLoadingHelp','tradeMatch.searchString'
  ];
  for(const key of keys){
    for(const locale of ['en','ja','es','de'])assert.ok(String(catalogs[locale][key]||'').trim(),`${locale}:${key}`);
    for(const locale of ['ja','es','de'])assert.notEqual(catalogs[locale][key],catalogs.en[key],`${locale}:${key}`);
    if(['events.timedDay','events.startingDay','events.endingDay','events.uncertainDay'].includes(key)){
      const section={timedDay:'timed',startingDay:'starting',endingDay:'ending',uncertainDay:'uncertain'}[key.split('.')[1]];
      assert.ok(applicationSource.includes(`section('${section}','${key}')`),key);
      assert.ok(applicationSource.includes('escHtml(i18nCore.t(key))'),key);
    }else assert.match(html,new RegExp(`i18nCore\\.t\\('${key.replaceAll('.','\\.')}'`));
  }
});

test('Account & Security readiness copy is complete and localized',()=>{
  const {catalogs}=load();
  const keys=[
    'security.title','security.description','security.methodsLabel','security.google','security.email',
    'security.discord','security.legacyPin','security.notLinked','security.active','security.futureUnavailable',
    'security.emailPlanned','security.legacyPinHelp','security.disabledNotice'
  ];
  for(const key of keys){
    for(const locale of ['en','ja','es','de'])assert.ok(String(catalogs[locale][key]||'').trim(),`${locale}:${key}`);
    for(const locale of ['ja','es','de']){
      if(!['security.google','security.discord'].includes(key))assert.notEqual(catalogs[locale][key],catalogs.en[key],`${locale}:${key}`);
    }
  }
});

test('Members last-known summaries retain translations after the English fallback spread',()=>{
  const {core}=load();
  const messages={
    ja:['以前のほしいものリスト: 2','以前の更新日時は不明です','以前の更新：時刻'],
    es:['Última lista de deseos conocida: 2','Hora de actualización anterior desconocida','Actualización anterior: 時刻'],
    de:['Früherer Wunschlistenstand: 2','Früherer Aktualisierungszeitpunkt unbekannt','Frühere Aktualisierung: 時刻']
  };
  for(const [locale,[count,unknown,updated]] of Object.entries(messages)){
    core.setLocale(locale,{persist:false});
    assert.equal(core.t('admin.legacyEntries',{count:2}),count);
    assert.equal(core.t('admin.earlierUpdateUnknown'),unknown);
    assert.equal(core.t('admin.legacyUpdated',{time:'時刻'}),updated);
    assert.notEqual(core.t('admin.canonicalEntries',{count:2}),'2 wants');
  }
});

test('login, recovery, import and order translations survive registration of the English fallback',()=>{
  const {core,catalogs}=load();
  const tokens=s=>Array.from(s.matchAll(/\{\w+\}/g),m=>m[0]).sort();
  const keys=['login.needPin','login.interrupted','want.removeTitle','want.blocked','want.reviewScope','order.keys','order.position','order.saved','apri.updateReady','apri.draftTitle','apri.scanHelp','apri.importRetry',
    ...Object.keys(catalogs.en).filter(key=>/^(apri|removal|favoriteAdd|favoritePicker)\./.test(key)
      ||/^(accountSync\.(edit|preservedFavorites|favorite)|organizer\.(view|filter|saved|favoriteScope))/.test(key)),
  ];
  for(const locale of ['de','es','ja']){
    core.setLocale(locale,{persist:false});
    for(const key of new Set(keys)){
      const message=core.t(key,{name:'Ray',position:2,total:10});
      assert.ok(message&&message!==key,locale+' '+key);
      assert.notEqual(catalogs[locale][key],catalogs.en[key],locale+' '+key);
      assert.deepEqual(tokens(catalogs[locale][key]),tokens(catalogs.en[key]),locale+' '+key);
    }
  }
});
