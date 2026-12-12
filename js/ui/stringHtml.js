(function(global){
  const root = global.PogoUi = global.PogoUi || {};
  const searchStrings = global.PogoDomain && global.PogoDomain.searchStrings;
  if(!searchStrings)throw new Error('Search string helpers must load before string HTML helpers');
  const {strLenInfo,POGO_STR_LIMIT}=searchStrings;

  function strLenHtml(str,{t,formatNumber}={}){
    const{len,cls}=strLenInfo(str);
    const limit=POGO_STR_LIMIT;
    const display=value=>typeof formatNumber==='function'?formatNumber(value):value;
    const title=typeof t==='function'?t('share.searchLimitTitle',{limit:display(limit)}):`PoGo search limit is ~${limit} chars`;
    return `<span class="str-meta ${cls}" title="${title}">${display(len)}/${display(limit)}</span>`;
  }
  function strWarnHtml(str,{t,formatNumber}={}){
    const{len,cls}=strLenInfo(str);
    if(!cls)return'';
    if(typeof t==='function'){
      const display=value=>typeof formatNumber==='function'?formatNumber(value):value;
      const key=cls==='danger'?'share.searchLimitExceeded':'share.searchLimitApproaching';
      return `<div class="str-warn-banner${cls==='danger'?' danger':''}">⚠️ ${t(key,{limit:display(POGO_STR_LIMIT),count:display(len)})}</div>`;
    }
    if(cls==='danger')return `<div class="str-warn-banner danger">⚠️ This string exceeds PoGo's ~${POGO_STR_LIMIT} char limit (${len}). It will be truncated in-game. Consider splitting into multiple priority lists.</div>`;
    return `<div class="str-warn-banner">⚠️ Approaching PoGo's ~${POGO_STR_LIMIT} char limit (${len}). Consider splitting soon.</div>`;
  }

  function contextualSearchHtml(plan,{t,title,compact=false,copyLabel:scopedCopyLabel}={}){
    const {escHtml,escAttr}=global.PogoUtils.textSafety;
    const label=t('contextSearch.species');
    const omitted=plan.manual.filter(entry=>entry.unresolved);
    const exception=omitted.length||plan.parts.length>1;
    const summary=omitted.length?t('workflow.notIncluded',{count:omitted.length}):t(plan.parts.length>1?'workflow.splitSearch':'restored.searchDetails');
    const buttons=plan.parts.map((value,index)=>{
      const baseLabel=scopedCopyLabel||t('restored.copySearch');
      const copyLabel=plan.parts.length===1?baseLabel:`${baseLabel} ${index+1}/${plan.parts.length}`;
      return `<button type="button" class="btn ${compact?'btn-secondary':'btn-primary'}" data-contextual-copy="${escAttr(value)}" data-copy-index="${index}" data-copy-success="${escAttr(t('share.copied'))}" aria-label="${escAttr(copyLabel)}"><svg class="ui-icon ui-icon-sm" aria-hidden="true"><use href="#ui-icon-copy"></use></svg><span class="contextual-copy-label">${escHtml(copyLabel)}</span></button>`;
    }).join('');
    // Only omissions and splitting need routine disclosure. Known requirements
    // remain ordinary wants; no per-entry checklist is built or retained.
    return`<section class="contextual-search${compact?' wants-compact-search':''}" aria-label="${escAttr(title)}"><div class="contextual-copy-actions">${buttons||`<span class="type-meta">${escHtml(t(plan.total?'workflow.searchUnavailable':'contextSearch.empty'))}</span>`}</div><details class="contextual-details wants-search-details"${compact&&!exception?' hidden':''}><summary>${escHtml(summary)}</summary><div class="contextual-search-body">${omitted.length?`<p class="contextual-unresolved">${escHtml(t('workflow.omittedHelp'))}</p><p class="contextual-omitted">${omitted.map(entry=>escHtml(entry.dn||entry.name||t('contextSearch.unknown'))).join('\n')}</p>`:''}${plan.parts.length>1?`<p>${escHtml(t('contextSearch.split',{count:plan.parts.length}))}</p>`:''}${!compact?`<p>${escHtml(t('contextSearch.warning'))}</p>`:''}${plan.parts.map(value=>`<div class="contextual-search-part"><textarea class="strbox" readonly rows="1" aria-label="${escAttr(label)}">${escHtml(value)}</textarea></div>`).join('')}</div></details><span class="contextual-copy-status" role="status" aria-live="polite"></span></section>`;
  }
  const copyFeedback=new WeakMap();
  if(global.document)global.document.addEventListener('click',async event=>{
    const button=event.target.closest?.('[data-contextual-copy]');if(!button)return;
    const value=button.dataset.contextualCopy,panel=button.closest('.contextual-search');
    if(!value||value.length>POGO_STR_LIMIT||!panel)return;
    const status=panel.querySelector('.contextual-copy-status'),t=global.PogoI18n.core.t;
    const previous=copyFeedback.get(panel);if(previous)clearTimeout(previous.timer);
    panel.querySelectorAll('.is-copied').forEach(control=>control.classList.remove('is-copied'));
    status.textContent='';status.classList.remove('is-success','is-error');
    panel.append(status);
    const feedback={};copyFeedback.set(panel,feedback);
    try{
      await global.navigator.clipboard.writeText(value);
      if(!status.isConnected||copyFeedback.get(panel)!==feedback)return;
      button.classList.add('is-copied');status.classList.add('is-success');status.textContent=t('share.copySuccess');
      feedback.timer=setTimeout(()=>{
        button.classList.remove('is-copied');
        if(copyFeedback.get(panel)===feedback){status.textContent='';status.classList.remove('is-success');copyFeedback.delete(panel);}
      },2000);
    }catch{
      if(!status.isConnected||copyFeedback.get(panel)!==feedback)return;
      const details=panel.querySelector('.contextual-details');details.hidden=false;details.open=true;
      status.classList.add('is-error');status.textContent=t('strings.copyFailed');
      details.querySelector('.contextual-search-body').prepend(status);
      const field=panel.querySelectorAll('textarea')[Number(button.dataset.copyIndex)];field?.focus();field?.select();
    }
  });
  root.stringHtml = Object.freeze({
    strLenHtml,
    strWarnHtml,
    contextualSearchHtml
  });
})(window);

