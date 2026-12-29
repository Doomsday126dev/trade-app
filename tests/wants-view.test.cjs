const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const read=name=>fs.readFileSync(path.join(__dirname,'..','js',name+'.js'),'utf8');
function harness(mine=[],theirs=[]){
  const published={users:{Other:{publicDeclarations:theirs}}};
  const context=vm.createContext({
    window:{},cur:'Viewer',ready:true,selectedTrainerRuntime:{username:'Other',publicData:published},
    ownTradeListsAvailable:()=>context.ready,
    pokemonCatalogDomain:{catalogKey:value=>value.toLowerCase()},
    productDeclarations:(who,source)=>{
      if(who==='Viewer')return{entries:mine};
      assert.equal(who,'Other');assert.equal(source,published);
      return{entries:source.users.Other.publicDeclarations};
    }
  });
  for(const file of ['priorityValues','tradeListComparison','publicSharePublication']){
    vm.runInContext(read('domain/'+file),context);
  }
  const domains=context.window.PogoDomain;
  Object.assign(context,{tradeListComparisonDomain:domains.tradeListComparison,
    publicSharePublicationDomain:domains.publicSharePublication,
    entryGender:domains.priorityValues.entryGender,normalizeTradeQualifier:domains.priorityValues.normalizeTradeQualifier});
  const app=read('app/application');
  vm.runInContext(app.slice(app.indexOf('function trainerTradeListsAvailable('),app.indexOf('function tradeIntentQualifierTokens(')),context);
  return context;
}
const want=(extra={})=>({name:'Pikachu (Explorer)',type:'wishlist',intent:'lf',p:'H',...extra});
test('notes and priority belong to the correct side without changing identity',()=>{
  const h=harness([want({note:'Viewer only'}),want({p:'M',note:'Second note'})],
    [want({p:'L',note:'Published\u2028preference'}),want({intent:'ft',note:'Do not show'})]);
  const summary=h.computeTradeMatchSummary('Other');
  assert.equal(summary.both.length,1);
  const {myLabels,theirLabels}=summary.both[0];
  assert.equal(myLabels.length,2);assert.equal(myLabels[1].p,'M');
  assert.equal(theirLabels.length,1);assert.equal(theirLabels[0].p,'L');
  assert.equal(theirLabels[0].note,'Published\npreference');
  assert.equal(JSON.stringify(summary).includes('Do not show'),false);
  assert.deepEqual(Object.keys(summary).sort(),['availability','both','onlyMine','onlyTheirs']);
});
test('profile counts use current lists while Compare keeps both trainers’ notes',()=>{
  const published=[want({p:'L',note:'Published'}),want({name:'Eevee'})];
  const h=harness([want({note:'Viewer'}),want({name:'Mew'})],published);
  const counts=()=>{
    const {both,onlyMine,onlyTheirs}=h.computeTradeMatchSummary('Other',{countsOnly:true});
    assert.equal(both[0].myLabels,undefined);
    return [both.length,onlyMine.length,onlyTheirs.length];
  };
  assert.deepEqual(counts(),[1,1,1]);
  published[1]=want({name:'Mew'});
  assert.deepEqual(counts(),[2,0,0]);
  const match=h.computeTradeMatchSummary('Other').both[0];
  assert.equal(match.myLabels[0].note,'Viewer');
  assert.equal(match.theirLabels[0].note,'Published');
});
test('profile counts preserve legacy note conversion on either side',()=>{
  const malformed=want({note:{toString(){throw new Error('invalid note');}}});
  for(const h of [harness([malformed],[]),harness([],[malformed])]){
    assert.throws(()=>h.computeTradeMatchSummary('Other',{countsOnly:true}),/invalid note/);
  }
});
test('different exact qualifiers stay in separate groups; only same-form conflicts get the cue',()=>{
  for(const [a,b,sameForm] of [
    [{xxl:true},{xxs:true},true],[{shiny:true},{},true],[{lucky:true},{},true],
    [{gender:'f'},{gender:'m'},true],[{mod:'Blue'},{mod:'Yellow'},true],
    [{backgroundId:'osaka'},{backgroundId:'london'},true],
    [{type:'gmax'},{type:'dynamax'},false],[{name:'Pikachu (Fossil)'},{},false]
  ]){
    const summary=harness([want(a)],[want(b)]).computeTradeMatchSummary('Other');
    assert.equal(summary.both.length,0);
    assert.equal(summary.onlyMine[0].different,sameForm);
    assert.equal(summary.onlyTheirs[0].different,sameForm);
    assert.equal(summary.onlyTheirs[0].myLabels.length,0);
  }
  const same=harness([want({mod:'female'})],[want({gender:'f'})]).computeTradeMatchSummary('Other');
  assert.equal(same.both.length,1);
});
test('comparison reads changing modifiers independently and uses fresh published rows',()=>{
  // Both gender and freeform text read the same modifier on each row.
  const values=['female','female','male','male'];
  const mod={toString:()=>values.shift()};
  const published=[want({gender:'f'})];
  const h=harness([want({mod}),want({mod})],published);
  const initial=h.computeTradeMatchSummary('Other');
  assert.equal(initial.both[0].gender,'f');
  assert.equal(initial.onlyMine[0].gender,'m');
  values.push('male','male','male','male');
  assert.equal(h.computeTradeMatchSummary('Other').both.length,0);
  published[0]=want({gender:'m'});
  values.push('male','male','male','male');
  const result=h.computeTradeMatchSummary('Other');
  assert.equal(result.both.length,1);
  assert.equal(result.both[0].gender,'m');
});
test('hydration or projection missing is not a zero or an invitation to read another source',()=>{
  const h=harness();
  assert.equal(h.computeTradeMatchSummary('Other').availability.wants,true);
  h.productDeclarations=()=>assert.fail('must not read either list when unavailable');
  assert.equal(h.computeTradeMatchSummary('Unknown').availability.wants,false);
  h.ready=false;
  assert.equal(h.computeTradeMatchSummary('Other').availability.wants,false);
  h.ready=true;h.selectedTrainerRuntime.publicData=null;
  assert.equal(h.computeTradeMatchSummary('Other').availability.wants,false);
});
test('public-to-app handoff is one-shot, expiring and limited to navigation state',()=>{
  const history={replaceState(state,_,url){this.state=state;this.url=url;}};
  const context=vm.createContext({window:{scrollY:421},location:{pathname:'/trade-app/',reload(){}},history});
  context.window.PogoDomain={searchStrings:{}};
  vm.runInContext(read('ui/stringHtml'),context);
  const ui=context.window.PogoUi.wantsView;
  ui.continueInApp('Other','wishlist',{priority:'H',q:'Pika',private:'Excluded'});
  assert.equal(history.url,'/trade-app/');
  const saved=history.state.apriCompare;
  assert.deepEqual(Object.keys(saved).sort(),['created','priority','q','scroll','type','username']);
  assert.equal(ui.takeContinuation().scroll,421);assert.equal(ui.takeContinuation(),null);
  for(const priority of ['EVERYDAY','SHINY','SPARKLE','BACKGROUND','unknown']){
    ui.continueInApp('Other','wishlist',{priority,q:'Pika'});
    assert.equal(ui.takeContinuation().priority,priority==='unknown'?'all':priority);
  }
  for(const invalid of [{created:0},{type:'other'},{username:'not/a/name'}]){
    history.state={apriCompare:{...saved,...invalid}};
    assert.equal(ui.takeContinuation(),null);assert.equal(ui.takeContinuation(),null);
  }
});

