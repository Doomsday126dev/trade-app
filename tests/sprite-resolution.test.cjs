const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const {appFunction}=require('./helpers/application-source.cjs');
const vm=require('node:vm');

const root=path.join(__dirname,'..');
const html=require('../scripts/lib/frontend-source.cjs').readFrontendSource(root);
const sw=readFileSync(path.join(root,'sw.js'),'utf8');
const publicDexRuntime=readFileSync(path.join(root,'js/domain/publicPokemonDex.js'),'utf8');
const opticalRuntime=readFileSync(path.join(root,'js/app/publicShareApp.js'),'utf8');
const window={URL};
vm.runInNewContext(publicDexRuntime,{window,URL,Object,Map});
vm.runInNewContext(readFileSync(path.join(root,'js/domain/spriteSlugs.js'),'utf8'),{window,URL});
vm.runInNewContext(readFileSync(path.join(root,'js/domain/costumeSpriteCatalog.js'),'utf8'),{window,URL,Object,Map});
const sprites=window.PogoDomain.spriteSlugs;
const dataWindow={};
vm.runInNewContext(readFileSync(path.join(root,'data.js'),'utf8'),{window:dataWindow});

function applicationFunction(name,nextName){
  const start=html.indexOf(`function ${name}`),end=html.indexOf(`function ${nextName}`,start);
  assert.notEqual(start,-1,`Missing ${name}`);assert.notEqual(end,-1,`Missing ${nextName}`);
  return html.slice(start,end);
}