// Shared list and Compare presentation (both app shells use this asset).
(function(global){
  'use strict';
  const ui=global.PogoUi=global.PogoUi||{};
  // A presentation adapter shared by the anonymous and authenticated shells.
  // It has no account client or data reads. The caller supplies only visible rows.
  const text=value=>global.PogoUtils.textSafety.escHtml(value);
  const attr=value=>global.PogoUtils.textSafety.escAttr(value);
  const t=(key,params)=>global.PogoI18n.core.t(key,params);
  const label=(key,params)=>t('wantsView.'+key,params);
  const pri=p=>t(({H:'priority.high',M:'priority.medium',L:'priority.low'})[p]||'workflow.priorityNotSet');
  const normal=value=>String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  function matches(row,query){
    const words=normal(query).split(' ').filter(Boolean);
    if(!words.length)return true;
    const haystack=normal([row.name,row.dn,row.note,row.mod,row.backgroundId,row.no,
      row.shiny?t('share.flagShiny'):'',row.lucky?t('share.flagLucky'):'',
      row.xxs?'XXS':'',row.xxl?'XXL':'',row.gender?t(row.gender==='f'?'share.flagFemale':'share.flagMale'):''].join(' '));
    return words.every(word=>/^\d+$/.test(word)?haystack.split(' ').includes(word):haystack.includes(word));
  }
  function search(id,name,value){
    return '<label class="aw-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>'+
      '<input autocomplete="off" type="search" id="'+id+'" placeholder="'+attr(name)+'" aria-label="'+attr(name)+'" value="'+attr(value)+'"></label>';
  }
  function tabs(items,current,action){
    return '<div class="aw-tabs">'+items.map(([key,title,count])=>'<button type="button" data-'+action+'="'+key+'" aria-pressed="'+(key===current)+'">'+text(title)+' <span>'+count+'</span></button>').join('')+'</div>';
  }
  function themeButton(){
    const explicit=document.documentElement.dataset.theme;
    const dark=explicit?explicit==='dark':matchMedia('(prefers-color-scheme:dark)').matches;
    const path=dark?'M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4M16.4 12a4.4 4.4 0 1 1-8.8 0 4.4 4.4 0 0 1 8.8 0':'M20.6 14.1a9.1 9.1 0 0 1-10.7-10.7A9.1 9.1 0 1 0 20.6 14.1Z';
    return '<button type="button" class="aw-theme" aria-label="'+attr(label('theme'))+'" aria-pressed="'+dark+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg></button>';
  }
  function initTheme(apply){
    const sync=()=>document.querySelectorAll('.aw-theme').forEach(btn=>{
      const focused=btn===document.activeElement,parent=btn.parentElement;
      btn.outerHTML=themeButton();
      if(focused)parent.querySelector('.aw-theme')?.focus({preventScroll:true});
    });
    matchMedia('(prefers-color-scheme:dark)').addEventListener('change',sync);
    document.addEventListener('click',e=>{
      const button=e.target.closest('.aw-theme');if(!button)return;
      apply(button.getAttribute('aria-pressed')==='true'?'light':'dark');sync();
    });
  }
  function brand(){
    return '<span class="aw-brand"><img src="assets/brand/apri.webp?v='+attr(global.__POGO_RELEASE_ID)+'" width="32" height="32" alt="">Apri</span>';
  }
  function sharedHeader(){
    const banner=document.querySelector('#share-view .share-meta-banner');
    if(!banner)return;
    if(!banner.querySelector('.aw-brand')){
      banner.insertAdjacentHTML('afterbegin',brand()+themeButton()+'<span class="aw-readonly"></span>');
      banner.querySelector('.share-meta-banner > span[data-i18n]')?.classList.add('aw-sr');
      banner.querySelector('.share-meta-banner > svg')?.setAttribute('hidden','');
      banner.closest('#share-view').setAttribute('role','main');
    }
    banner.querySelector('.aw-readonly').textContent=label('readonly');
    const previous=banner.querySelector('.aw-theme');
    if(previous)previous.outerHTML=themeButton();
  }

  // Only an explicit button can cross from the public entry into normal login.
  // Consume the one-shot navigation state on the next boot. No snapshot, list,
  // credentials, or authenticated data goes into the URL or a storage key.
  function continueInApp(username,type,state){
    const jump={username,type,priority:state.priority,q:state.q,scroll:window.scrollY,created:Date.now()};
    history.replaceState({apriCompare:jump},'',location.pathname);
    location.reload();
  }
  function takeContinuation(){
    const jump=history.state?.apriCompare;
    if(!jump)return null;
    history.replaceState({},'',location.pathname);
    if(!Number.isFinite(jump.created)||jump.created>Date.now()||Date.now()-jump.created>60000||
      typeof jump.username!=='string'||!/^[^.#$\/\[\]\u0000-\u001f\u007f]{2,64}$/.test(jump.username)||
      !['wishlist','dynamax','gmax','costumes'].includes(jump.type))return null;
    return {username:jump.username,type:jump.type,priority:['H','M','L'].includes(jump.priority)?jump.priority:'all',
      q:String(jump.q||'').slice(0,100),scroll:Math.max(0,Number(jump.scroll)||0),created:jump.created};
  }

  function attachBrowse({state,rows,render,compare,anonymous}){
    const tabsHost=document.getElementById('share-list-tabs');
    const out=document.getElementById('share-list-out');
    let root=document.getElementById('aw-browse');
    if(!root){
      root=document.createElement('div');root.id='aw-browse';
      tabsHost.after(root);
    }
    const focused=document.activeElement?.id==='aw-find',pos=focused?document.activeElement.selectionStart:0;
    const returnCompare=document.activeElement?.id==='apri-share-compare';
    root.innerHTML=search('aw-find',label('find'),state.q)+'<div class="aw-select"></div>';
    if(compare){
      const trigger=document.createElement('button');
      trigger.type='button';trigger.className='aw-primary';trigger.id='apri-share-compare';
      trigger.textContent=t('trainer.compareAction');
      trigger.onclick=compare;
      const dock=document.createElement('div');dock.className='aw-dock';dock.append(trigger);
      if(anonymous){
        const hint=document.createElement('small');hint.textContent=label('signin');dock.append(hint);
      }
      root.append(dock);
      if(returnCompare)trigger.focus({preventScroll:true});
    }
    function draw(reset){
      const hits=rows.filter(row=>matches(row,state.q));
      const groups=['all','H','M','L'].map(key=>[key,key==='all'?t('common.all'):pri(key),
        key==='all'?hits.length:hits.filter(row=>row.p===key).length]);
      root.querySelector('.aw-select').innerHTML=tabs(groups,state.priority,'aw-priority');
      const selected=hits.filter(row=>state.priority==='all'||row.p===state.priority);
      if(rows.length&&!selected.length){
        out.innerHTML='<div class="aw-empty" role="status"><p>'+text(label('noResults'))+'</p><button type="button" data-aw-reset>'+text(label('reset'))+'</button></div>';
        out.querySelector('[data-aw-reset]').onclick=()=>{
          state.priority='all';state.q='';root.querySelector('input').value='';draw(true);root.querySelector('input').focus();
        };
      }else render(selected);
      if(reset&&root.getBoundingClientRect().top<=1)root.scrollIntoView({block:'start'});
    }
    root.querySelector('input').maxLength=100;
    root.querySelector('input').oninput=e=>{state.q=e.target.value;draw(true);};
    root.querySelector('.aw-select').onclick=e=>{
      const key=e.target.closest('[data-aw-priority]')?.dataset.awPriority;if(!key)return;
      state.priority=key;draw(true);
      root.querySelector('[data-aw-priority="'+key+'"]').focus({preventScroll:true});
    };
    draw(false);
    if(focused){const input=root.querySelector('input');input.focus({preventScroll:true});input.setSelectionRange(pos,pos);}
  }
  ui.wantsView=Object.freeze({normal,matches,search,tabs,themeButton,initTheme,brand,sharedHeader,continueInApp,takeContinuation,attachBrowse});
})(window);
