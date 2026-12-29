const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const source=require('../scripts/lib/frontend-source.cjs').readFrontendSource(path.join(__dirname,'..'));

function between(start,end){
  const from=source.indexOf(start),to=source.indexOf(end,from);
  assert.notEqual(from,-1,`Missing ${start}`);
  assert.notEqual(to,-1,`Missing ${end}`);
  return source.slice(from,to);
}

function classList(seed=[]){
  const values=new Set(seed);
  return{add:(...items)=>items.forEach(item=>values.add(item)),remove:(...items)=>items.forEach(item=>values.delete(item)),contains:item=>values.has(item)};
}
function transientHarness(){
  let favoriteBrowseResets=0;
  let hydrationResets=0;
  let providerClientCloses=0;
  const elements={
    'share-image-status':{textContent:'Ready for Trainer A'},
    'special-lf-list':{items:['Pidgey'],replaceChildren(){this.items=[];}},
    'board-selected-count':{items:['Included wants · 1'],replaceChildren(){this.items=[];}},
    'share-background-choices':{items:['Trainer A'],replaceChildren(){this.items=[];}},
    'undo-toast':{id:'undo-toast',hidden:false,textContent:'',classList:classList(['show']),setAttribute(){}},
    'wants-reveal':{hidden:false},
    np1:{value:'synthetic'},np2:{value:'synthetic'},'pin-err':{textContent:'stale'},
    'undo-msg':{textContent:'Removed Pidgey'},
    toast:{hidden:false,textContent:'Trainer A message',classList:classList(['show']),setAttribute(){}},
    'feedback-status':{textContent:'Removed Pidgey Undo'},
    'favorite-saved-prompt':{hidden:false,querySelector:()=>({onclick:()=>{}})},
    'shortcuts-modal':{id:'shortcuts-modal',classList:classList(['ov','open'])},
    'prof-av-dialog':{hidden:false},
    'prof-av-search':{value:'private avatar query'},
    'prof-av-open':{expanded:'true',setAttribute(k,v){assert.equal(k,'aria-expanded');this.expanded=v;},focus(){assert.fail('A dismissed session must not reclaim focus');}},
    'prof-av-results':{items:['old selection'],replaceChildren(){this.items=[];}},
    'combined-filter':{value:'private search'},
    'combined-identity-art':{
      dataset:{dex:'25'},style:'--type-color:gold',items:['Pikachu'],
      removeAttribute(key){assert.equal(key,'style');delete this.style;},
      replaceChildren(){this.items=[];}
    },
    'wants-remove':{label:'Remove Pikachu',removeAttribute(key){assert.equal(key,'aria-label');delete this.label;}},
    'google-invite':{hidden:false},
    'have-filter':{value:'private inventory search'},
    'add-tray':{hidden:false,innerHTML:'Pidgey'},
    'sync-banner':{hidden:false}
  };
  for(const id of ['wants-removal-status','wants-selection-tools','wants-select-toggle','combined-selected-count','tab-mylist','wants-find','wants-combine'])elements[id]={hidden:false,open:true,textContent:'',classList:classList()};
  const conflictToast={id:'conflict',removed:false,remove(){this.removed=true;}};
  const selected={style:{transform:'translateX(10px)'},classList:classList(['bulk-selected'])};
  const checked={checked:true};
  const cleared=[];
  const context=vm.createContext({
    window:{ApriPrep:{resets:0,reset(){this.resets++;}}},taskToolOrigin:null,closeModal(id){elements[id]?.classList.remove('open');},
    _sessionTransientGeneration:0,undoTimer:11,undoStack:{name:'Pidgey'},undoReturnFocus:{},_toastTimer:12,
    _feedbackAnnouncementTimer:13,_lastFeedbackAnnouncement:{message:'Removed Pidgey Undo',at:1},
    trainerSuggestionTimer:14,favoriteSavedPromptTimer:15,_modalFocusTimer:16,
    googleReminderTimer:17,googleReminderSnooze:{uid:'uid-a'},googleLinkReport:{uid:'uid-a'},
    clearTimeout:id=>cleared.push(id),
    importSession:4,importSaving:true,importReturnScroll:{x:0,y:1},importNavigation:7,
    avatarPickerFocusIndex:2,_wallpaperPreview:'preview-a',_loadedWallpaper:'wallpaper-a',
    applyWallpaper(value){context.appliedWallpaper=value;},
    resetLoginHealth(){context.diagnosticsCleared=true;},
    importMatches:[{id:'test-selection'}],clearImportReview(){context.importMatches=[];},
    publicLinkAttempt:9,publicLinkFeedback:{username:'TrainerA'},clearPublicLinkFeedback(){context.publicLinkFeedback=null;},
    clearAdmissionReview(){context.admissionCleared=true;},
    clearAdminView(){context.adminCleared=true;},
    draftRecovery:{calls:0,reset(){this.calls++;}},
    wantDecision:{calls:0,clear(){this.calls++;}},
    document:{
      querySelector:selector=>selector==='#product-share-image button'?{setAttribute(name,value){context[name]=value;}}:null,
      getElementById:id=>elements[id]||null,
      querySelectorAll:selector=>({
        '.ov.open':[elements['shortcuts-modal']],
        '.undo-toast':[elements['undo-toast'],conflictToast],
        '.bulk-selected':[selected],
        '.bulk-check:checked,.have-bulk-check:checked':[checked]
      }[selector]||[]),
      removeEventListener(){},body:{classList:classList(['bulk-mode','have-bulk-mode'])}
    },
    _modalKeyHandler:()=>{},_modalPrevFocus:{},rpinTarget:'TrainerA',addTray:[{name:'Pidgey'}],
    acItems:[1],acFiltered:[1],acFocusIdx:1,
    reorderMode:true,bulkMode:true,bulkSelected:new Set(['Pidgey']),
    boardHiddenKeys:new Set(['Pidgey']),boardCurationOwner:'TrainerA',
    combinedSelection:new Set(['Pidgey']),combinedOwner:'TrainerA',combinedEditor:{},wantsSelectionMode:true,wantsSectionLimits:new Map(),wantsCollapsedSections:new Set(),wantsCustomScopes:new Map(),closeWantsListTools(){},
    productShareImageJob:{url:'blob:synthetic'},URL:{revokeObjectURL(url){context.revoked=url;}},
    productShareBackgroundSelections:new Map([['Pidgey','Synthetic']]),productShareOwnerUid:'uid-a',
    productShareSelection:new Set(['Pidgey']),productShareSnapshot:[{name:'Pidgey'}],productShareOwner:'TrainerA',productShareScope:'full',
    _safeTransferSelected:new Set(['TrainerB']),
    _activeDiff:{username:'TrainerB'},_activeTradeMatch:{username:'TrainerB'},_ptrState:{},
    voiceRecognition:{aborted:false,abort(){this.aborted=true;}},resetTrainerOrganizerState(){},
    closeTradeMatchModal(){context._activeTradeMatch=null;},
    e1ClientFoundationCanary:null,
    providerAccountFoundationClient:{close(){providerClientCloses++;}},
    providerIdentityResolutionPromise:{pending:true},providerIdentityResolutionBinding:'uid-a:auth-1',
    activeCanonicalIdentity:{uid:'uid-a',identityKind:'provider_only'},
    resetOwnedHydrationState(){hydrationResets++;},
    resetFavoriteBrowseSession(){favoriteBrowseResets++;},trainerHistoryStore:{owner:'uid-a'},
    closeAddAutocomplete(){},
    managedSessionCache:{snapshot:()=>({activeOwner:{uid:'uid-a',username:'TrainerA'}})}
  });
  vm.runInContext(between('function closeAvatarPicker','function renderAvatarPicker'),context);
  vm.runInContext(between('function resetProductShareImage','function productShareTextFor'),context);
  vm.runInContext(between('function sessionTransientCallback','function activateOwnedSession'),context);
  return{context,elements,conflictToast,selected,checked,cleared,
    favoriteBrowseResets:()=>favoriteBrowseResets,hydrationResets:()=>hydrationResets,
    providerClientCloses:()=>providerClientCloses};
}

