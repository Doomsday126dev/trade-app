const test=require('node:test');
const assert=require('node:assert/strict');
const{readFileSync}=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.join(__dirname,'..');
const html=require('../scripts/lib/frontend-source.cjs').readFrontendSource(root);
const primaryTypeSource=readFileSync(path.join(root,'js/domain/pokemonPrimaryTypes.js'),'utf8');
const between=(start,end)=>{
  const from=html.indexOf(start),to=html.indexOf(end,from);
  assert.notEqual(from,-1,`missing ${start}`);assert.notEqual(to,-1,`missing ${end}`);
  return html.slice(from,to);
};
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test('UX-01 order metadata is explicit, account-partitioned, and Firebase-schema neutral',()=>{
  const order=between("const MY_LIST_ORDER_PREFIX='pogoMyListOrder_v1';",'function currentListEntries(');
  assert.match(order,/auth\?\.currentUser\?\.uid\|\|currentAuthUid/);
  assert.match(order,/owner\?\.uid!==uid\|\|value\.owner\?\.username!==user/);
  assert.match(order,/applyExplicitMyListOrder/);
  assert.match(order,/currentListEntries\(type\)\.forEach/);
  assert.match(order,/\['H','M','L','U'\]/);
  assert.doesNotMatch(order,/writeList|queueSync|Firebase|ref\(db/);
  const priority=between('function movePriority','async function setPri(');
  assert.match(priority,/model\.priorities\[sourceKey\].*filter/);
  assert.match(priority,/model\.priorities\[targetKey\]\.push\(name\)/);
});

// The wants-only release removed normal reorder and LF/FT Board editing UI.
// Keep their persisted-order isolation proof above, but qualify the current editing
// and Board presentation contracts here instead of unreachable renderer functions.
test('UX-01 wants rows offer named edit and direct/dialog removal without drag-only interaction',()=>{
  const rows=between('function renderCombinedList(','function toggleWantsSection(');
  assert.match(rows,/class="myrow-edit"[^>]+onclick="openCombinedEditor\(this\.dataset\.group,\{returnFocus:this\}\)"/);
  assert.match(html,/_modalPrevFocus=options\.returnFocus\|\|document\.activeElement/);
  assert.match(rows,/class="myrow-remove wants-remove-direct"/);assert.match(html,/id="wants-remove"[^>]*onclick="wantDecision\.remove\(\)"/);
  assert.match(html,/button\('confirm-want-remove','myList\.remove',[\s\S]{0,200}saveCombinedEditor\(true\)/);
  assert.match(rows,/aria-label=.*myList\.openMoreFor/);
  assert.match(html,/setAttribute\('aria-label',i18nCore.t\('myList.removeEntry'/);
  assert.doesNotMatch(rows,/draggable=|onpointerdown=|drag-handle/);
  const active=between('<!-- MY LIST -->','<!-- SCHEDULE -->');assert.doesNotMatch(active,/mylist-reorder-toggle|toggleReorderMode/);
});

test('A11Y-02 Board is a wants-only image selection and editing returns to the shared list',()=>{
  const markup=between('<div class="modal special-board-modal">','<div class="ov" id="event-detail-modal"');
  assert.match(markup,/id="special-lf-list"/);assert.match(markup,/onclick="exportSpecialBoardImage\(\)"/);
  assert.match(markup,/closeModal\('special-board-modal'\);switchTab\('mylist'\)/);
  assert.doesNotMatch(markup,/special-(?:lf|ft)-ac|special-ft-list|role="combobox"/);
  const editor=between('id="combined-editor-modal"','<!-- SETTINGS');
  assert.match(editor,/aria-modal="true"/);assert.match(editor,/id="combined-name"[^>]*required/);
  assert.match(editor,/id="combined-save"/);assert.match(editor,/id="combined-error"/);
});

function primaryTypeDomain(){
  const context=vm.createContext({window:{}});
  vm.runInContext(primaryTypeSource,context);
  return context.window.PogoDomain.pokemonPrimaryTypes;
}

test('PERF-01 primary-type accents use the complete repository-owned map with no cold network work',()=>{
  const domain=primaryTypeDomain();
  assert.equal(domain.schemaVersion,1);
  assert.equal(domain.count,1025);
  assert.equal(domain.types.length,1026);
  assert.equal(domain.primaryTypeForDex(1),'grass');
  assert.equal(domain.primaryTypeForDex(6),'fire');
  assert.equal(domain.primaryTypeForDex(25),'electric');
  assert.equal(domain.primaryTypeForDex(130),'water');
  assert.equal(domain.primaryTypeForDex(1025),'poison');
  for(const invalid of [0,-1,1.5,1026,'not-a-dex',null])assert.equal(domain.primaryTypeForDex(invalid),'');
  assert.equal(new Set(domain.types.slice(1)).size,18);

  const typeBlock=between('// ── POKEMON TYPE COLORS','// ── TRADE SCHEDULE');
  assert.match(typeBlock,/primaryTypeForDex\(dex\)/);
  assert.match(typeBlock,/\.myrow\[data-dex\],\.pgrid \.pc\[data-dex\]/);
  assert.doesNotMatch(typeBlock,/fetch\(|localStorage|IntersectionObserver|pokeapi/i);
});

function spriteHarness(){
  const instances=[];let active=0,peak=0;
  class FakeImage{
    set src(value){this._src=value;active++;peak=Math.max(peak,active);instances.push(this);}
    fail(){active--;this.onerror?.();}
  }
  const storage=new Map(),events={},frames=[],origin='https://app.example';
  let writes=0;
  const addEventListener=(name,fn)=>{events[name]=fn;};
  const document={baseURI:`${origin}/`,querySelectorAll:()=>[],createElement:()=>({getContext:()=>null}),addEventListener};
  const context=vm.createContext({
    window:{addEventListener},requestAnimationFrame:fn=>frames.push(fn),
    SPRITE_BASE:'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/',
    localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>{writes++;storage.set(key,String(value));}},
    Image:FakeImage,document,location:{origin},URL,IMAGE_PROXY_BASE:'https://images.weserv.nl/?url=',setTimeout,clearTimeout,Date,Math,JSON,Promise,Map,Array,Object,Number,parseFloat
  });
  vm.runInContext(between("const SPRITE_SCALE_CACHE_KEY='pogoSpriteScales_v4';",'// ── SESSION PERSISTENCE'),context);
  return{context,instances,events,frames,storage,get writes(){return writes;},get peak(){return peak;},get active(){return active;}};
}

test('sprite scale bursts share one frame scan and flush pending cache on pagehide',async()=>{
  const harness=spriteHarness(),{context,frames,events,storage,instances}=harness;
  const urls=['a','b','c','d'].map(id=>'https://img.example/'+id+'.png');
  const images=[...urls,urls[0]].map(srcKey=>({dataset:{srcKey,opticalScale:'2',scaleCap:'1.5'},style:{}}));
  let scans=0;
  context.document.querySelectorAll=()=>{scans++;return images;};
  const pending=urls.map(url=>context.detectSpriteScale(url));
  await tick();
  instances[0].onload();instances[1].onload();
  assert.equal(harness.writes,0);
  events.pagehide();
  assert.equal(harness.writes,1);
  images[1].dataset.srcKey=urls[2];
  assert.equal(frames.length,1);
  frames.shift()();
  assert.equal(scans,1);
  assert.equal(images[0].style.transform,'translate(0px,0px) scale(1.5)');
  assert.equal(images[4].style.transform,images[0].style.transform);
  assert.equal(images[1].style.transform,undefined);
  instances[2].fail();instances[3].fail();
  await Promise.all(pending);
  assert.equal(harness.writes,2);
  assert.equal(Object.keys(JSON.parse(storage.get('pogoSpriteScales_v4'))).length,4);
});

test('PERF-02 markup creation performs zero probes and loaded sprites share bounded work',async()=>{
  const sprite=between('function spriteImg','// ── SESSION PERSISTENCE');
  const markup=sprite.slice(0,sprite.indexOf('function validateSpriteLoad'));
  const fallback=sprite.slice(sprite.indexOf('function trySpriteFallback'));
  assert.doesNotMatch(markup,/detectSpriteScale\(/);
  assert.doesNotMatch(fallback,/detectSpriteScale\(/);
  assert.match(sprite,/function validateSpriteLoad[\s\S]*detectSpriteScale\(img\.dataset\.srcKey\)/);

  const harness=spriteHarness();
  vm.runInContext("globalThis.pending=Array.from({length:1000},(_,index)=>detectSpriteScale('https://img.example/'+index+'.png'))",harness.context);
  await tick();assert.equal(harness.instances.length,4);assert.equal(harness.peak,4);
  let failed=0;
  while(failed<1000){const batch=harness.instances.slice(failed);if(!batch.length){await tick();continue;}batch.forEach(image=>image.fail());failed+=batch.length;await tick();}
  await vm.runInContext('Promise.all(pending)',harness.context);
  assert.equal(harness.instances.length,1000);assert.equal(harness.peak,4);assert.equal(harness.active,0);
});

test('PERF-02 same canonical sprite reuses one unresolved optical probe',async()=>{
  const harness=spriteHarness();
  const pending=vm.runInContext("Array.from({length:100},()=>detectSpriteScale('https://img.example/pikachu.png'))",harness.context);
  await tick();assert.equal(harness.instances.length,1);assert.ok(pending.every(promise=>promise===pending[0]));
  harness.instances[0].fail();await Promise.all(pending);
});

test('a burst of failed sprites preserves declared sizes without reading layout',()=>{
  const context=vm.createContext({document:{createElement:()=>({style:{},setAttribute(name,value){this[name]=value;}})}});
  vm.runInContext(between('function trySpriteFallback(img)','// ── SESSION PERSISTENCE'),context);
  for(let index=0;index<120;index++){
    const size=index%2?34:24;
    let replacement;
    context.trySpriteFallback({
      dataset:{fallbackLabel:'Artwork unavailable'},className:'myrow-sprite',
      get width(){throw Error('forced width measurement');},
      get height(){throw Error('forced height measurement');},
      getAttribute:key=>String(key==='width'?size:size+1),
      replaceWith:node=>{replacement=node;}
    });
    assert.equal(replacement.style.width,`${size}px`);
    assert.equal(replacement.style.height,`${size+1}px`);
    assert.equal(replacement['aria-label'],'Artwork unavailable');
  }
});

test('PERF-02 keeps cached sprite sizing and avoids blocked Pokémon Database sizing requests',async()=>{
  const harness=spriteHarness();
  const {context,instances}=harness;
  const url='https://img.pokemondb.net/sprites/home/normal/pikipek.png';
  context.url=url;
  const pending=vm.runInContext('detectSpriteScale(url)',context);
  await tick();
  const requested=instances.length;
  for(const instance of instances)instance.fail();
  const profile=await pending;
  assert.equal(requested,0);
  assert.deepEqual([profile.scale,profile.cx,profile.cy],[1.1,0.5,0.5]);
  assert.equal(vm.runInContext('Object.hasOwn(spriteScaleCache,url)',context),false);
  const remembered=vm.runInContext('spriteScaleCache[url]={scale:1.3,cx:0.45,cy:0.48,t:123}',context);
  assert.equal(await vm.runInContext('detectSpriteScale(url)',context),remembered);
  const other=vm.runInContext("detectSpriteScale('https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/731.png')",context);
  await tick();
  assert.equal(instances.length,1);
  assert.equal(instances[0]._src,'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/731.png');
  instances[0].fail();
  await other;
  const external=context.detectSpriteScale(context.SPRITE_BASE+'731.png');
  await tick();
  assert.equal(instances.length,2);
  assert.match(instances[1]._src,/^https:\/\/images\.weserv\.nl\/\?url=raw\.githubusercontent\.com%2F/);
  instances[1].fail();
  await external;
});
