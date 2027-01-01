const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');

test('image export trims exact alpha edges and keeps the full image on failed readback',()=>{
  const app=fs.readFileSync(path.join(root,'js/app/application.js'),'utf8');
  let reads=0;
  const document={createElement(){
    let image;
    return {getContext:()=>({
      drawImage(img){image=img;},
      getImageData(){
        reads++;
        if(image.blocked)throw Error('Readback unavailable');
        return {width:image.naturalWidth,height:image.naturalHeight,data:image.data};
      }
    })};
  }};
  const code=app.slice(app.indexOf('function drawImageContain('),app.indexOf('function drawSpriteFallback('));
  const {drawImageContain,imageTrimBox}=vm.runInNewContext(code+'\n({drawImageContain,imageTrimBox})',{document});
  const image=(width,height,pixels)=>{
    const data=new Uint8ClampedArray(width*height*4);
    for(const [x,y,alpha] of pixels)data[(y*width+x)*4+3]=alpha;
    return {naturalWidth:width,naturalHeight:height,data};
  };
  const bounds=img=>({...imageTrimBox(img)});
  for(const [x,y] of [[0,0],[0,4],[6,0],[6,4],[3,2]]){
    assert.deepEqual(bounds(image(7,5,[[x,y,11]])),{sx:x,sy:y,sw:1,sh:1});
  }
  const sparse=image(7,5,[[0,0,10],[4,1,11],[1,2,255],[5,3,128],[6,4,10]]);
  assert.deepEqual(bounds(sparse),{sx:1,sy:1,sw:5,sh:3});
  let draw;
  const before=reads;
  drawImageContain({drawImage(...args){draw=args;}},sparse,10,20,100,100);
  assert.equal(reads,before);
  assert.deepEqual(draw.slice(0,5),[sparse,1,1,5,3]);
  assert.ok(Math.abs(draw[5]-14)<1e-9&&Math.abs(draw[6]-42.4)<1e-9);
  assert.ok(Math.abs(draw[7]-92)<1e-9&&Math.abs(draw[8]-55.2)<1e-9);
  assert.deepEqual(bounds(image(1,5,[[0,1,11],[0,3,20]])),{sx:0,sy:1,sw:1,sh:3});
  assert.deepEqual(bounds(image(5,1,[[2,0,11],[4,0,20]])),{sx:2,sy:0,sw:3,sh:1});
  const full={sx:0,sy:0,sw:7,sh:5};
  assert.deepEqual(bounds(image(7,5,[[1,2,10]])),full);
  assert.deepEqual(bounds({...sparse,blocked:true}),full);
  assert.deepEqual(bounds({naturalWidth:0,naturalHeight:5}),{sx:0,sy:0,sw:1,sh:5});
});

