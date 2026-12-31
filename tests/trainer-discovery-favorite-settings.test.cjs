const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.join(__dirname,'..');
const html=require('../scripts/lib/frontend-source.cjs').readFrontendSource(root);
const favoritePicker=readFileSync(path.join(root,'js/app/favoritePicker.js'),'utf8');
const css=readFileSync(path.join(root,'css/app.css'),'utf8');

function memoryStorage(){const values=new Map();return{getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,String(value)),removeItem:key=>values.delete(key)};}
function store({storage=memoryStorage(),identity={uid:'uid-a',username:'TrainerA'}}={}){const window={};for(const file of ['js/domain/productLimits.js','js/data/trainerHistoryStore.js'])vm.runInNewContext(readFileSync(path.join(root,file),'utf8'),{window});return window.PogoData.trainerHistoryStore.createTrainerHistoryStore({storage,identity,now:(()=>{let n=100;return()=>++n;})()});}

test('Find Trainer uses one compact combobox with inline clear and no submit button',()=>{
  const block=html.slice(html.indexOf('<!-- FIND TRAINER'),html.indexOf('<!-- MY LIST'));
  assert.match(block,/class="trainer-search-shell discovery-search-shell search-lookup"/);
  assert.match(block,/role="combobox" aria-autocomplete="list"/);
  assert.match(block,/id="find-trainer-clear"/);
  assert.doesNotMatch(block,/id="find-trainer-button"/);
  assert.match(html,/function syncTrainerSearchClear/);
  assert.match(html,/event\.key==='Enter'/);
});

