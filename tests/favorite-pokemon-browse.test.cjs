const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

function load(){
  const window={};
  const context=vm.createContext({window,Intl});
  for(const file of ['js/domain/priorityValues.js','js/domain/favoritePokemonBrowse.js']){
    vm.runInContext(readFileSync(path.join(__dirname,'..',file),'utf8'),context);
  }
  return window.PogoDomain;
}
const browse=load().favoritePokemonBrowse;
const plain=value=>JSON.parse(JSON.stringify(value));

test('all wanted-list categories are indexed with canonical variants kept distinct',()=>{
  const entries=browse.projectSnapshot({lists:{
    wishlist:{Palkia:'L','Palkia (Origin)':'H'},
    dynamax:{Palkia:'M'},gmax:{Palkia:'H'},costumes:{'Pikachu (Libre)':'M'}
  }});
  const palkia=entries.find(item=>item.pokemonName==='Palkia');
  assert.equal(palkia.priority,'H');
  assert.deepEqual(plain(palkia.categories),['wishlist','dynamax','gmax']);
  assert.ok(entries.some(item=>item.pokemonName==='Palkia (Origin)'));
  assert.ok(entries.some(item=>item.pokemonName==='Pikachu (Libre)'));
});

test('published Favorite Pokémon projections retain exact background identities',()=>{
  const entries=browse.projectSnapshot({lists:{
    wishlist:{Pikachu:'H[bg:location-gofestnewyorkcity]'},
    costumes:{Pikachu:'M[bg:location-gofestosaka]'}
  }});
  assert.deepEqual(plain(entries.find(item=>item.pokemonName==='Pikachu').backgroundIds),[
    'location-gofestnewyorkcity','location-gofestosaka'
  ]);
  const index=browse.buildIndex(new Map([['alpha',{trainerKey:'alpha',displayName:'Alpha',status:'published',entries}]]));
  const [result]=browse.resultsForPokemon(index,'Pikachu',{favorites:[{key:'alpha',displayName:'Alpha'}]});
  assert.deepEqual(plain(result.backgroundIds),['location-gofestnewyorkcity','location-gofestosaka']);
});

test('a bound decoder reuses up to 16 legacy values within one projection',()=>{
  const domain=load();
  const {parsePri}=domain.priorityValues;
  const calls=[];
  const decode=value=>{calls.push(value);return parsePri(value);};
  domain.priorityValues=Object.freeze({...domain.priorityValues,parsePri:decode});
  const values=Array.from({length:17},(_,i)=>'H[bg:city-'+i+']');
  const wishlist=Object.fromEntries(values.map((value,i)=>['Row '+i,value]));
  const snapshot={lists:{wishlist,dynamax:{'row 0':values[0],Other:values[16]},costumes:{Pikachu:{p:'m',backgroundId:'OSAKA'}}}};
  const expected=plain(browse.projectSnapshot(snapshot));
  for(let i=0;i<2;i++){
    calls.length=0;
    assert.deepEqual(plain(domain.favoritePokemonBrowse.projectSnapshot(snapshot,decode)),expected);
    assert.deepEqual(calls,[...values,values[16]]);
  }
});

test('direct calls and replaced decoders keep separate priority and background reads',()=>{
  const domain=load();
  const {parsePri}=domain.priorityValues;
  const snapshot={lists:{wishlist:{Pikachu:'H',Eevee:'H'}}};
  let calls=0;
  domain.priorityValues=Object.freeze({...domain.priorityValues,parsePri:()=>{
    calls++;
    return {p:'m',backgroundId:'city-'+calls};
  }});
  for(const decoder of [undefined,parsePri]){
    calls=0;
    const result=domain.favoritePokemonBrowse.projectSnapshot(snapshot,decoder);
    assert.equal(calls,4);
    assert.deepEqual(plain(result.map(row=>[row.priority,row.backgroundIds])),[
      ['M',['city-2']],['M',['city-4']]
    ]);
  }
  domain.priorityValues=undefined;
  assert.deepEqual(plain(domain.favoritePokemonBrowse.projectSnapshot(snapshot,parsePri)),plain(browse.projectSnapshot(snapshot)));
});

test('one trainer is returned once with the highest applicable priority and category context',()=>{
  const records=new Map([
    ['alpha',{trainerKey:'alpha',displayName:'TrainerAlpha',status:'published',entries:browse.projectSnapshot({lists:{wishlist:{Palkia:'L'},dynamax:{Palkia:'H'},gmax:{},costumes:{}}})}],
    ['beta',{trainerKey:'beta',displayName:'TrainerBeta',status:'published',entries:browse.projectSnapshot({lists:{wishlist:{Palkia:'M'},dynamax:{},gmax:{},costumes:{}}})}]
  ]);
  const index=browse.buildIndex(records);
  const results=browse.resultsForPokemon(index,'Palkia',{
    favorites:[{key:'alpha',displayName:'TrainerAlpha',tagIds:['raid']},{key:'beta',displayName:'TrainerBeta',tagIds:[]}],
    tags:{raid:{label:'Raid group'}},recent:[],locale:'en'
  });
  assert.equal(results.length,2);
  assert.deepEqual(plain(results.map(item=>[item.displayName,item.priority,item.categories,item.tags])),[
    ['TrainerAlpha','H',['wishlist','dynamax'],['Raid group']],['TrainerBeta','M',['wishlist'],[]]
  ]);
});