function imageHarness(locale='en'){
  const drawn=[],artRequests=[],window={};
  const context=vm.createContext({window,Date,Promise,Intl});
  for(const file of ['js/i18n/locales/en.js',`js/i18n/locales/${locale}.js`,'js/domain/priorityValues.js','js/domain/publicPokemonDex.js','js/domain/pokemonSearchTerms.js','js/domain/pokemonEntryRules.js']){
    vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context,{filename:file});
  }
  const ctx={font:'',fillStyle:'',strokeStyle:'',lineWidth:1,textAlign:'left',scale(){},fillRect(){},strokeRect(){},measureText(text){return{width:String(text).length*6};},fillText(text,x,y){drawn.push({text:String(text),x,y});}};
  const canvas={width:0,height:0,getContext(){return ctx;},toBlob(done){this.renderedWidth=this.width;this.renderedHeight=this.height;done({type:'image/png',size:1024});}};
  const t=(key,values={})=>String(window.PogoLocales[locale][key]||key).replace(/\{(\w+)\}/g,(_,name)=>String(values[name]??''));
  Object.assign(context,{
    PogoDomain:window.PogoDomain,productShareBackgroundSelections:new Map(),
    maxTypeForEntry:window.PogoDomain.pokemonEntryRules.maxTypeForEntry,
    i18nCore:{t,getLocale:()=>locale},
    document:{createElement(){return canvas;}},
    entrySpriteUrl(entry,name,gender){artRequests.push({name,gender,catalogId:entry.catalogId});return entry.spriteUrl||name;},
    exportSpriteFallbackUrls:entry=>entry,
    loadCanvasImageWithFallback:async entry=>entry.noArt?null:entry,
    drawImageContain(_ctx,entry,x,y){drawn.push({image:entry.name,x,y});},
    drawFittedText(_ctx,text,x,y){drawn.push({text:String(text),x,y,fitted:true});},
    wantSectionLabel:(section,options)=>window.PogoDomain.priorityValues.wantSectionLabel(section,t,options)
  });
  const source=fs.readFileSync(path.join(root,'js/app/application.js'),'utf8');
  vm.runInContext(source.slice(source.indexOf('function maxPresentationType('),source.indexOf('const MAX_CLOUD_URL=')),context);
  vm.runInContext(source.slice(source.indexOf('function catalogueVariantReleaseLabel('),source.indexOf('function refreshCombinedShinyAvailability(')),context);
  vm.runInContext(source.slice(source.indexOf('function productSelectionKey('),source.indexOf('\nfunction ',source.indexOf('function productSelectionKey(')+1)),context);
  const start=source.indexOf('function productShareCategoryLabel('),end=source.indexOf('\nfunction refreshAll()',start);
  assert.ok(start>=0&&end>start);
  vm.runInContext(source.slice(start,end),context);
  return{context,drawn,artRequests,canvas,t};
}

const entry=(name,values={})=>({name,dn:name,intent:'lf',p:'',...values});
const fixture=()=>[
  entry('Pikachu',{p:'H',shiny:true,gender:'f',note:'Saturday'}),
  entry('Polteageist',{p:'H',mod:'Antique',lucky:true,xxl:true}),
  entry('Raichu (Alolan)',{p:'M',gender:'m',catalogId:'raichu-alolan'}),
  entry('Snom',{p:'L'}),
  entry('Pikachu',{lucky:true}),
  entry('Eevee',{xxl:true}),
  entry('Flabébé',{xxs:true}),
  entry('Minior (Red)',{shiny:true}),
  entry('Pumpkaboo',{lucky:true,xxl:true}),
  entry('Unmapped',{noArt:true,mod:'Exact costume',note:'Keep this note'})
];

test('active export uses ordered priority and exact special sections without losing distinct wants',async()=>{
  const {context,drawn,artRequests,canvas}=imageHarness();
  const entries=fixture(),before=JSON.stringify(entries);
  await context.renderProductShareImage(entries,'Fixture');
  assert.equal(JSON.stringify(entries),before);
  assert.equal(canvas.renderedWidth,1800);
  const text=drawn.filter(item=>'text' in item);
  for(const label of ['High','Medium','Low','Lucky','XXL','XXS','Special trades','Lucky · XXL','Priority not set']){
    const headers=text.filter(item=>item.text===label&&item.fitted);
    assert.equal(headers.length,1,label);
  }
  for(const label of ['High','Medium','Low'])assert.equal(text.filter(item=>item.text===label).length,1,label);
  const priorityY=['High','Medium','Low'].map(label=>text.find(item=>item.text===label).y);
  assert.ok(priorityY[0]<priorityY[1]&&priorityY[1]<priorityY[2]);
  const lucky=text.find(item=>item.text==='Lucky'&&item.fitted),combo=text.find(item=>item.text==='Lucky · XXL'&&item.fitted);
  assert.equal(lucky.y,combo.y,'small special sections share a compact band');
  assert.ok(lucky.x<combo.x,'special sections retain separate headings');
  assert.equal(drawn.filter(item=>item.image==='Pikachu').length,2,'priority and Lucky declarations both survive');
  const imageNames=drawn.filter(item=>item.image).map(item=>item.image);
  assert.equal(imageNames.length,entries.length-1);
  assert.ok(text.some(item=>item.text==='Unmapped'),'missing art still names the entry');
  assert.ok(text.some(item=>item.text==='Art unavailable'),'missing exact art is explicit');
  assert.ok(text.map(item=>item.text).join(' ').includes('Antique'));
  assert.ok(text.map(item=>item.text).join(' ').includes('Alolan'));
  assert.equal(text.filter(item=>item.text==='✦').length,0,'Shiny artwork carries the visual state without a duplicate marker');
  assert.ok(text.some(item=>item.text.includes('♀')));
  assert.ok(text.some(item=>item.text.includes('♂')));
  assert.ok(artRequests.some(item=>item.catalogId==='raichu-alolan'&&item.gender==='m'));
  assert.ok(text.every(item=>item.y<canvas.renderedHeight/2),'all exact details fit within the exported image');
  assert.ok(!text.some(item=>item.text==='Other'||item.text==='Needs priority'||/Top want/.test(item.text)));
});