test('Favorite picker is available from Trainers and waits briefly for canonical acknowledgement',()=>{
  const block=html.slice(html.indexOf('<!-- FIND TRAINER'),html.indexOf('<!-- MY LIST'));
  assert.match(block,/id="trainer-picker-controls"/);
  assert.match(favoritePicker,/\[document\.getElementById\('trainer-picker-controls'\),document\.getElementById\('favorite-trainers-controls'\)\]/);
  const submit=favoritePicker.slice(favoritePicker.indexOf('async function submitFavoritePicker'),favoritePicker.indexOf('function cancelFavoritePicker'));
  assert.match(submit,/session\.additions\.refresh\(\)/);
  assert.match(submit,/\[250,500,1000,1500,2000,2500\]/);
  assert.match(css,/\.favorite-picker-row input\{appearance:none/);
});

test('Favorites search is a stable shared-shell control outside the rendered results subtree',()=>{
  const html=require('../scripts/lib/frontend-source.cjs').readFrontendSource(path.join(__dirname,'..'));
  const setter=html.slice(html.indexOf('function setFavoriteSearch'),html.indexOf('function favoriteTrainerAction'));
  const render=html.slice(html.indexOf('async function renderTrainerQuickLists'),html.indexOf('function toggleTrainerFavorite'));
  assert.match(setter,/renderTrainerQuickLists\(\{favoritesOnly:true\}\)/);
  assert.doesNotMatch(setter,/renderTrainerQuickLists\(\)/);
  assert.match(html,/id="favorite-trainer-search"/);
  assert.ok(html.indexOf('id="favorite-trainers-controls"')<html.indexOf('id="favorite-trainer-search"'));
  assert.ok(html.indexOf('id="favorite-trainer-search"')<html.indexOf('id="favorite-trainers-list"'));
  assert.match(render,/if\(!preserveFavoriteControls\)favoritesControlsEl\.innerHTML/);
  assert.match(render,/if\(favoritesOnly\)return/);
  assert.match(render,/data-favorite-action="clear-groups"/);
  assert.match(html,/function clearFavoriteGroupFilters\(\)\{trainerOrganizerState\.tagIds=\[\];renderTrainerQuickLists\(\);\}/);
});

test('Favorite Browse uses current permitted wants without reciprocal inventory hints',()=>{
  const render=html.slice(html.indexOf('function favoriteLookupModel'),html.indexOf('async function hydrateFavoriteBrowse'));
  assert.match(render,/tradeListComparisonDomain\.groupWants/);
  assert.match(render,/tradeListComparisonDomain\.whoWants/);
  assert.match(render,/record\?\.targetUid===\(item\.targetUid\|\|''\)/);
  assert.doesNotMatch(render,/allData\.have|haveEntryInfo|splitHaveKey|diffInventoryEntries|iHaveTheirWants/);
});

test('Favorite Browse skips excluded snapshots and rechecks access before copying',()=>{
  const window={};
  vm.runInNewContext(readFileSync(path.join(root,'js/domain/tradeListComparison.js'),'utf8'),{window});
  const now=2000000000000;
  const item={key:'trainer',displayName:'Trainer',tagIds:['friends'],targetUid:'uid'};
  const state={favorites:[item],tags:{friends:{label:'Friends'}}};
  const record={...item,status:'published',listSnapshot:{},updatedAt:now-31*86400000};
  let samples,projections,organizationReads;
  const context={
    Date:{now:()=>samples.shift()},
    ensureTrainerHistoryStore:()=>({readOrganization(){organizationReads++;return state;}}),
    ensureFavoriteShareSessionCache:()=>({syncFavorites(){},peek:()=>record}),
    favoriteLookupScope:'friends',favoriteLookupVariant:'',
    favoriteBrowseState:{selected:{name:'Pikachu',no:25}},
    pokemonCatalogDomain:{catalogKey:name=>name},pokemonNamesI18n:{speciesName:entry=>entry.name},
    pokemonGoSearchLocale:()=>'en',normalizeTradeQualifier:value=>value,
    tradeListComparisonDomain:{
      ...window.PogoDomain.tradeListComparison,
      groupWants(members,options){
        for(const member of members)for(const entry of member.entries)assert.equal(entry.no,25);
        return window.PogoDomain.tradeListComparison.groupWants(members,options);
      }
    },
    groupSnapshotEntries:()=>{
      projections++;
      return [
        {intent:'lf',name:'Pikachu',no:25,type:'wishlist',p:'H'},
        {intent:'lf',name:'Eevee',no:133,type:'wishlist',p:'M'}
      ];
    }
  };
  vm.runInNewContext(html.slice(html.indexOf('function favoriteLookupModel('),html.indexOf('function favoriteVariantLabel(')),context);
  function lookup(status,fetchedAt,expected,expectedProjections,finish=now){
    Object.assign(record,{status,fetchedAt});
    samples=[now,finish];
    projections=0;
    organizationReads=0;
    const model=context.favoriteLookupModel();
    assert.equal(organizationReads,1);
    assert.equal(projections,expectedProjections);
    assert.equal(model.members[0].status,expected);
    assert.equal(model.members[0].groups[0],'Friends');
    assert.equal(model.members[0].aged,true);
    assert.equal(model.entries.length,expected==='available'?1:0);
    return context.favoriteLookupSignature(model);
  }
  const fresh=lookup('published',now-300000,'available',1);
  const stale=lookup('published',now-300001,'stale',0);
  assert.notEqual(fresh,stale);
  assert.equal(lookup('published',now,'available',1),fresh);
  assert.equal(lookup('published',now-300000,'stale',1,now+1),stale);
  assert.equal(lookup('published',now-300001,'available',1,now-1),fresh);
  assert.equal(lookup('published',now+1,'available',1,now+1),fresh);
  lookup('published',0,'stale',0);
  lookup('published_empty',now,'available',1);
  lookup('loading',now,'loading',0);
  lookup('pending',now,'unavailable',0);
  lookup('transport_error',now,'unavailable',0);
  record.targetUid='other';
  lookup('published',now,'unavailable',0);
});

test('Favorite Browse hydrates a fresh roster with a legacy fallback and keeps scoped retries',async()=>{
  const handler=html.slice(html.indexOf('async function hydrateFavoriteBrowse('),html.indexOf('function refreshFavoriteBrowse('));
  const favorites=[
    {key:'alpha',displayName:'Alpha',targetUid:'uid-a',tagIds:['friends']},
    {key:'beta',displayName:'Beta',targetUid:'uid-b',tagIds:[]}
  ];
  const output={setAttribute(){},contains(){return false;}};
  const calls=[];
  let roster=favorites;
  const history={
    read(){calls.push('full');return{favorites:roster};},
    readOrganization(){calls.push('organization');return{favorites:roster};}
  };
  const cache={
    async hydrate(items,{force}){calls.push(['hydrate',items,force]);},
    summary(items){calls.push(['summary',items]);return{failed:1};},
    async retryUnavailable(items,{onlyKeys}){calls.push(['retry',items,[...onlyKeys]]);}
  };
  const context={
    ensureTrainerHistoryStore:()=>history,ensureFavoriteShareSessionCache:()=>cache,
    favoriteBrowseState:{selected:{name:'Pikachu',no:25},generation:0},favoriteLookupScope:'friends',
    document:{getElementById:()=>output},escHtml:String,i18nCore:{t:key=>key,formatNumber:String},
    renderFavoriteBrowseResults(){calls.push('render');}
  };
  vm.runInNewContext(handler,context);
  await context.hydrateFavoriteBrowse({force:true});
  assert.deepEqual(calls.splice(0),['organization',['hydrate',favorites,true],'render']);
  roster=[favorites[1],{...favorites[0],targetUid:'new-uid'}];
  await context.hydrateFavoriteBrowse({retry:true});
  assert.deepEqual(calls.splice(0),['organization',['summary',[roster[1]]],['retry',roster,['alpha']],'render']);
  delete history.readOrganization;
  await context.hydrateFavoriteBrowse();
  assert.deepEqual(calls.splice(0),['full',['hydrate',roster,false],'render']);
  assert.equal(context.favoriteBrowseState.busy,false);
  roster=[];
  await context.hydrateFavoriteBrowse();
  assert.deepEqual(calls.splice(0),['full','render']);
  context.favoriteBrowseState.selected=null;
  await context.hydrateFavoriteBrowse();
  assert.deepEqual(calls,[]);
});

test('trainer search, Favorites, and Find by Pokémon are sibling discovery modes',()=>{
  const block=html.slice(html.indexOf('<!-- FIND TRAINER'),html.indexOf('<!-- MY LIST'));
  const trainer=block.indexOf('class="trainer-search-shell discovery-search-shell search-lookup"');
  const favorites=block.indexOf('id="favorite-trainers"');
  const browse=block.indexOf('id="favorite-pokemon-browse"');
  const favoriteList=block.indexOf('id="favorite-trainers-list"');
  const recents=block.indexOf('id="recent-trainers"');
  assert.ok(trainer>=0&&favorites>trainer&&favoriteList>favorites&&browse>favoriteList&&recents>browse);
  assert.match(block,/class="trainer-discovery-modes"/);
  assert.match(block,/class="trainer-discovery-workspace"/);
  assert.match(block,/class="trainer-discovery-primary"/);
  const tabs=[...block.matchAll(/<button [^>]*role="tab"[^>]*aria-controls="([^"]+)"[^>]*data-discovery-mode="([^"]+)"/g)];
  assert.deepEqual(tabs.map(m=>m[2]),['trainers','favorites','pokemon','compare']);
  for(const [,id] of tabs)assert.ok(block.includes('id="'+id+'" role="tabpanel"'),id);
  assert.match(html,/button\.onclick=\(\)=>focusTrainerDiscoveryMode\(button\.dataset\.discoveryMode\)/);
  assert.doesNotMatch(block,/id="favorite-browse-toggle"|favorite-browse-disclosure/);
  assert.match(block,/id="trainer-panel-pokemon"[^>]*role="tabpanel"[^>]*data-discovery-panel="pokemon"[^>]*>\s*<section[^>]*id="favorite-pokemon-browse"/);
  assert.doesNotMatch(block,/id="favorite-pokemon-browse"[^>]+(?:data-expanded|hidden)/);
  assert.match(block,/class="favorite-browse-content" id="favorite-browse-panel"/);
  assert.doesNotMatch(block,/class="favorite-browse-panel"/);
  assert.doesNotMatch(block,/id="favorite-browse-panel" hidden/);
  assert.match(block,/id="favorite-browse-input"[^>]*role="combobox" aria-autocomplete="list"/);
  assert.match(block,/id="favorite-browse-results" role="region" aria-live="polite"/);
  assert.match(block,/role="tab"[^>]+data-discovery-mode="trainers"[^>]+aria-selected="true" aria-current="true"/);
  for(const mode of ['trainers','favorites','pokemon'])assert.match(block,new RegExp(`data-discovery-panel="${mode}"`));
  assert.equal((block.match(/id="find-trainer-input"/g)||[]).length,1);
  assert.match(html,/favoriteBrowseCatalog\(\)[\s\S]*rankAutocompleteItems/);
  assert.match(html,/favoriteBrowseState\.selected=\{name:item\.name,dn:item\.dn,no:item\.no\};favoriteBrowseState\.error=false;[\s\S]*?hydrateFavoriteBrowse\(\)/);
  assert.match(html,/if\(trainerDiscoveryMode==='pokemon'\)renderFavoriteBrowseResults\(\)/);
  assert.doesNotMatch(html,/favoriteBrowseState\.expanded|toggleFavoriteBrowse|syncFavoriteBrowseDisclosure/);
  const focus=html.slice(html.indexOf('function setTrainerDiscoveryMode'),html.indexOf('function positionTrainerSuggestions'));
  assert.match(focus,/content\.dataset\.mode=trainerDiscoveryMode/);
  assert.match(focus,/panel\.hidden=panel\.id!==target\.getAttribute\('aria-controls'\)/);
  assert.match(focus,/if\(!panel\.hidden\)panel\.setAttribute\('aria-labelledby',target\.id\)/);
  assert.match(focus,/setAttribute\('aria-selected',String\(selected\)\)/);
  assert.match(focus,/renderTrainerDiscoveryHeading\(\)/);
  assert.match(focus,/focus\(\{preventScroll:true\}\)/);
  assert.doesNotMatch(focus,/scrollIntoView|scrollTo/);
  assert.match(focus,/\['ArrowLeft','ArrowRight','Home','End'\]/);
  const inputFocusStart=html.indexOf('function trainerSearchFocused');
  const inputFocus=html.slice(inputFocusStart,html.indexOf('window.visualViewport',inputFocusStart));
  assert.match(inputFocus,/queueTrainerSuggestions/);
  assert.doesNotMatch(inputFocus,/scrollIntoView|scrollTo/);
  assert.match(block,/class="trainer-search-shell discovery-search-shell search-lookup"/);
  assert.match(html,/class="favorite-toolbar-search discovery-search-shell app-search-shell search-filter"/);
  assert.match(block,/class="favorite-browse-search discovery-search-shell app-search-shell search-lookup"/);
  assert.equal((block.match(/discovery-search-shell/g)||[]).length,3);
  assert.match(block,/id="trainer-favorites-preview"/);
  assert.match(block,/class="trainer-discovery-supporting"/);
  assert.match(html,/\.trainer-discovery-workspace\{display:grid;grid-template-columns:/);
  assert.match(html,/@media\(max-width:899px\)\{\.trainer-discovery-workspace\{grid-template-columns:minmax\(0,1fr\)/);
});

test('trainer suggestions suppress stale renders and always settle loading or explicit error state',()=>{
  assert.match(html,/let trainerSuggestionGeneration=0/);
  assert.match(html,/const generation=\+\+trainerSuggestionGeneration/);
  assert.match(html,/generation!==trainerSuggestionGeneration/);
  assert.match(html,/trainer-suggestion-name/);
  assert.match(html,/setTimeout\(\(\)=>settleTrainerSuggestions\(value,generation\)/);
  assert.match(html,/function settleTrainerSuggestions[\s\S]*trainer\.searchError/);
  assert.match(html,/setTrainerRecovery\(true,\{retry:true\}\)/);
  assert.match(html,/id="find-trainer-retry"/);
  assert.doesNotMatch(html,/tradeListOffers\(/);
  assert.match(html,/trainer\.noVisibleMatch/);
});

test('Favorite creation is idempotent and saves stable tag assignments',()=>{
  const value=store(),raid=value.ensureTag('Raid'),friend=value.ensureTag('Friend');
  const first=value.saveFavoriteOrganization('ScoopskiPotat0',{tagIds:[raid.id,friend.id]});
  const second=value.saveFavoriteOrganization('scoopskipotat0',{tagIds:[raid.id]});
  assert.equal(first.ok,true);assert.equal(first.created,true);assert.equal(second.created,false);
  const favorite=value.favoriteFor('ScoopskiPotat0');assert.equal(value.read().favorites.length,1);assert.deepEqual(Array.from(favorite.tagIds),[raid.id]);assert.equal('note' in favorite,false);
});

test('Organizer checks membership and reads fresh tags after label refresh without loading history',()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  const history=store(),tag=history.ensureTag('Raid');
  history.saveFavoriteOrganization('Trainer',{tagIds:[tag.id]});
  const window={};
  vm.runInNewContext(readFileSync(path.join(root,'js/domain/favoritePokemonBrowse.js'),'utf8'),{window});
  const nodes=new Map(),opened=[];
  let reads=0;
  const displayStore={readOrganization(){reads++;return history.readOrganization();}};
  const context=vm.createContext({
    favoritePokemonBrowseDomain:window.PogoDomain.favoritePokemonBrowse,
    trainerOrganizerState:{},trainerOrganizerGeneration:0,ensureTrainerHistoryStore:()=>displayStore,
    document:{getElementById(id){if(!nodes.has(id))nodes.set(id,{});return nodes.get(id);}},
    closeFavoriteCardActions:()=>{},renderInterimProductLabels:()=>history.renameTag(tag.id,'Fresh'),
    hideTrainerTagCreator:()=>{},openModal:id=>opened.push(id),escHtml:String
  });
  const open=vm.runInContext(['renderTrainerOrganizer','openTrainerOrganizer'].map(appFunction).join('\n')+'\nopenTrainerOrganizer',context);
  open(' ＴＲＡＩＮＥＲ ');
  assert.equal(reads,2);
  assert.deepEqual(opened,['trainer-organizer-modal']);
  assert.equal(nodes.get('organizer-trainer-name').textContent,'Trainer');
  const assignment=nodes.get('organizer-tag-assignment');
  assert.match(assignment.innerHTML,/aria-pressed="true".*Fresh/);
  history.toggleFavorite('Trainer');
  open('Trainer');
  assert.equal(reads,3);
  assert.equal(opened.length,1);
  history.saveFavoriteOrganization('Trainer');
  context.ensureTrainerHistoryStore=()=>({isFavorite:history.isFavorite,read:history.read});
  open('Trainer');
  assert.equal(opened.length,2);
  assert.match(assignment.innerHTML,/aria-pressed="false".*Fresh/);
});

test('Favorite filtering reuses a same-owner snapshot only for the supplied render',()=>{
  const storage=memoryStorage(),value=store({storage}),raid=value.ensureTag('Raid');
  value.saveFavoriteOrganization('First',{tagIds:[raid.id]});
  const history=value.read(),filter={query:'ＲＡＩＤ',tagIds:[raid.id]};
  value.saveFavoriteOrganization('Second',{tagIds:[raid.id]});
  assert.deepEqual(Array.from(value.filterFavorites(filter,history),item=>item.displayName),['First']);
  assert.equal(value.filterFavorites(filter).length,2);
  for(const owner of [{...history.owner,uid:'uid-b'},{...history.owner,username:'TrainerB'}]){
    assert.equal(value.filterFavorites(filter,{...history,owner}).length,2);
  }
  storage.getItem=()=>{throw new Error('storage unavailable');};
  assert.equal(value.filterFavorites(filter,history).length,1);
  assert.equal(value.filterFavorites(filter).length,0);
});

test('Favorite creation supports no organization and normalized tag reuse',()=>{
  const value=store(),empty=value.saveFavoriteOrganization('PlainTrainer'),first=value.ensureTag(' Trade Often '),duplicate=value.ensureTag('ＴＲＡＤＥ　ＯＦＴＥＮ');
  assert.equal(empty.ok,true);assert.deepEqual(Array.from(value.favoriteFor('PlainTrainer').tagIds),[]);assert.equal(value.favoriteFor('PlainTrainer').note,undefined);
  assert.equal(first.created,true);assert.equal(duplicate.created,false);assert.equal(duplicate.id,first.id);assert.equal(Object.keys(value.read().tags).length,1);
});

test('same-UID clients with separate storage converge to the exact canonical organization',()=>{
  const browser=store({storage:memoryStorage()}),standalone=store({storage:memoryStorage()});
  const browserTag=browser.ensureTag('Browser only'),standaloneTag=standalone.ensureTag('Standalone only');
  browser.saveFavoriteOrganization('LocalBrowser',{tagIds:[browserTag.id]});
  standalone.saveFavoriteOrganization('LocalStandalone',{tagIds:[standaloneTag.id]});
  const canonicalTag={id:'tag_cloud',label:'Cloud',normalizedLabel:'cloud',createdAt:500,updatedAt:500};
  const canonical={
    tags:{tag_cloud:canonicalTag},
    favorites:[{displayName:'Mazer',targetUid:'uid-mazer',tagIds:['tag_cloud'],createdAt:500,updatedAt:500}]
  };
  browser.replaceSyncedOrganization(canonical);
  standalone.replaceSyncedOrganization(canonical);
  assert.deepEqual(JSON.parse(JSON.stringify(browser.read())),JSON.parse(JSON.stringify(standalone.read())));
  assert.deepEqual(Array.from(browser.read().favorites,item=>item.displayName),['Mazer']);
  assert.deepEqual(Object.keys(browser.read().tags),['tag_cloud']);
  assert.equal(browser.favoriteFor('LocalBrowser'),null);
  assert.equal(standalone.favoriteFor('LocalStandalone'),null);

  const otherAccount=store({storage:memoryStorage(),identity:{uid:'uid-b',username:'TrainerB'}});
  otherAccount.saveFavoriteOrganization('PrivateToB');
  assert.deepEqual(Array.from(otherAccount.read().favorites,item=>item.displayName),['PrivateToB']);
});

test('canonical projection preserves the first archive and reads fresh snapshots on repeat writes',()=>{
  const storage=memoryStorage(),value=store({storage});
  const favorites=[{displayName:'Alpha'},{displayName:'Beta'}];
  const history=value.read();
  history.favorites=favorites;
  history.snapshots={alpha:{seenAt:1,snapshot:{text:'first'}},beta:{seenAt:2,snapshot:{text:'second'}}};
  const original=JSON.stringify(history,null,2);
  storage.setItem(value.key,original);
  value.replaceSyncedOrganization({favorites});
  history.snapshots.alpha.snapshot.text='changed';
  storage.setItem(value.key,JSON.stringify(history));
  const {state}=value.replaceSyncedOrganization({favorites:favorites.slice(0,1)});
  assert.equal(state.snapshots.alpha.snapshot.text,'changed');
  assert.equal(state.snapshots.beta,undefined);
  assert.equal(storage.getItem(value.retainedKey),original);
  const saved=storage.getItem(value.key);
  storage.setItem=()=>{throw new Error('quota exceeded');};
  assert.throws(()=>value.replaceSyncedOrganization({favorites}),/quota exceeded/);
  assert.equal(storage.getItem(value.key),saved);
  assert.equal(storage.getItem(value.retainedKey),original);
});

test('canonical projection enforces UTF-8 snapshot and aggregate record limits',()=>{
  const storage=memoryStorage(),value=store({storage});
  const history=value.read();
  const favorites=Array.from('abcde',displayName=>({displayName}));
  history.favorites=favorites;
  for(const delta of [-1,0,1]){
    const text='青🐧';
    const room=512*1024+delta-Buffer.byteLength(JSON.stringify({text:''}));
    const snapshot={text:text.repeat(Math.floor(room/7))+'x'.repeat(room%7)};
    history.snapshots={a:{seenAt:1,snapshot}};
    storage.setItem(value.key,JSON.stringify(history));
    const result=value.replaceSyncedOrganization({favorites});
    assert.equal(Boolean(result.state.snapshots.a),delta<=0);

    history.snapshots={};
    for(const [index,key] of [...'abcd'].entries()){
      const record={seenAt:5-index,targetUid:'青🐧',snapshot:{text:''}};
      const target=512*1024+(key==='d'?delta:0);
      record.snapshot.text='x'.repeat(target-Buffer.byteLength(JSON.stringify(record)));
      history.snapshots[key]=record;
    }
    history.snapshots.e={seenAt:1,snapshot:{text:'small'}};
    storage.setItem(value.key,JSON.stringify(history));
    const {state}=value.replaceSyncedOrganization({favorites});
    assert.deepEqual(Object.keys(state.snapshots),delta>0?['a','b','c','e']:['a','b','c','d']);
  }
});

test('canonical projection rechecks payloads when a custom serializer changes their size',()=>{
  const window={},storage=memoryStorage(),context=vm.createContext({window});
  for(const file of ['js/domain/productLimits.js','js/data/trainerHistoryStore.js']){
    vm.runInContext(readFileSync(path.join(root,file),'utf8'),context);
  }
  const value=window.PogoData.trainerHistoryStore.createTrainerHistoryStore({storage,identity:{uid:'uid-a',username:'TrainerA'}});
  const favorites=[{displayName:'Alpha'}];
  const history={...value.read(),favorites,snapshots:{alpha:{seenAt:1,snapshot:{text:'small'}}}};
  storage.setItem(value.key,JSON.stringify(history));
  vm.runInContext(`
    const parse=JSON.parse;
    JSON.parse=raw=>{
      const history=parse(raw);
      let calls=0;
      history.snapshots.alpha.snapshot.toJSON=()=>({text:++calls===1?'small':'x'.repeat(512*1024)});
      return history;
    };
  `,context);
  assert.equal(value.replaceSyncedOrganization({favorites}).state.snapshots.alpha,undefined);
});

test('canonical projection detects serialization hooks installed during the storage read',()=>{
  const window={},storage=memoryStorage(),context=vm.createContext({window});
  for(const file of ['js/domain/productLimits.js','js/data/trainerHistoryStore.js']){
    vm.runInContext(readFileSync(path.join(root,file),'utf8'),context);
  }
  const value=window.PogoData.trainerHistoryStore.createTrainerHistoryStore({storage,identity:{uid:'uid-a',username:'TrainerA'}});
  const favorites=[{displayName:'Alpha'}];
  const history={...value.read(),favorites,snapshots:{alpha:{seenAt:1,snapshot:{text:'small'}}}};
  const original=JSON.stringify(history);
  storage.setItem(value.key,original);
  const getItem=storage.getItem;
  let reads=0;
  storage.getItem=key=>{
    if(++reads===3)vm.runInContext(`
      let calls=0;
      Object.prototype.toJSON=function(){
        return this.text==='small'&&++calls>1?{text:'x'.repeat(512*1024)}:this;
      };
    `,context);
    return getItem(key);
  };
  const {state}=value.replaceSyncedOrganization({favorites});
  assert.equal(state.snapshots.alpha,undefined);
  assert.equal(JSON.parse(getItem(value.key)).snapshots.alpha,undefined);
  assert.equal(getItem(value.retainedKey),original);
});

test('canonical projection discards sizes measured under a temporary serialization hook',()=>{
  const window={},storage=memoryStorage(),context=vm.createContext({window});
  for(const file of ['js/domain/productLimits.js','js/data/trainerHistoryStore.js']){
    vm.runInContext(readFileSync(path.join(root,file),'utf8'),context);
  }
  const value=window.PogoData.trainerHistoryStore.createTrainerHistoryStore({storage,identity:{uid:'uid-a',username:'TrainerA'}});
  const favorites=[{displayName:'Alpha'}];
  const snapshots={alpha:{seenAt:1,snapshot:{text:'x'.repeat(512*1024)}}};
  const original=JSON.stringify({...value.read(),favorites,snapshots});
  storage.setItem(value.key,original);
  const getItem=storage.getItem;
  storage.getItem=key=>{
    if(key===value.key&&getItem(value.retainedKey)!==null)vm.runInContext(`
      Object.prototype.toJSON=function(){
        return this.text?{text:'small'}:this;
      };
    `,context);
    return getItem(key);
  };
  const tags={get tag_a(){
    vm.runInContext('delete Object.prototype.toJSON',context);
    return{label:'Friends'};
  }};
  const {state}=value.replaceSyncedOrganization({favorites,tags});
  assert.equal(state.tags.tag_a.label,'Friends');
  assert.equal(state.snapshots.alpha,undefined);
  assert.equal(JSON.parse(getItem(value.key)).snapshots.alpha,undefined);
  assert.equal(getItem(value.retainedKey),original);
});

test('installed web app launches the canonical scoped standalone shell',()=>{
  const manifest=JSON.parse(readFileSync(path.join(root,'manifest.json'),'utf8'));
  assert.equal(manifest.start_url,'./');
  assert.equal(manifest.scope,'./');
  assert.equal(manifest.display,'standalone');
});

test('Favorites stay in a loading state until same-UID account-sync projection is authoritative',()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  const hydration=appFunction('accountSyncOrganizationHydrating');
  const render=appFunction('renderTrainerQuickLists');
  assert.match(hydration,/managedAccountSyncRuntime\?\.projectionReady!==true/);
  const loadingGuard='if(!store||accountSyncOrganizationHydrating())';
  assert.ok(render.includes(loadingGuard));
  assert.match(render,/trainer\.syncHydrating/);
  assert.ok(render.indexOf(loadingGuard)<render.indexOf('const state=store.read()'));
});

test('Favorite UI uses one compact tag organizer and makes removal destructive',()=>{
  assert.match(html,/showFavoriteSavedPrompt\(username,\{canonical:/);
  assert.match(html,/openTrainerOrganizer\(username\)/);
  assert.doesNotMatch(html,/organizer-note|favorite-note-indicator|organizer\.hasPrivateNote/);
  assert.match(html,/function removeTrainerFavorite[\s\S]*organizer\.removeConfirm/);
  assert.match(html,/class="favorite-card-menu" role="menu" hidden/);
  assert.match(html,/role="menuitem" class="danger" data-trainer-action="remove"/);
});

test('inline tag creation selects new or normalized-existing tags and has scoped keyboard behavior',()=>{
  const create=html.slice(html.indexOf('function createLocalTrainerTag'),html.indexOf('function renameLocalTrainerTag'));
  assert.match(create,/ensureTag/);assert.match(create,/setFavoriteTags/);assert.match(create,/organizer\.tagSelected/);
  assert.match(html,/function trainerTagInputKeydown[\s\S]*event\.key==='Enter'[\s\S]*event\.key==='Escape'/);
  assert.match(html,/onkeydown="trainerTagInputKeydown\(event\)"/);
});

test('Settings exposes six destinations and retains the Tools deep link',()=>{
  for(const section of ['profile','language','appearance','security','tools','data']){assert.match(html,new RegExp(`data-settings-target="${section}"`));assert.match(html,new RegExp(`data-settings-section="${section}"`));}
  assert.match(html,/data-settings-target="tools"/);
  assert.match(html,/data-settings-section="tools"/);
  assert.match(html,/function selectSettingsSection/);assert.match(html,/function showSettingsSectionList/);
  assert.match(html,/settings-layout\.mobile-list \.settings-detail\{display:none\}/);
  assert.match(html,/settingsDetailIsOpenOnMobile/);
  assert.match(html,/const SETTINGS_SECTIONS=Object\.freeze\(\['profile','language','appearance','security','tools','data'\]\)/);
  assert.match(html,/function parseSettingsRoute/);
  assert.match(html,/settings-page-mode/);
  for(const tool of ['import','export','safe-transfer','shortcuts','health','backup'])assert.match(html,new RegExp(`openSettingsTool\\('${tool}'\\)`));
  assert.doesNotMatch(html,/openSettingsTool\('inventory'\)/);
  assert.doesNotMatch(html,/openSettingsTool\('restore'\)/);
  assert.match(html,/settings-admin-only[^>]+hidden/);
  assert.match(html,/\.settings-account-only\[hidden\],\.settings-admin-only\[hidden\]\{display:none!important\}/);
});

test('Settings keeps language behavior, provider rows inert, and local-only data status',()=>{
  assert.match(html,/id="settings-language" onchange="changeInterfaceLocale\(this\.value\)"/);
  const security=html.slice(html.indexOf('id="settings-account-security"'),html.indexOf('</section>',html.indexOf('id="settings-account-security"')));
  assert.doesNotMatch(security,/linkWithPopup|linkWithRedirect|data-action=/);
  assert.match(html,/data-i18n="trainer\.syncState\.local-only"/);
  assert.match(html,/id="settings-install"[^>]*onclick="triggerInstall\(\)"/);
  assert.doesNotMatch(html,/createTrainerPreferencesRepository|managedTrainerPreferencesRepository/);
});

test('responsive contracts retain 48px targets, wrapping, and no parallel organizer store',()=>{
  assert.match(html,/@media\(max-width:767px\)[\s\S]*settings-layout\.mobile-list/);
  assert.match(html,/\.organizer-selectable-chip\{[^}]*min-height:48px/);
  assert.match(html,/\.favorite-saved-prompt button\{min-height:48px/);
  assert.match(html,/overflow-wrap:anywhere/);
  assert.equal((html.match(/createTrainerHistoryStore\(/g)||[]).length,1);
});

test('release and safety boundaries remain coherent',()=>{
  const release=html.match(/window\.__POGO_RELEASE_ID='([^']+)'/)?.[1];
  assert.match(release,/^\d{4}-\d{2}-\d{2}\.\d+$/);
  for(const file of ['js/domain/clientRelease.js','sw.js'])assert.ok(readFileSync(path.join(root,file),'utf8').includes(release));
  assert.match(readFileSync(path.join(root,'js/domain/shareVisibility.js'),'utf8'),/SHARE_VISIBILITY_MODEL_ENABLED\s*:\s*false/);assert.match(html,/SYNCED_TRAINER_PREFERENCES_ENABLED!==false/);
  assert.doesNotMatch(html,/managedTrainerPreferencesRepository\.(?:mutate|write|save)/);
});