test('only current Favorites can enter results and tag changes require no index rebuild',()=>{
  const index=browse.buildIndex(new Map([['alpha',{trainerKey:'alpha',displayName:'Alpha',status:'published',entries:[{pokemonKey:'pikachu',priority:'H',categories:['wishlist']}]}],['hidden',{trainerKey:'hidden',displayName:'Hidden',status:'published',entries:[{pokemonKey:'pikachu',priority:'H',categories:['wishlist']}]}]]));
  const first=browse.resultsForPokemon(index,'Pikachu',{favorites:[{key:'alpha',displayName:'Alpha',tagIds:['a']}],tags:{a:{label:'NYC'}},recent:[]});
  const second=browse.resultsForPokemon(index,'Pikachu',{favorites:[{key:'alpha',displayName:'Alpha',tagIds:['b']}],tags:{b:{label:'Trade soon'}},recent:[]});
  assert.deepEqual(plain(first.map(item=>item.displayName)),['Alpha']);
  assert.deepEqual(plain(first[0].tags),['NYC']);
  assert.deepEqual(plain(second[0].tags),['Trade soon']);
});

test('results sort by priority, recent view, then locale-aware trainer name',()=>{
  const entries=name=>({trainerKey:name.toLowerCase(),displayName:name,status:'published',entries:[{pokemonKey:'eevee',priority:name==='Low'?'L':'H',categories:['wishlist']}]});
  const index=browse.buildIndex(new Map(['Alpha','Beta','Low'].map(name=>[name,entries(name)])));
  const favorites=['Alpha','Beta','Low'].map(displayName=>({displayName,key:displayName.toLowerCase(),tagIds:[]}));
  const results=browse.resultsForPokemon(index,'Eevee',{favorites,recent:[{displayName:'Beta',openedAt:20},{displayName:'Alpha',openedAt:10}],locale:'en'});
  assert.deepEqual(plain(results.map(item=>item.displayName)),['Beta','Alpha','Low']);
});

test('equal-priority results prefer reciprocal usefulness before recency',()=>{
  const record=(name,wants)=>({trainerKey:name.toLowerCase(),displayName:name,status:'published',entries:browse.projectSnapshot({lists:{wishlist:{Eevee:'H',...wants}}})});
  const index=browse.buildIndex(new Map([['recent',record('Recent',{})],['useful',record('Useful',{Pikachu:'M',Mew:'L'})]]));
  const results=browse.resultsForPokemon(index,'Eevee',{
    favorites:[{key:'recent',displayName:'Recent'},{key:'useful',displayName:'Useful'}],
    recent:[{key:'recent',openedAt:99}],ownedPokemonNames:['Pikachu','Mew']
  });
  assert.deepEqual(plain(results.map(item=>[item.displayName,item.iHaveTheirWants])),[['Useful',2],['Recent',0]]);
});

test('unpublished and malformed records never enter the Pokémon index',()=>{
  const index=browse.buildIndex(new Map([
    ['missing',{trainerKey:'missing',displayName:'Missing',status:'not_published',entries:[{pokemonKey:'mew',priority:'H',categories:['wishlist']}]}],
    ['bad',{trainerKey:'bad',displayName:'Bad',status:'projection_unsupported',entries:[{pokemonKey:'mew',priority:'H',categories:['wishlist']}]}]
  ]));
  assert.equal(index.size,0);
});

test('favorite rows reuse only identical entries and ordered priorities within a render',()=>{
  const {appFunction}=require('./helpers/application-source.cjs');
  const members=['A','B','C'].map(key=>({key,displayName:key,groups:[]}));
  const entry={name:'Pikachu',no:25,note:'First',members:[
    {key:'A',priorities:['H','L']},
    {key:'B',priorities:['H','L']},
    {key:'C',priorities:['L','H']}
  ]};
  const other={...entry,note:'Second',members:[entry.members[0]]};
  let sprites=0;
  const context=vm.createContext({
    favoriteLookupLimit:3,priorityValueDomain:{isSpecialTradeWant:()=>false},
    i18nCore:{t:key=>key==='phase2.topWant'?'High':key},
    wantSectionLabel:({priority})=>priority,uiIconMarkup:()=>'',escAttr:String,escHtml:String,
    favoriteVariantLabel:item=>item.name,entrySpriteUrl:()=>true,wantSpriteOptions:()=>({}),
    spriteImg:()=>{sprites++;return 'sprite';}
  });
  vm.runInContext(['favoriteWantRow','favoriteWantGroups'].map(appFunction).join('\n'),context);
  const render=()=>context.favoriteWantGroups({entries:[entry,other],members});
  const first=render();
  assert.equal(first.more,true);
  assert.equal(sprites,2);
  assert.equal(first.html.match(/High · L/g).length,3);
  assert.match(first.html,/Second/);
  assert.doesNotMatch(first.html,/L · High/);
  context.favoriteLookupLimit=4;
  entry.note='Updated';
  const next=render();
  assert.equal(next.more,false);
  assert.equal(sprites,5);
  assert.match(next.html,/data-priority="L">L · High/);
  assert.equal(next.html.match(/Updated/g).length,3);
  assert.doesNotMatch(next.html,/First/);
  assert.match(next.html,/Second/);
});
