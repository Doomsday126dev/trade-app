const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const html=require('../scripts/lib/frontend-source.cjs').readFrontendSource(root);
// .91 removed category tabs. The active .131 product renders one wants model;
// category identity remains in its adapter and exports rather than a hidden tab UI.
function block(start,end){const a=html.indexOf(start),b=html.indexOf(end,a);assert.ok(a>=0&&b>a,`missing ${start} / ${end}`);return html.slice(a,b);}
const myList=block('<!-- MY LIST -->','<!-- SCHEDULE -->');
const combined=block('function renderCombinedList(','function toggleWantsSection(');
const render=block('function renderMyList(','function confirmRemove(');

test('one visible wants list replaces category tabs without removing stored category identity',()=>{
 assert.match(myList,/id="combined-list"/);assert.doesNotMatch(myList,/data-mylist-type=|data-mylist-count=/);
 const adapter=block('function productDeclarations(','function setMyListIntent(');
 assert.match(adapter,/for\(const type of OWNED_MY_LIST_TYPES\)/);assert.match(adapter,/category:type/);assert.match(adapter,/intent:'lf'/);
});
test('wants section state is semantic and not conveyed by color alone',()=>{
 assert.match(combined,/toggle\.setAttribute\('aria-expanded',String\(!collapsed\)\)/);assert.match(combined,/body\.hidden=collapsed/);
 assert.match(combined,/title\.textContent=label/);assert.match(combined,/priorityPokemonCount/);
});
test('category compatibility selection remains in memory and cannot create remote writes',()=>{
 const source=block('function setMyList(t)','function productDeclarations(');
 const calls=[],context={myListType:'wishlist',ensureListSubscribed:type=>calls.push(type),buildAcItems:()=>{},renderMyList:()=>{}};
 vm.runInNewContext(source,context);context.setMyList('gmax');assert.equal(context.myListType,'gmax');assert.deepEqual(calls,['gmax']);
 assert.doesNotMatch(source,/localStorage|sessionStorage|queueSync|writeList/);
});
function renderFixture(){
 const model={entries:[{name:'Synthetic'}]},calls=[],input={value:''};
 const context={
   reminders:0,renderGoogleInvite(){context.reminders++;},
   backgroundOwnerRuntime:null,BACKGROUND_ROLLOUT:{enabled:false},renderBackgroundRecovery(){},
   initialListLoad:null,combinedOwner:'Trainer',cur:'Trainer',auth:null,myListFilterTimer:0,myListFilterGeneration:0,
   clearTimeout:()=>{},productDeclarations:()=>model,renderCombinedList:(value,loading)=>calls.push({value,loading}),
   renderIntentEntries:(_query,value)=>calls.push({value}),renderTradeComparisonReturn(){},renderOwnerShareRepublishNotice(){},
   document:{getElementById:id=>id==='combined-filter'?input:id==='tab-mylist'?{classList:{toggle(){}}}:null}
 };
 vm.runInNewContext(render,context);
 return{context,model,input,calls};
}
test('one fresh declaration snapshot drives visible wants and review state',()=>{
 const {context,model,input,calls}=renderFixture();
 context.renderMyList('synthetic');
 assert.equal(input.value,'synthetic');
 assert.equal(calls.length,2);
 assert.equal(calls[0].value,model);
 assert.equal(calls[1].value,model);
 assert.equal(calls[0].loading,false);
});
test('filtering wants updates the list without replacing the Google reminder',()=>{
 const {context,calls,input}=renderFixture();
 context.renderMyList();
 assert.equal(context.reminders,1);
 context.renderMyList('syn',{reason:'filter'});
 assert.equal(input.value,'syn');
 assert.equal(calls.length,4);
 assert.equal(context.reminders,1);
 context.renderMyList();
 assert.equal(context.reminders,2);
});
test('an interim empty legacy read preserves the visible list only until that owner finishes loading',()=>{
 const {context,model,calls}=renderFixture();
 const start=context.initialListLoad={current:()=>true};
 context.renderMyList();
 assert.equal(calls[0].value,model);
 const empty={entries:[]};
 context.productDeclarations=()=>empty;
 context.renderMyList();
 assert.equal(calls.length,2);
 assert.equal(start.redraw,true);
 context.initialListLoad=null;
 context.renderMyList();
 assert.deepEqual(calls.slice(2),[{value:empty,loading:false},{value:empty}]);
});
test('a new owner never sees the previous list and a cold load does not report zero wants',()=>{
 const {context,calls}=renderFixture();
 context.initialListLoad={current:()=>true};
 context.renderMyList();
 const empty={entries:[]};
 context.productDeclarations=()=>empty;
 context.cur='New';
 context.initialListLoad.current=()=>false;
 context.renderMyList();
 assert.deepEqual(calls[2],{value:empty,loading:false});
 context.initialListLoad={current:()=>true};
 context.renderMyList();
 assert.deepEqual(calls[4],{value:empty,loading:true});
 assert.equal(context.initialListLoad.redraw,true);
 assert.match(combined,/count=pending\?'…':i18nCore\.formatNumber\(counts\[key\]\)/);
});
test('an empty unified list renders an explicit empty state rather than stale category controls',()=>{
 const empty=block('if(!active.length){\n    const message=pending?', '// Filtering can move');
 assert.match(empty,/const message=pending\?i18nCore\.t\('apri\.loadingRevision'\):emptyWantsLabel\(wantsPriorityFilter\)/);
 assert.match(empty,/host\.innerHTML=.*role="status".*escHtml\(message\)/);
 const fn=block('const wantScopeLabels=','function addWantsFilters(')+block('function emptyWantsLabel(','function renderCombinedList(');
 const label=vm.runInNewContext(fn+';emptyWantsLabel',{i18nCore:{t:(key,args)=>args?key+' '+Object.values(args).join(' '):key}});
 assert.equal(label('ALL'),'apri.firstWant');
 for(const [scope,key]of Object.entries({H:'high',M:'medium',L:'low'}))assert.equal(label(scope),'workflow.priorityEmpty priority.'+key);
 assert.equal(label('SHINY'),'apri.emptyScope order.special');
 assert.equal(label('BACKGROUND'),'apri.emptyScope share.backgrounds');
 assert.doesNotMatch(myList,/mylist-category-heading|mylist-category-name/);
});
test('the shared declaration adapter counts only wants in the requested category, ignoring raw aliases',()=>{
 const source=block('function productDeclarations(','function setMyListIntent(');
 const window={};
 vm.runInNewContext(require('node:fs').readFileSync(path.join(root,'js/domain/priorityValues.js'),'utf8'),{window});
 const context={priorityValueDomain:window.PogoDomain.priorityValues,
   accountSyncCatalogEntryForName:(type,name)=>({name,no:25}),pokemonDisplayName:entry=>entry.name};
 vm.runInNewContext(source,context);
 const publicDeclarations=[
   {intent:'lf',category:'gmax',name:'Pikachu',p:'H'},
   {intent:'ft',category:'gmax',name:'Pikachu',p:'L'},
   {intent:'lf',category:'wishlist',name:'Pikachu',p:'M'}
 ];
 const data={users:{Blu:{publicDeclarations}},gmax:{Blu:{'GMax Pikachu':'L'}}};
 const before=JSON.stringify(data),entries=context.productDeclarations('Blu',data).entries;
 assert.equal(entries.filter(e=>e.category==='gmax').length,1);
 assert.deepEqual(Array.from(entries,e=>[e.name,e.intent,e.category,e.p]),[
   ['Pikachu','lf','gmax','H'],['Pikachu','lf','wishlist','M']
 ]);
 assert.equal(JSON.stringify(data),before);
});
test('CSV exports the unified wants snapshot without changing selection or writing Firebase',()=>{
 const csv=block('function exportMyListCSV(','let publicLinkAttempt=');assert.match(csv,/productTextRows\(\)/);assert.match(csv,/wants\.csv/);
 assert.doesNotMatch(csv,/myListType\s*=|setMyList\(|allData\s*=|queueSync\(|writeList|writeListItem|set\s*\(\s*ref|update\s*\(\s*ref/);
 const entries=[{name:'=SUM(A1)',note:'say "hi"'},{name:'@cmd',note:'safe'}],before=JSON.stringify(entries),captured={};
 const anchor={click(){captured.clicked=true;},remove(){captured.removed=true;}};
 const context={productTextRows:()=>entries,cur:'AuditOwner',safeFilePart:value=>value,i18nCore:{t:key=>key},toast:()=>{},setTimeout:fn=>fn(),
  Blob:class{constructor(parts){this.text=parts.join('');}},URL:{createObjectURL(blob){captured.csv=blob.text;return'blob:fixture';},revokeObjectURL(url){captured.revoked=url;}},document:{createElement:()=>anchor,body:{append:()=>{}}}};
 vm.runInNewContext(csv,context);context.exportMyListCSV();
 assert.equal(captured.csv,'"name","note"\n"\'=SUM(A1)","say ""hi"""\n"\'@cmd","safe"');
 assert.equal(context.productCsvText([{note:'  + one more',name:'Pikachu'}]),'"note","name"\n"\'  + one more","Pikachu"');
 assert.equal(anchor.download,'pogo-AuditOwner-wants.csv');assert.equal(captured.clicked,true);assert.equal(captured.removed,true);assert.equal(captured.revoked,'blob:fixture');assert.equal(JSON.stringify(entries),before);

});
test('priority headings retain text, counts and restrained semantic accents',()=>{
 assert.match(combined,/mylist-priority-heading/);assert.match(combined,/wants-section-title/);assert.match(combined,/priority-count/);
 for(const priority of ['H','M','L'])assert.match(html,new RegExp(`\\.mylist-priority-section\\.${priority}\\{[^}]*--section-ink:var\\(--${priority}\\)`));
 assert.match(html,/\.mylist-priority-heading \.wants-section-title\{[^}]*border-inline-start:3px solid var\(--section-ink/);
 assert.match(html,/\.mylist-priority-heading \.priority-count\{[^}]*color:var\(--muted\)/);
 assert.doesNotMatch(html,/\.compact-wants[^{\n]*\.(?:mylist-priority-(?:heading|toggle)|wants-section-title|priority-count)\b/);
});
test('active wants collapse is local presentation state with a reversible action',()=>{
 const source=block('function toggleWantsSection(','function showMoreWantsSection('),context={wantsCollapsedSections:new Set(),renderMyList:()=>{context.renders++;},renders:0};
 vm.runInNewContext(source,context);context.toggleWantsSection('H');assert.ok(context.wantsCollapsedSections.has('H'));context.toggleWantsSection('H');assert.equal(context.wantsCollapsedSections.size,0);assert.equal(context.renders,2);
 assert.doesNotMatch(source,/localStorage|sessionStorage|queueSync|writeList/);
});
test('section counts remain full-scope while visible rows obey the in-list filter',()=>{
 assert.match(combined,/filtered=query\?section\.entries\.filter\(matchesQuery\):section\.entries/);assert.match(combined,/priorityPokemonCount.*section\.entries\.length/);
 assert.ok(combined.includes('const entries=copySections.get(section.key)||[];'));
 assert.ok(combined.includes('const reuse=entries.length<=combinedLimit&&entries.every(e=>byEntry.get(e)?.length===1&&signatures.has(e));'));
 assert.ok(combined.includes('updateWantsSearch(search,entries,label,{},reuse?entries.map(signatureFor):null);'));
 assert.match(combined,/scopeNote\.textContent=query\?i18nCore\.t\('workflow\.fullSection'/);
});
test('account boundaries clear wants render, collapse and selection state',()=>{
 const reset=block('function resetMyListCategoryForAccountBoundary(','function setMyList(');
 assert.match(reset,/myListIntent='lf'/);assert.match(reset,/myListType='wishlist'/);assert.match(reset,/combinedRowCache\.clear\(\)/);assert.match(reset,/wantsCollapsedSections\.clear\(\)/);
 const logout=block('function logout(','// ── NAV');assert.match(logout,/resetMyListCategoryForAccountBoundary\(\)/);
 const transient=block('function resetSessionTransientUi(','_sessionTransientGeneration++;');
 assert.match(transient,/combinedSelection\.clear\(\);combinedOwner='';combinedEditor=null;wantsSelectionMode=false/);
});
test('empty selection releases search output and subset sharing until reselection',()=>{
 const nodes=new Map(),document={getElementById(id){
   if(!nodes.has(id))nodes.set(id,{
     classList:{toggle(){}},querySelector(){return null;},querySelectorAll(){return [];},
     get childElementCount(){return this.innerHTML?1:0;},replaceChildren(){this.innerHTML='';}
   });
   return nodes.get(id);
 }};
 const context={document,combinedSelection:new Set(),wantsSelectionMode:true,wantsPriorityFilter:'ALL',
   watchSelectionTools(){},normalizeAcText:()=>'',priorityValueDomain:{tradeFilter:()=>true},
   i18nCore:{getLocale:()=>'en',t:key=>key},pokemonGoSearchLocale:()=>'en',
   contextualIntentSearchHtml:entries=>entries.map(entry=>entry.name).join(',')
 };
 vm.runInNewContext([
   block('function productSelectionKey(','function productScopeEntries('),
   block('function updateWantsSearch(','let wantsRemovalBusy'),
   block('function refreshCombinedSearch(','function closeWantsListTools(')
 ].join('\n'),context);
 const entry={name:'Pikachu'},model={entries:[entry]},host=document.getElementById('combined-search');
 const share=document.getElementById('wants-selection-share');
 const select=()=>{
   context.combinedSelection.add(context.productSelectionKey(entry));
   context.refreshCombinedSearch(model);
   assert.equal(host.hidden,false);
   assert.equal(share.hidden,false);
   assert.equal(host.innerHTML,entry.name);
   assert.ok(host._wantsSearchSignature.includes(entry.name));
 };
 select();
 context.combinedSelection.clear();
 context.refreshCombinedSearch(model);
 assert.equal(host.hidden,true);
 assert.equal(share.hidden,true);
 assert.equal(host.childElementCount,0);
 assert.equal(host._wantsSearchSignature,null);
 select();
});