test('image details suppress only flags already supplied by the special section',()=>{
  const {context}=imageHarness();
  const wanted=entry('Pikachu',{p:'H',lucky:true,xxl:true,gender:'f',mod:'Antique',note:'Keep note'});
  assert.equal(context.productShareImageDetails(wanted,{priority:'H',flags:[]}), '♀ · Antique · Lucky · XXL · Keep note');
  assert.equal(context.productShareImageDetails({...wanted,p:''},{priority:'',flags:['lucky','xxl']}),'♀ · Antique · Keep note');
  assert.equal(context.productShareImageDetails(entry('Charmander',{category:'dynamax'}),{priority:'M',flags:[]}),'Dynamax');
  assert.equal(context.productShareImageDetails(entry('Charizard',{category:'gmax'}),{priority:'L',flags:[]}),'Gigantamax');
  assert.equal(context.productShareImageDetails(entry('Eevee',{gender:'f',mod:'F'}),{priority:'M',flags:[]}),'♀');
  assert.equal(context.productShareImageDetails(entry('Eevee',{mod:'M'}),{priority:'H',flags:[]}),'♂');
  assert.equal(context.productShareImageDetails(entry('Eevee',{gender:'f',mod:'F, Antique'}),{priority:'M',flags:[]}),'♀ · F, Antique');
});

for(const locale of ['en','ja','es','de'])test(`export and workflow terminology follow ${locale} without changing stored priorities`,async()=>{
  const {context,drawn,t}=imageHarness(locale);
  await context.renderProductShareImage(fixture(), 'Fixture');
  for(const key of ['priority.high','priority.medium','priority.low','workflow.priorityNotSet']){
    assert.equal(drawn.filter(item=>item.text===t(key)&&item.fitted).length,1,key);
  }
  assert.equal(t('phase2.top'),t('priority.high'));
  assert.equal(t('phase2.topWant'),t('priority.high'));
  const en=imageHarness().context.window.PogoLocales.en,own=context.window.PogoLocales[locale];
  for(const key of Object.keys(en).filter(key=>key.startsWith('workflow.'))){
    assert.ok(own[key],key);
    assert.deepEqual([...own[key].matchAll(/\{\w+\}/g)].map(match=>match[0]).sort(),[...en[key].matchAll(/\{\w+\}/g)].map(match=>match[0]).sort(),key);
  }
});

test('mixed special section image preserves shiny-only requirement even without artwork',()=>{
  const {context}=imageHarness();const section={priority:'',flags:['shiny']};
  assert.equal(context.productShareImageDetails(entry('Groudon',{no:383,shiny:true,noArt:true}),section),'Shiny only');
  assert.equal(context.productShareImageDetails(entry('Groudon',{no:383,shiny:false,noArt:true}),section),'');
});

test('oversized full list keeps all entries and renders within the mobile pixel budget',async()=>{
  const {context,drawn,canvas}=imageHarness();
  const entries=Array.from({length:480},(_,i)=>entry('Entry '+i,{p:'H',note:'An exact long note to wrap '.repeat(4)}));
  await context.renderProductShareImage(entries,'Fixture');
  assert.ok(canvas.renderedWidth<1800);
  assert.ok(canvas.renderedWidth*canvas.renderedHeight<=12000000);
  assert.equal(drawn.filter(x=>/^Entry [0-9]+$/.test(x.text)).length,480);
  assert.equal(canvas.width,0);
});