test('runtime sprite registry contains only approved served sources',()=>{
  const ids=Array.from(sprites.SPRITE_SOURCE_REGISTRY,source=>source.id);
  assert.deepEqual(ids,['pokeapi','pokemondb-home','pokemondb-go','weserv']);
  assert.equal(new Set(ids).size,ids.length);
  for(const source of sprites.SPRITE_SOURCE_REGISTRY){assert.match(source.homepage,/^https:\/\//);assert.ok(source.role);assert.ok(source.hosts.length||source.localPrefix);}
  for(const host of ['raw.githubusercontent.com','images.weserv.nl','img.pokemondb.net'])assert.match(sw,new RegExp(`'${host.replaceAll('.','\\.')}'`));
  assert.doesNotMatch(sw,/cdn08|pokemongohub|serebii|PokeMiners/i);
});

test('anonymous public shares resolve approved form-aware sprites without private catalog data',()=>{
  assert.equal(window.PogoDomain.publicPokemonDex.dex('Mewtwo'),150);
  assert.equal(window.PogoDomain.publicPokemonDex.dex('Mew'),151);
  assert.doesNotMatch(publicDexRuntime,/Doomsday126|Ghyslaine|friendCode|"users"/);
  // Include runtime supplemental forms and generated Max labels, not just data.js.
  assert.equal(window.PogoDomain.publicPokemonDex.dex('Spinda (Heart)'),327);
  assert.equal(window.PogoDomain.publicPokemonDex.dex('Scatterbug (Garden)'),664);
  assert.equal(window.PogoDomain.publicPokemonDex.dex('Charmander (Dynamax)'),4);
  assert.ok(Buffer.byteLength(publicDexRuntime)<40000,'complete runtime public dex should stay compact');
  assert.deepEqual(Array.from(sprites.publicSpriteUrls('Blipbug')),['https://img.pokemondb.net/sprites/home/normal/blipbug.png']);
  assert.deepEqual(Array.from(sprites.publicSpriteUrls('Snom','',872)),[
    'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/872.png',
    'https://img.pokemondb.net/sprites/home/normal/snom.png'
  ]);
  assert.equal(sprites.publicSpriteDex('Snom',dataWindow.POGO_TRADE_DB),872);
  assert.equal(window.PogoDomain.publicPokemonDex.dex('Snom'),872);
  assert.equal(window.PogoDomain.publicPokemonDex.dex('Pikachu (Worlds 2026)'),25);
  assert.deepEqual(Array.from(sprites.publicSpriteUrls('Garden')),['assets/sprites/go/vivillon-garden.png']);
  assert.deepEqual(Array.from(sprites.publicSpriteUrls('H-Avalugg')),['https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/10243.png','https://img.pokemondb.net/sprites/home/normal/avalugg-hisuian.png']);
  assert.equal(sprites.pokemondbSlug('Basculin (White Stripe)','Basculin (White Stripe)'),'basculin-white-striped');
  assert.equal(sprites.pokemondbSlug('Avalugg (Hisuian Form)','Avalugg (Hisuian Form)'),'avalugg-hisuian');
  assert.deepEqual(Array.from(sprites.publicSpriteUrls('Salandit','f',757)),[
    'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/female/757.png',
    'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/757.png',
    'https://img.pokemondb.net/sprites/home/normal/salandit-female.png',
    'https://img.pokemondb.net/sprites/home/normal/salandit.png'
  ]);
  assert.equal(sprites.publicSpriteUrls('Garden').every(url=>sprites.spriteSourceForUrl(url)?.id==='pokemondb-go'),true);
  assert.deepEqual(Array.from(sprites.publicSpriteUrls('Pikachu (Sari)')),['assets/sprites/go/pogorewind-pikachu-067.png']);
  assert.deepEqual(Array.from(sprites.publicSpriteUrls('Pikachu (Worlds 2025)','f')),['assets/sprites/go/pikachu-world-champs-2025-f.png']);
  assert.deepEqual(Array.from(sprites.publicSpriteUrls('Pikachu (Worlds 2026)')),['assets/sprites/go/dittobase-25-pikachu-wcs-2026.png']);
  assert.equal(sprites.spriteSourceForUrl('assets/sprites/go/pikachu-world-champs-2025.png')?.id,'pokemondb-go');
});

test('runtime URL validation is path constrained and rejects removed research hosts',()=>{
  const source=applicationFunction('isApprovedRuntimeSpriteUrl','canvasSafeSpriteUrl');
  const approved=vm.runInNewContext(`(()=>{${source};return isApprovedRuntimeSpriteUrl;})()`,{
    URL,document:{baseURI:'https://doomsday126dev.github.io/trade-app/'},location:{origin:'https://doomsday126dev.github.io'}
  });
  for(const value of [
    'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/25.png',
    'https://img.pokemondb.net/sprites/home/normal/pikachu.png',
    'https://images.weserv.nl/?url=img.pokemondb.net%2Fsprites%2Fhome%2Fnormal%2Fpikachu.png',
    'assets/max-cloud.svg',
    'https://doomsday126dev.github.io/trade-app/assets/max-cloud.svg',
    'assets/sprites/go/pikachu-world-champs-2025.png',
    'https://doomsday126dev.github.io/trade-app/assets/sprites/go/pikachu-world-champs-2025.png'
  ])assert.equal(approved(value),true,value);
  for(const value of [
    'https://raw.githubusercontent.com/PokeMiners/pogo_assets/master/Images/pikachu.png',
    'https://raw.githubusercontent.com/another/repository/main/pikachu.png',
    'https://www.serebii.net/pokemongo/pokemon/025.png',
    'https://cdn08.net/pikachu.png',
    'https://images.weserv.nl/?url=example.com%2Fsprites%2Fpikachu.png',
    'https://doomsday126dev.github.io/trade-app/assets/other.svg',
    ''
  ])assert.equal(approved(value),false,value);
});

test('stored or guessed research URLs cannot enter the render or export chain',()=>{
  assert.equal(Object.keys(sprites.CANONICAL_SPRITE_OVERRIDES).length,0);
  assert.equal(sprites.canonicalSpriteOverride('pokemon:25:costume:PIKACHU_WCS_2025'),null);
  const entry=applicationFunction('entrySpriteUrl','spriteUrl');
  assert.match(entry,/if\(reviewed\.knownVariant\)return reviewed\.urls\[0\]\|\|null/);
  assert.match(entry,/if\(!identity\.exactRequired&&isApprovedRuntimeSpriteUrl\(storedUrl\)\)return storedUrl/);
  assert.match(html,/const approvedOverride=!identity\.exactRequired&&isApprovedRuntimeSpriteUrl\(e\.spriteUrl\)\?e\.spriteUrl:''/);
  assert.match(html,/other\/home\/\$\{id\}\.png/);
  assert.doesNotMatch(html,/const GO_COSTUME_SPRITE_SLUGS|POKEMONDB_GO_COSTUME_ALIASES|pokemondbGoCostumeUrl|POKEMINERS_SPRITE_BASE|SEREBII_SPRITE_BASE|cdn08\.net/);
});

test('unresolved costumes stop at the reviewed catalog boundary',()=>{
  for(const name of sprites.UNRESOLVED_SPRITE_KEYS)assert.equal(sprites.isUnresolvedSpriteKey(name),true);
  const resolver=html.slice(html.indexOf('function spriteUrl'),html.indexOf('function spriteFallbackChain'));
  assert.match(resolver,/if\(reviewed\.knownVariant\)return reviewed\.urls\[0\]\|\|null/);
  assert.doesNotMatch(resolver,/plainName|allowPattern|pokemondbGoCostumeUrl/);
  const fallback=html.slice(html.indexOf('function spriteFallbackChain'),html.indexOf('// ── PER-IMAGE'));
  assert.match(fallback,/if\(reviewed\.knownVariant\)\{for\(const url of reviewed\.urls\)push\(url\);return urls;\}/);
  const image=html.slice(html.indexOf('function spriteImg'),html.indexOf('function validateSpriteLoad'));
  assert.match(image,/knownUnavailable=context\.reviewed\?\.status==='unavailable'/);
  assert.match(image,/role="img" aria-label=/);
  const board=appFunction('renderSpecialBoard');
  assert.match(board,/spriteImg\(e\.no,\d+,'sb-row-sprite',e\.name,e\.gender/);
  assert.doesNotMatch(board,/🎮/);
  const exportFallback=html.slice(html.indexOf('function drawSpriteFallback'),html.indexOf('function maxCrownSvg'));
  assert.match(exportFallback,/reviewed\.knownVariant\?'\?'/);
});

test('successful 1x1 placeholders enter the same bounded fallback path as errors',()=>{
  assert.match(html,/function validateSpriteLoad\(img\)[\s\S]*naturalWidth\|\|0\)<=1[\s\S]*trySpriteFallback\(img\)/);
  assert.match(html,/data-fallbacks="\$\{fallbacks\}" onload="validateSpriteLoad\(this\)" onerror="trySpriteFallback\(this\)"/);
  assert.match(html,/const fbs=\(img\.dataset\.fallbacks\|\|''\)\.split\('\|'\)\.filter\(Boolean\)/);
  assert.match(html,/if\(!fbs\.length\)\{[\s\S]*placeholder\.className=`pc-sprite-placeholder load-failed/);
  assert.doesNotMatch(sw,/1×1 transparent|iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB/);
});

test('shared slots and centralized optical metadata preserve source quality',()=>{
  for(const value of ['--sprite-slot-compact:24px','--sprite-slot-autocomplete:28px','--sprite-slot-list:34px','--sprite-slot-card:40px','--sprite-slot-avatar:48px'])assert.match(html,new RegExp(value));
  for(const mapping of Object.values(sprites.CANONICAL_SPRITE_OVERRIDES)){assert.equal(typeof mapping.opticalScale,'number');assert.equal(typeof mapping.opticalOffsetX,'number');assert.equal(typeof mapping.opticalOffsetY,'number');}
  const resolver=html.slice(html.indexOf('function spriteUrl'),html.indexOf('// ── SESSION PERSISTENCE'));
  assert.doesNotMatch(resolver,/quality=|width=\d+&height=\d+/i);
  assert.doesNotMatch(opticalRuntime,/images\.weserv\.nl/);
  assert.match(opticalRuntime,/new URL\(url,document\.baseURI\)\.href/);
});

test('public optical probes flush pending sizes on page hide and queue drain',async()=>{
  const images=[],writes=[],events={};
  const global={
    localStorage:{getItem:()=>null,setItem:(_key,value)=>writes.push(JSON.parse(value))},
    addEventListener:(name,fn)=>{events[name]=fn;}
  };
  const document={baseURI:'https://fixture.test/',addEventListener(){}};
  class Image{set src(url){this.url=url;images.push(this);}}
  const source=opticalRuntime.slice(opticalRuntime.indexOf('const spriteOptical='),opticalRuntime.indexOf('global.__pogoPublicShareDiagnostics='));
  const optical=vm.runInNewContext(source+'spriteOptical',{global,document,Image,URL,setTimeout,clearTimeout});
  const urls=['a','b','c'].map(name=>document.baseURI+name+'.png');
  const pending=urls.map(url=>optical.detect(url));
  assert.equal(images.length,2);
  assert.equal(optical.detect(urls[0]),pending[0]);
  images[0].onerror();
  assert.equal((await pending[0]).scale,1.2);
  assert.equal(writes.length,0);
  events.pagehide();
  assert.deepEqual(Object.keys(writes[0]),[urls[0]]);
  assert.equal(images.length,3);
  images[1].onerror();images[2].onerror();
  await Promise.all(pending);
  events.pagehide();
  assert.equal(writes.length,2);
  assert.deepEqual(Object.keys(writes[1]),urls);
});

test('public optical bounds use visible alpha within the requested canvas',async()=>{
  const global={addEventListener(){}};
  const document={baseURI:'https://fixture.test/',addEventListener(){},createElement(){
    let image;
    return {getContext:()=>({drawImage(value){image=value;},getImageData:()=>image})};
  }};
  let frame;
  class Image{set src(url){Object.assign(this,frame);this.onload();}}
  const source=opticalRuntime.slice(opticalRuntime.indexOf('const spriteOptical='),opticalRuntime.indexOf('global.__pogoPublicShareDiagnostics='));
  const optical=vm.runInNewContext(source+'spriteOptical',{global,document,Image,URL,setTimeout,clearTimeout});
  const cases=[
    [10,5,[],[1.2,0.5,0.5]],
    [10,5,[[0,4,60],[2,0,61],[5,2,255]],[1.95,0.4,0.3]],
    [3,10,[[0,5,255],[2,7,61]],[2.6,0.5,0.65]],
    [25,5,[[1,4,61],[2,4,61]],[1.2,0.08,0.9]],
    [2,2,[[1,0,61]],[1.56,0.75,0.25],9],
    [2,2,[[1,0,61],[0,2,255]],[1.56,0.75,0.25],20]
  ];
  for(const [index,[width,height,points,expected,length]] of cases.entries()){
    const data=new Uint8ClampedArray(length??width*height*4);
    for(const [x,y,alpha] of points)data[(y*width+x)*4+3]=alpha;
    frame={naturalWidth:width,naturalHeight:height,data};
    const {scale,cx,cy}=await optical.detect(`frame-${index}.png`);
    assert.deepEqual([scale,cx,cy],expected);
  }
});

test('standard Shiny requests preserve color and gender without normal-color fallback',()=>{
 const eevee=Array.from(sprites.publicSpriteUrls('Eevee','f',133,true));
 assert.equal(eevee[0],'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/shiny/female/133.png');
 for(const [name,no,gender] of [['Eevee',133,'f'],['Gengar',94,''],['Pikachu',25,'f'],['Oinkologne',916,'f']]){
  const urls=Array.from(sprites.publicSpriteUrls(name,gender,no,true));assert.ok(urls.length);assert.ok(urls.every(u=>u.includes('/shiny/')),name);
 }
 assert.ok(Array.from(sprites.publicSpriteUrls('Eevee','f',133,false)).every(u=>!u.includes('/shiny/')));
 for(const shiny of [false,true])assert.ok(Array.from(sprites.publicSpriteUrls('Oinkologne','f',916,shiny)).every(url=>url.includes('/female/')||url.includes('oinkologne-female')),'Female Oinkologne must never fall back to male art');
});

test('public optical probes skip late canvas reads after the timeout fallback',async()=>{
  const images=[],timeouts=[],writes=[];
  let reads=0;
  const global={
    localStorage:{getItem:()=>null,setItem:(_key,value)=>writes.push(value)},
    addEventListener(){}
  };
  const document={
    baseURI:'https://fixture.test/',addEventListener(){},
    createElement:()=>({getContext:()=>({
      drawImage(){},
      getImageData(){reads++;return {data:new Uint8Array([0,0,0,255,...Array(12).fill(0)])};}
    })})
  };
  class Image{
    set src(url){this.url=url;this.naturalWidth=this.naturalHeight=2;images.push(this);}
  }
  const source=opticalRuntime.slice(opticalRuntime.indexOf('const spriteOptical='),opticalRuntime.indexOf('global.__pogoPublicShareDiagnostics='));
  const optical=vm.runInNewContext(source+'spriteOptical',{
    global,document,Image,URL,clearTimeout(){},
    setTimeout(fn,delay){if(delay===5000)timeouts.push(fn);return timeouts.length;}
  });
  const late=optical.detect('late.png'),active=optical.detect('active.png');
  assert.equal(timeouts.length,2);
  timeouts[0]();
  const fallback=await late;
  assert.deepEqual([fallback.scale,fallback.cx,fallback.cy],[1.2,0.5,0.5]);
  images[0].onload();
  assert.equal(reads,0);
  assert.equal(await optical.detect('late.png'),fallback);
  images[1].onload();
  const measured=await active;
  assert.equal(reads,1);
  assert.deepEqual([measured.scale,measured.cx,measured.cy],[1.56,0.25,0.25]);
  assert.equal(writes.at(-1),JSON.stringify({'late.png':fallback,'active.png':measured}));
});