test('logout clears session transient state before listeners, cache, identity, and Firebase sign-out',()=>{
  const block=between('function logout(){','// ── NAV');
  const transient=block.indexOf("resetSessionTransientUi('logout');");
  const listeners=block.indexOf("managedListenerLifecycle.deactivateSession('logout');");
  const cache=block.indexOf('clearOwnedSession();');
  const identity=block.indexOf('cur=null;');
  const signOut=block.indexOf('firebaseSignOut(auth).catch(()=>{});');
  assert.ok(transient>=0&&transient<listeners);
  assert.ok(listeners<cache&&cache<identity&&identity<signOut);
});

test('transient cleanup cancels undo and toast timers and removes their messages and actions',()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  const reset=appFunction('resetSessionTransientUi');
  assert.match(reset,/dismissFeedbackToast\(\)/);
  const block=reset+'\n'+appFunction('dismissFeedbackToast');
  for(const required of [
    'clearTimeout(undoTimer)','undoTimer=null','undoStack=null','clearTimeout(_toastTimer)','_toastTimer=null',
    "undoMessage.textContent=''","toastEl.textContent=''","undoToast.hidden=true","toastEl.hidden=true"
  ])assert.ok(block.includes(required),`Missing transient reset: ${required}`);
});

test('User A to User B clears account-owned transient UI before activating the new owner',()=>{
  const activation=between('function resetTransientUiBeforeSessionActivation','function activateOwnedSession');
  assert.match(activation,/activeOwner/);
  assert.match(activation,/owner\.uid===uid&&owner\.username===username/);
  assert.match(activation,/resetSessionTransientUi\('identity_switch'\)/);
  assert.match(activation,/resetFavoriteBrowseSession\(\)/);
  assert.match(activation,/trainerHistoryStore=null/);
  const activate=between('function activateOwnedSession','function storedSessionMatches');
  assert.ok(activate.indexOf('resetTransientUiBeforeSessionActivation(uid,username);')<activate.indexOf('managedSessionCache.activate'));
});