test('sparse export fills each section and retains Max form words after shortening the name',async()=>{
  const {context,drawn,canvas}=imageHarness();
  const entries=[
    entry('Bulbasaur (Dynamax)',{p:'M',category:'dynamax'}),
    entry('Charizard (Gigantamax)',{category:'gmax'}),
    entry('Spinda (Form 7)',{shiny:true,note:'First line\u2028Second line'}),
    entry('Pikachu',{shiny:true})
  ];
  context.loadCanvasImage=async()=>null;
  await context.renderProductShareImage(entries,'Fixture');
  assert.equal(canvas.renderedWidth,944);
  const lines=drawn.filter(row=>row.text).map(row=>row.text);
  for(const value of ['Bulbasaur','Dynamax','Charizard','Gigantamax','First line','Second line']){
    assert.equal(lines.filter(line=>line===value).length,1,value);
  }
  const geometry=context.layoutProductShareImage(entries,canvas.getContext('2d'));
  for(const row of geometry.rows){
    const end=row.items.at(-1).x+row.cellWidth;
    assert.equal(end,geometry.width-geometry.padding);
    assert.ok(row.items.every(item=>item.top+item.height<=geometry.height));
  }
});

test('over-budget exports stop before any artwork lookup',async()=>{
  const {context,artRequests,canvas}=imageHarness();
  const entries=Array.from({length:2000},(_,i)=>entry('Entry '+i,{p:'H',note:'Notes '.repeat(25)}));
  await assert.rejects(context.renderProductShareImage(entries,'Fixture'),/export.imageTooLarge/);
  assert.deepEqual(artRequests,[]);
  assert.equal(canvas.renderedWidth,undefined);
});

test('legacy category markers survive PNG export while the same plain species stays unmarked',async()=>{
  const {context,drawn}=imageHarness();
  const entries=[entry('Bulbasaur',{p:'M'}),entry('Bulbasaur',{p:'H',category:'dynamax'}),entry('Charizard',{p:'H',category:'gmax'})];
  const copy=structuredClone(entries);
  context.loadCanvasImage=async name=>({name});
  await context.renderProductShareImage(entries,'Local fixture');
  assert.deepEqual(drawn.filter(r=>r.image?.endsWith('.png')).map(r=>r.image).sort(),[
    'assets/dynamax-symbol.png','assets/gigantamax-symbol.png'
  ]);
  assert.deepEqual(entries,copy);
});

function backgroundImageHarness(){
  const {context}=imageHarness();
  const source=fs.readFileSync(path.join(root,'js/app/application.js'),'utf8');
  context.structuredClone=structuredClone;
  vm.runInContext(fs.readFileSync(path.join(root,'js/domain/backgroundPersistence.js'),'utf8'),context);
  vm.runInContext(source.slice(source.indexOf('function createShareBackgroundIndex('),source.indexOf('function selectProductShareBackground(')),context);
  vm.runInContext(require('./helpers/application-source.cjs').appFunction('currentCatalogInputs'),context);
  const entries=['Pikachu','Eevee','Snom','Gible'].map((name,i)=>entry(name,{
    key:name,category:'wishlist',p:'H',...(i===1?{catalogId:name}:{})
  }));
  const selections=new Map(entries.map(e=>[context.productSelectionKey(e),'event']));
  const catalog=prefix=>Object.freeze({records:Object.freeze(entries.map(({name})=>Object.freeze({
    id:'event',catalogId:name,category:'wishlist',shiny:false,url:'assets/backgrounds/'+prefix+name+'.png'
  })))});
  const requests=[];
  Object.assign(context,{
    DB:{wishlist:[],dynamax:[],gmax:[],costumes:[]},
    LEGENDARY_AVATAR_ENTRIES:[],EXTRA_FORM_ENTRIES:[],EXTRA_COSTUME_ENTRIES:[],
    MAX_TYPE_LABELS:{dynamax:'Dynamax'},UNTRADEABLE_MYTHICAL_NAMES:new Set(),
    backgroundExportCatalog:catalog('old-'),
    backgroundCatalogueReady:()=>true,
    pokemonCatalogDomain:{verifiedMissingEntries:[],normalizeCatalogKey:name=>name,decorateCatalogEntry:row=>row},
    listSource:()=>entries.map(({name})=>({name,catalogId:name})),
    loadCanvasImage:async url=>{requests.push(url);return{name:url};}
  });
  return {context,entries,selections,catalog,requests};
}