test('browse search follows edits, translations and replacement lists',()=>{
  const input={},filter={replaceChildren(){}},empty={};
  const root={
    querySelector:selector=>selector==='input'?input:filter,
    append(){},addEventListener(){},getBoundingClientRect:()=>({top:10})
  };
  const elements={
    'main-content':{classList:{toggle(){}}},'share-view':{classList:{contains:()=>false}},
    'aw-browse':root,'share-list-tabs':{classList:{toggle(){}},querySelector:()=>null},
    'share-list-out':{querySelectorAll:()=>[],querySelector:()=>empty,addEventListener(){}}
  };
  let shiny='Shiny',selected;
  const window={
    addEventListener(){},
    PogoDomain:{searchStrings:{},priorityValues:{tradeFilter:()=>true}},
    PogoUtils:{textSafety:{escHtml:String,escAttr:String}},
    PogoI18n:{
      core:{t:key=>key==='share.flagShiny'?shiny:key},
      pokemonNames:{regionalSearchName:row=>row.name==='A-Raichu'?'Alolan Raichu':''}
    }
  };
  const context=vm.createContext({
    window,AbortController,Option:class{},MutationObserver:class{observe(){}},
    document:{getElementById:id=>elements[id],createElement:()=>({})}
  });
  vm.runInContext(read('ui/stringHtml'),context);
  const row={name:'A-Raichu',no:26,note:'Café',shiny:true};
  const attach=rows=>window.PogoUi.wantsView.attachBrowse({
    state:{q:'',priority:'all'},rows,render:results=>{selected=results;}
  });
  const search=(value,expected)=>{
    selected=[];
    input.oninput({target:{value}});
    assert.equal(selected.length,expected,value);
  };
  attach([row]);
  search('cafe 26 alolan',1);
  search('2',0);
  row.note='Park';
  search('cafe',0);
  search('park',1);
  shiny='Chromatique';
  search('shiny',0);
  search('chromatique',1);
  let note='Green';
  row.note={toString:()=>note};
  search('green',1);
  note='Blue';
  search('blue',1);
  attach([{name:'Pikachu',no:25}]);
  search('alolan',0);
  search('25 pika',1);
});
