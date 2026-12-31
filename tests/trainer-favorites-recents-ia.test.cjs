const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.join(__dirname,'..');
const html=require('../scripts/lib/frontend-source.cjs').readFrontendSource(root);

function loadRelativeTimeDomain(){
  const window={};
  vm.runInNewContext(readFileSync(path.join(root,'js/domain/relativeTime.js'),'utf8'),{window});
  return window.PogoDomain.relativeTime;
}

function memoryStorage(){
  const values=new Map();
  return{getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,String(value)),removeItem:key=>values.delete(key)};
}

function createStore(maxFavorites=100){
  const window={};
  for(const file of ['js/domain/productLimits.js','js/data/trainerHistoryStore.js'])vm.runInNewContext(readFileSync(path.join(root,file),'utf8'),{window});
  return window.PogoData.trainerHistoryStore.createTrainerHistoryStore({
    storage:memoryStorage(),identity:{uid:'uid-local',username:'LocalTrainer'},maxFavorites,maxRecent:30,
    now:(()=>{let value=1000;return()=>++value;})()
  });
}

test('Find Trainer presents sibling discovery modes with balanced shortcut sections',()=>{
  const markup=html.slice(html.indexOf('<!-- FIND TRAINER'),html.indexOf('<!-- MY LIST'));
  assert.ok(markup.indexOf('id="find-trainer-input"')<markup.indexOf('id="favorite-trainers"'));
  assert.ok(markup.indexOf('id="favorite-trainers"')<markup.indexOf('id="favorite-trainers-list"'));
  assert.ok(markup.indexOf('id="favorite-trainers-list"')<markup.indexOf('id="favorite-pokemon-browse"'));
  assert.ok(markup.indexOf('id="favorite-trainers"')<markup.indexOf('id="recent-trainers"'));
  assert.match(markup,/class="trainer-discovery-modes" role="tablist"/);
  assert.match(markup,/id="trainer-favorites-preview"/);
  assert.match(markup,/class="trainer-discovery-supporting"/);
  assert.doesNotMatch(markup,/trainer-history-tabs/);
  assert.match(html,/\.trainer-quick-grid,\.recent-trainer-list\{display:grid;grid-template-columns:minmax\(0,1fr\)/);
  assert.match(html,/\.trainer-discovery-workspace\{display:grid;grid-template-columns:minmax\(0,1fr\)/);
  assert.match(html,/\.trainer-discovery-primary\{width:min\(100%,720px\)/);
  assert.match(html,/@media\(min-width:768px\)\{\.trainer-discovery-content\[data-mode="trainers"\] \.trainer-discovery-supporting\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(html,/\.trainer-discovery-content\[data-mode="trainers"\] \.trainer-support-section\{[^}]*border-top:1px solid var\(--border\)/);
  assert.match(html,/\.trainer-favorites-preview-list\{[^}]*overflow:hidden[^}]*border:1px solid var\(--border\)[^}]*border-radius:var\(--radius-lg\)/);
  assert.match(html,/\.trainer-favorites-preview-row:last-child\{border-bottom:0\}/);
});

test('Favorites retain exact local schema-v3 behavior through 0, 25, and 100 records',()=>{
  for(const count of [0,25,100]){
    const store=createStore(100);
    for(let index=0;index<count;index++)store.toggleFavorite(`Trainer ${String(index).padStart(3,'0')}`);
    const state=store.read();
    assert.equal(state.schemaVersion,3);
    assert.equal(state.syncState,'local-only');
    assert.equal(state.favorites.length,count);
    assert.equal(store.filterFavorites({query:'trainer',tagIds:[]}).length,count);
  }
});

test('default local organizer accepts 100 Favorites and rejects the 101st organized Favorite',()=>{
  const store=createStore();
  for(let index=0;index<100;index++)assert.equal(store.saveFavoriteOrganization(`Trainer ${index}`).ok,true);
  assert.equal(store.read().favorites.length,100);
  assert.deepEqual(JSON.parse(JSON.stringify(store.saveFavoriteOrganization('Trainer 100'))),{ok:false,code:'favorite-limit'});
});

test('favorite group access remains direct, single-scope, keyboard-native, and non-color dependent',()=>{
  const render=html.slice(html.indexOf('async function renderTrainerQuickLists'),html.indexOf('function toggleTrainerFavorite'));
  assert.match(html,/class="favorite-toolbar-search discovery-search-shell app-search-shell search-filter"/);
  assert.match(render,/aria-pressed="\$\{selected\}"/);
  assert.match(render,/favorite-filter-check/);
  assert.match(render,/favorite-group-access-list/);
  assert.match(render,/data-favorite-action="clear-groups"/);
  assert.match(render,/data-favorite-action="view-group-wants"/);
  assert.match(render,/organizer\.viewAllWants/);
  assert.match(render,/organizer\.viewGroupWants/);
  assert.match(render,/favorite-filter-chip-surface/);
  assert.match(html,/function toggleFavoriteTagFilter[\s\S]*trainerOrganizerState\.tagIds=\[id\]/);
  assert.match(render,/requestedTagIds\.length===1&&state\.tags/);
  assert.match(render,/const toolbar=state\.favorites\.length\?/);
  assert.doesNotMatch(render,/groupWantsAvailable|selectOneGroupWants/);
  const direct=html.slice(html.indexOf('function openFavoriteGroupWants'),html.indexOf('async function renderPreservedFavoriteEvidence'));
  const view=html.slice(html.indexOf('async function viewFavoriteGroup'),html.indexOf('function openFavoriteGroupWants'));
  assert.match(direct,/if\(ids\.length>1\)return;[\s\S]*ids\[0\]\|\|'favorites'[\s\S]*return viewFavoriteGroup\(id,true\)/);
  assert.match(view,/openTrainerGroup\(id\)[\s\S]*await loading;[\s\S]*direct&&token===trainerGroupState\.generation[\s\S]*data-contextual-copy/);
  assert.match(html,/scrollIntoView\(\{block:'nearest',inline:'nearest'\}\)/);
  assert.match(html,/\.favorite-filter-chip\{[^}]*min-height:48px/);
  assert.match(html,/\.favorite-filter-chip-surface\{[^}]*min-height:30px/);
});

test('compact favorite rows preserve tags, Open Trainer, overflow, and optional swipe parity',()=>{
  const render=html.slice(html.indexOf('async function renderTrainerQuickLists'),html.indexOf('function toggleTrainerFavorite'));
  assert.match(render,/favoriteTagChips\(item,state\)/);
  assert.match(render,/favorite-card-add-tag/);
  assert.match(render,/favorite-card-open/);
  assert.match(render,/class="trainer-quick-main favorite-card-primary" data-trainer-action="open"/);
  assert.match(render,/favorite-card-more[^>]+aria-haspopup="menu"/);
  assert.match(render,/favorite-card-menu" role="menu"/);
  assert.match(html,/touch-action:pan-y/);
  assert.match(html,/favorite-card-shell\.swipe-open/);
});

test('Trainers mode exposes a bounded clickable Favorites preview with a full-mode affordance',()=>{
  const render=html.slice(html.indexOf('async function renderTrainerQuickLists'),html.indexOf('function toggleTrainerFavorite'));
  assert.match(render,/orderFavoritesByPublication\(state\.favorites\)\.slice\(0,4\)/);
  assert.match(render,/trainer-favorites-preview-row card-row[^>]+data-trainer-action="open"/);
  assert.match(render,/trainer\.viewAllFavorites/);
  assert.match(render,/data-favorite-action="show-favorites"/);
  assert.match(render,/previewEl\.hidden=!previewItems\.length/);
  assert.match(render,/previewEl\.innerHTML=previewItems\.length\?/);
  assert.match(html,/favoriteAction==='show-favorites'\)\{focusTrainerDiscoveryMode\('favorites'\)/);
  assert.match(html,/trainer-discovery-content\[data-mode="favorites"\] #trainer-favorites-preview[^{]*\{display:none\}/);
});

test('each discovery mode owns a distinct localized purpose heading',()=>{
  const mode=html.slice(html.indexOf('function renderTrainerDiscoveryHeading'),html.indexOf('function focusTrainerDiscoveryMode'));
  assert.match(mode,/trainers:\['trainer\.findTitle','trainer\.findDescription'\]/);
  assert.match(mode,/favorites:\['trainer\.favoritesTitle','trainer\.favoritesDescription'\]/);
  assert.match(mode,/pokemon:\['favoriteBrowse\.title','product\.savedScope'\]/);
  assert.match(mode,/setText\('find-trainer-title',copy\[0\]\)/);
  assert.match(mode,/setText\('find-trainer-description',copy\[1\]\)/);
  assert.match(html,/'trainer\.favoritesDescription'/);
});

test('Recent Trainers render as one native row action without nested competing controls',()=>{
  const render=html.slice(html.indexOf('async function renderTrainerQuickLists'),html.indexOf('function toggleTrainerFavorite'));
  assert.match(render,/<button type="button" class="recent-trainer-row card-row"[^>]+data-trainer-action="open"/);
  assert.match(render,/class="recent-trainer-chevron" aria-hidden="true">\$\{uiIconMarkup\('chevron-right','ui-icon ui-icon-sm'\)\}<\/span><\/button>/);
  assert.match(render,/class="trainer-quick-name recent-trainer-name type-card"/);
  assert.match(render,/class="trainer-quick-meta recent-trainer-recency type-meta"/);
  assert.doesNotMatch(render,/recent-trainer-row[\s\S]{0,500}<button class="trainer-icon-btn/);
  assert.match(html,/\.recent-trainer-row\{[^}]*min-height:64px/);
});

test('Recent Trainer recency uses coarse deterministic thresholds without a timer',()=>{
  const {recentTrainerRecency}=loadRelativeTimeDomain();
  const now=Date.UTC(2026,7,9,12);
  assert.deepEqual({...recentTrainerRecency(now-30000,now)},{kind:'just-now',value:0,unit:'second',timestamp:now-30000});
  assert.deepEqual({...recentTrainerRecency(now-12*60000,now)},{kind:'relative',value:12,unit:'minute',timestamp:now-12*60000});
  assert.deepEqual({...recentTrainerRecency(now-3*3600000,now)},{kind:'relative',value:3,unit:'hour',timestamp:now-3*3600000});
  assert.deepEqual({...recentTrainerRecency(now-2*86400000,now)},{kind:'relative',value:2,unit:'day',timestamp:now-2*86400000});
  assert.deepEqual({...recentTrainerRecency(now-3*604800000,now)},{kind:'relative',value:3,unit:'week',timestamp:now-3*604800000});
  assert.deepEqual({...recentTrainerRecency(now-40*86400000,now)},{kind:'date',timestamp:now-40*86400000});
  assert.equal(/setInterval|setTimeout/.test(recentTrainerRecency.toString()),false);
});

test('Favorite cards stay local while current share state remains behind explicit Open trainer',()=>{
  const render=html.slice(html.indexOf('async function renderTrainerQuickLists'),html.indexOf('function toggleTrainerFavorite'));
  assert.doesNotMatch(render,/trainerDate\(updatedAt\)/);
  assert.doesNotMatch(render,/trainer\.listUnavailable|trainer-change-counts|favoriteStatus|readFavorite|managedPublicShareRepository/);
  assert.match(render,/favoriteTagChips\(item,state\)/);
  assert.match(render,/trainerViewedText\(item\.openedAt\)/);
  assert.match(html,/function openTrainerByName\(username,trigger\)\{\s*return openTrainerPublicShare\(username,null,trigger\);/);
  const open=html.slice(html.indexOf('async function openTrainerPublicShare'),html.indexOf('function renderSettings()',html.indexOf('async function openTrainerPublicShare')));
  // Only the selected public username is read. Each retry must be owned by a
  // fresh request and cannot fall through to a second, unguarded read.
  assert.equal(open.match(/loadPublicShareData\(/g)?.length,1);
  assert.match(open,/async function readShare\(requestId\)[\s\S]*requestId===_publicShareRequestGeneration[\s\S]*loadPublicShareData\(req\.username,\{requestGeneration:requestId\}\)/);
  assert.match(open,/const requestGeneration=\+\+_publicShareRequestGeneration;[\s\S]*return readShare\(requestGeneration\);/);
  assert.match(open,/return readShare\(\+\+_publicShareRequestGeneration\);/);
  assert.match(html,/trainer\.viewedJustNow/);
  assert.match(html,/trainer\.viewedDate/);
});

test('empty and filtered states remain concise, localized, and local-only',()=>{
  for(const key of ['organizer.noFavorites','organizer.noFavoritesHelp','organizer.noMatches','organizer.noMatchesHelp','trainer.noRecents','trainer.noRecentsHelp']){
    assert.match(html,new RegExp(key.replace('.','\\.')));
  }
  assert.match(html,/noteEl\.style\.display='none'/);
  assert.match(html,/SYNCED_TRAINER_PREFERENCES_ENABLED!==false/);
  assert.doesNotMatch(html,/managedTrainerPreferencesRepository\.(?:mutate|write|save)/);
});

test('idle trainer lookup hides its live region until lookup work begins',()=>{
  assert.match(html,/\.trainer-search-status:empty\{display:none\}/);
  assert.match(html,/function renderFindTrainer\(\)[\s\S]*status\.textContent=''/);
  assert.match(html,/if\(query\.length<2\)[\s\S]*status\.textContent=''/);
  assert.match(html,/queueTrainerSuggestions[\s\S]*trainer\.searching/);
});

test('publication timestamps reuse formatters within a render and follow the current locale',()=>{
  let locale='en',constructions=0;
  const records=new Map();
  const context={
    favoriteShareSessionCache:{peek:item=>records.get(item.key)},
    i18nCore:{getLocale:()=>locale,t:key=>key},escHtml:String,escAttr:String,
    Intl:{DateTimeFormat:function(...args){
      constructions++;
      return new Intl.DateTimeFormat(...args);
    }}
  };
  const format=vm.runInNewContext(html.slice(html.indexOf('function favoritePublicationTimestamp('),html.indexOf('function orderFavoritesByPublication('))+
    html.slice(html.indexOf('function favoritePublicationHtml('),html.indexOf('// Rows can gain or lose'))+'\nfavoritePublicationHtml',context);
  const item={key:'trainer',targetUid:'uid'},formatters={};
  const stamp=Date.UTC(2025,2,9,6,59);
  records.set(item.key,{targetUid:item.targetUid,status:'transport_error',updatedAt:stamp});
  assert.match(format(item,formatters),/groups\.unavailable/);
  assert.equal(constructions,0);
  records.set(item.key,{targetUid:item.targetUid,status:'published',updatedAt:stamp});
  const first=format(item,formatters);
  records.set(item.key,{targetUid:item.targetUid,status:'published_empty',updatedAt:stamp+60000});
  assert.notEqual(format(item,formatters),first);
  assert.equal(constructions,2);
  locale='ja';
  const translated=format(item,formatters);
  assert.equal(constructions,4);
  assert.equal(translated,format(item));
  assert.equal(constructions,6);
});

test('deferred publication ordering reads the fresh roster with an older-store fallback',()=>{
  const store=createStore();
  for(const name of ['Alpha','Bravo','Charlie'])store.toggleFavorite(name);
  const cards=['Charlie','Bravo','Alpha'].map(trainer=>({dataset:{trainer}}));
  const grid={
    querySelectorAll:()=>cards,querySelector:()=>null,contains:()=>false,
    append(...sorted){cards.splice(0,cards.length,...sorted);}
  };
  let timer,organizationReads=0,fullReads=0;
  const older={read(){fullReads++;return store.read();}};
  let reader={...older,readOrganization(){organizationReads++;return store.readOrganization();}};
  const context={
    cur:'LocalTrainer',auth:{currentUser:{uid:'uid-local'}},trainerDiscoveryMode:'favorites',activeTabName:()=>'find',
    favoritePublicationSortTimer:0,favoritePublicationSortPending:false,favoriteSwipeGesture:null,favoritePointerHover:false,
    ensureTrainerHistoryStore:()=>reader,document:{querySelector:()=>grid,activeElement:null},
    favoriteShareSessionCache:{snapshot:()=>({}),peek:item=>({
      targetUid:'',status:'published',updatedAt:item.displayName==='Bravo'?20:10
    })},
    clearTimeout(){},setTimeout(fn,delay){assert.equal(delay,120);timer=fn;return 1;}
  };
  vm.runInNewContext(html.slice(html.indexOf('function favoritePublicationTimestamp('),html.indexOf('function favoritePublicationHtml(')),context);
  const sort=()=>{context.scheduleFavoritePublicationOrder();timer();return cards.map(card=>card.dataset.trainer);};
  assert.deepEqual(sort(),['Bravo','Alpha','Charlie']);
  assert.deepEqual([organizationReads,fullReads],[1,0]);
  reader=older;
  assert.deepEqual(sort(),['Bravo','Alpha','Charlie']);
  assert.deepEqual([organizationReads,fullReads],[1,1]);
  reader=null;
  assert.deepEqual(sort(),['Bravo','Alpha','Charlie']);
  assert.deepEqual([organizationReads,fullReads],[1,1]);
});

test('signed recipient tabs read fresh Favorite membership without loading saved lists',()=>{
  const window={};
  vm.runInNewContext(readFileSync(path.join(root,'js/domain/favoritePokemonBrowse.js'),'utf8'),{window});
  const store=createStore(),username='Trainer';
  const nodes=new Map();
  let reads=0;
  const context={
    cur:'LocalTrainer',_activeShareView:null,_activeTradeMatch:null,shareBrowsing:null,
    auth:{currentUser:{uid:'local-trainer'}},_sessionTransientGeneration:1,
    selectedTrainerRuntime:{username,publicData:{users:{[username]:{}}}},
    favoritePokemonBrowseDomain:window.PogoDomain.favoritePokemonBrowse,
    ensureTrainerHistoryStore:()=>({
      readOrganization(){reads++;return store.readOrganization();},
      isFavorite(){assert.fail('A tab switch should not normalize saved snapshots');}
    }),
    document:{getElementById(id){
      if(!nodes.has(id))nodes.set(id,{});
      return nodes.get(id);
    }},
    productDeclarations:()=>({entries:['wishlist','costumes'].map(category=>({category,intent:'lf'}))}),
    computeTradeMatchSummary:()=>null,userAvatarHtml:()=>'',publicationLabel:()=>'',publicShareListLabel:String,
    escHtml:String,escAttr:String,i18nCore:{t:key=>key,formatNumber:String},
    wantsView:{friendCode:()=>'',sharedHeader(){},attachBrowse(){}},openActiveShareComparison(){}
  };
  const action=vm.runInNewContext(
    html.slice(html.indexOf('function publicShareAction('),html.indexOf("document.getElementById('share-hdr')?.addEventListener('click',publicShareAction)"))+
    html.slice(html.indexOf('function renderShareView('),html.indexOf('function renderSignedShareSections('))+
    '\npublicShareAction',context);
  const open=(listType,favorite)=>{
    action({target:{closest:()=>({dataset:{shareAction:'list',username,listType}})}});
    assert.equal(context._activeShareView.type,listType);
    const header=nodes.get('share-hdr').innerHTML;
    assert.ok(header.includes(`data-share-action="${favorite?'favorite-remove':'favorite'}" data-username="Trainer" aria-pressed="${favorite}"`));
  };
  store.toggleFavorite(' Ｔｒａｉｎｅｒ ',{targetUid:'old'});
  open('wishlist',true);
  store.toggleFavorite(username);
  open('costumes',false);
  store.toggleFavorite('TRAINER',{targetUid:'new'});
  open('wishlist',true);
  assert.equal(reads,3);
  context.ensureTrainerHistoryStore=()=>({isFavorite:name=>store.isFavorite(name)});
  open('costumes',true);
});