test('image exports only index repeated choices from supported catalogs',async()=>{
  const {context,entries,selections,requests}=backgroundImageHarness();
  const build=context.createShareBackgroundIndex;
  let builds=0;
  context.createShareBackgroundIndex=()=>{builds++;return build();};
  const one=new Map([[context.productSelectionKey(entries[0]),'event']]);
  await context.renderProductShareImage(entries,'Fixture',one);
  assert.equal(builds,0);
  assert.deepEqual(requests,['assets/backgrounds/old-Pikachu.png']);
  requests.length=0;
  await context.renderProductShareImage(entries,'Fixture',selections);
  assert.equal(builds,1);
  assert.deepEqual(requests.slice().sort(),entries.map(e=>'assets/backgrounds/old-'+e.name+'.png').sort());
  context.backgroundExportCatalog={records:context.backgroundExportCatalog.records.map(row=>({...row}))};
  await context.renderProductShareImage(entries,'Fixture',selections);
  assert.equal(builds,1);
  context.backgroundExportCatalog={records:Object.freeze([...context.backgroundExportCatalog.records])};
  await context.renderProductShareImage(entries,'Fixture',selections);
  assert.equal(builds,1);
});

test('image choices use the current catalog after pending sprite loads',async()=>{
  const {context,entries,selections,catalog,requests}=backgroundImageHarness();
  let release;
  const pending=new Promise(resolve=>{release=resolve;});
  context.loadCanvasImageWithFallback=async e=>e.name==='Gible'?pending:e;
  const task=context.renderProductShareImage(entries,'Fixture',selections);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(requests.length,3);
  context.backgroundExportCatalog=catalog('new-');
  release(entries[3]);
  await task;
  assert.equal(requests.at(-1),'assets/backgrounds/new-Gible.png');
  context.backgroundCatalogueReady=()=>false;
  await assert.rejects(context.renderProductShareImage(entries,'Fixture',selections),/export.imageBackgroundUnavailable/);
});

test('unresolved or failed selected backgrounds still reject the image',async()=>{
  const {context,entries,selections}=backgroundImageHarness();
  context.loadCanvasImage=async()=>null;
  await assert.rejects(context.renderProductShareImage(entries,'Fixture',selections),/export.imageBackgroundUnavailable/);
  const original=context.listSource;
  context.listSource=()=>[...original(),{name:'Snom',catalogId:'different'}];
  context.loadCanvasImage=async url=>({name:url});
  await assert.rejects(context.renderProductShareImage(entries,'Fixture',selections),/export.imageBackgroundUnavailable/);
});

for(const change of ['replacement','in-place edit'])test('late legacy art rejects a newly ambiguous name after '+change,async()=>{
  const {context,entries,selections,requests}=backgroundImageHarness();
  let release;
  const pending=new Promise(resolve=>{release=resolve;});
  context.loadCanvasImageWithFallback=async e=>e.name==='Gible'?pending:e;
  const original=context.listSource;
  if(change==='in-place edit')context.listSource=()=>[...original(),...context.DB.wishlist];
  const rendering=context.renderProductShareImage(entries,'Fixture',selections);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(requests.length,3);
  const conflict={name:'Gible',catalogId:'other_gible'};
  if(change==='replacement')context.listSource=()=>[...original(),conflict];
  else context.DB.wishlist.push(conflict);
  release(entries[3]);
  await assert.rejects(rendering,/export.imageBackgroundUnavailable/);
  assert.equal(requests.length,3);
});
