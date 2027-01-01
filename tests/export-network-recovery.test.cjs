const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const app=fs.readFileSync(require('node:path').join(__dirname,'../js/app/application.js'),'utf8');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
function section(source,start,end){return source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));}
test('image export checks a stable list once after loading and rechecks after a refresh',async()=>{
  const button={setAttribute(){}},status={};
  const document={
    getElementById:id=>id==='product-share-modal'?{classList:{contains:()=>true}}:status,
    querySelector:()=>button
  };
  const ctx=vm.createContext({
    document,cur:'Owner',auth:{currentUser:{uid:'uid'}},productShareOwner:'Owner',productShareOwnerUid:'uid',
    productShareScope:'full',productShareMode:'image',productShareBackgroundSelections:new Map(),
    i18nCore:{t:key=>key,getLocale:()=>'en'},accountSyncClone:structuredClone,safeFilePart:String,
    toast(){},resetProductShareImage(){ctx.productShareImageJob=null;}
  });
  vm.runInContext(section(app,'function setShareGameLanguage(', 'function productShareCopyGuard(')+
    section(app,'async function requestProductShareImage(', 'function productShareImageDetails('),ctx);
  async function exportImage(load,changeAfterRefresh=false){
    let live=[{name:'Pikachu'}],reads=0;
    const rendered=[],delivered=[];
    ctx.productShareSnapshot=structuredClone(live);
    ctx.productShareImageJob=null;
    ctx.productScopeEntries=()=>{reads++;return live;};
    ctx.refreshProductShare=({restoring}={})=>{
      ctx.productShareSnapshot=structuredClone(ctx.productScopeEntries());
      if(restoring&&changeAfterRefresh)live=[{name:'Snom'}];
    };
    ctx.renderProductShareImage=async entries=>{
      rendered.push(entries[0].name);
      return {size:1};
    };
    ctx.deliverImageBlob=async(_blob,_filename,_title,valid)=>{
      if(valid())delivered.push(rendered[0]);
      return 'downloaded';
    };
    ctx.backgroundCatalogueLoading=null;
    ctx.backgroundRuntimeLoading=load?Promise.resolve().then(()=>{live=load(live);}):null;
    await ctx.requestProductShareImage(true);
    return {reads,rendered,delivered};
  }
  const stable=await exportImage();
  assert.deepEqual(stable.rendered,['Pikachu']);
  assert.deepEqual(stable.delivered,['Pikachu']);
  assert.deepEqual(await exportImage(entries=>entries),stable);
  const changed=await exportImage(()=>[{name:'Ditto'}]);
  assert.deepEqual(changed.rendered,['Ditto']);
  assert.deepEqual(changed.delivered,['Ditto']);
  const stale=await exportImage(()=>[{name:'Ditto'}],true);
  assert.deepEqual(stale.rendered,[]);
  assert.deepEqual(stale.delivered,[]);
});
test('CSV and Markdown preserve category and reuse localized preview category labels',async()=>{
  let copied='';
  const entries=['wishlist','dynamax','gmax'].map(category=>({name:'Bulbasaur',dn:'Bulbasaur',category,no:1,p:'H'}));
  const ctx=vm.createContext({productDeclarations:()=>({entries}),i18nCore:{t:key=>({'list.dynamax':'Dynamax','list.gigantamax':'Gigantamax','wants.title':'Wants'}[key]||key)},allData:{users:{}},cur:'Tester',copyText:async text=>{copied=text;},toast(){}});
  vm.runInContext(section(app,'function productShareCategoryLabel(','function productShareDescription('),ctx);
  vm.runInContext(section(app,'function productTextRows(){','function exportMyListCSV(){'),ctx);
  const rows=ctx.productTextRows();assert.deepEqual(Array.from(rows,x=>x.category),['wishlist','dynamax','gmax']);
  assert.deepEqual(Array.from(rows,x=>x.name),['Bulbasaur','Bulbasaur · Dynamax','Bulbasaur · Gigantamax']);
  await ctx.exportMyListMarkdown();assert.match(copied,/Bulbasaur · Dynamax/);assert.match(copied,/Bulbasaur · Gigantamax/);
  entries[1].dn='Dynamax Bulbasaur';assert.equal(ctx.productTextRows()[1].name,'Dynamax Bulbasaur');
});
function imageHarness(){
  const images=[],timers=new Map();let id=0;
  class Image{constructor(){images.push(this);}set src(v){this.url=v;}removeAttribute(){this.url='';}}
  const ctx=vm.createContext({Image,setTimeout:fn=>{timers.set(++id,fn);return id;},clearTimeout:i=>timers.delete(i)});
  vm.runInContext(section(app,'const canvasImageCache=new Map();','const canvasImageUsableCache='),ctx);
  vm.runInContext(section(app,'function drainCanvasImageQueue(){','// Load with cascading fallback'),ctx);
  return {ctx,images,timers};
}
test('full exports stop when a second projection differs from the visible preview',async()=>{
  for(const format of ['markdown','csv']){
    const entries=[{name:'Bulbasaur',category:'wishlist',p:'H',note:'preview'}];
    const events=[];
    const preview={textContent:''};
    const ctx=vm.createContext({
      cur:'Tester',productShareOwner:'Tester',productShareOwnerUid:'uid',auth:{currentUser:{uid:'uid'}},
      productShareScope:'full',productShareMode:format,productShareSnapshot:structuredClone(entries),
      allData:{users:{}},i18nCore:{t:key=>key},
      productScopeEntries:()=>entries,
      productDeclarations:()=>({entries:[{...entries[0],note:'changed'}]}),
      document:{querySelector:()=>preview,getElementById:()=>({classList:{contains:()=>true}})},
      refreshProductShare:()=>events.push('refresh'),toast:key=>events.push(key),
      copyText:async()=>events.push('copy'),Blob:class{},URL:{createObjectURL:()=>events.push('download')}
    });
    vm.runInContext(section(app,'function productShareCategoryLabel(','function productShareDescription('),ctx);
    vm.runInContext(section(app,'function exportFullProductFormat(','function refreshProductShareSearch('),ctx);
    vm.runInContext(section(app,'function productShareEntriesIfCurrent(','async function copyProductShareText('),ctx);
    vm.runInContext(section(app,'function productShareTextFor(','function previewProductShareOutput('),ctx);
    vm.runInContext(section(app,'function productTextRows(){','function clearPublicLinkFeedback('),ctx);
    preview.textContent=ctx.productShareTextFor(format,entries);
    ctx.exportFullProductFormat(format);
    await Promise.resolve();
    assert.deepEqual(events,['refresh','share.reviewChanges'],format);
  }
});
test('artwork failed requests can retry, concurrent requests deduplicate, success caches',async()=>{
  const {ctx,images}=imageHarness();const p=ctx.loadCanvasImage('a');assert.equal(ctx.loadCanvasImage('a'),p);assert.equal(images.length,1);
  images[0].onerror();assert.equal(await p,null);const retry=ctx.loadCanvasImage('a');assert.equal(images.length,2);images[1].onload();assert.equal(await retry,images[1]);assert.equal(await ctx.loadCanvasImage('a'),images[1]);assert.equal(images.length,2);
});
test('artwork concurrency is bounded and stalled requests release slots and can retry',async()=>{
  const {ctx,images,timers}=imageHarness();const tasks=Array.from({length:8},(_,i)=>ctx.loadCanvasImage('i'+i));assert.equal(images.length,6);
  [...timers.values()][0]();assert.equal(await tasks[0],null);assert.equal(images.length,7);
  images[1].onerror();assert.equal(images.length,8);for(const image of images.slice(2)){image.onload?.();}await Promise.all(tasks);
  const retry=ctx.loadCanvasImage('i0');assert.equal(images.length,9);images[8].onload();await retry;assert.equal(timers.size,0);
});
test('late single-source joins keep their original slot and timeout even when part of a fallback chain',async()=>{
  const {ctx,images,timers}=imageHarness();
  const delays=[],timer=ctx.setTimeout;
  ctx.setTimeout=(fn,ms)=>{delays.push(ms);return timer(fn);};
  ctx.productShareImageJob={reuseQueuedArt:true};
  ctx.canvasImageHasVisiblePixels=()=>true;
  vm.runInContext(section(app,'async function loadCanvasImageWithFallback(','function canvasImageHasVisiblePixels('),ctx);
  const url='assets/sprites/go/pikachu-dawn-hat.png';
  const busy=Array.from({length:6},(_,i)=>ctx.loadCanvasImage('busy'+i));
  const ahead=ctx.loadCanvasImage('ahead');
  const chain=ctx.loadCanvasImageWithFallback([url,'fallback']);
  const single=ctx.loadCanvasImageWithFallback([url]);
  images[0].onload();
  assert.equal(images[6].url,'ahead');
  images[1].onload();
  assert.equal(images[7].url,url);
  const later=ctx.loadCanvasImageWithFallback([url]);
  assert.equal(images.length,8);
  const lateSuccess=images[7].onload;
  [...timers.values()].at(-1)();
  lateSuccess();
  assert.equal(await single,null);
  assert.equal(await later,null);
  assert.equal(images[8].url,'fallback');
  images[8].onload();
  assert.equal(await chain,images[8]);
  const retry=ctx.loadCanvasImage(url);
  images[9].onload();
  assert.equal(await retry,images[9]);
  for(const image of images)image.onload?.();
  await Promise.all([...busy,ahead]);
  assert.equal(timers.size,0);
  assert.deepEqual(delays,Array(10).fill(10000));
});
test('a queued copy must be exact, local, bounded and readable, and cannot replace the shared promise',async()=>{
  const {ctx,images}=imageHarness();
  const url='assets/sprites/go/pikachu-dawn-hat.png',origin='https://local.test';
  const img={complete:true,naturalWidth:64,naturalHeight:64,currentSrc:origin+'/'+url};
  let pixels=255;
  const document={baseURI:origin+'/',querySelector:()=>img,createElement(){
    return {getContext:()=>({drawImage(){},getImageData(){
      if(pixels===null)throw Error('tainted');
      return {data:new Uint8ClampedArray(64).fill(pixels)};
    }})};
  }};
  Object.assign(ctx,{document,URL,location:{origin},productShareImageJob:{reuseQueuedArt:true}});
  vm.runInContext('const canvasImageUsableCache=new WeakMap();'+
    section(app,'async function loadCanvasImageWithFallback(','function roundedRect('),ctx);
  const busy=Array.from({length:6},(_,i)=>ctx.loadCanvasImage('busy'+i));
  const pending=ctx.loadCanvasImage(url);
  for(const change of [{complete:false},{naturalHeight:257},{naturalWidth:0},{currentSrc:origin+'/different.png'}]){
    const original={...img};
    Object.assign(img,change);
    assert.equal(ctx.copyQueuedCanvasArt(url),null);
    Object.assign(img,original);
  }
  for(pixels of [0,null])assert.equal(ctx.copyQueuedCanvasArt(url),null);
  pixels=255;
  const copy=await ctx.loadCanvasImageWithFallback([url]);
  assert.notEqual(copy,img);
  assert.equal(copy.naturalWidth,64);
  vm.runInContext(section(app,'function drawImageContain(','const imageTrimCache='),ctx);
  ctx.imageTrimBox=()=>({sx:0,sy:0,sw:64,sh:64});
  let drawn;
  const draw=()=>ctx.drawImageContain({drawImage(source){drawn=source;}},copy,0,0,64,64);
  draw();
  assert.equal(drawn,img);
  img.currentSrc=origin+'/different.png';
  draw();
  assert.equal(drawn,copy);
  assert.equal(images.length,6);
  assert.equal(ctx.loadCanvasImage(url),pending);
  for(const image of images)image.onload();
  await Promise.all(busy);
  assert.equal(await pending,images[6]);
  assert.equal(ctx.copyQueuedCanvasArt(url),null);
});
function scriptHarness(){const scripts=[];const doc={baseURI:'https://example.test/',head:{appendChild:s=>scripts.push(s)},createElement(){return {dataset:{},events:{},addEventListener(k,v){this.events[k]=v;},remove(){scripts.splice(scripts.indexOf(this),1);}};}};
  const ctx=vm.createContext({document:doc,URL});vm.runInContext(section(html,'  const loadedScripts=new Set();','  let shellLocalePromise=')+section(html,'  function absoluteScriptUrl(','  async function ensureLocale'),ctx);return {ctx,scripts};}
