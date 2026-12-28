const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.join(__dirname,'..');
const {appFunction}=require('./helpers/application-source.cjs');
const NEW_YORK='location-gofestnewyorkcity';
const OSAKA='location-gofestosaka';

function loadDomain(){
  const window={PogoDomain:{}};
  const context=vm.createContext({window,Intl});
  for(const file of ['js/domain/priorityValues.js','js/domain/pokemonKeys.js']){
    vm.runInContext(readFileSync(path.join(root,file),'utf8'),context);
  }
  return window.PogoDomain;
}
const domain=loadDomain();

function compatible(wantName,want,haveName,have){
  return wantName===haveName&&domain.priorityValues.matchesTradeIntent(want,have);
}

test('art choices follow catalog replacements and mutable record IDs',()=>{
  const source=readFileSync(path.join(root,'js/app/application.js'),'utf8');
  const context=vm.createContext({
    BackgroundEditorAdapter:require('../js/domain/backgroundPersistence.js'),
    backgroundCatalogueReady:()=>true
  });
  vm.runInContext(source.slice(source.indexOf('function createShareBackgroundIndex('),
    source.indexOf('function selectProductShareBackground(')),context);
  const base='pokemon:916:standard:legacy:Oinkologne';
  const intrinsic='pokemon:916:standard:background:female';
  const record={catalogId:intrinsic,category:'wishlist',shiny:false,url:'assets/backgrounds/a.png'};
  const entry={catalogId:base,category:'wishlist',isBackgroundV2:true,gender:'f'};
  const choices=()=>context.productShareBackgroundChoices(entry);
  const first=Object.freeze({...record,id:'first'});
  const second=Object.freeze({...record,catalogId:base,id:'second'});
  context.backgroundExportCatalog={records:Object.freeze([first,second])};
  for(let i=0;i<5;i++)assert.deepEqual(Array.from(choices()),[first,second]);
  entry.gender='m';
  assert.deepEqual(Array.from(choices()),[second]);
  context.backgroundExportCatalog.records=Object.freeze([first]);
  assert.equal(choices().length,0);
  const mutable={...second};
  context.backgroundExportCatalog.records=Object.freeze([mutable]);
  for(let i=0;i<5;i++)assert.equal(choices()[0],mutable);
  mutable.catalogId=intrinsic;
  assert.equal(choices().length,0);
});

test('public V3 checks only the requested art ID and keeps owner eligibility and the full picker intact',async()=>{
  const source=readFileSync(path.join(root,'js/app/application.js'),'utf8');
  const base='pokemon:916:standard:legacy:Oinkologne';
  const intrinsic='pokemon:916:standard:background:female';
  const art=(catalogId,id)=>Object.freeze({catalogId,id,category:'wishlist',shiny:false,url:'assets/backgrounds/a.png'});
  const records=Object.freeze([art(base,'plain'),art(intrinsic,'festival'),art(base,'other')]);
  const row={catalogId:base,backgroundId:'festival',gender:'f',priority:'H',note:'',variant:'',
    shiny:false,lucky:false,xxl:false,xxs:false,quantity:1};
  const snapshot={version:3,backgroundRef:'bgs_'+'a'.repeat(32),backgroundRevision:'r1'};
  const checked=[];
  let payload={entriesJson:JSON.stringify([row])};
  const context=vm.createContext({
    structuredClone,backgroundCatalogueReady:()=>true,backgroundExportCatalog:{records},
    accountSyncCatalogEntryForId:id=>id===base?{catalogId:base}:null,maxTypeForEntry:()=>'wishlist',
    db:{},ref:(_,path)=>path,get:async path=>{
      assert.equal(path,'backgroundStores/'+snapshot.backgroundRef+'/snapshots/r1');
      return{val:()=>payload};
    }
  });
  vm.runInContext(readFileSync(path.join(root,'js/domain/backgroundPersistence.js'),'utf8'),context);
  const binding=context.BackgroundEditorAdapter.intrinsicBinding;
  context.BackgroundEditorAdapter.intrinsicBinding=id=>{checked.push(id);return binding(id);};
  vm.runInContext(source.slice(source.indexOf('function createShareBackgroundIndex('),
    source.indexOf('function selectProductShareBackground(')),context);
  vm.runInContext(appFunction('backgroundEligible')+'\n'+appFunction('resolveBackgroundPublicRows'),context);
  const entry={...row,isBackgroundV2:true,category:'wishlist'};
  for(let i=0;i<4;i++)assert.deepEqual(Array.from(context.productShareBackgroundChoices(entry)),records);
  checked.length=0;
  assert.deepEqual(await context.resolveBackgroundPublicRows(snapshot),[row]);
  assert.deepEqual(checked,[intrinsic]);
  checked.length=0;
  assert.equal(context.backgroundEligible(row),true);
  assert.deepEqual(checked,[base,intrinsic,base]);
  assert.deepEqual(Array.from(context.productShareBackgroundChoices(entry)),records);
  for(const invalid of [{...row,backgroundId:'unknown'},{...row,gender:'m'},{...row,shiny:true}]){
    payload={entriesJson:JSON.stringify([invalid])};
    await assert.rejects(context.resolveBackgroundPublicRows(snapshot),/invalid-record/);
  }
  payload={entriesJson:JSON.stringify([row,row])};
  await assert.rejects(context.resolveBackgroundPublicRows(snapshot),/duplicate/);
  context.get=async()=>{throw Error('offline');};
  await assert.rejects(context.resolveBackgroundPublicRows(snapshot),/offline/);
});

