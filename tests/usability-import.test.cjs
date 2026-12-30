const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const window={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../js/domain/pokemonSearchTerms.js'),'utf8'),{window});const parse=window.PogoDomain.pokemonSearchTerms.parseImportTokens;
test('bounded import grammar never coerces exclusions, ranges, CP or partial unsupported input',()=>{
 for(const raw of ['!25','1-3','CP300','25&unknown','25&shiny,1-3','25||133','25&&shiny','25&male&female','25&xxl&xxs','26&alola&kanto','26&kanto&alola'])assert.equal(parse(raw).ok,false,raw);
 for(const raw of ['25','25,133','25&shiny','shiny&25','25&female&shiny','alola&26'])assert.equal(parse(raw).ok,true,raw);
 assert.equal(parse('25&shiny').tokens[0].dex,25);assert.equal(parse('25&shiny').tokens[0].filters[0],'shiny');
});

test('import regions are independent of export disambiguation and legacy region columns',()=>{
 const {importRegionTerm,dexSearchTerm}=window.PogoDomain.pokemonSearchTerms;
 for(const [no,region] of [[1,'kanto'],[152,'johto'],[252,'hoenn'],[387,'sinnoh'],[494,'unova'],[650,'kalos'],[722,'alola'],[808,''],[809,''],[810,'galar'],[899,'hisui'],[906,'paldea']]){
  const entry=Object.freeze({no,region:'K'});
  assert.equal(importRegionTerm(entry),region,String(no));
  assert.equal(dexSearchTerm(entry,{}),String(no));
 }
 for(const [no,name,term] of [[26,'A-Raichu','alola'],[222,'Galarian Corsola Pink Sunglasses','galar'],[555,'Darmanitan (Galarian Zen Mode)','galar'],[128,'P-Tauros (Aqua)','paldea'],[58,'H-Growlithe','hisui'],[555,'Darmanitan','unova']]){
  assert.equal(importRegionTerm({no,name}),term,name);
 }
});

test('refining an import search keeps hidden selections and resets on scope, preview or interruption',()=>{
 const root=path.join(__dirname,'..');
 const source=file=>fs.readFileSync(path.join(root,file),'utf8');
 const app=source('js/app/application.js');
 const nodes={'import-scope':{value:''},'import-filter':{value:''},'import-preview-list':{},'import-filter-clear':{},'import-row-0':{},'import-row-1':{}};
 const context=vm.createContext({window:{},document:{getElementById:id=>nodes[id]}});
 for(const file of ['js/domain/autocompleteText.js','js/domain/autocompleteMatching.js'])vm.runInContext(source(file),context);
 const review=app.slice(app.indexOf('// Filtering changes the visible rows'),app.indexOf('function clearImportFilter('));
 vm.runInContext('const {autocompleteMatching:autocompleteMatchingDomain,autocompleteText:{normalizeAcText}}=window.PogoDomain;function updateImportCount(){}\n'+review,context);
 const preview=()=>[{name:'Pikachu',dn:'Pikachu',dex:25,checked:true},{name:'Évoli',dn:'Évoli',legacyAliases:['Eevee'],dex:133,checked:true}];
 const filter=(value,scope='')=>{
  nodes['import-filter'].value=value;
  nodes['import-scope'].value=scope;
  context.filterImportRows();
  return context.importMatches.filter(row=>!row.hidden).map(row=>row.name);
 };
 context.importMatches=preview();
 assert.deepEqual(filter('p'),['Pikachu']);
 assert.deepEqual(filter('pi'),['Pikachu']);
 assert.equal(context.importMatches[1].checked,true);
 assert.deepEqual(filter('ｅ'),['Évoli']);
 assert.deepEqual(filter('ee'),['Évoli']);
 assert.deepEqual(filter('p','133'),[]);
 assert.deepEqual(filter('pi'),['Pikachu']);
 assert.deepEqual(filter('p','selected'),['Pikachu']);
 assert.deepEqual(filter('zz'),[]);
 context.importMatches=preview();
 assert.deepEqual(filter('pi'),['Pikachu']);
 assert.deepEqual(filter('p'),['Pikachu']);
 const [first,row]=context.importMatches;
 first.checked=false;
 Object.defineProperty(row,'dn',{configurable:true,get(){throw Error('interrupted');}});
 assert.throws(()=>filter('p','selected'),/interrupted/);
 delete row.dn;
 assert.deepEqual(filter('pi'),['Pikachu']);
});
