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
