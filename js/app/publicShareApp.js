(function(global){
  'use strict';

  const FIREBASE_SDK='https://www.gstatic.com/firebasejs/10.12.2';
  const APP_CHECK_SITE_KEY='6Lc6-X8tAAAAAI-MY4WdeI8RV-njpbiFX5mFjDbz';
  const LIST_TYPES=Object.freeze(['wishlist','dynamax','gmax','costumes']);
  const LIST_KEYS=Object.freeze({wishlist:'list.wishlist',dynamax:'list.dynamax',gmax:'list.gigantamax',costumes:'list.others'});
  const SECTION_PAGE_SIZE=80;
  const diagnostics={mode:'anonymous-public-share',authSdkRequested:false,privateReads:0,readPaths:[],events:[]};
  const wants=global.PogoUi.wantsView;
  const state={browse:{priority:'all',q:''},request:null,snapshot:null,backgroundRows:[],type:'wishlist',status:'idle',collapsedSections:new Set(),sectionLimits:Object.create(null)};
  let backgroundCatalogPromise=null;
  const mountedRows=new WeakMap();
  const spriteOptical=(()=>{
    const CACHE_KEY='pogoPublicSpriteOptical_v1',TARGET_FILL=0.78,MAX_SCALE=2.8,MAX_CACHE_ENTRIES=500,CONCURRENCY=2;
    const queue=[],inflight=new Map();let active=0,cache={},saveTimer=null,unsaved=0;
    try{cache=JSON.parse(global.localStorage?.getItem(CACHE_KEY)||'{}')||{};}catch{}

    function fallbackScale(url){
      if(String(url).includes('/assets/sprites/go/'))return 1.05;
      if(String(url).includes('pokemondb.net'))return 1.1;
      if(String(url).includes('/other/home/'))return 1;
      return 1.2;
    }
    function save(){
      if(!unsaved)return;
      clearTimeout(saveTimer);saveTimer=null;unsaved=0;
      try{
        const keys=Object.keys(cache);
        if(keys.length>MAX_CACHE_ENTRIES){
          keys.sort((a,b)=>(cache[a]?.t||0)-(cache[b]?.t||0));
          for(const key of keys.slice(0,keys.length-MAX_CACHE_ENTRIES))delete cache[key];
        }
        global.localStorage?.setItem(CACHE_KEY,JSON.stringify(cache));
      }catch{}
    }
    // Keep probe results available immediately, but bound pending writes by
    // both batch size and elapsed time when a long queue is still loading.
    function remember(url,entry){
      cache[url]=entry;
      unsaved++;
      if(unsaved>=64||(!queue.length&&active===1))save();
      else if(saveTimer===null)saveTimer=setTimeout(save,250);
    }
    global.addEventListener('pagehide',save);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)save();});
    function apply(img,entry){
      if(!img||!entry)return;
      const scale=Math.max(1,Math.min(MAX_SCALE,Number(entry.scale)||1));
      img.style.transform=`scale(${scale})`;
      img.style.transformOrigin=`${Math.round((entry.cx??0.5)*1000)/10}% ${Math.round((entry.cy??0.5)*1000)/10}%`;
      img.dataset.opticalReady='true';
    }
    function analyze(url){
      return new Promise(resolve=>{
        const image=new Image();image.crossOrigin='anonymous';
        const fallback=()=>({scale:fallbackScale(url),cx:0.5,cy:0.5,t:Date.now()});
        let timedOut=false;
        const timeout=setTimeout(()=>{timedOut=true;resolve(fallback());},5000);
        image.onerror=()=>{clearTimeout(timeout);resolve(fallback());};
        image.onload=()=>{
          if(timedOut)return;
          clearTimeout(timeout);let scale=fallbackScale(url),cx=0.5,cy=0.5;
          try{
            const width=image.naturalWidth||1,height=image.naturalHeight||1;
            const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
            const context=canvas.getContext('2d',{willReadFrequently:true});context.drawImage(image,0,0);
            const pixels=context.getImageData(0,0,width,height).data;
            let top=height,bottom=-1,left=width,right=-1;
            // Find the outer rows in RGBA order, then probe only those rows for the column edges.
            const stride=width*4,limit=stride*height;
            let first=3;
            for(;first<limit;first+=4)if(pixels[first]>60)break;
            if(first<limit){
              let last=limit-1;
              for(;last>first;last-=4)if(pixels[last]>60)break;
              top=Math.floor(first/stride);bottom=Math.floor(last/stride);
              const start=top*stride+3,end=(bottom+1)*stride;
              left=0;right=width-1;
              leftEdge:for(;left<width;left++){
                for(let i=start+left*4;i<end;i+=stride)if(pixels[i]>60)break leftEdge;
              }
              rightEdge:for(;right>=left;right--){
                for(let i=start+right*4;i<end;i+=stride)if(pixels[i]>60)break rightEdge;
              }
            }
            if(right>=left&&bottom>=top){
              const fill=Math.max(right-left+1,bottom-top+1)/Math.max(width,height);
              scale=fill>0.08?Math.min(MAX_SCALE,Math.max(1,TARGET_FILL/fill)):fallbackScale(url);
              cx=((left+right+1)/2)/width;cy=((top+bottom+1)/2)/height;
            }
          }catch{}
          resolve({scale:Math.round(scale*100)/100,cx:Math.round(cx*1000)/1000,cy:Math.round(cy*1000)/1000,t:Date.now()});
        };
        image.src=new URL(url,document.baseURI).href;
      });
    }
    function drain(){
      while(active<CONCURRENCY&&queue.length){
        const task=queue.shift();active++;
        analyze(task.url).then(entry=>{remember(task.url,entry);task.resolve(entry);})
          .finally(()=>{active--;inflight.delete(task.url);drain();});
      }
    }
    function detect(url){
      if(cache[url])return Promise.resolve(cache[url]);
      if(inflight.has(url))return inflight.get(url);
      let resolveTask;const promise=new Promise(resolve=>{resolveTask=resolve;});
      inflight.set(url,promise);queue.push({url,resolve:resolveTask});drain();return promise;
    }
    const pending=new Set();
    function releaseDetached(){
      if(typeof WeakRef!=='function')return;
      for(const consumer of pending){
        if(consumer.img.isConnected===false){
          consumer.ref=new WeakRef(consumer.img);
          consumer.img=null;
          pending.delete(consumer);
        }
      }
    }
    function normalizeImage(img){
      const url=img?.dataset?.srcKey||img?.getAttribute?.('src')||'';
      if(!url)return Promise.resolve(null);
      if(cache[url]){apply(img,cache[url]);return Promise.resolve(cache[url]);}
      const consumer={img};
      pending.add(consumer);
      img=null;
      return detect(url).then(entry=>{
        pending.delete(consumer);
        const target=consumer.img||consumer.ref?.deref();
        if(target&&(target.dataset.srcKey||target.getAttribute('src'))===url)apply(target,entry);
        return entry;
      },error=>{pending.delete(consumer);throw error;});
    }
    function observe(container=document){
      if(!container)return;
      if(container.id==='share-list-out')releaseDetached();
      container.querySelectorAll?.('img[data-optical-sprite]').forEach(img=>{if(img.complete&&img.naturalWidth>1)normalizeImage(img);});
      if(document.documentElement.dataset.spriteOpticalObserved)return;
      document.documentElement.dataset.spriteOpticalObserved='true';
      document.addEventListener('load',event=>{if(event.target?.matches?.('img[data-optical-sprite]'))normalizeImage(event.target);},true);
    }
    return Object.freeze({TARGET_FILL,MAX_SCALE,CONCURRENCY,detect,normalizeImage,observe,releaseDetached});
  })();
  global.__pogoPublicShareDiagnostics=diagnostics;

  function core(){return global.PogoI18n?.core;}
  function t(key,params={}){return core()?.t(key,params)||key;}
  function esc(value){return global.PogoUtils.textSafety.escHtml(value);}
  function attr(value){return global.PogoUtils.textSafety.escAttr(value);}
  function translate(root=document){
    root.querySelectorAll('[data-i18n]').forEach(node=>{node.textContent=t(node.dataset.i18n);});
    root.querySelectorAll('[data-i18n-placeholder]').forEach(node=>{node.placeholder=t(node.dataset.i18nPlaceholder);});
    root.querySelectorAll('[data-i18n-aria-label]').forEach(node=>{node.setAttribute('aria-label',t(node.dataset.i18nAriaLabel));});
    document.documentElement.lang=core().getLocale();
  }
  function initials(value){
    const parts=String(value||'').trim().split(/\s+/).filter(Boolean);
    return(parts.length>1?parts.slice(0,2).map(part=>part[0]):[parts[0]?.slice(0,2)]).join('').toUpperCase()||'?';
  }
  function hidePrivateShell(){
    for(const id of ['app','login-pg','config-pg']){
      const node=document.getElementById(id);if(node){node.style.display='none';node.setAttribute('aria-hidden','true');}
    }
    document.getElementById('preauth-pg')?.setAttribute('hidden','');
    document.getElementById('share-view')?.classList.add('active');
  }
  function detachPublicBrowse(){
    document.getElementById('aw-browse')?.remove();
    const out=document.getElementById('share-list-out');
    if(out){
      out._browseController?.abort();
      delete out._browseController;
    }
  }
  function publicError(message,detail='share.publicTryAgain'){
    detachPublicBrowse();
    state.snapshot=null;state.backgroundRows=[];document.getElementById('share-list-tabs')?.replaceChildren();
    wants.shareNoticeHeader(state.request?.username||'',false);
    const out=document.getElementById('share-list-out');
    if(out)out.innerHTML=`<div class="empty empty-state public-share-empty" role="status"><div class="empty-i" aria-hidden="true"></div><h3 data-i18n="${attr(message)}">${esc(t(message))}</h3><p data-i18n="${attr(detail)}">${esc(t(detail))}</p><button type="button" class="btn btn-secondary" data-i18n="share.publicRetry" data-public-share-action="retry">${esc(t('share.publicRetry'))}</button></div>`;
  }
  function loadingShell(username){
    detachPublicBrowse();
    hidePrivateShell();translate(document);
    wants.shareNoticeHeader(username,true);
    const tabs=document.getElementById('share-list-tabs');if(tabs)tabs.replaceChildren();
    const out=document.getElementById('share-list-out');
    if(out)out.innerHTML=`<div class="empty public-share-empty" role="status"><div class="empty-icon public-share-spinner" aria-hidden="true">◌</div><h3 data-i18n="trainer.profileLoading">${esc(t('trainer.profileLoading'))}</h3><p data-i18n="trainer.profileLoadingHelp">${esc(t('trainer.profileLoadingHelp'))}</p></div>`;
    const back=document.querySelector('#share-view .share-back-link');
    if(back){back.href=new URL('./',location.href).href;back.textContent=t('share.backToApp');}
  }
  function entryModel(value){
    const encoded=typeof value==='string'?global.PogoDomain.priorityValues.parsePri(value):{};
    const raw=value&&typeof value==='object'?value:{};
    const parsed=typeof raw.value==='string'?global.PogoDomain.priorityValues.parsePri(raw.value):encoded;
    const p=String(raw.p||parsed.p||'').toUpperCase();
    return{
      p:['H','M','L'].includes(p)?p:'',mod:String(raw.mod??parsed.mod??'').trim(),
      lucky:raw.lucky===true||parsed.lucky===true,shiny:raw.shiny===true||parsed.shiny===true,
      xxl:raw.xxl===true||parsed.xxl===true,xxs:raw.xxs===true||parsed.xxs===true,
      backgroundId:raw.isBackgroundV2===true?String(raw.backgroundId||''):''
    };
  }

  function backgroundName(catalogId){
    const intrinsic=global.BackgroundEditorAdapter?.intrinsicBinding(catalogId);
    if(intrinsic)return intrinsic.name;
    const reviewed=global.PogoDomain.pokemonCatalog?.VERIFIED_IDENTITIES?.find(row=>row.catalogId===catalogId);
    if(reviewed)return reviewed.primary;
    const match=/^pokemon:[0-9]+:(?:standard|dynamax|gmax):legacy:([^:]+)$/.exec(catalogId||'');
    if(!match)return'';
    try{return decodeURIComponent(match[1]);}catch{return'';}
  }
  async function backgroundCatalog(){
    if(!backgroundCatalogPromise)backgroundCatalogPromise=(async()=>{
      const response=await fetch('data/background-runtime-catalog.json?v='+encodeURIComponent(global.__POGO_RELEASE_ID),{cache:'force-cache'});
      if(!response.ok)throw Error('background-catalogue-unavailable');
      const data=await response.json();
      // Reuse names only within this synchronous read. Each record still needs validation.
      const names=new Map();
      const catalog=global.BackgroundEditorAdapter.readCatalogue(data,{
        resolveEntry:id=>{
          if(names.has(id))return names.get(id);
          const name=backgroundName(id);
          const resolved=name?{name}:null;
          names.set(id,resolved);
          return resolved;
        }
      });
      if(!catalog.loaded||catalog.releaseScope!=='verified-subset')throw Error('background-catalogue-unavailable');
      // Index the validated catalogue once for both validation and rendering,
      // retaining the original order of gender-specific and neutral records.
      const recordsById=new Map();
      for(const record of catalog.records){
        if(!recordsById.has(record.catalogId))recordsById.set(record.catalogId,[]);
        // Keep only fields used by the public reader. The bucket already holds the catalog ID.
        const {id,shiny,category,gender,label,url}=record;
        recordsById.get(record.catalogId).push(Object.freeze({id,shiny,category,gender,label,url}));
      }
      return recordsById;
    })().catch(error=>{backgroundCatalogPromise=null;throw error;});
    return backgroundCatalogPromise;
  }
  async function resolveBackgroundRows(snapshot,databaseSdk,database,isCurrent){
    if(snapshot.version!==3)return[];
    const recordsById=await backgroundCatalog();
    // A newer notification can arrive while this one awaits the shared catalogue.
    if(isCurrent&&!isCurrent())return [];
    const matches=row=>{
      const category=row.catalogId.includes(':dynamax:')?'dynamax':row.catalogId.includes(':gmax:')?'gmax':'wishlist';
      return (recordsById.get(row.catalogId)||[]).filter(record=>record.id===row.backgroundId&&
        record.shiny===row.shiny&&record.category===category&&(!record.gender||record.gender===row.gender));
    };
    const protocol=global.BackgroundProtocol.createProtocol({token:snapshot.backgroundRef,db:()=>{throw Error('read-only');},isEligible:row=>matches(row).length>0});
    const rows=await global.BackgroundEditorAdapter.readV3({snapshot,validateEntries:protocol.validate,readPublic:async path=>{
      diagnostics.events.push('read:current-public-background');
      const value=await databaseSdk.get(databaseSdk.ref(database,path));
      return value.exists()?value.val():null;
    }});
    return rows.map(row=>{
      const choices=matches(row),art=choices.find(record=>record.gender===row.gender)||choices.find(record=>!record.gender),name=backgroundName(row.catalogId);
      if(!art||!name)throw Error('background-identity-unavailable');
      const declaration=global.PogoDomain.publicSharePublication.publicDeclarations([{intent:'lf',category:art.category,name,p:row.priority,mod:row.variant,gender:row.gender,backgroundId:row.backgroundId,note:row.note,lucky:row.lucky,shiny:row.shiny,xxl:row.xxl,xxs:row.xxs}])[0];
      return{...declaration,sortOrder:row.sortOrder,isBackgroundV2:true,backgroundArt:{label:art.label,url:art.url}};
    });
  }


  function spriteHtml(name,gender,shiny=false,displayedName=name,backgroundArt=null,category=''){
    const sprites=global.PogoDomain.spriteSlugs;
    name=sprites.reviewedGmaxName(name,0,category)||name;
    const urls=sprites.publicSpriteUrls(name,gender,sprites.publicSpriteDex(name),shiny,category);
    const reviewed=global.PogoDomain.costumeSpriteCatalog.resolution({name,gender,shiny});
    const background=backgroundArt?`<img class="share-pcard-background" src="${attr(backgroundArt.url)}" alt="" loading="lazy" decoding="async">`:'';
    if(!urls.length){const label=reviewed.reason==='invalid-gender'?t('costume.genderUnsupported',{name:displayedName}):t('sprite.artUnavailable',{name:displayedName});return`<div class="share-pcard-sprite-wrap">${background}<div class="public-share-pokemon-mark ${reviewed.knownVariant?'known-unavailable':''}" role="img" aria-label="${attr(label)}" title="${attr(label)}">?</div></div>`;}
    const[src,...fallbacks]=urls;
    const max=/\(Gigantamax\)/i.test(name)?'Gigantamax':/\(Dynamax\)/i.test(name)?'Dynamax':'';const mark=max?`<span class="sprite-max-symbol"><img src="assets/${max==='Gigantamax'?'gigantamax':'dynamax'}-symbol.png" alt="${max}" title="${max}"></span>`:'';
    return`<div class="share-pcard-sprite-wrap">${background}<img class="share-pcard-sprite public-share-pokemon-sprite" src="${attr(src)}" data-src-key="${attr(src)}" data-optical-sprite data-public-sprite-fallbacks="${attr(fallbacks.join('|'))}" width="34" height="34" alt="" loading="lazy" decoding="async">${mark}</div>`;
  }
  function entryCard(name,value,sectionFlags=[]){
    const displayedName=global.PogoI18n?.pokemonNames?.costumeDisplayName({name,no:global.PogoDomain.spriteSlugs.publicSpriteDex(name)},{locale:core().getLocale()})?.text||name;
    const model=entryModel(value),gender=value?.gender||global.PogoDomain.priorityValues.entryGender(model.mod);
    const cleanMod=global.PogoUi.stringHtml.shareModifier(model.mod,gender);
    const flags=[
      global.PogoUi.stringHtml.shareGenderHtml(gender),
      model.lucky&&!sectionFlags.includes('lucky')?`<span class="share-pcard-flag lucky">${esc(t('share.flagLucky'))}</span>`:'',
      model.shiny?`<span class="share-pcard-flag shiny">${esc(t('share.flagShiny'))}</span>`:'',
      model.xxl&&!sectionFlags.includes('xxl')?`<span class="share-pcard-flag xxl" title="${attr(t('share.flagXxl'))}">XXL</span>`:'',
      model.xxs&&!sectionFlags.includes('xxs')?`<span class="share-pcard-flag xxs" title="${attr(t('share.flagXxs'))}">XXS</span>`:'',
    ].filter(Boolean).join('');
    const note=global.PogoDomain.publicSharePublication.publicNoteForDisplay(value?.note);
    return`<article class="share-pcard card-row"${global.PogoUi.stringHtml.shareCardTint(global.PogoDomain.spriteSlugs.publicSpriteDex(name))}>${spriteHtml(name,gender,model.shiny,displayedName,value?.backgroundArt||null,value?.category)}<div class="share-pcard-info"><span class="share-pcard-name">${global.PogoUi.stringHtml.pokemonLabelHtml(displayedName)}</span>${value?.backgroundArt?`<span class="share-pcard-background-label">${esc(value.backgroundArt.label)}</span>`:''}${cleanMod||flags?`<div class="share-pcard-meta">${cleanMod?`<span class="share-pcard-mod">${esc(cleanMod)}</span>`:''}${flags}</div>`:''}${note?`<p class="share-pcard-mod share-pcard-note">${esc(note)}</p>`:''}</div></article>`;
  }
  function updatedLabel(timestamp){
    const value=Number(timestamp);
    if(!Number.isFinite(value)||value<=0||value>Date.now())return t('wantsView.unknown');
    return t('wantsView.published',{time:core().relativeTimeFromTimestamp(value)});
  }
  function listLabel(type){return t(LIST_KEYS[type]||'list.others');}
  function pokemonGoSearchLocale(){
    const search=global.PogoDomain.searchStrings,keys=search.GAME_LANGUAGE_STORAGE_KEYS;
    let stored=null,override=false;
    try{stored=JSON.parse(global.localStorage.getItem(keys.locale));override=JSON.parse(global.localStorage.getItem(keys.override))===true;}catch{}
    return search.resolveGameLocalePreference(core().getLocale(),stored,override);
  }
  function renderHeader(snapshot){
    const profile=snapshot.profile||{},username=snapshot.username;
    const header=document.getElementById('share-hdr');
    if(!header)return;
    header.innerHTML=`<div class="av public-share-avatar" aria-hidden="true">${esc(initials(username))}</div>
      <div class="share-hdr-info">
        <div class="share-hdr-name" role="heading" aria-level="1">${esc(t('share.listTitle',{username}))}</div>
        <div class="share-hdr-meta">
          <span class="meta-item">${esc(updatedLabel(snapshot.updatedAt))}</span>
          ${profile.discord?`<span class="meta-item profile-discord" title="${attr(t('profile.discordHandle'))}">${esc(profile.discord)}</span>`:''}
        </div>
        ${profile.bio?`<div class="share-hdr-bio">${esc(profile.bio)}</div>`:''}
        ${wants.friendCode(profile.friendCode)}
      </div>`;
  }
  function categoryCount(snapshot,type){
    return global.PogoDomain.publicSharePublication.intentEntries(snapshot,'lf',type).length+
      state.backgroundRows.filter(row=>row.category===type).length;
  }
  function setInitialCategory(snapshot,requested){
    const preferred=LIST_TYPES.includes(requested)?requested:'wishlist';
    // Older Full list links often point to Trades even when only Max or Others
    // has entries. Use the requested category when it has something to show.
    state.type=preferred==='wishlist'&&!categoryCount(snapshot,preferred)
      ?LIST_TYPES.find(type=>categoryCount(snapshot,type))||preferred:preferred;
  }
  function renderTabs(snapshot){
    const tabs=document.getElementById('share-list-tabs');
    if(!tabs)return;
    const focused=document.activeElement;
    const focusedType=tabs.contains(focused)?focused.dataset.listType:null;
    const counts=Object.fromEntries(LIST_TYPES.map(type=>[type,categoryCount(snapshot,type)]));
    const visible=LIST_TYPES.filter(type=>counts[type]||type===state.type);
    tabs.innerHTML=visible.map(type=>`<button type="button" class="ltab ${type===state.type?'active':''}" data-public-share-action="list" data-list-type="${type}" aria-pressed="${type===state.type}">${esc(t('share.listTab',{label:listLabel(type),count:core().formatNumber(counts[type])}))}</button>`).join('');
    if(focusedType)(tabs.querySelector(`[data-list-type="${focusedType}"]`)||tabs.querySelector('[aria-pressed="true"]'))?.focus({preventScroll:true});
  }
  function renderList(snapshot){
    const list=global.PogoDomain.priorityValues.mergePublished([...global.PogoDomain.publicSharePublication.intentEntries(snapshot,'lf'),...state.backgroundRows].map(entry=>{
      const value=entry.value??entry,model=entryModel(value);
      return{...entry,...model,gender:entry.gender||value?.gender||global.PogoDomain.priorityValues.entryGender(model.mod),note:entry.note||value?.note||'',no:global.PogoDomain.spriteSlugs.publicSpriteDex(entry.name)};
    })).filter(row=>row.category===state.type);
    wants.sharedHeader();
    wants.attachBrowse({state:state.browse,rows:list,anonymous:true,
      compare:()=>wants.continueInApp(snapshot.username,state.type,state.browse),
      foldSections:(keys,collapse)=>{
        if(!state.snapshot||state.snapshot!==snapshot)return;
        for(const key of keys){
          const stateKey=`${state.type}:${key}`;
          if(collapse)state.collapsedSections.add(stateKey);else state.collapsedSections.delete(stateKey);
        }
        renderSectionAndFocus(keys.at(-1),-1);
      },
      render:filtered=>renderSections(filtered)});
  }
  function renderSectionAndFocus(sectionKey,previousCount){
    renderList(state.snapshot);
    const section=[...document.querySelectorAll('[data-want-section]')].find(node=>node.dataset.wantSection===sectionKey);
    wants.focusSharedSection(section,previousCount);
  }
  function renderSections(list){
    const out=document.getElementById('share-list-out');if(!out)return;
    if(!list.length){
      out.innerHTML=`<div class="empty public-share-empty"><div class="empty-icon" aria-hidden="true">📋</div><h3>${esc(t('share.emptyTitle'))}</h3><p>${esc(t('share.emptyHelp'))}</p></div>${ctaHtml()}`;
      spriteOptical.releaseDetached();
      return;
    }
    const groups=global.PogoDomain.priorityValues.tradeSections(list);
    const sections=groups.map(section=>{
      const {entries,key,priority}=section,label=global.PogoDomain.priorityValues.wantSectionLabel(section,t,{recipient:true});
      const stateKey=`${state.type}:${key}`,collapsed=state.collapsedSections.has(stateKey),limit=state.sectionLimits[stateKey]||SECTION_PAGE_SIZE;
      const id=`public-wants-${state.type}-${key.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`;
      return`<section class="share-section share-want-section" data-want-section="${attr(key)}" aria-labelledby="${id}-title"><div class="share-section-hdr"><h2 class="share-section-title"><button type="button" id="${id}-title" class="share-section-toggle" data-public-share-action="toggle-section" data-section-key="${attr(key)}" aria-expanded="${!collapsed}" aria-controls="${id}-entries"><span class="share-section-chevron" aria-hidden="true">${collapsed?'›':'⌄'}</span><span class="badge ${priority||'special'}">${esc(label)}</span><span class="share-section-count">${esc(core().formatPlural('share.entryCount',entries.length))}</span></button></h2>${searchHtml(entries,label)}</div><div id="${id}-entries" class="share-section-content"${collapsed?' hidden':''}>${collapsed?'':`<div class="share-pgrid">${entries.slice(0,limit).map(entry=>entryCard(entry.name,entry,section.flags)).join('')}</div>${entries.length>limit?`<button type="button" class="btn btn-secondary share-section-more" data-public-share-action="more-section" data-section-key="${attr(key)}" aria-label="${attr(t('workflow.showSection',{section:label}))}">${esc(t('common.showMore'))}<span class="share-section-count">${esc(core().formatNumber(Math.min(limit,entries.length)))} / ${esc(core().formatNumber(entries.length))}</span></button>`:''}`}</div></section>`;
    }).join('');
    out.innerHTML=sections+ctaHtml();
    if(state.snapshot&&groups.some(section=>section.entries.length>SECTION_PAGE_SIZE)){
      const view={snapshot:state.snapshot,decl:state.snapshot.declarations,lists:state.snapshot.lists,
        type:state.type,bg:state.backgroundRows,query:state.browse.q,priority:state.browse.priority,
        locale:core().getLocale(),gameLocale:pokemonGoSearchLocale()};
      out.querySelectorAll('[data-want-section]').forEach((node,index)=>{
        const section=groups[index];
        if(section?.entries.length>SECTION_PAGE_SIZE)mountedRows.set(node,{section,view});
      });
    }
    spriteOptical.observe(out);
  }
  function searchHtml(entries,label){
    const plan=global.PogoDomain.searchStrings.contextualSearchPlan(entries,{locale:pokemonGoSearchLocale()});
    return global.PogoUi.stringHtml.contextualSearchHtml(plan,{t,title:label,compact:true});
  }
  async function copySearch(control){
    const value=control.dataset.copy;if(!value||control.disabled)return;
    const status=document.getElementById('public-share-copy-status');
    try{
      await global.navigator.clipboard.writeText(value);
      if(status?.isConnected)status.textContent=t('share.copySuccess');
    }catch{
      if(!status?.isConnected)return;
      status.textContent=t('strings.copyFailed');
      const disclosure=control.parentElement.querySelector('details');
      if(disclosure)disclosure.open=true;
      const field=disclosure?.querySelector('textarea');field?.focus();field?.select();
    }
  }
  function ctaHtml(){return`<aside class="public-share-cta"><span>${esc(t('share.publicCta'))}</span><a class="btn btn-secondary" href="./">${esc(t('share.publicCtaAction'))}</a></aside>`;}
  let unsubscribePublic=null,publicReadGeneration=0;
  function stopPublicUpdates(){if(unsubscribePublic)unsubscribePublic();unsubscribePublic=null;}
  function publicUpdatesStatus(key='share.watching'){
    let node=document.getElementById('public-updates-status');
    if(!node){node=document.createElement('p');node.id='public-updates-status';node.className='share-privacy-note';node.setAttribute('role','status');}
    const status=global.navigator.onLine===false?'share.offlineCopy':key;
    // Keep routine publication information in the footer and connectivity issues above the controls.
    const anchor=document.querySelector(status==='share.watching'?'#share-view .share-body':'#share-hdr');
    if(anchor?.nextElementSibling!==node)anchor?.after(node);
    node.dataset.statusKey=key;
    node.textContent=t(status);
  }
  function render(){
    if(!state.snapshot)return;
    translate(document);
    renderHeader(state.snapshot);renderTabs(state.snapshot);renderList(state.snapshot);
  }
  function visibleSnapshot(snapshot){
    if(snapshot.version!==2&&snapshot.version!==3)return snapshot;
    // Declarations drive the view. Keep the complete projection for listener comparisons.
    const {lists,...view}=snapshot;
    return view;
  }
  async function readProjection(){
    const generation=++publicReadGeneration;stopPublicUpdates();
    const request=state.request;
    if(!request?.valid){
      hidePrivateShell();translate(document);
      publicError('share.publicInvalid','share.publicInvalidHelp');
      global.__pogoShellReady=true;global.__pogoBootComplete=true;
      clearTimeout(global.__pogoBootWatch);
      return;
    }
    loadingShell(request.username);
    diagnostics.events.push('firebase-modules-requested');
    const [appSdk,appCheckSdk,databaseSdk]=await Promise.all([
      import(`${FIREBASE_SDK}/firebase-app.js`),import(`${FIREBASE_SDK}/firebase-app-check.js`),import(`${FIREBASE_SDK}/firebase-database.js`)
    ]);
    const app=appSdk.initializeApp(global.__POGO_FIREBASE_CONFIG,'pogo-public-share');
    diagnostics.events.push('app-check-initialize');
    const result=global.PogoServices.firebaseAppCheck.initializeAppCheckOnce({app,siteKey:APP_CHECK_SITE_KEY,...appCheckSdk});
    if(!result.ok)throw Object.assign(new Error('Public verification is unavailable'),{code:result.code});
    if(typeof appCheckSdk.getToken!=='function')throw Object.assign(new Error('Public verification is unavailable'),{code:'app-check/token-api-unavailable'});
    await appCheckSdk.getToken(result.instance,false);
    diagnostics.events.push('app-check-ready');
    global.__pogoStartup.appCheckReadyAt=performance.now();
    const database=databaseSdk.getDatabase(app);
    const providerPublicShareGateway=global.PogoServices.providerPublicShareGateway;
    if(providerPublicShareGateway?.DEFAULT_ENABLED===true){
      diagnostics.readPaths.push('gateway:trainer-handle');diagnostics.events.push('read:gateway:trainer-handle');
      const client=providerPublicShareGateway.createProviderPublicShareClient({
        firebaseApp:app,enabled:true,
        firebaseAppCheckReady:async()=>result,
        importFunctionsSdk:()=>import(`${FIREBASE_SDK}/firebase-functions.js`)
      });
      const provider=await client.read(request.username);
      if(generation!==publicReadGeneration)return;
      if(provider.ok){
        const backgroundRows=await resolveBackgroundRows(provider.snapshot,databaseSdk,database);
        if(generation!==publicReadGeneration)return;
        if(provider.snapshot.version===2){
          // Only declarations drive the V2 display. Release the validated compatibility lists.
          const {lists,...view}=provider.snapshot;
          state.snapshot=view;
        }else state.snapshot=provider.snapshot;
        state.backgroundRows=backgroundRows;
        setInitialCategory(state.snapshot,request.type);
        state.status='ready';render();publicUpdatesStatus('share.refreshCopy');
        global.__pogoShellReady=true;global.__pogoBootComplete=true;
        global.__pogoStartup.protectedReadyAt=performance.now();
        clearTimeout(global.__pogoBootWatch);return;
      }
    }
    const path=`publicShares/${request.username}`;
    diagnostics.readPaths.push(path);diagnostics.events.push(`read:${path}`);
    let snapshot=await databaseSdk.get(databaseSdk.ref(database,path));
    if(generation!==publicReadGeneration)return;
    const projection=global.PogoDomain.publicSharePublication.publicShareProjectionStatus(snapshot.exists()?snapshot.val():null,{username:request.username});
    // Only the validated projection is needed while background artwork loads.
    snapshot=null;
    if(!projection.ok){
      const key={not_published:'trainer.notPublished',projection_incomplete:'trainer.shareNeedsRepublishing',projection_unsupported:'trainer.sharedMalformed'}[projection.status]||'trainer.sharedUnavailable';
      publicError(key,'trainer.publicHint');return;
    }
    const backgroundRows=await resolveBackgroundRows(projection.snapshot,databaseSdk,database,()=>generation===publicReadGeneration);
    if(generation!==publicReadGeneration)return;
    state.snapshot=visibleSnapshot(projection.snapshot);state.backgroundRows=backgroundRows;
    setInitialCategory(state.snapshot,request.type);
    state.status='ready';render();publicUpdatesStatus();
    // One exact public projection; no directory/root/private fallback or polling.
    if(typeof databaseSdk.onValue==='function'){
      let signature=JSON.stringify(projection.snapshot),updateSerial=0;
      // Only the newest notification can publish after a background read.
      let pendingSnapshot=null;
      const stop=databaseSdk.onValue(databaseSdk.ref(database,path),value=>{
        if(generation!==publicReadGeneration)return;
        const next=global.PogoDomain.publicSharePublication.publicShareProjectionStatus(value.exists()?value.val():null,{username:request.username});
        if(!next.ok){
          pendingSnapshot=null;
          // With no displayed snapshot, the next valid projection must render even if it repeats the last one.
          signature=null;updateSerial++;publicError('trainer.notPublished','trainer.publicHint');publicUpdatesStatus('share.unavailableCopy');return;
        }
        const nextSignature=JSON.stringify(next.snapshot);
        if(nextSignature===signature&&state.snapshot){publicUpdatesStatus();return;}
        signature=nextSignature;const currentSerial=++updateSerial;
        pendingSnapshot=next.snapshot;
        const {version,backgroundRef,backgroundRevision}=pendingSnapshot;
        const isCurrent=()=>generation===publicReadGeneration&&currentSerial===updateSerial;
        void resolveBackgroundRows({version,backgroundRef,backgroundRevision},databaseSdk,database,isCurrent).then(rows=>{
          if(generation!==publicReadGeneration||currentSerial!==updateSerial)return;
          state.snapshot=visibleSnapshot(pendingSnapshot);pendingSnapshot=null;
          state.backgroundRows=rows;render();publicUpdatesStatus();
        }).catch(()=>{
          if(generation!==publicReadGeneration||currentSerial!==updateSerial)return;
          signature=null;pendingSnapshot=null;
          publicError('trainer.sharedReadFailed');publicUpdatesStatus('share.unavailableCopy');
        });
      },()=>{if(generation!==publicReadGeneration)return;publicReadGeneration++;stopPublicUpdates();state.snapshot=null;publicError('trainer.sharedReadFailed');publicUpdatesStatus('share.unavailableCopy');});
      const dispose=()=>{pendingSnapshot=null;stop();};
      if(generation===publicReadGeneration)unsubscribePublic=dispose;else dispose();
    }
    global.__pogoShellReady=true;global.__pogoBootComplete=true;
    global.__pogoStartup.protectedReadyAt=performance.now();
    clearTimeout(global.__pogoBootWatch);
  }
  async function retry(){
    const generation=publicReadGeneration+1;
    try{state.status='loading';await readProjection();}
    catch(error){if(generation!==publicReadGeneration)return;state.status='error';console.warn('Public share read failed');publicError('trainer.sharedReadFailed');}
  }
  function openLanguage(){
    const modal=document.getElementById('settings-modal'),layout=document.getElementById('settings-layout');
    if(!modal||!layout)return;
    layout.classList.add('settings-public','public-share-language-only');
    modal.classList.add('settings-language-panel','share-language-panel');
    // The shared-link bootstrap has no account settings controller.
    layout.querySelectorAll('.settings-account-only').forEach(node=>{node.hidden=true;});
    layout.querySelectorAll('[data-settings-section]').forEach(section=>{section.hidden=section.dataset.settingsSection!=='language';});
    const select=document.getElementById('settings-language');if(select)select.value=core().getLocale();
    // Keep the public labels when a locale change translates the document.
    for(const [id,key] of [['settings-title','settings.languageTitle'],['settings-description','settings.languageDescription']]){
      const node=document.getElementById(id);
      if(node){node.dataset.i18n=key;node.textContent=t(key);}
    }
    modal.classList.add('open');
    requestAnimationFrame(()=>{if(modal.classList.contains('open')&&!modal.contains(document.activeElement))select?.focus();});
  }
  function closeModal(id){
    document.getElementById(id)?.classList.remove('open');
    document.getElementById('share-language-trigger')?.focus();
  }
  function handleModalKey(event){
    const modal=document.getElementById('settings-modal');
    if(!modal?.classList.contains('open'))return;
    if(event.key==='Escape'){event.preventDefault();closeModal('settings-modal');return;}
    if(event.key!=='Tab')return;
    const controls=[...modal.querySelectorAll('button,select,input,a[href],[tabindex="0"]')]
      .filter(node=>!node.disabled&&node.getClientRects().length);
    const first=controls[0],last=controls.at(-1);
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
  }
  async function changeLocale(locale){
    await global.__pogoEnsureLocale(locale);
    const modal=document.getElementById('settings-modal'),focused=document.activeElement,restore=modal?.classList.contains('open')&&modal.contains(focused);
    core().setLocale(locale);translate(document);
    if(state.snapshot)render();
    else wants.shareNoticeHeader(state.request?.username||'',!!document.querySelector('#share-list-out .public-share-spinner'));
    const status=document.getElementById('public-updates-status');
    if(status)publicUpdatesStatus(status.dataset.statusKey);
    const select=document.getElementById('settings-language');if(select)select.value=core().getLocale();
    if(restore&&focused?.isConnected&&modal.classList.contains('open')&&!modal.contains(document.activeElement))focused.focus();
  }
  function appendSectionPage(control,stateKey,previousCount){
    const root=control.closest('.share-section'),mounted=mountedRows.get(root);
    if(!mounted||!state.snapshot||!document.getElementById('share-list-out')?.contains(root))return false;
    const {view,section}=mounted;
    if(view.snapshot!==state.snapshot||view.decl!==state.snapshot.declarations||view.lists!==state.snapshot.lists||
      view.bg!==state.backgroundRows||view.type!==state.type||view.query!==state.browse.q||
      view.priority!==state.browse.priority||view.locale!==core().getLocale()||view.gameLocale!==pokemonGoSearchLocale())return false;
    const grid=root.querySelector('.share-pgrid'),count=control.querySelector('.share-section-count');
    // Retry exhausted sprite URLs on redraw, leaving intentional unavailable artwork alone.
    if(grid?.querySelector('span.public-share-pokemon-mark[aria-hidden="true"]'))return false;
    const limit=state.sectionLimits[stateKey]||SECTION_PAGE_SIZE;
    if(!grid||!count||root.querySelector('.share-section-more')!==control||section.key!==control.dataset.sectionKey||
      previousCount!==limit||previousCount>=section.entries.length||state.collapsedSections.has(stateKey))return false;
    const next=limit+SECTION_PAGE_SIZE;
    grid.insertAdjacentHTML('beforeend',section.entries.slice(previousCount,next).map(entry=>entryCard(entry.name,entry,section.flags)).join(''));
    state.sectionLimits[stateKey]=next;
    if(next>=section.entries.length)control.remove();
    else count.textContent=core().formatNumber(next)+' / '+core().formatNumber(section.entries.length);
    spriteOptical.observe(grid);
    wants.focusSharedSection(root,previousCount);
    return true;
  }
  function handleAction(event){
    const control=event.target.closest('[data-public-share-action]');if(!control)return;
    if(control.dataset.publicShareAction==='retry')retry();
    if(control.dataset.publicShareAction==='copy-search')void copySearch(control);
    if(['toggle-section','more-section'].includes(control.dataset.publicShareAction)){
      const stateKey=`${state.type}:${control.dataset.sectionKey}`;
      const previousCount=control.dataset.publicShareAction==='more-section'?control.closest('.share-section').querySelectorAll('.share-pcard').length:-1;
      if(previousCount>=0&&appendSectionPage(control,stateKey,previousCount))return;
      if(control.dataset.publicShareAction==='toggle-section'){
        if(state.collapsedSections.has(stateKey))state.collapsedSections.delete(stateKey);else state.collapsedSections.add(stateKey);
      }else state.sectionLimits[stateKey]=(state.sectionLimits[stateKey]||SECTION_PAGE_SIZE)+SECTION_PAGE_SIZE;
      renderSectionAndFocus(control.dataset.sectionKey,previousCount);
    }
    if(control.dataset.publicShareAction==='list'&&LIST_TYPES.includes(control.dataset.listType)&&state.snapshot){
      state.type=control.dataset.listType;
      state.request={...state.request,type:state.type};
      const url=new URL(location.href);
      url.searchParams.set('list',state.type);
      history.replaceState(history.state,'',url);
      renderTabs(state.snapshot);renderList(state.snapshot);
    }
  }
  function handleSpriteError(event){
    const image=event.target;
    if(image?.tagName!=='IMG'||!image.classList.contains('public-share-pokemon-sprite'))return;
    const fallbacks=(image.dataset.publicSpriteFallbacks||'').split('|').filter(Boolean),next=fallbacks.shift();
    if(next){image.dataset.publicSpriteFallbacks=fallbacks.join('|');image.dataset.srcKey=next;image.dataset.opticalReady='';image.style.transform='';image.src=next;return;}
    const fallback=document.createElement('span');fallback.className='public-share-pokemon-mark';fallback.setAttribute('aria-hidden','true');fallback.textContent='?';
    image.replaceWith(fallback);
  }
  async function start(request){
    if(state.status!=='idle')return;
    try{
      const preference=JSON.parse(localStorage.getItem('pogoTheme'));
      if(['dark','light'].includes(preference))document.documentElement.dataset.theme=preference;
    }catch{}
    wants.initTheme(theme=>{
      document.documentElement.dataset.theme=theme;
      try{localStorage.setItem('pogoTheme',JSON.stringify(theme));}catch{}
    });
    state.request=request;state.type=request?.type||'wishlist';state.status='loading';
    global.addEventListener('pagehide',()=>{publicReadGeneration++;stopPublicUpdates();});
    global.addEventListener('pageshow',event=>{if(event.persisted)void retry();});
    global.addEventListener('offline',()=>publicUpdatesStatus());
    global.addEventListener('online',()=>publicUpdatesStatus('share.reconnectingCopy'));
    document.addEventListener('click',handleAction);
    document.addEventListener('keydown',handleModalKey);
    document.addEventListener('error',handleSpriteError,true);
    spriteOptical.observe(document);
    Object.assign(global,{openSettingsPanel:openLanguage,closeModal,changeInterfaceLocale:changeLocale,exitShareView:()=>{location.href=new URL('./',location.href).href;}});
    const generation=publicReadGeneration+1;
    try{await readProjection();}
    catch(error){if(generation!==publicReadGeneration)return;state.status='error';console.warn('Public share read failed');publicError('trainer.sharedReadFailed');}
  }

  global.__pogoStartPublicShare=start;
})(window);
