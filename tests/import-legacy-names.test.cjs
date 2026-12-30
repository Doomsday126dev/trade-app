const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');

function importNamesFixture(data,local={}){
 const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
 const app=read('js/app/application.js');
 const section=(start,end)=>app.slice(app.indexOf(start),app.indexOf(end,app.indexOf(start)));
 const context=vm.createContext({
  window:{},cur:'Trainer',allData:data,getLocal:()=>local,
  OWNED_MY_LIST_TYPES:['wishlist','dynamax','gmax','costumes'],
  backgroundV2PrototypeAdapter:null,backgroundCatalogueReady:()=>false,
  accountSyncCatalogEntryForName:()=>null,pokemonDisplayName:entry=>entry.name,
  spriteSlugsDomain:{reviewedGmaxName:()=>''},
  pokemonCatalogDomain:{catalogKey:name=>name.toLowerCase()}
 });
 for(const file of ['pokemonSearchTerms','pokemonEntryRules','priorityValues','tradeListComparison']){
  vm.runInContext(read('js/domain/'+file+'.js'),context);
 }
 vm.runInContext(`
  const {priorityValues:priorityValueDomain,tradeListComparison:tradeListComparisonDomain}=window.PogoDomain;
  const {maxTypeForEntry}=window.PogoDomain.pokemonEntryRules;
  const {parsePri,entryGender,normalizeTradeQualifier}=priorityValueDomain;
  ${section('function productDeclarations(', 'function setMyListIntent(')}
  ${section('function listedImportNames(', 'function importReviewSnapshot(')}
 `,context);
 const project=context.productDeclarations;
 let calls=0;
 context.productDeclarations=()=>{calls++;return project();};
 return {names:category=>Array.from(context.listedImportNames(category)),calls:()=>calls};
}

test('legacy import checks both current and cached names within the requested category',()=>{
 const fixture=importNamesFixture({
  wishlist:{Trainer:{Pikachu:'H'}},
  costumes:{Trainer:{Eevee:'M'}}
 },{wishlist:{Trainer:{Lairon:'L'}}});
 assert.deepEqual(fixture.names('wishlist'),['Pikachu','Lairon']);
 assert.deepEqual(fixture.names('costumes'),['Eevee']);
 assert.equal(fixture.calls(),0);
});

test('import retains projection errors from malformed entries in every category',()=>{
 for(const lane of ['wishlist','dynamax','gmax','costumes']){
  const fixture=importNamesFixture({[lane]:{Trainer:{Pikachu:{toString:null}}}});
  assert.throws(()=>fixture.names('wishlist'),{name:'TypeError'});
  assert.equal(fixture.calls(),1);
 }
});

test('import includes managed declarations and board entries absent from legacy maps',()=>{
 const managed=importNamesFixture({users:{Trainer:{
  intentDeclarations:[{name:'Pikachu',side:'lf',p:'H',entityId:'saved'}]
 }}});
 assert.deepEqual(managed.names('wishlist'),['Pikachu']);
 const lf=[];
 lf.entries=()=>[[0,{name:'Lairon',p:'L'}]];
 const board=importNamesFixture({users:{Trainer:{specialTradeBoard:{lf}}}});
 assert.deepEqual(board.names('wishlist'),['Lairon']);
});