test('legacy priority values remain byte-compatible and background values round-trip',()=>{
  const values=['H','M(F)','L[lucky][shiny][xxl][xxs](winter costume)','[shiny]'];
  for(const value of values){
    const parsed=domain.priorityValues.parsePri(value);
    assert.equal(parsed.backgroundId,'');
    assert.equal(domain.priorityValues.priValue(parsed.p,parsed.mod,parsed.lucky,parsed.xxl,parsed.xxs,parsed.shiny),value);
  }
  const encoded=domain.priorityValues.priValue('H','F',false,false,false,true,NEW_YORK);
  assert.equal(encoded,`H[shiny][bg:${NEW_YORK}](F)`);
  assert.deepEqual(JSON.parse(JSON.stringify(domain.priorityValues.parsePri(encoded))),{
    p:'H',mod:'F',lucky:false,xxl:false,xxs:false,shiny:true,backgroundId:NEW_YORK
  });
});

test('unknown future IDs remain stable while malformed and ambiguous IDs fail safely',()=>{
  assert.equal(domain.priorityValues.parsePri('H[bg:future-event-2030]').backgroundId,'future-event-2030');
  assert.equal(domain.priorityValues.parsePri('H[bg:NOT VALID]').backgroundId,'');
  assert.equal(domain.priorityValues.parsePri(`H[bg:${NEW_YORK}][bg:${OSAKA}]`).backgroundId,'');
});

test('generic wants accept background inventory while specific wants require exact identity',()=>{
  const matches=domain.priorityValues.matchesTradeIntent;
  assert.equal(matches({p:'H'},{backgroundId:NEW_YORK}),true);
  assert.equal(matches({p:'H',backgroundId:NEW_YORK},{backgroundId:NEW_YORK}),true);
  assert.equal(matches({p:'H',backgroundId:NEW_YORK},{backgroundId:OSAKA}),false);
  assert.equal(matches({p:'H',backgroundId:NEW_YORK},{}),false);
});

test('background composes with shiny, gender, and exact form identity',()=>{
  const want={p:'H',mod:'F',shiny:true,backgroundId:NEW_YORK};
  assert.equal(compatible('Pikachu',want,'Pikachu',{gender:'f',shiny:true,backgroundId:NEW_YORK}),true);
  assert.equal(compatible('Pikachu',want,'Pikachu',{gender:'f',shiny:false,backgroundId:NEW_YORK}),false);
  assert.equal(compatible('Pikachu',want,'Pikachu',{gender:'m',shiny:true,backgroundId:NEW_YORK}),false);
  assert.equal(compatible('Pikachu',want,'Pikachu (Libre)',{gender:'f',shiny:true,backgroundId:NEW_YORK}),false);
  assert.equal(compatible('Pikachu (Libre)',{backgroundId:NEW_YORK},'Pikachu (Libre)',{backgroundId:NEW_YORK}),true);
});

test('legacy Have numbers stay numeric and structured qualifiers preserve canonical IDs',()=>{
  assert.equal(domain.pokemonKeys.haveEntryValue(3,0),3);
  const value=domain.pokemonKeys.haveEntryValue(2,0,{backgroundId:NEW_YORK,shiny:true});
  assert.deepEqual(JSON.parse(JSON.stringify(value)),{qty:2,backgroundId:NEW_YORK,shiny:true});
  assert.deepEqual(JSON.parse(JSON.stringify(domain.pokemonKeys.haveEntryInfo(value))),{
    qty:2,mirrorOnly:false,dontNeedBack:false,giveaway:false,note:'',mode:'any',backgroundId:NEW_YORK,shiny:true,lucky:false,xxl:false,xxs:false
  });
});



test('Pokémon GO search strings remain valid by deliberately ignoring background IDs',()=>{
  const strings=appFunction('buildStrings');
  assert.doesNotMatch(strings,/\[bg:|backgroundDisplayName|backgroundShortLabel/);
  assert.match(strings,/dexStringFromNumbers/);
  assert.match(strings,/entrySearchFilters/);
});