test('same-user activation and normal navigation do not clear valid transient state',()=>{
  const activation=between('function resetTransientUiBeforeSessionActivation','function activateOwnedSession');
  assert.match(activation,/if\(!owner\|\|owner\.uid===uid&&owner\.username===username\)return false/);
  const switcher=between('function switchTab','function refreshAll');
  assert.doesNotMatch(switcher,/resetSessionTransientUi/);
});

test('auth loss clears transient UI before protected listeners and cache are suspended',()=>{
  const observer=between('function bindAuthObserver(){','function waitForAuthState');
  const transient=observer.indexOf("resetSessionTransientUi('auth_loss');");
  const listeners=observer.indexOf("managedListenerLifecycle.deactivateSession('auth_loss');");
  const cache=observer.indexOf("suspendOwnedSession('auth_loss');");
  assert.ok(transient>=0&&transient<listeners&&listeners<cache);
});

test('delayed removal and touch ordering callbacks are invalidated while conflict UI is removed at a session boundary',()=>{
  const callback=between('function sessionTransientCallback','function resetSessionTransientUi');
  const cleanup=between("function resetSessionTransientUi(reason='session_boundary'){",'function resetTransientUiBeforeSessionActivation');
  const conflict=between('function showConflictModal','// ── IMPORT FROM SEARCH STRING');
  assert.match(callback,/generation!==_sessionTransientGeneration/);
  assert.match(source,/const commitRemoval=async\(\)=>\{\s*if\(!await writeListItem\(myListType,cur,name,null\)\)\{row\?\.classList\.remove\('removing'\);if\(row\)row\.style\.transform='';return;\}/);
  assert.match(source,/setTimeout\(sessionTransientCallback\(commitRemoval\),220\)/);
  const order=require('./helpers/application-source.cjs').appFunction('openSpecialOrder');
  assert.match(order,/const sameOwner=identity=>owner===cur&&!!uid&&uid===identity&&generation===_sessionTransientGeneration/);
  assert.match(order,/const session=\(\)=>sameOwner\(auth\?\.currentUser\?\.uid\)/);
  assert.match(order,/dialog\.readOrder=identity=>sameOwner\(identity\)&&/);
  assert.match(order,/function move\([^\n]+\n\s*if\(!session\(\)\|\|/);
  assert.match(order,/if\(!dialog\.open\|\|!fresh\(\)\|\|authority\.mode!=='canonical'\|\|!accountSyncAuthorityCurrent\(authority\)\)throw Error\('stale-order'\)/);
  assert.match(order,/const fresh=\(\)=>session\(\)&&initial===specialOrderSnapshot\(\)/);
  assert.match(cleanup,/getElementById\('special-order'\)\?\.close\(\)/);
  assert.match(cleanup,/querySelectorAll\('\.conflict-notice'\).*el=>el\.remove\(\)/);
  assert.doesNotMatch(conflict,/setTimeout|sessionTransientCallback/);
});

test('session cleanup resets modal, selection, filter, queue, and pending comparison state',()=>{
  const block=between("function resetSessionTransientUi(reason='session_boundary'){",'function resetTransientUiBeforeSessionActivation');
  for(const required of [
    "document.querySelectorAll('.ov.open')",'bulkSelected.clear()',
    'addTray=[]','rpinTarget=null','_activeDiff=null','closeTradeMatchModal(false)',
    "'combined-filter'","'have-filter'",'_safeTransferSelected=null','voiceRecognition.abort()'
  ])assert.ok(block.includes(required),`Missing transient reset: ${required}`);
});

test('Firebase sign-out failure cannot restore cleared transient state',()=>{
  const block=between('function logout(){','// ── NAV');
  assert.match(block,/resetSessionTransientUi\('logout'\)/);
  assert.match(block,/firebaseSignOut\(auth\)\.catch\(\(\)=>\{\}\)/);
  assert.doesNotMatch(block,/catch\([^)]*\).*undoStack|catch\([^)]*\).*toast/s);
});

test('runtime cleanup removes User A undo, toast, modal, selection, and queued UI state',()=>{
  const h=transientHarness();
  const result=vm.runInContext("resetSessionTransientUi('logout')",h.context);
  assert.equal(result.ok,true);
  assert.equal(h.context.window.ApriPrep.resets,1);
  assert.equal(h.context.draftRecovery.calls,1);
  assert.equal(h.context.diagnosticsCleared,true);
  assert.equal(h.context.admissionCleared,true);
  assert.equal(h.context.adminCleared,true);
  assert.equal(h.context.googleReminderSnooze,null);
  assert.equal(h.context.googleLinkReport,null);
  assert.equal(h.elements['google-invite'].hidden,true);
  assert.deepEqual(h.elements['combined-identity-art'].items,[]);
  assert.equal(h.elements['combined-identity-art'].dataset.dex,undefined);
  assert.equal(h.elements['combined-identity-art'].style,undefined);
  assert.equal(h.elements['wants-remove'].label,undefined);
  assertProfileStateCleared(h);
  assert.equal(h.context.wantDecision.calls,1);
  assert.equal(h.context.importMatches.length,0);
  assert.equal(h.context.importSaving,false);
  assert.equal(h.context.importSession,5);
  assert.equal(h.context.reorderMode,false);
  assert.equal(h.context.importNavigation,8);
  assert.equal(h.context.importReturnScroll,null);
  assert.equal(h.context.productShareImageJob,null);
  assert.equal(h.context.revoked,'blob:synthetic');
  assert.equal(h.context.productShareOwnerUid,'');
  assert.equal(h.context.productShareBackgroundSelections.size,0);
  assert.equal(h.context.productShareSelection,null);
  assert.equal(h.context.boardCurationOwner,'');
  assert.equal(h.context.boardHiddenKeys.size,0);
  assert.deepEqual(h.elements['special-lf-list'].items,[]);
  assert.deepEqual(h.elements['board-selected-count'].items,[]);
  assert.equal(h.context.productShareSnapshot.length,0);
  assert.equal(h.elements['share-image-status'].textContent,'');
  assert.equal(h.context['aria-busy'],'false');
  assert.deepEqual(h.elements['share-background-choices'].items,[]);
  assert.equal(h.context.publicLinkAttempt,10);
  assert.equal(h.context.publicLinkFeedback,null);
  assert.deepEqual(h.cleared,[17,14,15,16,11,12,13]);
  assert.equal(h.elements['undo-msg'].textContent,'');
  assert.equal(h.elements['undo-toast'].hidden,true);
  assert.equal(h.elements.toast.textContent,'');
  assert.equal(h.elements.toast.hidden,true);
  assert.equal(h.elements['feedback-status'].textContent,'');
  assert.equal(h.elements['favorite-saved-prompt'].hidden,true);
  assert.equal(h.elements['wants-reveal'].hidden,true);
  assert.equal(h.elements.np1.value,'');
  assert.equal(h.elements.np2.value,'');
  assert.equal(h.elements['pin-err'].textContent,'');
  assert.equal(h.elements['shortcuts-modal'].classList.contains('open'),false);
  assert.equal(h.conflictToast.removed,true);
  assert.equal(h.selected.classList.contains('bulk-selected'),false);
  assert.equal(h.checked.checked,false);
  assert.equal(vm.runInContext('undoStack',h.context),null);
  assert.equal(vm.runInContext('addTray.length',h.context),0);
  assert.equal(vm.runInContext('bulkSelected.size',h.context),0);
  assert.equal(h.hydrationResets(),1);
  assert.equal(h.providerClientCloses(),1);
  assert.equal(vm.runInContext('providerAccountFoundationClient',h.context),null);
  assert.equal(vm.runInContext('providerIdentityResolutionPromise',h.context),null);
  assert.equal(vm.runInContext('providerIdentityResolutionBinding',h.context),'');
  assert.equal(vm.runInContext('activeCanonicalIdentity',h.context),null);
});

test('share browsing remains live for the same owner and releases listeners at logout',()=>{
  const {context,elements}=transientHarness();
  vm.runInContext(between('function resetShareBrowsing','let _publicShareRequestGeneration'),context);
  context.shareBrowsing={q:'pika',priority:'all'};
  const controller=new AbortController();
  const out=elements['share-list-out']=new EventTarget();
  out._browseController=controller;
  let clicks=0;
  out.addEventListener('click',()=>clicks++,{signal:controller.signal});

  vm.runInContext("resetTransientUiBeforeSessionActivation('uid-a','TrainerA')",context);
  out.dispatchEvent(new Event('click'));
  assert.equal(clicks,1);
  assert.equal(context.shareBrowsing.q,'pika');

  vm.runInContext("resetSessionTransientUi('logout'); resetShareBrowsing()",context);
  out.dispatchEvent(new Event('click'));
  assert.equal(clicks,1);
  assert.equal(controller.signal.aborted,true);
  assert.equal('_browseController' in out,false);
  assert.equal(context.shareBrowsing,null);
});

test('leaving an unmatched share releases only the old reset action',()=>{
  const {context,elements}=transientHarness();
  const out=elements['share-list-out']={
    querySelector(selector){return selector==='[data-aw-reset]'?this.button:null;}
  };
  const view=elements['share-view']={classList:classList(['active'])};
  Object.assign(context,{
    _activeShareView:{username:'TrainerB',type:'wishlist'},
    _publicShareRequestGeneration:0,_pendingShareRequest:null,
    managedListenerLifecycle:{clearSelectedTrainer(){}},
    clearSelectedTrainerData(){},getLocal:()=>({users:{}}),
    reconcileUpdateNotice(){},history:{replaceState(){}},location:{pathname:'/'},
    checkSession:()=>null,showLogin(){},goToTrainerParent:()=>true
  });
  vm.runInContext([
    between('function resetShareBrowsing','let _publicShareRequestGeneration'),
    between('function clearShareViewSubscriptions','let backgroundShareSubscriptionGeneration'),
    between('function exitShareView','const PUBLIC_SHARE_LIST_KEYS')
  ].join('\n'),context);

  let resets=0;
  const button=out.button={onclick:()=>resets++};
  out._browseController=new AbortController();
  context.exitShareView();
  button.onclick();
  assert.equal(resets,1);
  assert.equal(view.classList.contains('active'),true);

  context.goToTrainerParent=()=>false;
  context.exitShareView();
  assert.equal(view.classList.contains('active'),false);
  assert.equal(out.button,button);
  assert.equal(button.onclick,null);

  const replacement=out.button={onclick:()=>resets++};
  context._activeShareView={username:'TrainerC',type:'wishlist'};
  context.clearShareViewSubscriptions();
  replacement.onclick();
  assert.equal(resets,2);

  context._activeShareView=null;
  out._browseController=new AbortController();
  out._browseController.signal.addEventListener('abort',()=>{
    out.button={onclick:()=>resets++};
    context._activeShareView={username:'TrainerD',type:'wishlist'};
  });
  context.clearShareViewSubscriptions();
  out.button.onclick();
  assert.equal(resets,3);
});

test('runtime generation guard suppresses callbacks captured before cleanup',()=>{
  const h=transientHarness();
  vm.runInContext('var callbackRan=false; var pending=sessionTransientCallback(()=>{callbackRan=true;});',h.context);
  vm.runInContext("resetSessionTransientUi('logout'); pending();",h.context);
  assert.equal(vm.runInContext('callbackRan',h.context),false);
});

test('listener and timer lifecycle stays centralized across rerenders and account boundaries',()=>{
  const cleanup=between("function resetSessionTransientUi(reason='session_boundary'){",'function resetTransientUiBeforeSessionActivation');
  for(const timer of ['trainerSuggestionTimer','favoriteSavedPromptTimer','_modalFocusTimer'])assert.match(cleanup,new RegExp(`clearTimeout\\(${timer}\\)`));
  const favoritesRender=between('async function renderTrainerQuickLists','function toggleTrainerFavorite');
  assert.doesNotMatch(favoritesRender,/addEventListener\(/);
  assert.equal((source.match(/getElementById\('favorite-trainers-list'\)\?\.addEventListener\('click'/g)||[]).length,1);
  assert.equal((source.match(/window\.addEventListener\('popstate',syncSettingsRoute\)/g)||[]).length,1);
  const approve=between('function admissionReviewCard','function renderPendingRequests');
  assert.doesNotMatch(approve,/setTimeout.*renderPendingRequests/);
  assert.match(approve,/const valid=\(\)=>current\(\)&&session\.current\(\)/);
  assert.match(approve,/await decideMemberRequest\(uid,row,status,session\);\s*if\(!valid\(\)\)return;/);
  assert.match(approve,/catch\{\s*if\(valid\(\)\)/);
  assert.match(cleanup,/clearAdmissionReview\(\);/);
  const sheet=between('function pinSheet(','function pinAction(');
  assert.match(sheet,/events\.abort\(\)/);
  assert.match(sheet,/window\.addEventListener\(name,close,opts\)/);
  assert.match(cleanup,/clearMemberInputs\(\);memberLoginTask=null/);
});

function assertProfileStateCleared({elements,context}){
  assert.equal(elements['prof-av-dialog'].hidden,true);
  assert.equal(elements['prof-av-search'].value,'');
  assert.equal(elements['prof-av-open'].expanded,'false');
  assert.deepEqual(elements['prof-av-results'].items,[]);
  assert.equal(context.avatarPickerFocusIndex,-1);
  assert.equal(context._wallpaperPreview,null);
  assert.equal(context._loadedWallpaper,null);
  assert.equal(context.appliedWallpaper,'mono');
}

test('runtime activation guard preserves same-user state and clears different-user state',()=>{
  const same=transientHarness();
  assert.equal(vm.runInContext("resetTransientUiBeforeSessionActivation('uid-a','TrainerA')",same.context),false);
  assert.equal(same.elements['undo-msg'].textContent,'Removed Pidgey');
  assert.equal(same.elements.np1.value,'synthetic');
  assert.equal(same.elements['prof-av-search'].value,'private avatar query');
  assert.equal(same.context._wallpaperPreview,'preview-a');
  assert.equal(same.context._loadedWallpaper,'wallpaper-a');

  const switched=transientHarness();
  assert.equal(vm.runInContext("resetTransientUiBeforeSessionActivation('uid-b','TrainerB')",switched.context),true);
  assertProfileStateCleared(switched);
  assert.equal(switched.elements['undo-msg'].textContent,'');
  assert.equal(switched.elements.np1.value,'');assert.equal(switched.elements.np2.value,'');
  assert.equal(switched.elements.toast.textContent,'');
  assert.equal(switched.favoriteBrowseResets(),1);
  assert.equal(vm.runInContext('trainerHistoryStore',switched.context),null);
});
