const {test}=require('node:test');
const assert=require('node:assert/strict');
const {appFunction}=require('./helpers/application-source.cjs');

test('editor reuses eligible rows, invalidates changed sources and defers sprite work',()=>{
  const DB={wishlist:[{name:'Pikachu',no:25}],dynamax:[],gmax:[],costumes:[]};
  let locale='en',spriteCalls=0;
  const fixture={
    MAX_TYPE_LABELS:{dynamax:'Dynamax'},UNTRADEABLE_MYTHICAL_NAMES:new Set(),
    DB,EXTRA_COSTUME_ENTRIES:[],EXTRA_FORM_ENTRIES:[],LEGENDARY_AVATAR_ENTRIES:[],
    i18nCore:{getLocale:()=>locale},
    listSource:lane=>DB[lane].filter(row=>!fixture.UNTRADEABLE_MYTHICAL_NAMES.has(row.name)),
    maxTradeEntries:lane=>DB[lane],
    pokemonCatalogDomain:{verifiedMissingEntries:[],canonicalizeEntries:rows=>rows,catalogKey:name=>name},
    selectableSpriteEntry:row=>row.no!==151,
    pokemonDisplayName:row=>locale+':'+(row.displayName||row.name),
    pokemonNamesI18n:{regionalSearchName:()=>''},
    costumeSpriteCatalogDomain:{resolve:()=>null},
    normalizeAcText:value=>value.toLowerCase().trim(),
    entrySpriteUrl:()=>{spriteCalls++;return 'art';},
    pokemonSearchLabels:row=>[row.name]
  };
  const load=new Function(...Object.keys(fixture),[
    'let wantsPickerItems=[],wantsCatalogCache=null;',
    appFunction('_specialAllItems'),
    appFunction('currentCatalogInputs'),
    appFunction('wantsCatalog'),
    'return {wantsCatalog,_specialAllItems,items:()=>wantsPickerItems};'
  ].join('\n'));
  const {wantsCatalog,_specialAllItems,items}=load(...Object.values(fixture));
  const first=wantsCatalog();
  assert.equal(wantsCatalog(),first);
  assert.equal(first.byName.get('Pikachu'),items()[0]);
  assert.equal(first.byName.has('missing'),false);
  assert.equal(spriteCalls,0);

  fixture.UNTRADEABLE_MYTHICAL_NAMES.add('Pikachu');
  assert.equal(wantsCatalog().byName.has('Pikachu'),false);
  fixture.UNTRADEABLE_MYTHICAL_NAMES.delete('Pikachu');
  const eligible=wantsCatalog();
  assert.ok(eligible.byName.has('Pikachu'));
  fixture.MAX_TYPE_LABELS.dynamax='Changed';
  const relabeled=wantsCatalog();
  assert.notEqual(relabeled,eligible);
  fixture.EXTRA_FORM_ENTRIES.push({name:'Test form',no:1});
  const added=wantsCatalog();
  assert.notEqual(added,relabeled);
  fixture.EXTRA_FORM_ENTRIES[0].gender='f';
  assert.notEqual(wantsCatalog(),added);
  locale='ja';
  assert.equal(wantsCatalog().byName.get('Pikachu').dn,'ja:Pikachu');
  const variant={name:'Variant',no:25,searchAliases:['costume']};
  DB.costumes.push(variant);
  assert.match(wantsCatalog().byName.get('Variant').search,/costume/);
  variant.displayName='Updated';
  assert.equal(wantsCatalog().byName.get('Variant').dn,'ja:Updated');
  variant.name='Renamed';
  assert.equal(wantsCatalog().byName.has('Variant'),false);
  assert.equal(wantsCatalog().byName.has('Renamed'),true);
  variant.no=151;
  assert.equal(wantsCatalog().byName.has('Renamed'),false);
  DB.wishlist.pop();
  assert.equal(wantsCatalog().byName.size,0);
  assert.equal(spriteCalls,0);
  DB.wishlist.push({name:'Pikachu',no:25});
  assert.equal(_specialAllItems()[0].spriteUrl,'art');
  assert.equal(spriteCalls,1);
});

test('a suggestion from an obsolete catalog cannot silently select a different identity',()=>{
  const old={name:'Pikachu',catalogId:'earlier'};
  const input={_pickerRows:[old],value:'Pika'};
  let current,redraws=0,closed=0;
  const choose=new Function('wantsCatalog','renderWantsPicker','closeWantsPicker',
    appFunction('chooseWantsPicker')+';return chooseWantsPicker;')(
    ()=>({byName:new Map([[old.name,current]])}),()=>redraws++,()=>closed++);
  for(current of [undefined,{...old,catalogId:'new'}, {...old,dn:'別の表示'}]){
    choose(input,0);
    assert.equal(input.value,'Pika');
    assert.equal(closed,0);
  }
  assert.equal(redraws,3);
  current=old;
  input.focus=()=>{};
  choose(input,0);
  assert.equal(input.value,'Pikachu');
  assert.equal(closed,1);
});
