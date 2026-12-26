const {test}=require('node:test');
const assert=require('node:assert/strict');
const {appFunction}=require('./helpers/application-source.cjs');

test('editor reuses eligible rows, invalidates changed sources and defers sprite work',()=>{
  const DB={wishlist:[{name:'Pikachu',no:25}],dynamax:[],gmax:[],costumes:[]};
  let locale='en',spriteCalls=0;
  const fixture={
    DB,
    i18nCore:{getLocale:()=>locale},
    listSource:lane=>DB[lane],
    maxTradeEntries:lane=>DB[lane],
    pokemonCatalogDomain:{canonicalizeEntries:rows=>rows,catalogKey:name=>name},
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
    appFunction('wantsCatalog'),
    'return {wantsCatalog,_specialAllItems,items:()=>wantsPickerItems};'
  ].join('\n'));
  const {wantsCatalog,_specialAllItems,items}=load(...Object.values(fixture));
  const first=wantsCatalog();
  assert.equal(wantsCatalog(),first);
  assert.equal(first.byName.get('Pikachu'),items()[0]);
  assert.equal(first.byName.has('missing'),false);
  assert.equal(spriteCalls,0);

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