test('script concurrent callers await actual execution and failed loads retry',async()=>{
  const {ctx,scripts}=scriptHarness();const first=ctx.loadScript('a.js',{ordered:true});let completed=false;first.then(()=>completed=true,()=>{});
  assert.equal(ctx.loadScript('a.js'),first);await Promise.resolve();assert.equal(completed,false);assert.equal(scripts.length,1);assert.equal(scripts[0].async,false);
  scripts[0].events.error();await assert.rejects(first,/Failed to load/);assert.equal(scripts.length,0);
  const retry=ctx.loadScript('a.js');assert.equal(scripts.length,1);scripts[0].events.load();await retry;await ctx.loadScript('a.js');assert.equal(scripts.length,1);
});
test('feature loader stops before dependants after failed prerequisite, then recovers in-page',async()=>{
  const {ctx,scripts}=scriptHarness();ctx.featureAssetSources=()=>['firebaseClient.js','application.js'];
  vm.runInContext(section(html,'  async function loadFeatureScripts(){','  async function loadPublicShareScripts()'),ctx);
  const first=ctx.loadFeatureScripts();
  const scriptNodes=()=>scripts.filter(s=>s.src);
  assert.equal(scriptNodes().length,1);assert.match(scriptNodes()[0].src,/firebaseClient/);
  scriptNodes()[0].events.error();await assert.rejects(first,/Failed to load/);assert.equal(scriptNodes().length,0);
  const retry=ctx.loadFeatureScripts();assert.equal(scriptNodes().length,1);assert.equal(new URL(scriptNodes()[0].src).searchParams.get('retry'),'1');scriptNodes()[0].events.load();await Promise.resolve();
  assert.equal(scriptNodes().length,2);assert.match(scriptNodes()[1].src,/application/);scriptNodes()[1].events.load();await retry;
  assert.ok(scriptNodes().every(s=>s.async===false));
});
test('full app readiness rejects missing initialization and failed boot sentinels',async()=>{
  const ctx=vm.createContext({window:{}});vm.runInContext(section(html,'  async function confirmFullAppReady(){','  async function loadPublicShareScripts()'),ctx);
  await assert.rejects(ctx.confirmFullAppReady(),/did not start/);
  ctx.window.__pogoAppReadyPromise=Promise.resolve(true);await assert.rejects(ctx.confirmFullAppReady(),/did not complete/);
  ctx.window.__pogoBootComplete=true;assert.equal(await ctx.confirmFullAppReady(),true);
});
test('clearing share art skips legacy resolution and still resets the preview',()=>{
  const events=[];
  const ctx=vm.createContext({
    productShareSnapshot:[{name:'Bulbasaur',key:'first'}],
    productShareBackgroundSelections:new Map(),
    backgroundExportCatalog:{records:[{id:'valid'},{id:'other'}]},
    backgroundCatalogueReady:()=>true,
    productShareBackgroundChoices:()=>{
      events.push('resolve');
      return ctx.backgroundExportCatalog.records.filter(record=>record.id!=='other');
    },
    resetProductShareImage:()=>events.push('reset'),
    previewProductShareOutput:()=>events.push('preview')
  });
  vm.runInContext(section(app,'function selectProductShareBackground(','function renderProductShareBackgroundChoices(')
    +section(app,'function productSelectionKey(','function productScopeEntries('),ctx);
  const key=ctx.productSelectionKey(ctx.productShareSnapshot[0]);
  ctx.selectProductShareBackground(0,'valid');
  assert.equal(ctx.productShareBackgroundSelections.get(key),'valid');
  events.length=0;
  ctx.selectProductShareBackground(0,'');
  assert.equal(ctx.productShareBackgroundSelections.has(key),false);
  assert.deepEqual(events,['reset','preview']);
  ctx.selectProductShareBackground(0,'other');
  assert.equal(ctx.productShareBackgroundSelections.has(key),false);
  ctx.backgroundExportCatalog.records.push({id:''});
  ctx.selectProductShareBackground(0,'');
  assert.equal(ctx.productShareBackgroundSelections.get(key),'');
});
