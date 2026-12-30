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
  if(global.document)global.document.addEventListener('toggle',event=>{
    const details=event.target;
    if(!details.matches?.('details.contextual-details'))return;
    const panel=details.closest('.trade-match-search')||details.closest('.share-want-section .contextual-search');
    panel?.classList.toggle('search-expanded',details.open);
  },true);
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
      // On phones native focus can leave the manual-copy field behind a sticky action bar.
      if(field && panel.closest('#share-view .share-want-section,#trade-match-modal .aw-go')){
        field.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
      }
    }
  });
  // The read-only share shell also loads this small UI module. Keep both
  // card renderers on the same palette without loading the owner's app.
  const TYPE_COLORS=Object.freeze({normal:'#A8A878',fire:'#F08030',water:'#6890F0',electric:'#F8D030',grass:'#78C850',ice:'#98D8D8',fighting:'#C03028',poison:'#A040A0',ground:'#E0C068',flying:'#A890F0',psychic:'#F85888',bug:'#A8B820',rock:'#B8A038',ghost:'#705898',dragon:'#7038F8',dark:'#705848',steel:'#B8B8D0',fairy:'#EE99AC'});
  function shareCardTint(no){
    const type=global.PogoDomain.pokemonPrimaryTypes?.primaryTypeForDex(Number(no));
    const color=type==='normal'?'#a3abb6':TYPE_COLORS[type];
    return color?' style="--tint:'+color+'"':'';
  }
  function shareModifier(value,gender){
    const text=String(value||'');
    if(gender!=='f'&&gender!=='m')return text;
    // The public card may carry both a parsed gender and its original
    // localized qualifier. Preserve every other detail in that qualifier.
    const label=gender==='f'
      ?/(^|[^\p{L}\p{N}])(?:female|f|hembra|weiblich|メス)(?=$|[^\p{L}\p{N}])/giu
      :/(^|[^\p{L}\p{N}])(?:male|m|macho|männlich|オス)(?=$|[^\p{L}\p{N}])/giu;
    return text.replace(label,'$1').replace(/[♀♂]\uFE0F?/g,'').replace(/\(\s*\)/g,'')
      .replace(/^[\s,;/|+]+|[\s,;/|+]+$/g,'').replace(/\s+/g,' ').trim();
  }
  function shareGenderHtml(gender){
    if(gender!=='f'&&gender!=='m')return '';
    const key=gender==='f'?'share.flagFemale':'share.flagMale';
    const label=global.PogoUtils.textSafety.escAttr(global.PogoI18n.core.t(key));
    return '<span class="share-pcard-flag gender-'+gender+'" role="img" aria-label="'+label+'" title="'+label+'">'+(gender==='f'?'♀':'♂')+'</span>';
  }
  function pokemonLabelHtml(display){
    const esc=global.PogoUtils.textSafety.escHtml;
    const form=display.match(/^(.+?) \(([^()]+)\)$/);
    return form?esc(form[1])+' <span class="wants-form"><span>(</span>'+esc(form[2])+'<span>)</span></span>':esc(display);
  }
  root.stringHtml = Object.freeze({
    TYPE_COLORS,shareCardTint,shareGenderHtml,shareModifier,pokemonLabelHtml,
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
  function searchTerms(query){
    return normal(query).split(' ').filter(Boolean);
  }
  function matchesTerms(row,words,cache){
    if(!words.length)return true;
    // Compare the current values, including translations, before reusing search text.
    const fields=[row.name,row.dn,row.note,row.mod,row.backgroundId,row.no,
      row.shiny?t('share.flagShiny'):'',row.lucky?t('share.flagLucky'):'',
      row.xxs?'XXS':'',row.xxl?'XXL':'',row.gender?t(row.gender==='f'?'share.flagFemale':'share.flagMale'):''];
    const previous=cache?.get(row);
    let haystack;
    if(previous&&fields.every((value,i)=>value===previous.fields[i])){
      haystack=previous.haystack;
    }else{
      const regional=global.PogoI18n.pokemonNames.regionalSearchName(row);
      haystack=normal([fields[0],fields[1],regional,...fields.slice(2)].join(' '));
      if(cache&&typeof row==='object'&&fields.every(value=>value==null||['string','number','boolean'].includes(typeof value))){
        cache.set(row,{fields,haystack});
      }
    }
    let numeric;
    return words.every(word=>/^\d+$/.test(word)?(numeric??=haystack.split(' ')).includes(word):haystack.includes(word));
  }
  function matches(row,query){
    return matchesTerms(row,searchTerms(query));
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
  // Keep the signed-out shell lean. This module is feature-loaded by both
  // recipient paths; mount their static sheet before loading/error or list UI.
  function ensureWantsStyles(){
    if(document.getElementById('apri-wants-styles'))return;
    const style=document.createElement('style');
    style.id='apri-wants-styles';
    style.textContent=String.raw`/* Shared Wants • Stage H (legacy public and signed-in share markup). */
#share-view {
  --as-edge:14px;
  --as-shell:1050px;
  --as-row:66px;
  --as-high:var(--H);
  --as-medium:var(--M);
  --as-low:var(--L);
  --as-note:var(--ac2);
  --as-avatar:var(--bg2);
  --as-dock-left:min(115px,33vw);
  position:relative;
  padding:0 var(--as-edge) max(30px,env(safe-area-inset-bottom));
  max-width:none;
  min-height:100dvh;
  background:var(--aw-bg,var(--bg));
  color:var(--aw-ink,var(--text));
  overflow:visible;
}

#share-view :is(.share-meta-banner,.share-hdr,.share-body,#public-updates-status) {
  width:100%;
  min-width:0;
  max-width:var(--as-shell);
  margin-inline:auto;
}
#share-view .share-meta-banner {
  position:relative;
  z-index:1;
  margin-block:0;
  padding:5px 0;
  min-height:56px;
  display:flex;
  align-items:center;
  justify-content:flex-start;
  gap:clamp(2px,2vw,12px);
  color:var(--aw-dim);
  font-size:.75rem;
}
#share-view .share-meta-banner::before {
  content:"";
  position:absolute;
  z-index:-1;
  inset-block:0;
  left:50%;
  transform:translateX(-50%);
  width:100vw;
  width:100dvw;
  background:var(--aw-panel);
  border-bottom:1px solid var(--aw-line);
}
#share-view .share-meta-banner > [hidden] { display:none!important; }
#share-view .share-meta-banner .aw-brand { margin-inline-end:auto; min-width:0; }
#share-view .share-meta-banner .aw-theme { order:1; flex:0 0 auto; }
#share-view .aw-readonly {
  order:2;
  min-width:0;
  overflow-wrap:anywhere;
  display:inline-flex;
  align-items:center;
  gap:7px;
}
#share-view .aw-readonly::before {
  content:"";
  width:14px;
  height:14px;
  flex:0 0 14px;
  background:currentColor;
  mask:center/contain no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none' stroke='black' stroke-width='1.5'%3E%3Crect x='5' y='8.5' width='10' height='8' rx='1'/%3E%3Cpath d='M7 8.5V6a3 3 0 1 1 6 0v2.5M10 11.25v2.5'/%3E%3C/svg%3E");
}
#share-view #share-language-trigger {
  order:3;
  min-height:44px;
  color:var(--aw-ink);
  background:transparent;
  border-color:transparent;
}
#share-view .share-meta-banner.branded #share-language-trigger {
  display:inline-grid;
  place-content:center;
  width:44px;
  min-width:44px;
  padding:0;
}
#share-view .share-meta-banner.branded #share-language-trigger > span {
  position:absolute;
  width:1px;
  height:1px;
  overflow:hidden;
  clip-path:inset(50%);
  white-space:nowrap;
}
#share-view :is(.share-hdr,.share-hdr.card-content) {
  align-items:flex-start;
  gap:12px;
  margin-block:20px 14px;
  padding:0;
  background:none;
  border:0;
  border-radius:0;
  box-shadow:none;
}
#share-view .share-hdr :is(.av,.share-loading-avatar) {
  align-self:flex-start;
  width:46px;
  height:46px;
  flex:0 0 46px;
  margin:0;
  border:0;
  border-radius:50%;
  overflow:hidden;
  background:var(--as-avatar);
  color:var(--aw-ink);
  font:750 1.0625rem/1 var(--font);
}
#share-view .share-hdr-name {
  margin:0 0 5px;
  font:750 clamp(1.2rem,5.6vw,1.8rem)/1.14 var(--font);
  letter-spacing:-.035em;
  overflow-wrap:anywhere;
}
#share-view :is(.share-hdr-meta,.share-hdr-bio,.aw-share-context,#public-updates-status) {
  color:var(--aw-dim);
  font-size:.8125rem;
  line-height:1.35;
}
#share-view .share-hdr-meta .meta-item { max-width:100%; min-width:0; overflow-wrap:anywhere; }
#share-view .share-hdr-meta .meta-item code { white-space:normal; overflow-wrap:anywhere; }
#share-view .share-hdr-bio { font-style:normal; margin-top:5px; }
#share-view .aw-trainer-details { color:var(--aw-dim); overflow-wrap:anywhere; }
#share-view .aw-trainer-details > summary { min-height:44px; cursor:pointer; display:flex; align-items:center; gap:5px; font-size:.8125rem; width:fit-content; }
#share-view .aw-trainer-details > summary::before { content:"▸"; }
#share-view .aw-trainer-details[open] > summary::before { content:"▾"; }
#share-view .share-profile-actions { display:flex; flex-wrap:wrap; gap:6px; margin-block:6px 0; }
#share-view :is(.share-profile-actions button,.share-back-link,.public-share-cta .btn,.share-section-more,.aw-empty button) {
  box-sizing:border-box;
  min-height:44px;
  max-width:100%;
  padding:6px 11px;
  border:1px solid var(--aw-stroke);
  border-radius:12px;
  background:var(--aw-control);
  color:var(--aw-ink);
  font:700 .8125rem/1.22 var(--font);
  text-align:center;
  white-space:normal;
  text-decoration:none;
  overflow-wrap:anywhere;
}
#share-view .share-match-overview {
  display:grid;
  grid-template-columns:repeat(3,minmax(0,1fr));
  gap:4px;
  margin:5px 0 8px;
}
#share-view .share-match-overview > * {
  min-width:0;
  padding:4px 6px;
  background:var(--aw-panel);
  color:var(--aw-ink);
  border:1px solid var(--aw-line);
  overflow-wrap:anywhere;
}
#share-view #public-updates-status {
  padding:0;
  margin-block:0 8px;
  font-size:.75rem;
}
#share-view .share-back-link {
  display:inline-flex;
  justify-content:center;
  align-items:center;
  margin-block:0 8px;
  gap:4px;
}
#share-view .share-list-tabs {
  width:100%;
  max-width:none;
  min-width:0;
  margin:0 0 8px;
  gap:4px;
}
#share-view .share-list-tabs:empty { display:none; }
#share-view .share-list-tabs .ltab {
  min-height:44px;
  max-width:100%;
  margin:0;
  padding:4px 9px;
  border-radius:10px;
  border:1px solid var(--aw-line);
  background:var(--aw-control);
  color:var(--aw-dim);
  overflow-wrap:anywhere;
  white-space:normal;
}
#share-view .share-list-tabs .ltab[aria-pressed="true"] {
  border-color:var(--aw-accent);
  background:var(--aw-chip);
  color:var(--aw-ink);
}
#share-view #aw-browse { margin-block:0 5px; scroll-margin-top:10px; }
#share-view .share-body { padding-inline:0; }
#share-view .aw-dock {
  box-sizing:border-box;
  background:var(--aw-panel);
  color:var(--aw-ink);
  border:1px solid var(--aw-line);
  border-radius:15px;
  padding:12px;
}
#share-view .aw-dock .aw-primary {
  display:flex;
  align-items:center;
  justify-content:center;
  gap:9px;
  width:100%;
  min-height:46px;
  padding:6px 10px;
  border:1px solid transparent;
  border-radius:12px;
  background:var(--aw-action,#ffcf48);
  color:#261b00;
  font:750 .8125rem/1.22 var(--font);
  text-align:center;
  white-space:normal;
  cursor:pointer;
}
#share-view .aw-dock .aw-primary::before {
  content:"⇄";
  font-size:1.1rem;
  font-weight:600;
}
#share-view .aw-dock small {
  display:block;
  margin-block:5px 1px;
  text-align:center;
  color:var(--aw-dim);
  font-size:.75rem;
  line-height:1.3;
  overflow-wrap:anywhere;
}
#share-view .share-want-section { margin-block:0 14px; }
#share-view .share-want-section .share-section-hdr {
  min-height:44px;
  padding:0 0 6px;
  align-items:center;
  border:0;
  gap:0 6px;
}
#share-view .share-section-title { flex:1 1 100px; }
#share-view .share-section-toggle {
  gap:6px;
  padding:0 1px;
  min-height:44px;
  width:auto;
  color:var(--aw-ink);
}
#share-view .share-section-toggle::before {
  content:"";
  width:3px;
  height:.95rem;
  flex:0 0 3px;
  border-radius:3px;
  background:var(--as-priority,var(--aw-dim));
}
#share-view [data-want-section="H"] { --as-priority:var(--as-high); }
#share-view [data-want-section="M"] { --as-priority:var(--as-medium); }
#share-view [data-want-section="L"] { --as-priority:var(--as-low); }
#share-view .share-section-toggle .share-section-chevron { order:2; font-size:1rem; flex-basis:auto; }
#share-view .share-section-toggle .badge {
  padding:0;
  background:none;
  border:0;
  color:var(--as-priority,var(--aw-ink));
  font-size:.9375rem;
  line-height:1.18;
  font-weight:750;
}
#share-view .share-section-toggle .share-section-count {
  color:var(--aw-dim);
  font-size:.75rem;
  white-space:normal;
  line-height:1.18;
}
#share-view .share-want-section .contextual-search {
  flex:0 1 auto;
  min-width:0;
  padding:0;
  gap:8px 12px;
  max-width:100%;
}
#share-view .share-want-section .contextual-search :is(button,summary) {
  min-height:44px;
  white-space:normal;
  overflow-wrap:anywhere;
  color:var(--aw-ink);
}
#share-view .share-want-section .contextual-search :is(.contextual-details,.share-search-disclosure) { max-width:100%; }
#share-view .share-want-section .contextual-copy-actions .btn {
  padding:6px 9px;
  border-color:var(--aw-stroke);
  border-radius:10px;
  background:var(--aw-control);
  color:var(--aw-ink);
}
/* Keep exceptions and failed clipboard fallback in flow on narrow screens. */
#share-view .share-want-section .contextual-search.search-expanded {
  flex-basis:min(100%,440px);
}
#share-view .share-want-section .contextual-search-body {
  position:static;
  width:100%;
  box-shadow:none;
  background:var(--aw-panel);
  color:var(--aw-ink);
  border-color:var(--aw-line);
}
#share-view .share-want-section .contextual-search-body :is(p,summary) { color:var(--aw-dim); }
#share-view .share-want-section .share-pgrid {
  display:grid;
  grid-template-columns:minmax(0,1fr);
  gap:0;
  padding:0;
  border:1px solid var(--aw-line);
  border-radius:15px;
  background:var(--aw-panel);
}
#share-view .share-want-section .share-pgrid:empty { display:none; }
#share-view .share-pcard.card-row {
  display:grid;
  grid-template-columns:44px minmax(0,1fr);
  align-items:center;
  gap:10px;
  min-height:var(--as-row);
  margin:0;
  padding:7px 12px;
  background:transparent;
  border:0;
  border-radius:0;
  color:var(--aw-ink);
  box-shadow:none;
  transition:none;
  transform:none;
}
#share-view .share-pcard.card-row + .card-row { border-top:1px solid var(--aw-line); }
#share-view .share-pcard.card-row > :is(.share-pcard-sprite-wrap,.share-pcard-sprite) {
  width:44px;
  height:44px;
}
#share-view .share-pcard.card-row .public-share-pokemon-mark {
  width:100%;
  height:100%;
  background:var(--aw-control);
  border-color:var(--aw-line);
  color:var(--aw-dim);
}
#share-view .share-pcard-info { min-width:0; gap:2px; }
#share-view .share-pcard-name {
  display:block;
  overflow:visible;
  font:750 .9375rem/1.23 var(--font);
  overflow-wrap:anywhere;
}
#share-view .share-pcard-meta { display:flex; flex-wrap:wrap; gap:0 6px; }
#share-view .share-pcard-flag,
#share-view .share-pcard-mod,
#share-view .share-pcard-background-label {
  min-width:0;
  padding:0;
  background:none;
  border:0;
  color:var(--aw-dim);
  font:400 .8125rem/1.28 var(--font);
  overflow-wrap:anywhere;
}
#share-view .share-pcard-info > p {
  margin:0;
  color:var(--as-note);
  font-size:.75rem;
  font-weight:700;
  white-space:pre-line;
}
#share-view .share-pcard-flag:is(.gender-f,.gender-m,.lucky) { font-weight:700; }
#share-view .public-share-cta {
  flex-wrap:wrap;
  background:var(--aw-panel);
  color:var(--aw-dim);
  border-color:var(--aw-line);
}
#share-view .public-share-cta .btn { flex:0 1 auto; }
#share-view .aw-empty, #share-view .public-share-empty {
  margin-block:12px;
  padding:16px;
  border:1px solid var(--aw-line);
  border-radius:14px;
  background:var(--aw-panel);
  color:var(--aw-dim);
  text-align:center;
}
#share-view .aw-empty p { margin:0 0 8px; }
#share-view .public-share-empty h3 { color:var(--aw-ink); }
#share-view :is(a,button,summary):focus-visible {
  outline:2px solid var(--aw-focus);
  outline-offset:2px;
}
@media (max-width:359px) {
  #share-view { --as-edge:10px; --as-dock-left:min(104px,34vw); }
  #share-view .aw-readonly { gap:3px; }
  #share-view .aw-readonly::before { width:12px;height:12px;flex-basis:12px; }
  #share-view .share-section-toggle .share-section-count { font-size:.75rem; }
  #share-view .share-pcard.card-row { grid-template-columns:36px minmax(0,1fr); }
  #share-view .share-pcard.card-row > :is(.share-pcard-sprite-wrap,.share-pcard-sprite) { width:36px;height:36px; }
}
@media (max-width:899px) {
  .share-dock-active #share-view {
    padding-bottom:18px;
    scroll-padding-bottom:calc(122px + env(safe-area-inset-bottom));
  }
  #main-content.share-dock-active + .app-legal-footer {
    padding-bottom:calc(122px + env(safe-area-inset-bottom));
  }
  .share-dock-active #share-view .aw-dock {
    position:fixed;
    z-index:70;
    inset:auto 0 0;
    border:0;
    border-top:1px solid var(--aw-line);
    border-radius:0;
    padding:8px max(10px,env(safe-area-inset-right)) calc(8px + env(safe-area-inset-bottom))
      calc(var(--as-dock-left) + max(18px,env(safe-area-inset-left)));
  }
  .share-dock-active #share-view .share-back-link {
    position:fixed;
    z-index:71;
    inset-inline-start:max(10px,env(safe-area-inset-left));
    bottom:calc(8px + env(safe-area-inset-bottom));
    width:var(--as-dock-left);
    min-height:46px;
    margin:0;
  }
  .share-dock-active #share-view .aw-dock small {
    position:absolute;
    inset: auto 0 100%;
    margin:0;
    padding:4px 10px 2px;
    background:var(--aw-panel);
    border-top:1px solid var(--aw-line);
  }
  #share-view :is(.share-section-toggle,.contextual-search :is(button,summary,textarea),.share-section-more,.public-share-cta .btn) {
    scroll-margin-block-end:calc(122px + env(safe-area-inset-bottom));
  }
}
@media (min-width:900px) {
  #share-view { --as-edge:max(24px,calc((100% - var(--as-shell)) / 2)); }
  #share-view .share-meta-banner { min-height:67px; }
  .share-dock-active #share-view .share-hdr {
    padding-right:300px;
    min-height:90px;
  }
  .share-dock-active #share-view .aw-dock {
    position:absolute;
    top:90px;
    inset-inline-end:var(--as-edge);
    width:270px;
    padding:0;
    border:none;
    background:none;
  }
  .share-dock-active #share-view .share-back-link {
    position:absolute;
    top:11px;
    left:calc(var(--as-edge) + 112px);
    z-index:2;
    background:transparent;
    border-color:transparent;
    color:var(--aw-dim);
  }
}
@media (max-height:410px) and (max-width:899px) {
  /* Do not cover a landscape keyboard or the list's own actions. */
  .share-dock-active #share-view .aw-dock,
  .share-dock-active #share-view .share-back-link {
    position:static;
    width:100%;
  }
  .share-dock-active #share-view .aw-dock { padding:8px; border:1px solid var(--aw-line); border-radius:12px; }
  .share-dock-active #share-view .aw-dock small { position:static; border:0; padding:3px 2px 0; }
  #main-content.share-dock-active + .app-legal-footer { padding-bottom:calc(18px + env(safe-area-inset-bottom)); }
}
@media (prefers-reduced-motion:reduce) {
  #share-view :is(.share-pcard-sprite,.public-share-spinner) { transition:none;animation:none; }
}
/* Wants: shared navigation and comparison, scoped to the two recipient views. */
:is(#share-view,#trade-match-modal){
  --aw-bg:var(--bg);--aw-ink:var(--text);--aw-dim:var(--muted);--aw-panel:var(--card);
  --aw-control:var(--card);--aw-line:var(--border2);--aw-stroke:var(--control-border);--aw-focus:var(--blue);
  --aw-action:var(--action-bg);--aw-accent:var(--ac2);--aw-chip:var(--selected);
  --aw-high:var(--H);--aw-hbg:var(--Hbg);--aw-med:var(--M);--aw-mbg:var(--Mbg);
  --aw-low:var(--L);--aw-lbg:var(--Lbg);
  font-family:var(--font);
  color:var(--aw-ink);line-height:1.35;letter-spacing:normal;overflow-wrap:anywhere
}
:is(#share-view,#trade-match-modal) :is(button,input){font-family:inherit}
:is(#share-view,#trade-match-modal) .aw-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
:is(#share-view,#trade-match-modal) .aw-brand{display:inline-flex;align-items:center;gap:7px;color:var(--aw-ink);font-size:23px;letter-spacing:-1.1px;font-weight:750}
:is(#share-view,#trade-match-modal) .aw-brand img{width:32px;height:32px;object-fit:contain}
:is(#share-view,#trade-match-modal) :is(.aw-search svg,.aw-theme svg,.aw-toggle svg){flex:none;width:19px;height:19px;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;fill:none}
:is(#share-view,#trade-match-modal) .aw-theme{border:0;background:none;color:var(--aw-dim);width:44px;height:44px;display:grid;place-items:center;padding:0}
:is(#share-view,#trade-match-modal) .aw-search{box-sizing:border-box;display:flex;align-items:center;gap:8px;width:100%;min-width:0;padding:0 12px;color:var(--aw-dim);border:1px solid var(--aw-stroke);border-radius:13px;background:var(--aw-control);margin:0}
:is(#share-view,#trade-match-modal) .aw-search input{padding:0;min-width:0;flex:1;color:var(--aw-ink);height:44px;border:none;outline:none;background:none;box-shadow:none;font-size:16px;font-weight:400}
:is(#share-view,#trade-match-modal) .aw-search input::placeholder{opacity:.93;color:var(--aw-dim)}
:is(#share-view,#trade-match-modal) :is(.aw-search:focus-within,button:focus-visible,summary:focus-visible){outline:3px solid var(--aw-focus);outline-offset:1px}
:is(#share-view,#trade-match-modal) .aw-tabs{display:grid;grid-template-columns:1fr 1fr 1.26fr 1fr;box-shadow:inset 0 -1px var(--aw-line)}
:is(#share-view,#trade-match-modal) .aw-tabs button{min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative;min-height:51px;font-size:12px;font-weight:650;line-height:1.35;letter-spacing:-.23px;gap:1px;border:none;background:none;padding:3px 1px 7px;color:var(--aw-dim);white-space:normal}
:is(#share-view,#trade-match-modal) .aw-tabs button span{font-weight:450;font-variant-numeric:tabular-nums}
:is(#share-view,#trade-match-modal) .aw-tabs button[aria-pressed=true]{color:var(--aw-ink)}
:is(#share-view,#trade-match-modal) .aw-tabs button[aria-pressed=true]::after{content:"";position:absolute;bottom:0;inset-inline:4px;height:3px;border-radius:5px;background:var(--aw-accent)}
.aw-comparing,.aw-comparing body{overflow:hidden!important}
#trade-match-modal{background:var(--aw-bg);padding:0 3px;z-index:610;overflow:hidden}
#trade-match-modal .trade-match-modal{flex:1;width:100%;height:100%;max-width:none;max-height:none;display:block;overflow:auto;overscroll-behavior:contain;background:var(--aw-bg);padding:0;border:0;box-shadow:none;border-radius:0;scroll-padding-block:125px 78px}
#trade-match-modal button{min-height:44px;cursor:pointer}
#trade-match-modal :is(.aw-top,.aw-return){background:var(--aw-panel);border-bottom:1px solid var(--aw-line)}
#trade-match-modal :is(.aw-top>div,.aw-layout){max-width:1224px;margin:auto;padding-inline:11px}
#trade-match-modal .aw-top>div{display:flex;align-items:center;gap:6px;min-height:55px;padding-top:env(safe-area-inset-top)}
#trade-match-modal .aw-brand{margin-right:auto}
#trade-match-modal .aw-avatar{display:grid;place-items:center;width:33px;height:33px;background:var(--aw-control);border:1px solid var(--aw-line);border-radius:50%;font-size:13px;font-weight:700}
#trade-match-modal :is(.aw-return button,.aw-empty button,.aw-toggle,.diff-match-more){
  padding:7px 12px;display:inline-flex;align-items:center;justify-content:center;gap:5px;background:var(--aw-control);color:var(--aw-ink);border:1px solid var(--aw-stroke);font-size:13px;font-weight:650;border-radius:12px;white-space:normal;width:auto;height:auto
}
#trade-match-modal .aw-title{margin:15px 0 8px}
#trade-match-modal h1,#trade-match-modal h2{margin:0;color:var(--aw-ink);text-transform:none}
#trade-match-modal h1{font-size:23px;letter-spacing:-.88px;line-height:1.3;font-weight:750}
#trade-match-modal .aw-title p{margin:4px 0 0;color:var(--aw-dim);font-size:13px}
#trade-match-modal .aw-lookup{display:flex;align-items:center;gap:8px;position:sticky;top:0;z-index:4;background:var(--aw-bg);padding-block:6px}
#trade-match-modal .aw-toggle{flex:0 0 44px;padding:0}
#trade-match-modal .aw-toggle:is(.active,[aria-expanded=true]){background:var(--aw-chip);border-color:var(--aw-accent)}
#trade-match-modal .aw-output{display:contents}
#trade-match-modal .aw-group-tabs{position:sticky;top:58px;z-index:3;background:var(--aw-bg)}
#trade-match-modal .aw-tabs{grid-template-columns:.58fr 1fr 1.29fr 1fr}
#trade-match-modal #aw-results{padding-bottom:20px;min-width:0}
#trade-match-modal .diff-match-box{border:none;padding:0;background:none;border-radius:0}
#trade-match-modal .aw-columns{display:flex;align-items:center;gap:9px;padding:15px 3px 7px;color:var(--aw-dim);font-size:14px}
#trade-match-modal .aw-columns strong{display:none}
#trade-match-modal .aw-columns h2{font-size:16px;font-weight:700;letter-spacing:-.4px}
#trade-match-modal .diff-match-count{font-size:13px;font-weight:400;color:var(--aw-dim);background:none;margin:0 0 0 4px;padding:0}
#trade-match-modal .aw-rows{background:var(--aw-panel);border:1px solid var(--aw-line);border-radius:16px}
#trade-match-modal .diff-match-chip{display:grid;align-items:center;grid-template-columns:46px repeat(2,minmax(0,1fr));gap:3px 9px;border:0;padding:10px 11px;background:none;color:var(--aw-ink);border-radius:0}
#trade-match-modal .diff-match-chip+.diff-match-chip{border-top:1px solid var(--aw-line)}
#trade-match-modal .diff-match-box:not(.expanded) .extra{display:none}
#trade-match-modal .aw-sprite{display:grid;place-items:center;grid-row:1/3;width:46px;align-self:center}
#trade-match-modal .aw-sprite img{width:46px;height:46px;object-fit:contain;image-rendering:auto}
#trade-match-modal .diff-match-main{grid-column:2/-1;gap:1px}
#trade-match-modal .diff-match-name{font-size:15px;letter-spacing:-.3px;font-weight:700}
#trade-match-modal .diff-match-qualifier{display:block;min-height:0;background:none;border:none;padding:0;color:var(--aw-dim);font-size:13px;font-weight:450;line-height:1.35}
#trade-match-modal .aw-different{color:var(--aw-dim);font-size:12px;font-weight:650}
#trade-match-modal .aw-person{min-width:0;align-self:start}
#trade-match-modal .aw-label{display:flex;align-items:center;flex-wrap:wrap;gap:3px 5px;color:var(--aw-dim);font-size:12px;line-height:1.32}
#trade-match-modal .aw-label+.aw-label{margin-top:6px}
#trade-match-modal .aw-who{font-weight:650}
#trade-match-modal .aw-label p{width:100%;white-space:pre-line;margin:0}
#trade-match-modal .aw-missing{display:none}
#trade-match-modal .aw-tag{display:inline-block;min-width:22px;font-size:11px;font-weight:700;padding:3px 5px;text-align:center;border-radius:7px;background:var(--aw-control)}
#trade-match-modal .aw-tag.H{color:var(--aw-high);background:var(--aw-hbg)}
#trade-match-modal .aw-tag.M{color:var(--aw-med);background:var(--aw-mbg)}
#trade-match-modal .aw-tag.L{color:var(--aw-low);background:var(--aw-lbg)}
#trade-match-modal .aw-tag:is(.H,.M,.L)>span{display:none}
#trade-match-modal .diff-match-more{margin-top:6px;width:100%}
/* Keep species copy and its warning together, using the same surface as the rows. */
#trade-match-modal .aw-go{display:flex;align-items:flex-start;flex-wrap:wrap;gap:10px 16px;margin-top:8px;padding:12px 14px;border-radius:14px;border:1px solid var(--aw-line);background:var(--aw-panel);color:var(--aw-dim);font-size:13px}
#trade-match-modal .aw-go small{flex:1 1 225px;align-self:center;font-size:13px;line-height:1.5}
#trade-match-modal .trade-match-search{min-width:0;max-width:100%;width:fit-content;padding:0;border:0;margin:0;overflow:visible;background:none}
#trade-match-modal .aw-go .contextual-search{margin:0;gap:8px;align-items:center}
#trade-match-modal .aw-go .contextual-copy-actions{flex:1 1 auto;min-width:0}
#trade-match-modal .aw-go .btn{grid-template-columns:auto minmax(0,max-content);justify-content:center;flex:auto;background:var(--aw-action);border:1px solid transparent;color:#211c0c;padding:8px 11px}
#trade-match-modal .aw-go .contextual-details{flex:1 1 auto;min-width:0;max-width:100%;color:var(--aw-ink)}
#trade-match-modal .aw-go .contextual-details[open]{flex-basis:100%}
#trade-match-modal .aw-go :is(.btn,summary){border-radius:11px;min-height:44px;line-height:1.35;font-size:13px;font-weight:650;white-space:normal;overflow-wrap:anywhere}
#trade-match-modal .aw-go summary{display:flex;align-items:center;justify-content:center;gap:9px;list-style:none;padding:8px 11px;color:var(--aw-ink);background:var(--aw-control);border:1px solid var(--aw-stroke)}
#trade-match-modal .aw-go summary::-webkit-details-marker{display:none}
#trade-match-modal .aw-go summary::after{content:"";width:7px;height:7px;flex:none;border:solid currentColor;border-width:0 2px 2px 0;transform:translateY(-2px) rotate(45deg)}
#trade-match-modal .aw-go details[open] summary::after{transform:translateY(2px) rotate(225deg)}
#trade-match-modal .aw-go :is(summary:hover,details[open] summary){border-color:var(--aw-accent);background:var(--aw-chip)}
#trade-match-modal .aw-go .btn:hover{filter:brightness(.96)}
#trade-match-modal .aw-go .contextual-search-body{padding:0}
#trade-match-modal .aw-go .contextual-search-body p{color:var(--aw-dim);line-height:1.5;margin:10px 0}
#trade-match-modal .aw-go .contextual-search-part{margin:8px 0 0}
:is(#share-view .share-want-section,#trade-match-modal .aw-go) .strbox{min-height:64px;padding:10px 12px;line-height:1.5;font-size:13px;color:var(--aw-ink);background:var(--aw-bg);border:1px solid var(--aw-stroke);border-radius:10px}
:is(#share-view .share-want-section,#trade-match-modal .aw-go) .strbox:focus{outline:3px solid var(--aw-focus);outline-offset:1px}
:is(#share-view .share-want-section,#trade-match-modal .aw-go) .contextual-copy-status.is-error{margin:10px 0;color:var(--aw-high);line-height:1.5}
@media(min-width:641px){
  #trade-match-modal .trade-match-search.search-expanded{width:min(100%,450px)}
}
@media(max-width:640px){
  #trade-match-modal .aw-go{padding:11px}
  #trade-match-modal .trade-match-search{width:100%}
}
@media(max-width:999px){
  #trade-match-modal .trade-match-modal{display:flex;flex-direction:column}
  #trade-match-modal .trade-match-modal>div{flex:none;width:100%}
  #trade-match-modal .trade-match-modal>.aw-layout{flex:1 0 auto;margin-block:0}
}
#trade-match-modal .aw-empty p{margin:0}
#trade-match-modal .aw-empty p+button{margin-top:12px}
#trade-match-modal .aw-empty{margin-top:14px;padding:18px;text-align:center;background:var(--aw-panel);border:1px solid var(--aw-line);border-radius:15px}
#trade-match-modal .aw-return{position:sticky;bottom:0;display:flex;gap:8px;padding:9px 8px calc(9px + env(safe-area-inset-bottom));z-index:5;border-top:1px solid var(--aw-line);border-bottom:0}
#trade-match-modal .aw-return button:last-child{flex:1}
#aw-options{display:none;color:var(--aw-dim);font-size:13px;background:var(--aw-bg);padding-block:8px}
#aw-options.open{display:block}
#aw-options .aw-filters{padding:14px;border-radius:16px;background:var(--aw-panel);border:1px solid var(--aw-line)}
#aw-options h2{font-size:18px;letter-spacing:-.55px;margin:4px 10px 13px}
#aw-options strong{display:block;margin-bottom:6px}
#aw-options p{margin:18px 14px 8px;line-height:1.45}
#aw-options .aw-filters p{border-top:1px solid var(--aw-line);padding-top:14px;margin:20px 0 9px;padding-inline:10px}
#aw-options .aw-filters button{display:flex;gap:8px;align-items:center;width:100%;border:none;border-radius:12px;padding:9px 11px;background:none;font-size:14px;color:var(--aw-ink);text-align:left}
#aw-options .aw-filters button::before{content:"";width:17px;flex:none}
#aw-options .aw-filters button[aria-pressed=true]{background:var(--aw-chip);font-weight:700}
#aw-options .aw-filters button[aria-pressed=true]::before{content:"✓"}
#aw-options .aw-filters button span{margin-left:auto;font-size:13px;font-weight:450;color:var(--aw-dim)}
@media(max-width:339px){
  #trade-match-modal .diff-match-chip{padding-inline:7px;gap:3px 7px}
  #trade-match-modal .aw-sprite{grid-row:1/4}
  #trade-match-modal .aw-person{grid-column:2/-1}
  #trade-match-modal .aw-return button{padding-inline:7px;font-size:12px}
}
@media(min-width:600px){
  :is(#share-view,#trade-match-modal) .aw-tabs button{flex-direction:row;gap:7px;font-size:14px}
  :is(#share-view,#trade-match-modal) .aw-tabs button span{font-size:13px}
  #trade-match-modal .aw-top>div{min-height:66px}
  #trade-match-modal .aw-title{margin:26px 0 12px}
  #trade-match-modal h1{font-size:29px;letter-spacing:-1.1px}
  #trade-match-modal .aw-title p{font-size:14px}
  #trade-match-modal .aw-columns{display:grid;padding:20px 16px 9px;grid-template-columns:minmax(0,1.65fr) repeat(2,minmax(0,1fr))}
  #trade-match-modal .aw-columns h2{font-size:17px}
  #trade-match-modal .aw-columns strong{display:block}
  #trade-match-modal .diff-match-chip{grid-template-columns:50px minmax(0,calc((100% - 27px)*1.65/3.65 - 54px)) repeat(2,minmax(0,1fr));padding:9px 15px}
  #trade-match-modal .aw-sprite{grid-row:auto;width:50px}
  #trade-match-modal .aw-sprite img{width:50px;height:50px}
  #trade-match-modal .diff-match-main{grid-column:auto}
  #trade-match-modal .diff-match-name{font-size:16px}
  #trade-match-modal .diff-match-qualifier{font-size:14px}
  #trade-match-modal .aw-person{display:block;align-self:center}
  #trade-match-modal .aw-tag:is(.H,.M,.L)>span{display:inline}
  #trade-match-modal .aw-tag{font-size:12px;padding-inline:8px}
  #trade-match-modal :is(.aw-tag b,.aw-who){display:none}
  #trade-match-modal .aw-label{font-size:13px;gap:4px}
}
@media(min-width:1000px){
  #trade-match-modal .aw-layout{display:grid;grid-template-columns:minmax(0,1fr) clamp(257px,24vw,313px);column-gap:35px;align-items:start}
  #trade-match-modal :is(.aw-title,.aw-lookup,.aw-group-tabs,#aw-results){grid-column:1}
  #aw-options{display:block;grid-column:2;grid-row:1/5;position:sticky;top:12px;padding-block:0;margin-top:28px;max-height:calc(100dvh - 44px);overflow-y:auto}
  #trade-match-modal .aw-lookup .aw-toggle{display:none}
  #trade-match-modal .aw-top>div{padding-right:335px}
  #trade-match-modal .aw-return{position:absolute;top:11px;bottom:auto;right:max(14px,calc(50% - 601px));padding:0;background:none;border:0;max-width:310px}
  #trade-match-modal .trade-match-modal{position:relative}
  #trade-match-modal .aw-return button:last-child{flex:none}
}
@media(max-height:500px){
  #trade-match-modal :is(.aw-lookup,.aw-group-tabs){position:static}
  @media(max-width:999px){#trade-match-modal .aw-top,#trade-match-modal .aw-return{position:static;order:-1}}
  #trade-match-modal .trade-match-modal{scroll-padding-block:15px}
}
@media(hover:hover){
  #aw-options .aw-filters button:hover,#trade-match-modal .aw-return button:hover{background:var(--aw-chip)}
}

#share-view .share-hdr .av{height:46px!important;width:46px!important;font-size:17px!important}
#share-view .share-hdr .av img{max-width:46px;max-height:46px}
#share-view .share-hdr-info{min-width:0}
#share-view .share-list-tabs.single-list{display:none}
#share-view .share-hdr-bio{margin:4px 0}
#share-view .share-profile-actions{display:flex;margin-top:2px}
#share-view .share-profile-actions button{min-height:44px}
#share-view .share-profile-actions .bghost{font-size:12px}
#share-view .share-hdr .share-match-overview{margin:4px 0}
#share-view .share-hdr .share-hdr-name{font-size:21px}
#share-view .share-hdr .share-match-metric{display:flex;gap:5px;align-items:baseline;padding:2px;border:none;background:none}
#share-view .share-hdr .share-match-metric strong{font-size:14px}
#share-view .share-hdr .share-match-metric span{color:var(--aw-dim);font-size:12px}
#share-view .share-hdr .share-match-overview{display:flex;flex-wrap:wrap;gap:2px 8px}
#share-view .share-hdr{margin-block:14px 8px}
#share-view .share-body .share-back-link{font-size:12px;padding-inline:5px}
#share-view .share-body .aw-primary{font-size:13px}
#trade-match-modal .aw-group-tabs .aw-tabs button{font-size:12px}
@media(min-width:600px){#trade-match-modal .aw-group-tabs .aw-tabs button{font-size:14px}}
#trade-match-modal [data-aw-clear-facet]{
  background:var(--aw-chip);color:var(--aw-ink);padding:5px 12px;font-size:13px;border:1px solid var(--aw-accent);border-radius:12px;margin:5px 0
}
@media(min-width:1000px){#trade-match-modal [data-aw-clear-facet]{display:none}}
@media(max-width:899px){#main-content.share-dock-active #toast{bottom:calc(100px + env(safe-area-inset-bottom))}}
@media(max-width:700px){
  html:not(.overlay-open) #feedback-stack{bottom:calc(var(--product-nav-height) + 10px + env(safe-area-inset-bottom))}
}
html.overlay-open #feedback-stack{top:calc(8px + env(safe-area-inset-top));bottom:auto}
#feedback-stack #toast{pointer-events:none}
.wants-feedback:not([hidden]){display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 0;font-size:14px}
.wants-feedback span{flex:1 1 160px;overflow-wrap:anywhere}
.wants-feedback .btn{min-height:44px}

#safe-transfer-modal .ov-x{float:inline-end;display:grid;place-items:center;min-width:44px;min-height:44px;margin:0 0 8px 8px;border:1px solid var(--border);border-radius:10px;font-size:1.4rem;color:var(--text)}
#safe-transfer-modal .ov-x:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
#safe-transfer-modal .stb-modal-body{clear:both}
#safe-transfer-modal #stb-title{min-height:44px;overflow-wrap:anywhere}
/* Inter variable, Latin subset at optical size 14. Included in the offline shell.
Copyright 2016 The Inter Project Authors
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
PREAMBLE

The goals of the Open Font License (OFL) are to stimulate
worldwide development of collaborative font projects,
to support the font creation efforts
of academic and linguistic communities,
and to provide a free and open framework
in which fonts may be shared and improved
in partnership with others.

The OFL allows the licensed fonts to be used, studied,
modified and redistributed freely
as long as they are not sold by themselves.
The fonts, including any derivative works,
can be bundled, embedded,
redistributed and/or sold with any software
provided that any reserved names are not used
by derivative works.
The fonts and derivatives, however,
cannot be released under any other type of license.
The requirement for fonts to remain under this license
does not apply to any document
created using the fonts or their derivatives.

DEFINITIONS

"Font Software" refers to the set of files
released by the Copyright Holder(s) under this license
and clearly marked as such.
This may include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such
after the copyright statement(s).

"Original Version" refers to the collection
of Font Software components
as distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative
made by adding to, deleting, or substituting --
in part or in whole --
any of the components of the Original Version,
by changing formats
or by porting the Font Software to a new environment.

"Author" refers to any designer, engineer, programmer,
technical writer or other person
who contributed to the Font Software.

PERMISSION & CONDITIONS

Permission is hereby granted, free of charge,
to any person obtaining a copy of the Font Software,
to use, study, copy, merge, embed, modify, redistribute,
and sell modified and unmodified copies of the Font Software,
subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions,
may be sold by itself.

2) Original or Modified Versions of the Font Software
may be bundled, redistributed and/or sold with any software,
provided that each copy contains the above copyright notice
and this license.
These can be included either as stand-alone text files,
human-readable headers or in the appropriate
machine-readable metadata fields within text or binary files
as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use
the Reserved Font Name(s)
unless explicit written permission is granted
by the corresponding Copyright Holder.
This restriction only applies to the primary font name
as presented to the users.

4) The name(s) of the Copyright Holder(s)
or the Author(s) of the Font Software
shall not be used to promote,
endorse or advertise any Modified Version,
except to acknowledge the contribution(s)
of the Copyright Holder(s) and the Author(s)
or with their explicit written permission.

5) The Font Software,
modified or unmodified, in part or in whole,
must be distributed entirely under this license,
and must not be distributed under any other license.
The requirement for fonts to remain under this license
does not apply to any document
created using the Font Software.

TERMINATION

This license becomes null and void
if any of the above conditions are not met.

DISCLAIMER

THE FONT SOFTWARE IS PROVIDED "AS IS",
WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED,
INCLUDING BUT NOT LIMITED TO
ANY WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT.
IN NO EVENT SHALL THE COPYRIGHT HOLDER BE LIABLE
FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT,
INCIDENTAL, OR CONSEQUENTIAL DAMAGES,
WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE,
ARISING FROM, OUT OF THE USE OR INABILITY TO USE
THE FONT SOFTWARE OR FROM OTHER DEALINGS IN THE FONT SOFTWARE.
*/
@font-face{font-family:'Apri Inter';font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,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) format("woff2")}

/* Trading preparation */
.prep-actions,.prep-filters,.prep-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
.prep-panel>summary{font-size:20px;font-weight:700;cursor:pointer;padding:10px 0}
.prep-actions select{flex:1;min-width:115px;max-width:100%}
.prep-row{padding:10px 0;border-top:1px solid var(--border);justify-content:space-between}
.prep-row>div{flex:1;min-width:95px;overflow-wrap:anywhere}
.prep-row .btn{max-width:100%;white-space:normal;overflow-wrap:anywhere}
.prep-filters{gap:6px;margin-block:8px 14px}
.prep-chip{font:inherit;background:transparent;color:inherit;border:1px solid var(--border);border-radius:12px;cursor:pointer;min-height:44px;padding:0 8px;font-size:13px;font-weight:650}
.prep-chip{flex:1;min-width:44px;padding:6px 3px;overflow-wrap:anywhere;background:var(--card)}
.prep-chip[aria-pressed=true]{background:var(--action-bg);color:var(--action-text);border-color:transparent}
.prep-copy{min-width:min(100%,98px);min-height:44px}
.prep-panel>.type-meta{margin:10px 0;line-height:1.5}
.prep-panel .prep-filters+p{color:var(--danger)}
.prep-summary>summary{cursor:pointer;padding:12px 0;font-weight:700}
.prep-summary .contextual-details{border-top:1px solid var(--border)}

/* Trainers and Quick Copy */
.prep-panel{margin:12px 0;scroll-margin-top:12px;overflow-wrap:anywhere}
.prep-panel>summary{min-height:44px}
.prep-panel .prep-actions{margin-top:6px}
.prep-panel .prep-filters+p:empty{display:none}
.prep-chip[aria-pressed=true]::before{content:'✓';margin-inline-end:4px}
.prep-list,.trainer-favorites-preview-list,.recent-trainer-list{background:var(--card);border:1px solid var(--border);border-radius:var(--radius-lg)}
.prep-list{padding:0 clamp(10px,3vw,16px)}
.prep-list .prep-row:first-child{border-top:0}
.prep-row{min-height:72px}
.prep-row strong{font:680 var(--type-card)}
.prep-row .type-meta{margin-top:3px;color:var(--muted)}
.prep-row .prep-copy{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding-inline:10px}
.prep-row .prep-copied,.contextual-copy-actions .is-copied,.event-card .event-current-badge{background:var(--mint);border-color:transparent;color:var(--ok)}
#tab-find :is(.trainer-favorites-preview-row,.recent-trainer-row){display:flex;align-items:center;gap:12px;min-height:64px;background:transparent;border:0;border-radius:0;padding:10px 14px}
#tab-find :is(.trainer-favorites-preview-row,.recent-trainer-row)+button{border-top:1px solid var(--border)}
#tab-find :is(.trainer-favorites-preview-row,.recent-trainer-row):hover{background:var(--surface-hover)}
.trainer-initial{display:inline-grid;place-items:center;flex:0 0 auto;width:34px;height:34px;border-radius:50%;background:var(--selected);color:var(--ac2);font-size:15px;font-weight:700}
.trainer-initial[data-tone="1"]{background:var(--mint);color:var(--ok)}
.trainer-initial[data-tone="2"]{background:color-mix(in srgb,var(--blue) 11%,var(--card));color:var(--blue)}
.trainer-initial[data-tone="3"]{background:color-mix(in srgb,var(--violet) 11%,var(--card));color:var(--violet)}
@media(max-width:375px){#tab-find .favorite-card-primary{gap:4px}#tab-find .favorite-card-primary .trainer-initial{width:26px;height:26px;font-size:13px}}

/* Lists, feedback and shared states */
#combined-list .wants-row .myrow-name{font-size:14px;font-weight:650;white-space:normal;overflow-wrap:anywhere;text-align:start}
#combined-list .wants-row .mctrl{gap:0}
#combined-list .wants-row .mctrl button{width:44px;min-width:44px;min-height:44px;border-radius:var(--radius-md)}
#combined-list .wants-row .myrow-remove:is(:hover,:focus-visible){color:var(--danger)}
:is(.ui-state-empty,.ui-state-offline,.ui-state-unavailable) .ui-state-icon .state-svg{visibility:hidden}
.ui-state .ui-state-skeleton span{background:var(--selected)}
body .ui-state{background:var(--card);border-radius:var(--radius-md)}
body .ui-state :is(.ui-state-title,.ui-state-detail){overflow-wrap:anywhere}

/* Agenda, settings and account pages */
:is(#events-out .event-card,#event-detail-modal) .event-type-tag{--kind:var(--muted);color:var(--kind);background:color-mix(in srgb,var(--kind) 9%,var(--card));border:0;border-radius:var(--radius-pill);padding:3px 8px;font-size:12px;font-weight:650;white-space:normal}
:is(#events-out .event-card,#event-detail-modal) .event-type-tag[data-kind=raids]{--kind:var(--violet)}
:is(#events-out .event-card,#event-detail-modal) .event-type-tag[data-kind=max]{--kind:var(--H)}
:is(#events-out .event-card,#event-detail-modal) .event-type-tag[data-kind=gbl]{--kind:var(--blue)}
:is(#events-out .event-card,#event-detail-modal) .event-type-tag[data-kind=research]{--kind:var(--ok)}
:is(#events-out .event-card,#event-detail-modal) .event-type-tag[data-kind=spotlight]{--kind:var(--ac2)}
#events-out .event-card .event-card-date{font-weight:600;color:var(--text);font-size:13px}
#events-out .event-card .event-agenda-hours{color:var(--ac2);font-weight:700}
#events-out .event-card-kicker{flex-wrap:wrap}
/* Selected fills need their own foreground in both color schemes. */
body .filter-bar .fbtn.on:is(.fH,.fM,.fL),body .fbtn.on:is(.fH,.fM,.fL),body .notif-badge,body .offer-row .offer-from .fcfs-tag{color:var(--card)}
body .cpbtn.copied,body .diff-copy-chip.copied,#events-out .event-card .event-current-badge{background:var(--mint);color:var(--ok);border-color:transparent}

/* Keep four priority labels readable when the workspace narrows. */
.wants-priority-filter button{padding-inline:3px}
@media(max-width:380px){
  #tab-mylist .wants-list-toolbar{gap:5px}
  #tab-mylist .wants-list-toolbar .btn-secondary{padding-inline:8px;gap:5px}
  .wants-priority-filter button{font-size:12px}
  #tab-mylist #wants-add-name{padding-inline:8px;text-overflow:ellipsis}
}
.group-management:not([open])>.group-management-panel{display:none}
.group-management[open],.group-management-panel,.group-management-panel .group-create{min-width:0;max-width:100%}
@media(max-width:800px){.group-management-panel{grid-template-columns:minmax(0,1fr)}.group-delete-action{justify-self:start;white-space:normal}}

#combined-list .wants-row .myrow-name{min-height:44px}
:is(.admin-nav,.event-filter-row){scroll-padding-inline:12px}
:is(.share-hdr,.public-share-cta,.share-body) .btn{min-height:44px}
:is(.share-hdr,.share-body) .btn-secondary{background:var(--card)}
@media(max-width:700px){
  #app .page,.share-body,.privacy-page{padding-left:max(14px,env(safe-area-inset-left));padding-right:max(14px,env(safe-area-inset-right))}
  #app .topbar{padding-left:max(12px,env(safe-area-inset-left));padding-right:max(12px,env(safe-area-inset-right))}
}
@media(min-width:701px){
  html{scroll-padding-block:calc(var(--topbar-h) + 62px) 16px}
}
`;
    document.head.append(style);
  }
  function syncThemeButton(btn){
    const focused=btn===document.activeElement,parent=btn.parentElement;
    btn.outerHTML=themeButton();
    if(focused)parent.querySelector('.aw-theme')?.focus({preventScroll:true});
  }
  function initTheme(apply){
    ensureWantsStyles();
    const sync=()=>document.querySelectorAll('.aw-theme').forEach(syncThemeButton);
    matchMedia('(prefers-color-scheme:dark)').addEventListener('change',sync);
    document.addEventListener('click',e=>{
      const button=e.target.closest('.aw-theme');if(!button)return;
      apply(button.getAttribute('aria-pressed')==='true'?'light':'dark');sync();
    });
  }
  function brand(){
    return '<span class="aw-brand"><img src="assets/brand/apri.webp?v='+attr(global.__POGO_RELEASE_ID)+'" width="32" height="32" alt="">Apri</span>';
  }
  function friendCode(code){
    if(!code)return '';
    return `<div class="share-profile-actions">
      <code>${text(code)}</code>
      <button type="button" class="btn btn-secondary" data-public-share-action="copy-friend" aria-label="${attr(t('product.copyFriend'))}">
        <svg class="ui-icon ui-icon-sm" aria-hidden="true"><use href="#ui-icon-copy"></use></svg>
        <span aria-live="polite">${text(t('share.copy'))}</span>
      </button>
    </div>`;
  }
  async function copyFriendCode(event){
    const button=event.currentTarget;
    const feedback=button.querySelector('span');
    const digits=button.previousElementSibling.textContent.replace(/\D/g,'');
    try{
      await global.navigator.clipboard.writeText(digits);
      feedback.textContent=t('share.copied');
    }catch{
      feedback.textContent=t('strings.copyFailed');
    }
  }
  // "Show more" replaces the grid. Keep a reader on the first newly
  // revealed card, even on the last page where the control disappears.
  function focusSharedSection(section,previousCount){
    const next=section?.querySelectorAll('.share-pcard')[previousCount];
    const target=next||section?.querySelector('.share-section-toggle');
    if(!target)return;
    if(next){
      next.tabIndex=-1;
      next.focus({preventScroll:true});
      next.scrollIntoView({block:'center',inline:'nearest'});
    }else target.focus();
  }
  function sharedHeader(){
    const banner=document.querySelector('#share-view .share-meta-banner');
    if(!banner)return;
    const copy=document.querySelector('#share-hdr [data-public-share-action="copy-friend"]');
    if(copy)copy.onclick=copyFriendCode;
    banner.classList.add('branded');
    if(!banner.querySelector('.aw-brand')){
      banner.insertAdjacentHTML('afterbegin',brand()+themeButton()+'<span class="aw-readonly"></span>');
      banner.querySelector('.share-meta-banner > span[data-i18n]')?.classList.add('aw-sr');
      banner.querySelector('.share-meta-banner > svg')?.setAttribute('hidden','');
    }else syncThemeButton(banner.querySelector('.aw-theme'));
    banner.querySelector('.aw-readonly').textContent=label('readonly');
  }
  // Both readers have a main landmark already. Replace all prior publication
  // controls before mounting the read-only bar for a pending or failed read.
  function shareNoticeHeader(username,loading){
    const header=document.getElementById('share-hdr');
    const title=text(t('share.listTitle',{username}));
    const initials=loading?'<div class="share-loading-avatar" aria-hidden="true">'+text([...String(username||'?')].slice(0,2).join('').toUpperCase())+'</div>':'';
    const subtitle=loading?'':'<div class="share-hdr-meta"><span class="meta-item">'+text(t('share.publicLink'))+'</span></div>';
    if(header)header.innerHTML=initials+'<div class="share-hdr-info"><div class="share-hdr-name" role="heading" aria-level="1">'+title+'</div>'+subtitle+'</div>';
    sharedHeader();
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
    return {username:jump.username,type:jump.type,priority:browseFilters.includes(jump.priority)?jump.priority:'all',
      q:String(jump.q||'').slice(0,100),scroll:Math.max(0,Number(jump.scroll)||0),created:jump.created};
  }

  const browseFilters=['all','H','M','L','EVERYDAY','SHINY','SPARKLE','BACKGROUND'];
  // A tap on the exposed edge can focus a field without revealing its text.
  function revealBrowseFocus(){
    const field=document.activeElement;
    if(!field?.matches('#aw-find, #aw-browse .aw-filter'))return;
    const rect=field.getBoundingClientRect(),view=global.visualViewport;
    const top=view?.offsetTop||0,bottom=top+(view?.height||global.innerHeight);
    if(rect.top<top||rect.bottom>bottom)field.scrollIntoView({block:'center',inline:'nearest'});
  }
  // The footer and toast live outside the share view. Follow view changes
  // and removal of the browse bar, without watching the rendered list.
  let dockObserver;
  function syncShareDock(tabs){
    const view=document.getElementById('share-view');
    const main=document.getElementById('main-content');
    const sync=()=>main.classList.toggle('share-dock-active',
      view.classList.contains('active')&&!!document.getElementById('apri-share-compare'));
    if(!dockObserver){
      dockObserver=new MutationObserver(sync);
      dockObserver.observe(view,{attributeFilter:['class']});
      dockObserver.observe(tabs.parentElement,{childList:true});
    }
    sync();
  }
  function attachBrowse({state,rows,render,compare,anonymous,foldSections}){
    const tabsHost=document.getElementById('share-list-tabs');
    const out=document.getElementById('share-list-out');
    let root=document.getElementById('aw-browse');
    if(!root){
      root=document.createElement('div');root.id='aw-browse';
      tabsHost.after(root);
    }
    tabsHost.classList.toggle('single-list',!!tabsHost.querySelector('.ltab:only-child.active'));
    const focused=document.activeElement?.id==='aw-find',pos=focused?document.activeElement.selectionStart:0;
    const returnCompare=document.activeElement?.id==='apri-share-compare';
    root.innerHTML=search('aw-find',label('find'),state.q)+'<select class="aw-filter field-control" aria-label="'+attr(label('filters'))+'"></select>';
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
    syncShareDock(tabsHost);
    const fold=document.createElement('button');
    fold.className='order-open';fold.type='button';
    function syncFold(){
      const toggles=out.querySelectorAll('.share-section-toggle');
      fold.hidden=!toggles.length;
      fold.textContent=t([...toggles].some(b=>b.getAttribute('aria-expanded')==='true')?'order.collapse':'order.expand');
    }
    fold.onclick=()=>{
      if(foldSections&&!fold.isConnected)return;
      const collapse=!!out.querySelector('.share-section-toggle[aria-expanded="true"]');
      const keys=[...out.querySelectorAll('.share-section-toggle')].filter(b=>(b.getAttribute('aria-expanded')==='true')===collapse).map(b=>b.closest('section').dataset.wantSection);
      if(foldSections){
        if(keys.length)foldSections(keys,collapse);
      }else{
        for(const key of keys)[...out.querySelectorAll('.share-section-toggle')].find(b=>b.closest('section').dataset.wantSection===key)?.click();
      }
      syncFold();
    };
    root.append(fold);
    out._browseController?.abort();
    out._browseController=new AbortController();
    const options={signal:out._browseController.signal};
    out.addEventListener('click',()=>queueMicrotask(syncFold),options);
    root.addEventListener('focusin',()=>requestAnimationFrame(revealBrowseFocus),options);
    (global.visualViewport||global).addEventListener('resize',revealBrowseFocus,options);
    const searchCache=new WeakMap();
    function draw(reset){
      const words=searchTerms(state.q);
      const hits=rows.filter(row=>matchesTerms(row,words,searchCache));
      const matchesScope=(row,key)=>global.PogoDomain.priorityValues.tradeFilter(row,key);
      const labels={all:label('all'),EVERYDAY:t('order.everyday'),SHINY:t('order.special'),BACKGROUND:t('share.backgrounds'),SPARKLE:t('share.flagShiny')};
      const groups=browseFilters.map(key=>[key,labels[key]||pri(key),
        hits.filter(row=>matchesScope(row,key)).length]);
      const filter=root.querySelector('.aw-filter');
      filter.replaceChildren(...groups.map(([key,title,count])=>new Option(title+' ('+count+')',key)));
      filter.value=state.priority;
      const selected=hits.filter(row=>matchesScope(row,state.priority));
      if(rows.length&&!selected.length){
        out.innerHTML='<div class="aw-empty" role="status"><p>'+text(label('noResults'))+'</p><button type="button" data-aw-reset>'+text(label('reset'))+'</button></div>';
        out.querySelector('[data-aw-reset]').onclick=()=>{
          state.priority='all';state.q='';root.querySelector('input').value='';draw(true);root.querySelector('input').focus();
        };
      }else render(selected);
      syncFold();
      if(reset&&root.getBoundingClientRect().top<=1)root.scrollIntoView({block:'start'});
    }
    root.querySelector('input').maxLength=100;
    root.querySelector('input').oninput=e=>{state.q=e.target.value;draw(true);};
    root.querySelector('.aw-filter').onchange=e=>{
      state.priority=e.target.value;draw(true);
    };
    draw(false);
    if(focused){const input=root.querySelector('input');input.focus({preventScroll:true});input.setSelectionRange(pos,pos);}
  }
  ui.wantsView=Object.freeze({normal,matches,search,tabs,themeButton,initTheme,brand,friendCode,sharedHeader,shareNoticeHeader,focusSharedSection,continueInApp,takeContinuation,attachBrowse});
})(window);

// Loaded only for the full app or a shared wishlist. Keep login lightweight.
(function installWishlistStyles(){
  if(typeof document==='undefined'||!document.head?.appendChild||document.getElementById('wishlist-styles'))return;
  const style=document.createElement('style');
  style.id='wishlist-styles';
  style.textContent=`/* Apri .192 — compact wants and owner-controlled special trade order */
.order-tools,.rank-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.order-tools{background:var(--bg);padding:6px 0}
.order-tools select,.order-tools button,.order-open,#special-order button{font:inherit;font-size:13px;color:var(--text);background-color:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:6px 10px;min-height:44px}
.order-tools .wants-find{width:100%}
#tab-mylist .wants-priority-filter{margin-bottom:6px}
#tab-mylist .wants-priority-filter button{display:flex;align-items:center;flex-wrap:wrap;gap:2px 7px;min-height:44px}
#tab-mylist .wants-priority-filter .wants-filter-count{font-variant-numeric:tabular-nums}
#tab-mylist .wants-priority-filter button[aria-pressed=false] .wants-filter-count{color:var(--muted)}
#combined-list [data-wants-section="SHINY"]>.wants-section-header{grid-template-columns:minmax(0,1fr) auto auto}
.order-open{color:var(--ac);background:transparent;border-color:transparent}
#combined-list.compact-wants .mygrid,.share-want-section .share-pgrid{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:8px;padding:4px 0;border:0}
#combined-list.compact-wants .myrow,.share-want-section .share-pcard{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:4px;min-width:0;text-align:center;background:var(--bg2);border-radius:10px;border:1px solid var(--border);padding:0 0 8px;overflow:hidden;overflow-wrap:anywhere}
#combined-list.compact-wants .myrow-copy{flex:none;display:block;align-self:center;min-height:32px}
#combined-list.compact-wants .myrow{min-height:0}
#combined-list.compact-wants .myrow-copy,.share-want-section .share-pcard-info{width:100%;padding:0 4px;position:static}
#combined-list.compact-wants .wants-name,.share-want-section .share-pcard-name{display:block;position:static;text-align:center;white-space:normal;font-size:13px;font-weight:600;line-height:1.22;padding:0;width:100%;min-height:0;overflow-wrap:anywhere}
/* The button is one line, but its focus ring surrounds the full tile.
   Reserve room for the artwork above and traits below on keyboard moves. */
#combined-list.compact-wants .wants-name{scroll-margin-block:80px 44px}
#combined-list.compact-wants .wants-name:after{content:'';position:absolute;inset:0;z-index:3}
#combined-list.compact-wants .myrow-active-traits,.share-want-section .share-pcard-meta{display:flex;justify-content:center;gap:3px;flex-wrap:wrap}
#combined-list.compact-wants .myrow-trait,.share-want-section .share-pcard-flag{font-size:12px;padding:1px 3px;white-space:normal;overflow-wrap:anywhere}
#combined-list.compact-wants .myrow-sprite-wrap,.share-want-section .share-pcard-sprite-wrap{display:grid;place-items:center;position:relative;isolation:isolate;width:100%;height:64px;flex:0 0 64px;background:radial-gradient(ellipse,#a8b6de23,transparent 70%)}
#combined-list.compact-wants .myrow-sprite-wrap>.myrow-sprite,.share-want-section .share-pcard-sprite-wrap>.share-pcard-sprite{width:52px;height:52px;object-fit:contain;position:relative}
.order-wall,.share-want-section .share-pcard-sprite-wrap>.share-pcard-background{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:contrast(1.17) saturate(1.12);z-index:-1;mask-image:linear-gradient(#000 55%,transparent)}
#combined-list:not(.compact-wants) .order-wall{display:none}
.combined-priority-field[hidden]{display:none!important}
#combined-list .order-open{
  display:inline-flex;align-items:center;justify-content:center;gap:5px;
  min-height:44px;padding:6px 12px;border:1px solid var(--control-border);
  border-radius:var(--radius-md);background:var(--card);color:var(--text);font:650 var(--type-meta)
}
#combined-list .order-open:hover{background:var(--surface-hover)}
#special-order{box-sizing:border-box;width:min(568px,calc(100vw - 24px));max-width:none;max-height:calc(100dvh - 32px);
  margin:auto;padding:20px;border-radius:var(--radius-lg);background:var(--card);color:var(--text);border:1px solid var(--border);overflow:hidden}
#special-order[open]{display:flex;flex-direction:column}
#special-order::backdrop{background:#0009;backdrop-filter:blur(3px)}
#special-order h2{font:720 var(--type-section);margin:0;letter-spacing:-.02em}
#order-help{margin:6px 0 14px;font:var(--type-meta);color:var(--muted)}
#special-order .rank-grid{min-height:0;overflow:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-width:thin;border-block:1px solid var(--border);scroll-padding:4px}
#special-order .rank-grid button{
  position:relative;display:grid;grid-template-columns:44px 2.2em 48px minmax(0,1fr);grid-template-rows:auto auto;
  align-items:center;width:100%;margin:3px 0;padding:4px 8px 4px 0;min-height:58px;font:var(--type-body);background:none;
  border:0;border-radius:var(--radius-md);text-align:left;overflow-wrap:anywhere;-webkit-user-select:none;user-select:none;touch-action:pan-y
}
#special-order .rank-grip,#special-order .rank-grid b,#special-order .rank-picture{display:grid;place-items:center;grid-row:1/3;color:var(--muted)}
#special-order .rank-grip{width:44px;min-height:48px;height:100%;touch-action:none;cursor:grab;-webkit-touch-callout:none}
#special-order .rank-grip svg{width:22px;height:22px}
#special-order .rank-grid b{font-variant-numeric:tabular-nums;font-weight:600}
#special-order .rank-picture{position:relative;isolation:isolate;height:46px;overflow:hidden;border-radius:8px}
#special-order .rank-sprite{position:relative;width:42px;height:42px;object-fit:contain}
#special-order img{pointer-events:none}
#special-order .rank-grid :is(.rank-name,small){grid-column:4;padding-inline-start:10px;white-space:normal}
#special-order .rank-name{align-self:end;font-weight:650}
#special-order .rank-name[data-solo]{grid-row:1/3;align-self:center}
#special-order .rank-grid small{align-self:start;font:var(--type-meta);color:var(--muted)}
#special-order .rank-grid small:empty{display:none}
#special-order .rank-grid button:is(:hover,:focus-visible),#special-order .rank-tools button:enabled:not(.bsave):hover{background:var(--surface-hover)}
#special-order .rank-grid button[aria-pressed=true],#special-order .rank-grid .dragging{background:var(--selected);color:var(--ac2)}
#special-order .rank-grid button:focus-visible{outline:2px solid var(--ac2);outline-offset:-2px}
#special-order .rank-grid button[data-insert=before]{box-shadow:0 -3px var(--ac2)}
#special-order .rank-grid button[data-insert=after]{box-shadow:0 3px var(--ac2)}
#special-order .rank-tools{gap:6px;flex:none;font:var(--type-meta)}
#special-order .rank-tools button{font:640 var(--type-meta);min-width:44px;min-height:44px;max-width:100%;white-space:normal}
#special-order .rank-move{padding-block:10px;border-bottom:1px solid var(--border)}
#special-order .rank-move button{padding:0;display:grid;place-items:center;flex:none}
#special-order :is([data-rank=last],[data-rank=down]) svg{transform:rotate(180deg)}
#special-order .rank-move span{flex:1 1 100px;min-width:0;max-height:14dvh;overflow:auto;overflow-wrap:anywhere;color:var(--muted);font-variant-numeric:tabular-nums}
#special-order .rank-actions{padding-top:12px}
#special-order button[data-rank=undo]{margin-right:auto;color:var(--ac2);background:transparent;border-color:transparent}
#special-order .bsave{background:var(--action-bg);color:var(--action-text);padding-inline:18px}
#special-order button:disabled{opacity:.55;cursor:default}
@media(max-width:480px){
 #special-order{padding:14px;max-height:calc(100dvh - 20px)}
 #special-order .rank-move span{flex-basis:100%;text-align:center}
 #special-order .rank-move button{flex:1}
 #special-order .rank-grid button{grid-template-columns:44px 1.5em 44px minmax(0,1fr)}
 #special-order .rank-actions button{padding:6px 9px}
 #special-order .rank-grid :is(.rank-name,small){padding-inline-start:5px}
}
@media(max-height:500px){
 #special-order{padding:10px;overflow:auto}
 #special-order #order-help{margin:2px 0 5px}
 #special-order .rank-grid{min-height:86px}
 #special-order .rank-move{padding-block:5px}
 #special-order .rank-move span{flex:1 1 58px;text-align:left}
 #special-order .rank-actions{padding-top:5px}
}
@media(max-width:960px){
 #combined-list.compact-wants .mygrid,.share-want-section .share-pgrid{grid-template-columns:repeat(6,minmax(0,1fr))}
}
@media(max-width:700px){
 .order-tools,#aw-browse{position:sticky;top:0;z-index:12;background:var(--bg)}
 .order-tools{gap:4px}
 .order-tools select,.order-tools button{font-size:12px;padding:5px}
 #combined-list.compact-wants .mygrid,.share-want-section .share-pgrid{grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}
 #combined-list.compact-wants .wants-name,.share-want-section .share-pcard-name{font-size:12px}
 #combined-list.compact-wants .myrow-sprite-wrap,.share-want-section .share-pcard-sprite-wrap{height:54px;flex-basis:54px}
}
@media(max-width:365px){
 #combined-list.compact-wants .mygrid,.share-want-section .share-pgrid{grid-template-columns:repeat(3,minmax(0,1fr))}
}
#combined-list.compact-wants .myrow .myrow-copy .wants-name{display:block;text-align:center}
#combined-list.compact-wants .myrow-copy{align-content:start}
#combined-list.compact-wants .myrow .myrow-active-traits{flex-wrap:wrap}
#share-view #share-list-out .share-want-section .share-pgrid{grid-template-columns:repeat(auto-fill,minmax(min(100%,112px),1fr));border:0;gap:8px;background:transparent}
#share-view #share-list-out .share-pcard.card-row{display:flex;flex-direction:column;gap:4px;min-width:0;min-height:0;padding:0 0 8px;border-radius:10px;background:var(--aw-panel);border:1px solid var(--aw-line)}
#share-view #share-list-out .share-pcard.card-row>.share-pcard-sprite-wrap{width:100%;height:62px}
#share-view #share-list-out .share-pcard-sprite-wrap>.public-share-pokemon-mark{position:relative;z-index:1;width:32px;height:32px;align-self:center;justify-self:center;border-radius:50%}
#share-view #share-list-out .share-pcard-name{font-size:13px;line-height:1.2}
#share-view #share-list-out .share-pcard-info :is(.share-pcard-flag,.share-pcard-mod,.share-pcard-background-label){font-size:12px;max-width:100%;overflow-wrap:anywhere;word-break:normal}
#share-view #aw-browse .order-open{color:var(--aw-ink)}
@media(max-width:700px){
 #share-view #share-list-out .share-want-section .share-pgrid{grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}
 #share-view #share-list-out .share-pcard-name{font-size:12px}
 #share-view .share-body #aw-browse{position:sticky;top:0;z-index:12}
}
@media(max-width:365px){#share-view #share-list-out .share-want-section .share-pgrid{grid-template-columns:repeat(3,minmax(0,1fr))}}
#combined-list.compact-wants .myrow-sprite-wrap,.share-want-section .share-pcard-sprite-wrap,.rank-picture{overflow:hidden}
#combined-list.compact-wants .myrow-sprite-wrap img.myrow-sprite,.rank-picture img.rank-sprite{max-width:44px;max-height:44px;image-rendering:auto}
#combined-list.compact-wants .myrow-active-traits:empty{display:none}
#combined-list.compact-wants .myrow .myrow-copy .wants-name{width:100%;min-width:0;padding:0;min-height:0;height:auto}
#combined-list.compact-wants .myrow .myrow-copy .myrow-active-traits{height:auto;min-height:0;line-height:1.25}
/* Trainer comparison uses the current Favorites session and the app shell. */
#tab-find .trainer-discovery-content[data-mode=compare] :is(.trainer-discovery-supporting,.favorite-groups-disclosure>summary){display:none!important}
#tab-find [data-mode=compare] :is(.favorite-groups-disclosure,#trainer-groups,.trainer-discovery-workspace,.trainer-discovery-primary,#trainer-panel-favorites),
#trainer-group-results.comparing{display:block;min-width:0;max-width:100%;padding:0;margin:0;border:0;background:none;box-shadow:none}
#tab-find [data-mode=compare] #trainer-group-status:not(:empty){padding:20px 0;color:var(--muted);font:var(--type-body)}
#trainer-group-results .prep-summary{display:block;min-width:0;max-width:100%;padding:0;margin:16px 0 32px}
.prep-summary :is(.compare-actions,.demand-tools,.compare-segments,.compare-faces,.compare-species,.compare-amount,.compare-open,.compare-find){display:flex;align-items:center}
.compare-actions,.demand-tools{gap:10px;flex-wrap:wrap}
#trainer-group-results .prep-summary :is(.compare-actions,.demand-tools) :is(button,select,input){font-size:14px;line-height:1.3;min-width:0;min-height:44px;height:auto;width:auto;display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:10px 14px;border:1px solid var(--border);background-color:var(--card);color:var(--text);border-radius:10px;white-space:normal;font-weight:500;max-width:100%;margin:0}
#trainer-group-results .prep-summary .compare-actions .compare-today{background:transparent;color:var(--muted);border-color:transparent;padding-inline:5px}
.compare-open,.compare-find{position:relative;min-width:0;max-width:100%}
.compare-open>svg,.compare-find>svg{position:absolute;left:12px;pointer-events:none;z-index:1;color:var(--muted)}
#trainer-group-results .compare-open select.field-control{padding-inline:36px 30px;max-width:265px}
#trainer-group-results .compare-find input.field-control{width:100%;padding-left:36px}
#trainer-group-results .compare-priority.field-control{padding-right:32px}
/* Let search take the room left after the translated priority control. */
.compare-find{flex:1 1 120px;max-width:260px;margin-inline-start:auto}
.compare-card,.compare-insights[open],.compare-chooser,.prep-summary>.prep-panel[open],.prep-summary>.group-review[open]{background:var(--bg2);border:1px solid var(--border);border-radius:16px;padding:14px 20px 4px;margin-top:14px;min-width:0;overflow-wrap:anywhere}
.compare-insights[open],.compare-chooser,.prep-summary>.prep-panel[open],.prep-summary>.group-review[open]{padding-bottom:14px}
.prep-summary>:is(.compare-insights,.prep-panel,.group-review):not([open]){display:none}
.prep-summary>.compare-insights>summary,.prep-summary>.prep-panel>summary{display:none}
.compare-insights .type-meta{margin:4px 0;line-height:1.6}
.compare-segments{border-radius:11px;background:var(--bg);padding:3px;border:1px solid var(--border)}
#trainer-group-results .prep-summary .compare-segments .btn{background:none;border:none;border-radius:8px;min-height:44px;padding:8px 13px;color:var(--muted);font-weight:600}
.prep-summary .demand-list{margin-top:12px;min-width:0;max-width:100%}
.compare-columns{display:grid;grid-template-columns:37% 30% 10% 23%;align-items:center;padding:0 8px;line-height:1.35}
.compare-labels{font-size:12px;color:var(--muted);min-height:36px}
.compare-high,.compare-labels span:nth-child(3){text-align:center}
.compare-labels span:last-child,.compare-faces{box-sizing:border-box;text-align:center;position:relative;padding-inline-end:18px}
.compare-faces>svg{position:absolute;right:0}
@media(min-width:761px){.compare-labels span:first-child{padding-inline-start:56px}}
.demand-row{border-top:1px solid var(--border)}
.demand-row>summary{min-height:62px;cursor:pointer;list-style:none;font-size:14px}
.demand-row>summary::-webkit-details-marker{display:none}
.demand-row>summary:hover,.demand-row[open]>summary{background:color-mix(in srgb,var(--text) 4%,transparent)}
.compare-species{gap:12px;min-width:0;padding:6px 6px 6px 0}
.compare-species small{display:block;margin-top:2px}
.compare-art{display:flex;align-items:center;justify-content:center;width:44px;height:44px;flex-shrink:0}
.compare-art>*{max-width:100%;max-height:100%}
.compare-columns small{font-size:12px;color:var(--muted);font-weight:400}
.compare-amount,.compare-high{font-variant-numeric:tabular-nums}
.compare-amount small{white-space:pre}
.compare-bar{display:block;width:56%;height:5px;border-radius:6px;margin-left:14px;background:color-mix(in srgb,var(--text) 13%,transparent)}
.compare-bar span{display:block;background:var(--accent);height:100%;border-radius:inherit}
.compare-high{color:var(--danger)}
.compare-high.no-high{color:var(--muted);font-weight:500}
.compare-faces{justify-content:center;gap:6px}
.compare-avatar{display:grid;place-items:center;width:28px;height:28px;background:var(--card);color:var(--text);font-size:12px;font-weight:600;border-radius:50%;overflow:hidden;border:1px solid var(--bg2)}
.compare-avatar>*{pointer-events:none}
.compare-chooser[hidden],.demand-tools>button[hidden]{display:none!important}
.compare-avatar+.compare-avatar{margin-left:-8px}
.compare-faces svg{color:var(--muted)}
.demand-row[open] .compare-faces svg{transform:rotate(90deg)}
.prep-summary .compare-chooser{padding:6px 10px 10px;margin-block:10px;border-radius:12px;background:var(--bg)}
.roster-heading{display:flex;flex-wrap:wrap;align-items:center;gap:0 8px;min-height:44px;margin-bottom:4px}
.roster-heading .type-meta{color:var(--muted);font-variant-numeric:tabular-nums}
.roster-heading button{margin-left:auto}
.roster-heading button:disabled{color:var(--muted);opacity:1}
.prep-summary .demand-roster{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr));gap:6px}
.demand-roster.long-roster{max-height:min(420px,52dvh);overflow:auto;scroll-padding-block:6px}
.demand-roster label{display:flex;align-items:center;gap:8px;overflow-wrap:anywhere;min-height:44px;padding:6px 8px;border:1px solid var(--border);border-radius:9px;color:var(--text);font:550 13px/1.35 var(--font);cursor:pointer}
.demand-roster label.is-included{background:var(--card)}
.demand-roster label:focus-within{border-color:var(--ac2)}
.demand-roster input{flex:none;width:18px;height:18px;margin:0;accent-color:var(--accent)}
@media(max-width:600px){
 .prep-summary .demand-roster{grid-template-columns:repeat(2,minmax(0,1fr))}
 .demand-roster label:last-child:nth-child(odd){grid-column:1/-1}
}
@media(max-width:760px){
 .compare-actions,.demand-tools{gap:6px}
 .compare-card{padding:10px 8px 4px;border-radius:12px}
 .compare-segments .btn{flex:1}
 #trainer-group-results .prep-summary :is(.compare-actions,.demand-tools) :is(button,select,input){font-size:13px;padding:8px}
 #trainer-group-results .prep-summary .demand-tools :is(select,input){font-size:16px}
 .compare-columns{grid-template-columns:minmax(0,1fr) clamp(57px,16%,88px) clamp(36px,10%,52px) clamp(64px,20%,90px);padding:0 2px}
 .compare-amount,.compare-labels span:nth-child(2){text-align:center;justify-content:center}
 .compare-labels span{min-width:0;line-height:1.2;hyphens:auto}
 .compare-labels span:first-child{padding-inline-start:39px}
 .compare-labels{min-height:40px}
 .compare-amount>span{font-weight:650}
 .compare-species strong{font-weight:650;line-height:1.35}
 .compare-faces svg{height:16px}
 .demand-matrix .compare-badge[data-compact]{position:relative}
 .demand-matrix .compare-badge[data-compact] span{position:absolute;inset:0;overflow:hidden;clip-path:inset(50%);width:1px;height:1px;white-space:nowrap}
 .demand-matrix .compare-badge[data-compact]::before{content:attr(data-compact);font-size:13px;letter-spacing:.015em}
 .compare-labels,.compare-columns small{font-size:12px}
 .compare-labels span:last-child,.compare-faces{padding-inline-end:13px}
 .compare-species{gap:5px}
 .compare-art{width:34px;height:38px}
 .demand-row>summary{min-height:56px;font-size:13px}
 .compare-bar,.compare-avatar:nth-child(n+3){display:none}
 .compare-faces{gap:2px}
 .compare-avatar{width:21px;height:21px;font-size:10px}
 .compare-faces svg{width:12px}
 .compare-faces .compare-avatar:nth-child(2){margin-left:-7px}
}
#trainer-group-results .demand-trainer{font-size:13px;min-height:44px;max-width:100%;white-space:normal;overflow-wrap:anywhere;padding:6px 10px;background:var(--bg2);border-radius:10px}
.matrix-nav{display:flex;align-items:center;justify-content:flex-end;gap:10px;margin:0 0 8px}
.matrix-nav[hidden]{display:none}
.matrix-jump{
  display:flex;align-items:center;justify-content:center;gap:10px;position:relative;min-width:0;min-height:var(--control-min);
  border:1px solid var(--border);padding:4px 10px;border-radius:var(--radius-md);background:var(--card);color:var(--ac2)
}
.matrix-prompt{font-size:13px;font-weight:600}
@media(max-width:760px){.matrix-prompt{display:none}}
.matrix-jump select{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer;font-size:16px}
.matrix-jump .ui-icon{width:16px;height:16px;flex:none}
.matrix-jump:hover{border-color:var(--ac2)}
.matrix-jump:focus-within{outline:2px solid var(--ac2);outline-offset:1px}
.demand-matrix .matrix-target{box-shadow:inset 0 -3px var(--ac2)}
.matrix-range{font-size:13px;color:var(--muted);font-variant-numeric:tabular-nums;text-align:center}
#trainer-group-results .matrix-nav .btn{display:grid;place-items:center;width:44px;height:44px;padding:0;color:var(--ac2)}
#trainer-group-results .matrix-nav .btn[aria-disabled=true]{opacity:.45;cursor:default}
.matrix-scroll{position:relative;max-width:100%;overflow:auto;overflow-anchor:none;max-height:56vh;overscroll-behavior:contain;isolation:isolate;border:1px solid var(--border);border-radius:10px;scrollbar-color:var(--muted) var(--bg);scroll-padding-inline-start:var(--matrix-sticky,0)}
/* Above 600px, keep the final species clear of the fixed controls.
   Allow up to 124px for app bars, 56px for paging, and 8px at each edge. */
@media(min-width:601px){
 .matrix-nav:not([hidden])+.matrix-scroll{
  max-height:min(56vh,max(124px,100dvh - 196px - env(safe-area-inset-bottom)));
 }
}
.matrix-scroll:focus-visible{outline-offset:2px}
.demand-matrix tbody th:focus-visible{outline:2px solid var(--ac2);outline-offset:-3px}
.demand-list>.btn:last-child{width:100%;margin:8px 0 4px}
#trainer-group-results .matrix-range{color:var(--text);font-weight:550}
#trainer-group-results .matrix-nav .btn[aria-disabled=false]{background:var(--accent-soft);border-color:transparent}
#trainer-group-results .matrix-nav .btn[aria-disabled=false]:hover{border-color:var(--ac2)}
.compare-rest-mobile{display:none}
.compare-faces small{white-space:nowrap}
.compare-avatar :is(.pc-sprite-placeholder,.trainer-initial){display:none}
.compare-avatar .pc-sprite-placeholder+.trainer-initial{display:inline}
#trainer-group-results .prep-summary .compare-segments .btn[aria-pressed=false]{background:transparent;color:var(--muted)}
#trainer-group-results .prep-summary .demand-tools select.compare-priority{padding-right:34px}
.prep-summary .prep-list{max-height:46vh;overflow:auto;overscroll-behavior:contain}
.prep-summary .prep-chip[aria-pressed=true]{background:var(--accent-soft);border-color:var(--ac2);color:var(--ac2)}
@media(max-width:760px){
 #trainer-group-results .prep-summary .demand-tools .compare-find input.field-control{padding-inline:32px 6px}
 #trainer-group-results .prep-summary .compare-actions{display:grid;grid-template-columns:1fr auto auto;gap:6px}
 .compare-actions .compare-count{grid-row:1;grid-column:3}
 .compare-actions .compare-today{grid-row:1;grid-column:2}
 .group-review-tools>*{flex:1 1 100%}
 #trainer-group-results .prep-summary .group-review .compare-open select.field-control{width:100%;max-width:none;font-size:14px}

 .compare-faces .compare-rest,.compare-faces .compare-avatar:nth-child(n+2){display:none}
 .compare-rest-mobile{display:inline}
 .compare-avatar{width:23px;height:23px;flex-shrink:0}
 .compare-faces{gap:3px}
 .compare-amount{flex-wrap:wrap}
 .compare-bar{display:block;width:78%;margin:4px 8% 0;height:3px}
 .compare-species>span:last-child{min-width:0}
}
.compare-stats{display:flex;flex-wrap:wrap;gap:12px 24px;margin:0 0 10px}
.compare-stats>span{display:flex;flex-direction:column;gap:3px}
.compare-stats small{color:var(--muted);font-size:12px}
.compare-stats strong{font-size:17px;font-variant-numeric:tabular-nums}
.compare-today[aria-expanded=true]>svg,.compare-count[aria-expanded=true]>svg{transform:rotate(180deg)}
#trainer-group-results .prep-summary .compare-actions .compare-today{gap:5px;color:var(--ac2);padding-inline:6px}
#trainer-group-results .prep-summary .compare-actions .compare-today[aria-expanded=true]{background:var(--accent-soft)}
#trainer-group-results .prep-panel .prep-chip[aria-pressed=true]{background:var(--selected);border-color:color-mix(in srgb,var(--ac2) 50%,transparent);color:var(--ac2)}
#trainer-group-results .prep-filters [data-trade-scope]{min-height:44px}
@media(max-width:420px){
 .compare-labels [data-compact]{font-size:0}
 .compare-labels [data-compact]::before{content:attr(data-compact);font-size:12px}
 #trainer-group-results .prep-summary .compare-actions :is(.compare-today,.compare-count){gap:3px;padding-inline:4px;white-space:normal;overflow-wrap:anywhere}
 #trainer-group-results .prep-summary .compare-actions{grid-template-columns:minmax(0,1.32fr) minmax(0,1fr) minmax(0,1.15fr);gap:4px}
 #trainer-group-results .prep-summary .compare-actions svg{flex-shrink:0}
 #trainer-group-results .prep-summary .compare-actions .compare-count{justify-self:end;min-width:0}
}
#trainer-group-results .prep-summary .compare-segments .btn[aria-pressed=true]{color:var(--text);background:color-mix(in srgb,var(--text) 11%,var(--card));box-shadow:0 1px 4px #0002}
@media(max-width:760px){
 #trainer-group-results .prep-filters{display:grid;grid-template-columns:repeat(6,minmax(0,1fr))}
 .prep-filters .prep-chip{grid-column:span 2;min-height:44px}
 .prep-filters [data-trade-scope]{grid-column:span 3;white-space:normal;min-width:0;padding-inline:4px}
 .compare-labels span{overflow-wrap:anywhere}
}
.prep-summary .demand-event{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;background:var(--bg2);border-inline-start:3px solid var(--accent);padding:12px;margin:10px 0;border-radius:9px}
.event-card .event-card-kicker{flex-wrap:wrap}
.event-wanted,.demand-event span{color:var(--ac);font-size:13px;font-weight:650;overflow-wrap:anywhere}
.event-wanted{background:color-mix(in srgb,var(--accent) 10%,transparent);padding:4px 9px;border-radius:8px}
/* One short list of trainers for the selected form. */
.demand-detail{padding:12px 10px;background:color-mix(in srgb,var(--bg) 55%,transparent);border-radius:12px;margin-bottom:10px;overflow-wrap:anywhere}
.match-forms{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:8px}
#trainer-group-results .match-forms .match-form{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:4px 10px;color:var(--muted);font-size:13px;background:none;border:0;border-radius:10px;white-space:normal}
#trainer-group-results .match-forms .match-form[aria-pressed=true]{color:var(--ac2);background:var(--accent-soft)}
.match-form small{font-size:inherit;font-weight:500;font-variant-numeric:tabular-nums}
.match-people{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,252px),1fr));gap:6px}
#trainer-group-results .match-people .demand-trainer{display:flex;align-items:center;gap:9px;min-width:0;width:100%;background:var(--card);color:var(--text);text-align:left;border:1px solid var(--border);padding:8px 10px;min-height:48px}
#trainer-group-results .match-people .demand-trainer:is(:hover,:focus-visible){border-color:var(--ac2)}
.match-people .compare-avatar,.demand-matrix .compare-avatar{width:28px;height:28px;flex:none;margin:0;background:var(--bg)}
.match-name{flex:1;min-width:0;overflow-wrap:anywhere}
.match-people svg{color:var(--muted);flex:none}
#trainer-group-results .demand-detail .match-more{display:block;margin:6px auto 0;min-height:44px;font-size:13px}
#trainer-group-results .demand-detail .match-more[hidden]{display:none}
.compare-badge{display:inline-block;background:color-mix(in srgb,currentColor 9%,transparent);border-radius:7px;padding:4px 8px;font-size:12px;line-height:1.3;font-weight:600;color:var(--muted);max-width:100%;text-align:center;overflow-wrap:anywhere}
.compare-badge[data-level=H]{color:var(--H)}
.compare-badge[data-level=M]{color:var(--M)}
.compare-badge[data-level=L]{color:var(--L)}
.demand-matrix{--species:clamp(175px,20vw,240px);--trainer-width:144px;border-spacing:0;width:100%;text-align:center;color:var(--muted);font-size:13px;table-layout:fixed}
.demand-matrix :is(th,td){padding:7px;border-bottom:1px solid var(--border);overflow-wrap:anywhere;vertical-align:middle}
.demand-matrix tr>*:first-child,.demand-matrix thead th{position:sticky;background:var(--card);z-index:1}
.demand-matrix tr>*:first-child{left:0;width:var(--species);text-align:left;color:var(--text);border-inline-end:1px solid var(--border)}
.demand-matrix thead th{top:0;z-index:2;background:var(--bg);text-align:center}
.demand-matrix thead th:first-child{z-index:3;padding-inline-start:14px;color:var(--muted);font-weight:500}
.demand-matrix th .compare-art{width:36px;height:36px}
.demand-matrix .compare-species small{display:block;font-size:12px;font-weight:450;color:var(--muted)}
.demand-matrix .compare-badge{min-width:min(76px,100%)}
#trainer-group-results .demand-matrix .demand-trainer{display:flex;align-items:center;justify-content:center;width:100%;gap:7px;color:var(--text);background:none;padding:0}
#trainer-group-results .demand-matrix .demand-trainer:hover{color:var(--ac2)}
.matrix-name{overflow-wrap:anywhere;min-width:0}
@media(max-width:760px){
 .demand-detail{padding:7px}
 #trainer-group-results .match-forms .match-form{padding:4px 7px;font-size:12px;gap:4px}
 .demand-matrix thead th:first-child{padding-inline-start:3px;text-align:center}
 .demand-matrix :is(th,td){padding:5px 3px}
 .demand-matrix{--species:clamp(94px,29vw,124px);--trainer-width:85px}
 .matrix-nav{gap:6px;justify-content:space-between}
 .matrix-jump{flex:1;gap:5px;padding-inline:5px}
 .matrix-nav .btn{flex:none}
 .demand-matrix .compare-species{flex-direction:column;align-items:center;text-align:center;gap:6px}
 .demand-matrix .compare-species strong,.demand-matrix .compare-species small{font-size:12px}
 .demand-matrix .compare-badge{font-size:12px;padding:4px 2px;min-width:min(60px,100%)}
 #trainer-group-results .demand-matrix .demand-trainer{flex-direction:column;gap:4px;font-size:12px}
}
/* In a short window, keep full trainer names and give the room
   normally used by the stacked avatar to the results. */
@media(max-width:760px) and (max-height:410px){
 .demand-matrix thead .compare-avatar{display:none}
 .demand-matrix :is(th,td){padding-block:2px}
}
@media(max-width:359px){
 .compare-columns{grid-template-columns:minmax(0,1fr) 52px 34px 59px}
 .compare-species{gap:3px;padding-right:3px}
 .compare-labels span:first-child{padding-inline-start:37px}
 .compare-faces{gap:1px}
}
#combined-list.compact-wants .wants-form,#share-view .wants-form{display:block;color:var(--muted);font-size:12px;font-weight:500;line-height:1.25;letter-spacing:0;margin-top:2px}
#combined-list.compact-wants .wants-form>span,#share-view .wants-form>span{display:none}
@media(min-width:961px){
 #combined-list.compact-wants .myrow-sprite-wrap img.myrow-sprite{max-width:50px;max-height:50px}
}
/* Public list controls stay together, including when the label is translated. */
#share-view #aw-browse{display:grid;grid-template-columns:minmax(0,1fr) minmax(145px,30%) auto;gap:8px;align-items:center;padding-block:8px}
#share-view #aw-browse :is(.aw-search,.aw-filter){min-width:0;width:100%;margin:0;border:1px solid var(--aw-line);border-radius:10px;min-height:44px;color:var(--aw-ink);background-color:var(--aw-panel)}
#share-view #aw-browse .aw-filter{font-size:14px;padding-inline:10px 30px}
#share-view #aw-browse .order-open{margin:0;min-height:44px;justify-self:end;font-size:13px;font-weight:600}
#share-view #share-list-out .empty-state-title[tabindex="-1"]{border-radius:var(--radius-sm);padding:4px;line-height:1.4}
#share-view #share-hdr .share-hdr-name{line-height:1.2;letter-spacing:-.02em}
#share-view #share-hdr .share-hdr-meta{gap:4px 12px;margin:5px 0;align-items:center;flex-wrap:wrap}
#share-view #share-hdr .profile-discord{font:inherit;color:inherit;margin:0;gap:1px}
#share-view #share-hdr .share-contact{display:flex;align-items:center;gap:0 12px;flex-wrap:wrap}
#share-view #share-hdr .share-profile-actions{min-width:0;max-width:100%}
#share-view #share-hdr code{font:600 14px var(--font);font-variant-numeric:tabular-nums;letter-spacing:.04em;color:var(--aw-ink)}
#share-view #share-hdr .share-profile-actions{align-items:center}
#share-view #share-hdr .share-profile-actions button{padding:4px 8px;border:none;background:transparent;color:var(--aw-accent);display:inline-flex;gap:6px;align-items:center;white-space:normal}
#share-view #share-hdr .share-profile-actions button:hover{background:var(--aw-chip)}
#share-view #share-hdr{margin-bottom:4px}
#share-view #share-hdr .share-match-overview{gap:3px 14px;margin-block:8px}
#share-view #share-hdr .share-match-metric{padding:0}
@media(max-height:410px) and (max-width:899px){
 #share-view .share-body #aw-browse{position:static}
 #share-view .aw-dock{grid-column:1/-1;order:1}
 .share-dock-active #share-view .share-back-link{margin-bottom:8px}
}
#share-view #public-updates-status{margin-bottom:3px;font-size:12px;line-height:1.4}
#share-view #share-list-out .share-pcard.card-row>.share-pcard-sprite-wrap{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr);place-items:center;height:64px;flex:0 0 64px;isolation:isolate;position:relative}
#share-view #share-list-out .share-pcard-sprite-wrap>img.share-pcard-sprite{width:46px;height:46px;max-width:100%;max-height:100%;object-fit:contain;grid-area:1/1}
#share-view #share-list-out .share-pcard-info{display:flex;flex-direction:column;align-items:center;padding:0 3px;min-width:0;max-width:100%}
#share-view #share-list-out .share-pcard-name{font-weight:600;text-align:center;line-height:1.3;letter-spacing:-.015em;text-wrap:balance}
#share-view #share-list-out .share-pcard-meta:empty{display:none}
#share-view #share-list-out .share-pcard-meta{max-width:100%;justify-content:center;gap:2px 5px}
#share-view #share-list-out .share-pcard.card-row{
  --tint:var(--aw-line);gap:2px;border-radius:11px;
  background:linear-gradient(180deg,color-mix(in srgb,var(--tint) 8%,var(--aw-panel)),var(--aw-panel) 72%);
  border-color:color-mix(in srgb,var(--tint) 18%,var(--aw-line));
}
#share-view #share-list-out .share-pcard-sprite-wrap{position:relative}
#share-view #share-list-out .share-pcard-sprite-wrap::before{
  content:"";position:absolute;z-index:1;inset:0 36% auto;height:3px;border-radius:0 0 5px 5px;
  background:var(--tint);opacity:.8;pointer-events:none;
}
#share-view #share-list-out .share-pcard-info>p.share-pcard-note{
  color:var(--aw-dim);font-weight:450;line-height:1.35;text-wrap:pretty;
}
#share-view #share-list-out .share-pcard-flag:is(.gender-f,.gender-m){font:650 16px/1.1 system-ui,sans-serif}
#share-view #share-list-out .share-pcard-flag.lucky{color:var(--ac2)}
@media(max-width:375px){
  #share-view #share-list-out .share-section-toggle{display:grid;grid-template-columns:3px minmax(0,auto) 14px;gap:2px 6px;text-align:start;align-content:center}
  #share-view #share-list-out .share-section-toggle::before{grid-area:1/1/3/2;height:88%}
  #share-view #share-list-out .share-section-toggle .badge{grid-area:1/2/2/3;overflow-wrap:anywhere}
  #share-view #share-list-out .share-section-toggle .share-section-count{grid-area:2/2/3/3}
  #share-view #share-list-out .share-section-toggle .share-section-chevron{grid-area:1/3/3/4}
}

#share-view #share-list-out .share-section-hdr .contextual-copy-actions .btn{border:0;background:transparent;color:var(--aw-dim);padding-inline:5px}
@media(max-width:700px){
 #share-view .share-body #aw-browse{grid-template-columns:minmax(0,1fr) auto;gap:4px 8px;background:var(--aw-bg)}
 #share-view #aw-browse .aw-search{grid-column:1/-1}
 #share-view #aw-browse .aw-filter{font-size:16px}
 #share-view #share-list-out .share-pcard.card-row>.share-pcard-sprite-wrap{height:54px;flex-basis:54px}
 #share-view #share-list-out .share-pcard-sprite-wrap>img.share-pcard-sprite{width:39px;height:39px}
 #share-view #share-list-out .share-pcard-name{font-size:clamp(11px,3vw,13px)}
 #share-view #share-list-out .share-pcard-info{padding:0 1px}
 #share-view #share-hdr .share-hdr-meta{font-size:12px}
}
#events-out .event-card .event-card-cue{color:var(--ac2);background:none;border:0;border-radius:10px;min-height:44px;width:auto;padding:0 8px}
#events-out .event-card .event-card-cue:hover{background:var(--accent-soft)}
#events-out .event-card .event-collapse-chevron{color:var(--muted);margin-block:0}
#events-out .event-agenda-hours{font-variant-numeric:tabular-nums}
#events-out .event-agenda-hours .event-time-basis{display:block;font:500 12px/1.5 var(--font);color:var(--muted)}
#events-out .event-agenda-card .event-card-main{grid-template-columns:minmax(0,1fr);gap:6px}
#events-out .event-agenda-card .event-card-title{grid-column:1;grid-row:1;text-wrap:balance}
#events-out .event-agenda-card .event-card-kicker{grid-column:1;grid-row:2;justify-content:flex-start}
#events-out .event-agenda-card .event-collapse-toggle{align-items:flex-start;padding-block:10px;margin-block:-10px}
#events-out .event-agenda-card .event-collapse-chevron{margin-top:3px}
#events-out .event-group[data-group="day"] .event-agenda-card .event-card-cue{align-self:start;margin-top:-10px}
#events-out .event-card .event-card-cue-label{position:static;width:auto;height:auto;clip:auto}
/* Keep a clear action beside the title. Give dates and bonuses the whole row. */
#events-out .event-card:not(.event-agenda-card){grid-template-columns:minmax(0,1fr) auto}
#events-out .event-card:not(.event-agenda-card) .event-card-main{grid-column:1/-1;grid-row:1;grid-template-columns:subgrid;column-gap:inherit}
#events-out .event-card:not(.event-agenda-card) .event-card-main>*{grid-column:1/-1}
#events-out .event-card:not(.event-agenda-card) .event-card-main>:is(.event-card-kicker,.event-card-title){grid-column:1}
#events-out .event-card:not(.event-agenda-card) .event-card-cue{grid-column:2;grid-row:1;align-self:start;margin:-8px}
#events-out .event-card .event-time-basis{font-size:12px}
#events-out .event-card-time>span{overflow-wrap:anywhere}
@media(max-width:600px){
 #tab-schedule .event-view-mode{flex-wrap:nowrap;gap:10px}
 #tab-schedule .event-view-mode .btn{white-space:normal;line-height:1.3;text-decoration:none;color:var(--muted);padding-inline:4px}
 #tab-schedule .event-view-mode .btn[aria-pressed="true"]{background:var(--accent-soft);border-radius:var(--radius-md);color:var(--ac2)}
}

.demand-matrix th .compare-species{padding:0;line-height:1.25}
.demand-matrix th .compare-species strong{font-weight:650}
.demand-matrix thead th:first-child{background:var(--bg)}
@media(min-width:761px){.demand-matrix thead th:first-child{text-align:left;padding-inline-start:55px}}
#combined-list.compact-wants .myrow .myrow-copy .myrow-active-traits .myrow-trait{font-size:12px;line-height:1.2}
@media(max-width:460px){
 #tab-mylist .wants-priority-filter button{flex-direction:column}
 #combined-list.compact-wants .myrow-copy{padding-inline:2px}
}
@media(max-width:760px){
 .demand-matrix th .compare-art{width:27px;height:27px}
 .demand-matrix .compare-species>span:last-child{line-height:1.2}
 .demand-matrix .compare-species small{margin:0}
}
#combined-list.compact-wants .myrow .myrow-copy .myrow-active-traits .myrow-trait:is([title="♀"],[title="♂"]){font-family:system-ui,sans-serif;font-size:16px;background:none;border:none;padding:0}
#tab-mylist:not(.wants-selecting) #combined-list.compact-wants .myrow-trait:is([title="♀"],[title="♂"]){position:absolute;top:5px;inset-inline-start:5px;line-height:1;pointer-events:none;z-index:2}
#combined-list.compact-wants .myrow-trait[title="♀"]{color:var(--H)}
#combined-list.compact-wants .myrow-trait[title="♂"]{color:var(--L)}

/* Apri shell. On wide screens the middle of the header holds navigation.
   Keep the second row when admin, community or sync controls need that space. */
#app{--content-gutter:max(var(--page-gutter),calc((100% - var(--container-wide))/2 + var(--page-gutter)))}
#app .topbar{padding-inline:var(--content-gutter);box-shadow:none}
#app>.tabs{padding-inline:var(--content-gutter)}
#app .logo{font-size:20px;letter-spacing:-.035em;gap:8px}
#app .topbar-r{gap:8px}
#app .account-trigger{max-width:224px}
#app .account-popover{
  max-height:calc(100dvh - var(--topbar-h) - env(safe-area-inset-bottom) - 16px);
  overflow-y:auto;overscroll-behavior:contain;scroll-padding-block:10px;
}
#app .topbar.account-menu-open{z-index:140}
#app .sync-lbl{font-size:13px;font-weight:550}
#app .page.active{padding-top:clamp(18px,2.4vw,32px)}
#app>.tabs .tab{font-size:14px;letter-spacing:-.012em}
#app>.tabs .tab:focus-visible{outline-offset:-3px}
#app>.tabs .tab.active{color:var(--ac2)}
#app>.tabs .tab.active::after{
  content:"";position:absolute;inset:auto 12px 0;height:3px;
  background:var(--accent);border-radius:4px 4px 0 0;
}
@media(min-width:701px){
  #app>.tabs .tab{gap:10px}
  #app>.tabs .tab-icon-slot::before{inset:-4px -5px;border-radius:9px}
  #app>.tabs{gap:10px}
  #app>.tabs .tab:first-child{margin-inline-start:-6px}
}
@media(min-width:1160px){
  #app:not(.with-community-choice,.with-admin-tab)>#sync-banner[hidden]+.tabs{
    align-self:flex-start;margin-top:calc(-1 * var(--topbar-h));
    margin-left:calc(var(--content-gutter) + 135px);top:0;z-index:101;
    height:var(--topbar-h);max-width:calc(var(--container-wide) - 540px);padding:0 6px;
    overflow:visible;background:none;border:0;box-shadow:none;
  }
}
@media(max-width:700px){
  #app .topbar{height:56px;min-height:56px;padding-inline:max(12px,env(safe-area-inset-left)) max(12px,env(safe-area-inset-right))}
  #app .topbar-r{gap:2px}
  #app .logo{font-size:18px;gap:5px}
  #app .brand-mark{width:30px;height:30px}
  #app>.tabs{padding-inline:env(safe-area-inset-left) env(safe-area-inset-right)}
  #app>.tabs .tab{gap:4px}
  #app>.tabs .tab-icon-slot{width:50px;height:26px;flex-basis:26px}
  #app>.tabs .tab-icon-slot::before{inset:0}
  #app>.tabs .tab.active::after{display:none}
  #app .account-popover{max-width:calc(100vw - 28px)}
}
@media(max-width:380px){
  :lang(es) #app>.tabs{grid-template-columns:1fr 1.28fr 1fr .85fr}
  #app .brand-mark{width:26px;height:26px}
  #app .topbar-r :is(.theme-toggle,.sync-row){width:44px;min-width:44px}
}
body :is(input,select,textarea,button,summary){scroll-margin-block:10px}
body :is(.field-control,.ac-input,.import-textarea)::placeholder{color:var(--muted);opacity:1}
body .ov .modal{border:1px solid var(--border2)}
body .ov .modal>h3:first-child{font:720 var(--type-section);letter-spacing:-.025em;margin-bottom:16px}
body .ov .modal .mact{gap:8px}
body .ov .modal .mact button{min-height:44px;min-width:44px;line-height:1.25;white-space:normal}
@media(max-width:480px){
  body .ov:not(.settings-overlay){padding-inline:10px}
  body .ov .modal:not(.settings-modal){padding:18px 16px;max-height:calc(100dvh - 30px - env(safe-area-inset-bottom))}
}
@media(max-width:360px){
  body .ov .modal:not(.settings-modal){padding:14px 12px}
}
#import-title{display:flex;align-items:center;gap:9px}
#import-title svg{flex-shrink:0;color:var(--ac2)}
#import-modal .group-picker{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;color:var(--text);font:620 var(--type-meta)}
#import-modal #import-category{min-width:0;width:100%;max-width:none;font-size:16px}
#import-modal.show-preview .import-modal{display:flex;flex-direction:column}
#import-modal #import-step2.active{display:flex;flex-direction:column;min-height:0}
#import-modal #import-step2>*{flex-shrink:0}
#import-modal #import-step2 .import-preview{min-height:116px;flex-shrink:1;margin-bottom:0}
#import-modal #import-search:not([hidden])~.import-preview{height:clamp(240px,52dvh,440px);max-height:none}
#import-modal #import-step2 .select-all-row{scroll-margin-top:0}
#import-modal .import-modal{max-width:520px;overscroll-behavior:contain}
#import-modal .import-step>*{min-width:0}
#import-modal .contextual-details{margin-bottom:10px;font:var(--type-meta);background:var(--bg2);padding-inline:12px;border-radius:var(--radius-md)}
#import-modal summary{font-weight:620;color:var(--text);padding-block:12px;min-height:44px}
#import-modal .contextual-details[open]{padding-bottom:12px}
#import-modal .contextual-details p{margin:0 0 8px}
#import-modal input[type=file]{display:block;max-width:100%;width:100%;font:var(--type-meta);margin-bottom:8px;color:var(--muted)}
#import-modal input[type=file][hidden]{display:none}
#import-modal ::file-selector-button{min-height:44px;border:1px solid var(--border2);border-radius:var(--radius-md);padding:6px 10px;font:600 var(--type-meta);background:var(--card);color:var(--text)}
#import-modal .import-textarea{display:block;font:var(--type-body);min-height:76px;max-height:26dvh;margin-bottom:8px;background:var(--surface-canvas)}
#import-modal #import-names-status:not(:empty){margin:8px 0 0;white-space:pre-line;overflow-wrap:anywhere}
#import-modal .import-input-heading{display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:4px}
#import-modal :is(.import-input-heading label,.import-priority-label){color:var(--text);font:620 var(--type-meta)}
#import-help{min-height:44px;padding:0 3px;color:var(--ac2);background:none;border:none;font:600 var(--type-meta);cursor:pointer}
#import-help[aria-expanded="true"],#import-help:hover{text-decoration:underline;text-underline-offset:3px}
#import-guide{color:var(--muted);line-height:1.5;margin-bottom:10px}
#import-modal #import-hint{color:var(--muted);margin:5px 0 10px}
#import-modal #import-str-input{margin:0}
#import-modal .import-pri-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;background:var(--surface-canvas);border:1px solid var(--border);border-radius:var(--radius-md);padding:3px;margin:6px 0 0}
#import-modal .import-pri-btn{font:600 var(--type-meta);padding:6px 2px;white-space:normal;overflow-wrap:anywhere;background:none;border-color:transparent}
#import-modal .import-pri-btn.sel{background:color-mix(in srgb,currentColor 10%,var(--card));border-color:currentColor}
#import-modal .import-pri-btn:not(.sel):hover{background:var(--surface-hover)}
#import-modal .import-pri-btn:focus-visible{outline-offset:-3px}
#import-modal .import-preview-row.is-conflict{box-shadow:inset 3px 0 var(--danger)}
#import-modal .import-preview-row:focus-within{outline:2px solid var(--ac2);outline-offset:-2px}
#import-modal .err:empty{display:none}
#import-modal .err:not(:empty){height:auto;min-height:0;margin:8px 0}
#import-modal .mact{margin:14px 0 0}
#import-modal .mact .bpri{flex:1}
#import-modal .mact .bpri:disabled{opacity:1;cursor:not-allowed;background:var(--bg2);color:var(--muted);border:1px solid var(--border2);box-shadow:none;transform:none}
@media(max-width:480px){
  #import-modal .import-textarea{font-size:16px}
  #import-modal .import-modal{max-height:calc(100dvh - 26px - env(safe-area-inset-bottom))}
}
@media(max-height:600px){
  #import-modal #import-title{margin-bottom:8px}
  #import-modal #import-step2>.mact,#import-modal #import-step2 .import-preview{margin-top:8px}
}

/* The same controls flow from one column on phones to two rows on desktop. */
.list-controls{
  display:grid;grid-template-columns:minmax(0,1fr);gap:10px;
  padding:0 0 12px;margin-bottom:4px;border-bottom:1px solid var(--border);
}
.list-controls>*{min-width:0}
#tab-mylist .list-controls :is(.my-hdr,.wants-list-toolbar,.wants-priority-filter,.order-tools,.add-form){margin:0}
#tab-mylist .list-controls .my-hdr{gap:10px;padding:0}
#tab-mylist .list-controls .my-uname{font-size:clamp(19px,1.65vw,25px);line-height:1.18;letter-spacing:-.032em}
#tab-mylist .list-controls .my-info{display:flex;align-items:center;gap:4px 12px;flex-wrap:wrap}
#tab-mylist .my-info #my-fc-wrap{margin:0!important;max-width:100%}
#tab-mylist .my-info .fc-chip{
  border:0;padding:0 4px;min-height:44px;margin:0;max-width:100%;background:none;white-space:normal;text-align:start;
  font:540 var(--type-meta);font-variant-numeric:tabular-nums;color:var(--muted)
}
#tab-mylist .my-info .fc-chip:hover{color:var(--ac2);text-decoration:underline}
#tab-mylist .list-controls .add-form{padding:0;border:0;background:none;box-shadow:none;max-width:none}
.list-controls :is(.add-ttl,.wants-priority-label){position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
#tab-mylist .list-controls .frow{display:flex;flex-wrap:wrap;gap:7px;align-items:center;margin:0;min-width:0;max-width:none}
#tab-mylist .list-controls .ac-wrap{flex:1 1 140px;min-width:min(140px,100%);max-width:none;position:relative}
#tab-mylist .list-controls .add-actions{max-width:100%;margin-left:auto}
#tab-mylist .list-controls .ac-wrap::before{
  content:"";position:absolute;top:50%;left:14px;width:14px;height:14px;
  transform:translateY(-50%);pointer-events:none;
  background:linear-gradient(var(--muted),var(--muted)) center/100% 2px no-repeat,
             linear-gradient(var(--muted),var(--muted)) center/2px 100% no-repeat;
}
#tab-mylist .list-controls #wants-add-name{
  background-color:var(--card);padding-inline:36px 9px;
  height:48px;border-color:var(--control-border);font-weight:500;min-width:0;
}
#tab-mylist .list-controls .bsave{
  max-width:100%;min-width:0;overflow-wrap:anywhere;min-height:48px;padding:9px 16px;font:650 14px/1.25 var(--font);
  color:var(--action-text);background:var(--action-bg);border-radius:var(--radius-md);box-shadow:none;
}
#tab-mylist .list-controls .wants-list-toolbar{gap:6px}
.list-controls .wants-list-tools{margin-inline-start:auto}
#tab-mylist .list-controls .wants-list-toolbar .btn-secondary,.list-controls .order-tools :is(button,select){
  display:inline-flex;align-items:center;justify-content:center;min-height:44px;min-width:44px;
  background-color:var(--card);color:var(--text);box-shadow:none;
  border:1px solid var(--border2);padding:7px 12px;border-radius:var(--radius-md);font:600 var(--type-meta);
}
#tab-mylist .list-controls .wants-list-toolbar .btn[hidden]{display:none}
#tab-mylist .list-controls .wants-list-toolbar .btn-secondary:hover,.list-controls .order-tools :is(button,select):hover{border-color:var(--control-border)}
#tab-mylist .list-controls .wants-priority-filter{
  align-self:start;background:var(--card);border:1px solid var(--border);border-radius:13px;
  container:want-filters / inline-size;display:flex;gap:2px;padding:3px;min-width:0
}
#tab-mylist .list-controls .wants-priority-filter button{
  flex:1 1 0;min-width:44px;border-radius:10px;justify-content:center;
  font-size:13px;line-height:1.2;gap:2px 7px;padding:3px;overflow-wrap:anywhere;
}
#tab-mylist .wants-priority-filter button[hidden]{display:none}
@container want-filters (max-width:480px){
  #tab-mylist .list-controls .wants-priority-filter button{flex-direction:column;padding-inline:0}
  #tab-mylist .list-controls .wants-priority-filter button[data-wants-priority-filter=SHINY]{flex-grow:1.3}
  .wants-priority-filter :is([data-wants-priority-filter=H],[data-wants-priority-filter=M],[data-wants-priority-filter=L]) span:first-child{display:none}
  .wants-priority-filter :is([data-wants-priority-filter=H],[data-wants-priority-filter=M],[data-wants-priority-filter=L])::before{content:attr(data-wants-priority-filter)}
}
#tab-mylist .list-controls .wants-priority-filter .wants-filter-count{font-size:12px;font-weight:530}
#tab-mylist .list-controls .wants-priority-filter button[aria-pressed=true]{
  background:var(--selected);color:var(--ac2);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ac2) 42%,transparent);
}
.list-controls .order-tools{position:relative;z-index:auto;align-self:start;display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:6px;padding:0;background:none}
.list-controls .order-tools :is(button,select){min-height:48px}
.list-controls .wants-scope{position:relative;display:grid;grid-template-columns:minmax(0,1fr);container-type:inline-size}
.list-controls .wants-scope .ui-icon{display:none;position:absolute;left:12px;top:50%;transform:translateY(-50%);color:var(--muted);pointer-events:none}
.list-controls .order-tools #trade-scope{font-weight:500;min-width:0;width:100%;max-width:100%;height:auto;white-space:normal;padding-inline:10px 28px}
.list-controls .order-tools #trade-scope[data-extra-filter=true]{border-color:var(--ac2);background-color:var(--selected);color:var(--ac2)}
.list-controls .order-tools #wants-layout{gap:6px}
@container (min-width:182px){
  .list-controls .wants-scope .ui-icon{display:block}
  .list-controls .order-tools .wants-scope #trade-scope{padding-inline-start:36px}
}
@media(max-width:379px),(min-width:701px) and (max-width:820px){
  .list-controls .order-tools #wants-layout svg{display:none}
}
.list-controls .order-tools .wants-find{grid-column:1 / -1;margin:0}
#tab-mylist .wants-feedback{align-items:center;gap:8px;margin:8px 0 14px}
#tab-mylist .wants-feedback button{min-height:44px;font-size:13px}
@media(min-width:701px){
  .list-controls{grid-template-columns:repeat(12,minmax(0,1fr));gap:14px 12px;align-items:center;padding-bottom:16px}
  .list-controls .my-hdr{grid-column:span 5}
  .list-controls .wants-add-form{grid-column:span 7}
  .list-controls .wants-list-toolbar{grid-column:1/-1}
  .list-controls .wants-priority-filter,.list-controls .order-tools{grid-column:span 6}
  .list-controls .order-tools{align-self:center}
  .find-open .list-controls :is(.order-tools,.wants-priority-filter){grid-column:1/-1}
  .find-open .list-controls .order-tools{grid-template-columns:minmax(140px,230px) auto auto minmax(180px,1fr);align-items:center}
  .list-controls .order-tools .wants-find{grid-column:4}
  .list-controls .wants-list-tools{margin-left:0}
}
@media(min-width:960px){
  .list-controls .my-hdr{grid-column:span 3}
  .list-controls .wants-add-form{grid-column:span 5}
  .list-controls .wants-list-toolbar{grid-column:span 4;justify-content:flex-end}
  #tab-mylist:lang(de) .list-controls .wants-list-toolbar .btn-secondary{padding-inline:8px}
  #tab-mylist .list-controls .my-info{display:block}
  #tab-mylist .my-info .fc-chip{padding:0}
}
@media(max-width:700px){
  #tab-mylist .list-controls .my-hdr .av{width:38px;height:38px}
  #tab-mylist .list-controls .wants-list-toolbar .btn-secondary,.list-controls .order-tools button{padding-inline:10px;font-size:13px}
  #tab-mylist .list-controls .wants-priority-filter button{flex-direction:column}
  .list-controls .order-tools #trade-scope{font-size:15px}
}
@media(max-width:380px){
  #tab-mylist .list-controls .bsave{padding-inline:10px}
  #tab-mylist .list-controls .ac-wrap::before{left:10px}
  #tab-mylist .list-controls #wants-add-name{padding-inline:30px 5px}
  #tab-mylist:lang(de) .list-controls #wants-add-name::placeholder{letter-spacing:-.025em;font-size:15px}
  #tab-mylist:lang(de) .list-controls .wants-list-toolbar .btn-secondary,#tab-mylist:lang(es) .list-controls .wants-list-toolbar .btn-secondary{padding-inline:5px}
  .list-controls .order-tools #trade-scope{padding-left:7px;font-size:14px}
  #tab-mylist .list-controls .wants-priority-filter button{font-size:12px}
  #tab-mylist .list-controls .wants-list-toolbar .btn-secondary,.list-controls .order-tools button{padding-inline:7px;font-size:12px}
}

/* Collection and publication share a consistent sprite frame and type scale. */
#combined-list.compact-wants .mygrid,#share-view #share-list-out .share-pgrid{gap:clamp(6px,.78vw,11px)}
/* Match the tallest special trade across the whole section, including
   a partial last row. Content remains readable at large text sizes. */
#combined-list.compact-wants [data-wants-section="SHINY"] .mygrid,
#share-view #share-list-out [data-want-section="SHINY"] .share-pgrid{grid-auto-rows:1fr}
#combined-list.compact-wants [data-wants-section="SHINY"] .myrow,
#share-view #share-list-out [data-want-section="SHINY"] .share-pcard.card-row{align-self:stretch}
@media(max-width:415px){
  #combined-list.compact-wants [data-wants-section="SHINY"] .mygrid,
  #share-view #share-list-out [data-want-section="SHINY"] .share-pgrid{grid-template-columns:repeat(3,minmax(0,1fr))}
}
#combined-list.compact-wants [data-wants-section="SHINY"] .myrow .myrow-active-traits{margin-top:3px}
#combined-list.compact-wants [data-wants-section="SHINY"] .myrow .myrow-active-traits .myrow-trait{
  border:0;background:transparent;padding:0 2px;font-weight:550;line-height:1.3;text-wrap:balance
}
#combined-list.compact-wants [data-wants-section="SHINY"] .myrow .myrow-active-traits .shiny{font-weight:650}
#combined-list.compact-wants .myrow,#share-view #share-list-out .share-pcard.card-row{
  border-radius:14px;gap:3px;padding-bottom:10px;overflow:hidden;
}
#combined-list.compact-wants .myrow:not(.wants-selected):not(:hover):not(:focus-within){
  background:var(--bg2);
  background:linear-gradient(180deg,color-mix(in srgb,var(--tint) 8%,var(--card)),var(--card) 72%);
  border-color:color-mix(in srgb,var(--tint) 18%,var(--border));
}
#combined-list.compact-wants .myrow:hover{
  background:var(--surface-hover);border-color:var(--muted);
}
#combined-list.compact-wants .myrow:focus-within{
  background:var(--card);border-color:var(--border);box-shadow:none;
  outline:2px solid var(--ac2);outline-offset:2px;
}
#combined-list.compact-wants .myrow .myrow-sprite-wrap{
  overflow:hidden;flex-basis:62px;height:62px;
  background:radial-gradient(ellipse 38% 61% at 50% 54%,color-mix(in srgb,var(--tint) 16%,transparent),transparent);
}
/* Use the same type mark in Cards, Rows and Select. Only tint the sprite
   in a row so the full-width highlight still belongs to selection. */
#combined-list .myrow{--tint:var(--card-type,var(--type-color,var(--border)))}
#combined-list .myrow-sprite-wrap::before{
  content:"";position:absolute;top:0;background:var(--tint);
  height:3px;inset-inline:36%;border-radius:0 0 6px 6px;opacity:.8
}
#combined-list:not(.compact-wants) .myrow-sprite-wrap{
  padding:4px;border-radius:11px;
  background:linear-gradient(180deg,color-mix(in srgb,var(--tint) 14%,var(--card)),var(--card));
  box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--tint) 23%,var(--border))
}
#combined-list:not(.compact-wants) .myrow-sprite-wrap::before{inset-inline:30%}
#combined-list.compact-wants .myrow .myrow-copy .wants-name,#share-view #share-list-out .share-pcard-name{
  font-size:clamp(12px,3.1vw,14px);font-weight:650;line-height:1.3;letter-spacing:-.018em;
  word-break:normal;overflow-wrap:anywhere;text-wrap:balance;
}
#combined-list.compact-wants .myrow .wants-form{font-size:12px;line-height:1.25;color:var(--muted)}
#combined-list .wants-section-search .contextual-copy-actions .btn{font-size:13px;min-height:44px}
#combined-list .wants-section-search.show-scope{display:contents}
#combined-list .other-copy-note{margin:22px 0 4px;font-size:13px;line-height:1.45;color:var(--muted);max-width:67ch}
#combined-list .other-copy-note ~ section{margin-block:4px}
#combined-list.compact-wants .myrow .wants-name:focus-visible{outline:none}
#combined-list .wants-search-scope{grid-column:1/-1;line-height:1.4;margin:0 0 8px}
#combined-list .wants-section-header .wants-compact-search{min-width:0;justify-self:end;max-width:min(290px,56vw)}
#login-err:empty{display:none}
#combined-list:not(.compact-wants) .myrow:hover{background-color:var(--surface-hover)}
@media(max-width:520px){
  #combined-list.compact-wants .myrow .myrow-sprite-wrap{height:54px;flex-basis:54px}
  #combined-list.compact-wants .myrow .myrow-sprite-wrap img.myrow-sprite{max-width:44px;max-height:44px}
  #combined-list.compact-wants .myrow .myrow-copy .wants-name,#share-view #share-list-out .share-pcard-name{font-size:12px}
  #combined-list.compact-wants .myrow,#share-view #share-list-out .share-pcard.card-row{border-radius:11px;padding-bottom:8px}
  #combined-list .wants-section-search .contextual-copy-actions .btn{font-size:12px;padding-inline:4px}
}
@media(max-width:700px){
  #combined-list [data-wants-section="SHINY"]>.wants-section-header{grid-template-columns:auto minmax(0,1fr);row-gap:0;margin-bottom:6px}
  #combined-list [data-wants-section="SHINY"]>.wants-section-header .mylist-priority-heading{grid-column:1/-1}
  #combined-list .order-open{grid-row:2;grid-column:1;justify-self:start;padding-inline:9px}
  #combined-list [data-wants-section="SHINY"]>.wants-section-header :is(.wants-section-search,.wants-compact-search){grid-column:2;grid-row:2;max-width:100%}
}

/* Each trainer task has a stable tab. Quick Copy uses the selected group. */
#tab-find .have-hdr{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;column-gap:12px;row-gap:4px;margin-bottom:0}
#tab-find .have-hdr .have-title{margin:0;min-width:0;text-wrap:balance;letter-spacing:-.03em;overflow-wrap:anywhere}
#tab-find .have-subtitle{grid-column:1/-1;margin:0;font:var(--type-body);color:var(--muted)}
#tab-find #quick-launch{gap:7px;min-height:44px;max-width:42vw;font:650 var(--type-meta);color:var(--text);white-space:normal;overflow-wrap:anywhere;padding:8px 12px}
#tab-find #quick-launch[aria-expanded=true]{color:var(--ac2);background:var(--accent-soft)}
#tab-find #quick-launch svg{flex:none}
#tab-find .trainer-discovery-modes{margin:12px 0 16px;display:flex;align-items:stretch;gap:24px}
#tab-find .trainer-discovery-modes button{font:650 var(--type-body);min-width:44px;min-height:46px;white-space:normal;line-height:1.25;color:var(--muted);padding:8px 3px;overflow-wrap:anywhere}
#tab-find .trainer-discovery-modes button[aria-selected=true]{color:var(--text);border-bottom-color:var(--accent)}
#tab-find .trainer-discovery-modes button:focus-visible{outline-offset:-2px;border-radius:4px}
#trainer-group-results .prep-summary .compare-actions select.compare-scope{
  font:600 var(--type-meta);max-width:260px;min-height:44px;width:100%;text-overflow:ellipsis;padding:6px 28px 6px 10px;background-position:right 8px center
}
#trainer-group-results .prep-summary .compare-actions .compare-today{margin-inline-start:auto}
#trainer-group-results .prep-summary .compare-actions .compare-count{margin-inline-start:0}
.compare-count .compare-numbers{display:none}
@media(max-width:420px){
  .compare-count .compare-full{display:none}
  .compare-count .compare-numbers{display:inline-flex;align-items:center;gap:5px;font-variant-numeric:tabular-nums}
  #trainer-group-results .prep-summary .compare-actions{grid-template-columns:minmax(0,1fr) auto auto}
  #trainer-group-results .prep-summary .compare-actions .compare-count{padding-inline:7px}
  #trainer-group-results .prep-summary .compare-actions .compare-today{padding-inline:2px;overflow-wrap:normal}
}
#trainer-group-results .prep-summary #prep-clean{min-height:44px}
#trainer-group-results .prep-summary .prep-panel[open]{margin-block:10px}
#trainer-group-results .prep-summary .prep-panel>summary{display:none}
#trainer-group-results .prep-summary .prep-panel .prep-actions{float:right;margin:0 0 8px 10px}
#trainer-group-results .prep-summary .prep-panel>strong{display:block;clear:both}
#tab-find .who-examples{margin-top:20px}
#tab-find .who-examples h2{font:680 var(--type-body);margin:0 0 10px}
#tab-find .who-examples>div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(145px,100%),1fr));gap:8px}
#tab-find .who-examples button{display:flex;align-items:center;white-space:normal;text-align:left;gap:6px;min-width:0;overflow-wrap:anywhere;padding:6px 8px;font:620 var(--type-meta)}
#tab-find .who-examples img{flex:none;width:38px;height:38px;object-fit:contain}
@media(max-width:700px){
 #tab-find .trainer-discovery-modes{justify-content:space-between;gap:5px}
 #tab-find .trainer-discovery-modes button{font-size:13px;padding-inline:1px}
 #tab-find .who-examples>div{grid-template-columns:repeat(2,minmax(0,1fr))}
 #tab-find .have-hdr #quick-launch{padding-inline:9px}
}
@media(max-width:370px){
 #tab-find .trainer-discovery-modes button{font-size:12px;padding-inline:0}
 #tab-find .trainer-discovery-modes{gap:3px}
 #tab-find #quick-launch svg{display:none}
 #tab-find .who-examples button{padding:6px}
 #tab-find .who-examples img{width:32px;height:32px}
}
#favorite-trainers-controls .favorite-group-access>.favorite-group-wants-action{grid-column:3;grid-row:1;align-self:center}
#favorite-trainers-controls .favorite-group-access>.favorite-filter-label{grid-column:1;grid-row:1}
#favorite-trainers-controls .favorite-group-access>.favorite-group-access-list{grid-column:2;grid-row:1}
@media(min-width:960px){
 #tab-find .trainer-discovery-workspace,#trainer-history-note{grid-column:1/-1;min-width:0}
}
@media(max-width:760px){
 #trainer-group-results .prep-summary{margin-top:0}
 #trainer-group-results .prep-summary .demand-list{margin-top:6px}
 #trainer-group-results .prep-summary .compare-card{margin-top:8px}
 #trainer-group-results .prep-summary .demand-tools{display:grid;grid-template-columns:minmax(0,1fr) min(19%,82px) min(28%,112px);align-items:stretch;gap:6px}
 #trainer-group-results .prep-summary .demand-tools .compare-segments{grid-area:1/1/2/4;align-items:stretch;min-width:0;width:auto}
 #trainer-group-results .prep-summary .demand-tools.choosing-columns .compare-segments{grid-column:1/3}
 #trainer-group-results .prep-summary .demand-tools>button:not([hidden]){grid-column:3;grid-row:1;justify-content:center;overflow-wrap:anywhere;white-space:normal;padding:5px}
 #trainer-group-results .prep-summary .demand-tools .compare-find{width:100%;max-width:100%;margin:0;grid-area:2/1/3/2}
 #trainer-group-results .prep-summary .demand-tools select.compare-priority{width:100%;max-width:100%;grid-area:2/2/3/4}
 .matrix-name{line-height:1.24}
 #tab-find .have-hdr{margin-block:0 8px}
 #tab-find #find-trainer-description{position:absolute;width:1px;height:1px;clip-path:inset(50%);overflow:hidden}
 #tab-find .have-hdr{min-height:44px;row-gap:0}
 #tab-find .have-hdr .have-title{font-size:clamp(21px,6.4vw,25px)}
 #tab-find #quick-launch{height:auto;font-size:13px}
 #tab-find .trainer-discovery-modes{margin:0 0 12px}
 #tab-find .trainer-discovery-modes button{padding:6px 1px}
 #tab-find .who-examples{margin-top:14px}
}
@media(max-width:700px){
 #favorite-trainers-controls.group-only{gap:6px 8px}
 #favorite-trainers-controls.group-only .favorite-group-access{display:contents}
 #favorite-trainers-controls.group-only :is(.trainer-section-title,.favorite-filter-label){position:absolute;width:1px;height:1px;clip-path:inset(50%);overflow:hidden}
 #favorite-trainers-controls.group-only :is(.favorite-manage-groups,.favorite-group-wants-action){grid-row:1;min-height:44px;padding:4px;font-size:13px;line-height:1.3;white-space:normal}
 #favorite-trainers-controls.group-only .favorite-group-access>.favorite-group-wants-action{grid-column:2;justify-content:center}
 #favorite-trainers-controls.group-only .favorite-group-access>.favorite-group-access-list{grid-row:2;grid-column:1/-1;gap:0 6px}
 .favorite-filter-chip .favorite-filter-check:empty{display:none}
 #tab-find .favorite-group-access-list .favorite-filter-chip{padding-block:4px;min-height:44px;max-width:100%}
 #tab-find .favorite-filter-chip-surface{font-size:12px;gap:5px;max-width:100%;padding-inline:7px;overflow-wrap:anywhere}
 #tab-find .favorite-filter-chip-surface .favorite-filter-count{font-size:12px}
}
@media(max-width:459px){
 #trainer-group-results .prep-summary .demand-tools .compare-segments .btn{padding:4px;white-space:normal;overflow-wrap:anywhere}
 #trainer-group-results .prep-summary .demand-tools>button:not([hidden]) svg,.demand-matrix .demand-trainer .compare-avatar{display:none}
 #trainer-group-results .prep-summary .demand-tools select.compare-priority{padding-right:24px;background-position:right 7px center}
}
.event-month-label{display:flex;gap:8px;align-items:center;justify-content:center}
.event-month-label button{padding:5px 7px;min-height:44px;background:none;color:var(--ac2);font:650 13px/1.25 var(--font)}
.event-clock{display:block;text-wrap:balance;overflow-wrap:normal}
#events-out .event-agenda-hours{font-size:14px;line-height:1.45}
#events-out .event-agenda-card .event-card-title{text-wrap:pretty;line-height:1.35;letter-spacing:-.015em}
#events-out .event-up-next-row{gap:4px;padding:14px 2px;min-width:0}
#events-out .event-up-next-category{font-size:12px;line-height:1.4;font-weight:650}
#events-out .event-up-next-row strong{color:var(--text);font-size:15px;line-height:1.35;letter-spacing:-.012em}
#events-out .event-up-next-time{line-height:1.45;font-size:13px;font-variant-numeric:tabular-nums}
.event-up-next-time span{display:block}
#events-out .events-source,#events-out .events-checked,#events-out .events-source .btn{font-size:12px}
#tab-schedule .event-filter-row{gap:4px;padding-block:3px}
#tab-schedule .event-filter-row .event-filter{line-height:1.35;font-weight:600;padding:6px 10px;min-height:44px;font-size:13px;box-shadow:none;border-radius:var(--radius-md);border:1px solid transparent}
#tab-schedule .event-filter[aria-pressed=true]{color:var(--ac2);background:var(--accent-soft);border-color:color-mix(in srgb,var(--ac2) 32%,transparent)}
#tab-schedule .event-filter-row:focus-visible{outline-offset:1px}
/* Keep a complete set of labels between the two paging controls. */
@container event-agenda (max-width:665px){
 #tab-schedule .event-filter-scroll::after{width:6px}
 #tab-schedule .event-filter-row{--per-page:5;scroll-snap-type:x mandatory;align-items:stretch}
 #tab-schedule .event-filter-row .event-filter{
   scroll-snap-align:start;flex:0 0 calc((100% + 4px) / var(--per-page) - 4px);
   white-space:normal;text-wrap:balance;overflow-wrap:anywhere;padding:4px;
   line-height:1.25;justify-content:center;text-align:center
 }
 #tab-schedule .event-filter-scroll :is(.event-filter-before,.event-filter-more){align-self:center;margin-top:0}
}
@container event-agenda (max-width:552px){#tab-schedule .event-filter-row{--per-page:4}}
@container event-agenda (max-width:459px){#tab-schedule .event-filter-row{--per-page:3}}
@container event-agenda (max-width:395px){#tab-schedule:lang(es) .event-filter-row{--per-page:2}}
@container event-agenda (max-width:353px){#tab-schedule .event-filter-row{--per-page:2}}
/* Match the agenda column itself. It narrows again when highlights move beside it. */
.events-timeline{container:event-agenda / inline-size}
@media(min-width:601px){
 #events-out .event-group[data-group="day"] .event-agenda-card{grid-template-columns:164px minmax(0,1fr) auto;padding:18px;gap:16px}
 #events-out .event-agenda-hours{padding-right:12px}
}
@media(min-width:768px){
 #events-out .event-agenda-card .event-time-basis{margin-top:2px}
 #events-out .event-agenda-title{font-size:22px;margin-block:16px 12px}
}
@media(max-width:767px){
 #events-out .event-agenda-hours{line-height:1.45;font-size:13px}
 #events-out .event-agenda-title{margin-block:8px}
 #events-out .event-card .event-card-title{font-size:16px}
 #events-out .event-up-next-list{grid-template-columns:minmax(0,1fr)}
 #events-out .event-up-next-time span{display:inline;margin-left:.6em}
}
@container event-agenda (max-width:580px){
 #events-out .event-group[data-group="day"] .event-agenda-card{grid-template-columns:minmax(0,1fr) auto;padding:14px;gap:10px}
 #events-out .event-agenda-hours{display:flex;gap:2px 8px;flex-wrap:wrap;align-items:baseline;min-height:24px;grid-column:1;grid-row:1;padding:0;border:0}
 #events-out .event-agenda-card .event-card-main{grid-column:1/-1;grid-row:2;grid-template-columns:subgrid;column-gap:inherit}
 #events-out .event-agenda-card .event-card-main>*{grid-column:1/-1}
 #events-out .event-agenda-card .event-card-title.expandable{grid-column:1}
 #events-out .event-group[data-group="day"] .event-agenda-card .event-card-cue{grid-column:2;grid-row:1;margin:-10px -8px}
 #events-out .event-agenda-card .event-card-date{font-weight:500}
}

/* A full 44px target for compact actions. Card names also stretch over the sprite. */
#app .tabs .tab .tab-label,#tab-find .trainer-section-count,#tab-find .favorite-card-tag,
#events-out .event-group-count,#events-out .event-time-basis,
#top-av,#login-language-trigger{font-size:12px}
#app #sync-pill,#app #theme-toggle{min-width:48px;min-height:48px}
#tab-mylist #wants-layout,#tab-schedule .event-filter{min-width:44px;min-height:44px}
#settings-account-av,#top-av,#account-menu-av{background:var(--action-bg);color:var(--action-text);font-weight:700}
#settings-account-av{font-size:19px}
#settings-modal .settings-profile-identity{border-top:none;padding-top:4px}
#settings-modal #fc-inp{font-weight:550;letter-spacing:.06em;min-height:44px}
#settings-modal .settings-form label{line-height:1.4}
#settings-modal .settings-form-actions{gap:8px}
#settings-modal .settings-profile-group{margin:0}
#settings-modal .settings-modal-header p{max-width:52ch}
#settings-modal .profile-avatar-control{gap:5px;flex-wrap:wrap}
#settings-modal .settings-profile-actions{padding-bottom:max(10px,env(safe-area-inset-bottom))}
#safe-transfer-modal .modal{padding:18px;scroll-padding-block:16px}
#safe-transfer-modal #stb-title{display:flex;align-items:center;font-size:21px;line-height:1.2;letter-spacing:-.022em;margin-bottom:8px}
#safe-transfer-modal .ov-x{background:var(--bg);color:var(--muted);font-size:22px}
#safe-transfer-modal .stb-intro{font-size:14px;line-height:1.5;margin-bottom:12px}
#safe-transfer-modal .stb-section-hdr{gap:0 4px;margin-bottom:4px}
#safe-transfer-modal .stb-section-actions{gap:4px;display:flex;flex-wrap:wrap}
#safe-transfer-modal .stb-link-btn{font-family:inherit;text-decoration:none}
#safe-transfer-modal .stb-trainer-grid{gap:6px;max-height:min(42dvh,288px);padding:6px;scroll-padding:6px}
#safe-transfer-modal .stb-trainer-chip{border-radius:10px;padding:6px 9px;line-height:1.3;font-size:13px}
#safe-transfer-modal .stb-prefilter-title{font-size:13px;line-height:1.4}
#safe-transfer-modal .stb-prefilter-desc{font-size:12px;line-height:1.5;overflow-wrap:anywhere}
#safe-transfer-modal .stb-section:last-child{margin-bottom:0}
#safe-transfer-modal .stb-actions .stb-action-btn{min-height:44px;flex:1 1 180px}
@media(max-width:600px){
 #settings-modal .settings-modal-header p{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
 #safe-transfer-modal .modal{padding:12px}
 #safe-transfer-modal #stb-title{font-size:19px}
 #safe-transfer-modal .stb-intro{font-size:13px}
}
#product-share-modal .product-share-modal{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-auto-rows:max-content;gap:0;padding:clamp(14px,3vw,24px);scroll-padding-block:16px;overscroll-behavior:contain}
#product-share-modal .product-share-modal>*{grid-column:1/-1;min-width:0}
#product-share-modal #product-share-title{grid-area:1 / 1;align-self:center;font-size:23px;line-height:1.2;letter-spacing:-.03em;margin:0}
#product-share-modal .share-controls{display:grid;grid-template-columns:minmax(0,1fr);gap:5px;margin:4px 0 12px}
#product-share-modal label{font-size:13px;font-weight:600;line-height:1.4;color:var(--muted)}
#product-share-modal .share-controls label{margin:6px 0 0}
#product-share-modal .field-control{width:100%;min-width:0;margin:0;font-size:16px;min-height:48px}
@media(min-width:580px){
 #product-share-modal .share-controls{grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);column-gap:12px}
 #product-share-modal .share-controls label{grid-row:1}
}
#product-share-preview-wrap{border-block:1px solid var(--border)}
#product-share-modal details>summary{cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:8px;list-style:none;font-size:14px;font-weight:600;color:var(--text);min-height:48px;padding:10px 3px}
#product-share-modal details>summary::-webkit-details-marker{display:none}
#product-share-modal details>summary::after{content:"";width:7px;height:7px;flex:none;margin-inline-end:4px;border:solid var(--muted);border-width:0 2px 2px 0;transform:translateY(-2px) rotate(45deg)}
#product-share-modal details[open]>summary::after{transform:translateY(2px) rotate(225deg)}
#product-share-modal .product-share-preview{position:relative;margin:0 0 10px;border:none;background:var(--bg);border-radius:10px;padding:8px 12px;max-height:min(300px,34dvh);font-size:13px}
#product-share-preview pre{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;line-height:1.5;color:var(--text)}
#product-share-preview .share-image-preview{display:block;width:100%;height:auto}
#product-share-modal .product-share-preview.image-ready{padding:0}
/* The same render supplies the preview and a queued export. Keep the action reachable while it loads. */
#product-share-image .btn[aria-busy="true"]{pointer-events:auto}
#product-share-modal #share-image-status{flex-basis:100%;margin:0;color:var(--muted);font-size:14px;line-height:1.5}
#product-share-modal .share-format-actions.with-choices{padding-top:0}
@media(max-height:650px){#product-share-modal .product-share-preview{max-height:clamp(86px,100dvh - 407px,168px)}}
#product-share-modal .product-share-preview li{padding-block:5px;overflow-wrap:anywhere}
#product-share-modal .share-privacy-note,#product-share-modal #share-link-scope-help{font-size:13px;line-height:1.5;margin:0 0 12px;color:var(--muted)}
#product-share-modal p:empty{display:none}
#product-share-modal #share-link-action,#product-share-modal .share-format-actions>.btn{width:100%;min-height:48px;overflow-wrap:anywhere;white-space:normal}
#product-share-modal .share-format-actions>.btn:enabled{background:var(--action-bg);border-color:transparent;color:var(--action-text)}
#product-share-modal #share-link-status{margin-top:8px;overflow-wrap:anywhere}
#product-share-modal .mact{grid-area:1 / 2;margin:-6px -6px -6px 6px;padding:0;border:none}
#product-share-modal .mact .bghost{display:inline-grid;place-items:center;width:48px;height:48px;border:0;background:transparent;color:var(--muted);padding:0}
#product-share-modal .mact .bghost:is(:hover,:focus-visible){color:var(--text);background:var(--bg)}
#product-share-modal .mact .bghost::before,#product-share-modal .mact .bghost::after{content:"";grid-area:1 / 1;width:18px;height:2px;background:currentColor;border-radius:2px;transform:rotate(45deg)}
#product-share-modal .mact .bghost::after{transform:rotate(-45deg)}
#share-view .share-pcard-sprite-wrap>img.share-pcard-background{z-index:0}
#tab-mylist #wants-find:not([hidden]){margin-block:8px 0}
#tab-mylist #wants-result:not([hidden]){display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:8px 0;padding:0}
#tab-mylist #wants-result button{padding-inline:8px;font-size:13px}
#tab-mylist #wants-result span{font-size:13px;color:var(--muted);margin-inline-end:auto}
#tab-mylist #wants-result button[data-jump-match]:not([hidden]){
  display:inline-flex;align-items:center;gap:4px;min-height:44px;max-width:100%;background:none;
  border:0;padding:5px 0;text-align:start;color:var(--ac2);font-family:inherit;font-weight:650;cursor:pointer;
}
#tab-mylist #wants-selection-tools:not([hidden]){gap:6px;padding:10px 0;margin:0 0 8px;border-block:1px solid var(--border)}
body.selection-pinned #tab-mylist.wants-selecting #wants-selection-tools{
  position:sticky;top:var(--selection-top);z-index:20;background:var(--bg)
}
body.selection-pinned #tab-mylist.wants-selecting #wants-selection-tools ~ * :is(.wants-row,input,button,summary){
  scroll-margin-block-start:var(--selection-clearance)
}
@media(max-width:700px){
  /* Horizontal clipping must not make a second vertical scroll container. */
  body.selection-pinned,body.selection-pinned #tab-mylist.wants-selecting{overflow-x:clip}
  body.selection-pinned #app > .topbar{position:relative}
}
#tab-mylist #wants-selection-tools .btn{font-size:13px;min-height:44px;white-space:normal;overflow-wrap:anywhere;line-height:1.25}
#tab-mylist #combined-selected-count{font-weight:650;line-height:1.3;color:var(--ac2)}
#tab-mylist #wants-selection-tools #wants-remove-selected{color:var(--H)}
@media(max-width:540px){
 #tab-mylist #wants-result:not([hidden]){display:grid;grid-template-columns:minmax(0,1fr) auto auto}
 #tab-mylist #wants-result button{max-width:32vw;font-size:12px;line-height:1.25;padding:4px;white-space:normal}
 #tab-mylist #wants-selection-tools:not(.has-selection) .btn{flex:1 1 80px;min-width:0;max-width:100%;width:100%;margin:0;padding:4px}
}
/* Keep the count and five actions together. Filter notices get their own line. */
#tab-mylist #wants-selection-filter-note{order:1;grid-column:1/-1}
@media(max-width:1000px){
 #tab-mylist #wants-selection-tools.has-selection:not([hidden]){
   display:grid;grid-template-columns:minmax(0,.74fr) minmax(0,1.4fr) minmax(0,1fr) minmax(0,1.16fr) minmax(0,1.1fr) minmax(0,1fr);
 }
 #tab-mylist #wants-selection-tools.has-selection :is(#combined-search,.btn,.contextual-search,.contextual-copy-actions){min-width:0;max-width:100%;width:100%;margin:0}
 #tab-mylist #wants-selection-tools.has-selection .btn{padding:4px;gap:0}
 #tab-mylist #wants-selection-tools.has-selection .btn svg{display:none}
 #tab-mylist #wants-selection-tools.has-selection #combined-selected-count{margin:0;text-align:center;overflow-wrap:anywhere}
}
@media(max-width:700px){
 #tab-mylist #wants-selection-tools.has-selection:not([hidden]){grid-template-columns:minmax(0,1fr) minmax(0,1.12fr) minmax(0,.95fr)}
 #tab-mylist #wants-selection-tools .btn{font-size:12px}
 #tab-mylist #wants-selection-tools #combined-selected-count{font-size:13px}
}

/* Selection is a temporary row view. Leave the item name and Edit active. */
#tab-mylist.wants-selecting #wants-layout{display:none}
#tab-mylist.wants-selecting #combined-list .myrow .wants-select{
  position:relative;display:grid;place-items:center;appearance:none;margin:0;flex:0 0 44px;width:44px;height:44px;border:0;cursor:pointer;
  background:none;border-radius:var(--radius-md);
}
#tab-mylist.wants-selecting #combined-list .wants-select::before{
  content:"";width:21px;height:21px;background:var(--card);border:1.5px solid var(--muted);border-radius:6px;
}
#tab-mylist.wants-selecting #combined-list .wants-select:checked::before{border-color:var(--ac2);background:var(--action-bg)}
#tab-mylist.wants-selecting #combined-list .wants-select:checked::after{
  content:"";position:absolute;width:7px;height:12px;border-bottom:2px solid var(--action-text);border-right:2px solid var(--action-text);transform:translateY(-1px) rotate(45deg);
}
#tab-mylist.wants-selecting #combined-list .myrow.wants-selected{background:var(--selected)}
@media(max-width:700px){
  #tab-mylist.wants-selecting .list-controls{gap:6px;padding-bottom:6px;margin-bottom:0}
  #tab-mylist.wants-selecting .list-controls .my-hdr{display:none}
  #tab-mylist.wants-selecting .list-controls .order-tools{grid-template-columns:minmax(0,1fr) auto}
  #tab-mylist.wants-selecting #wants-result:not([hidden]){margin-block:0}
  #tab-mylist.wants-selecting #wants-selection-tools:not([hidden]){margin:0;padding:6px 0}
  #tab-mylist.wants-selecting #wants-selection-tools #wants-selection-share{color:var(--action-text);background:var(--action-bg);border-color:transparent}
  #tab-mylist.wants-selecting #wants-selection-tools :is([data-i18n="workflow.clear"],#wants-remove-selected){background:transparent;border-color:transparent}
  #tab-mylist.wants-selecting #combined-list .mctrl .myrow-remove{display:none}
  #tab-mylist.wants-selecting .list-controls .wants-add-form:invalid:not(:focus-within){display:none}
}
@media(forced-colors:active){
  #tab-mylist.wants-selecting #combined-list .myrow .wants-select{appearance:auto}
  #tab-mylist.wants-selecting #combined-list .wants-select::before,#tab-mylist.wants-selecting #combined-list .wants-select:checked::after{content:none}
}

/* Show one clear line from a trainer to the exact form and priority. */
#favorite-browse-panel .favorite-scope-control .group-picker,#favorite-browse-results .group-picker{
  display:grid;grid-template-columns:minmax(96px,30%) minmax(0,1fr);align-items:center;color:var(--muted);font-size:13px;font-weight:550;margin:0;gap:6px
}
#favorite-browse-panel .favorite-scope-control .group-picker[hidden]{display:none}
#favorite-browse-panel #favorite-lookup-scope,#favorite-browse-results .group-picker .field-control{min-width:0;max-width:none;width:100%;min-height:44px;padding:7px 28px 7px 10px;background-position:right 8px center;font:inherit;color:var(--text);font-size:16px}
#favorite-browse-results .who-summary,#favorite-browse-results .who-hint{margin:14px 0;font-size:13px}
#favorite-browse-results .who-summary strong{color:var(--text);margin-inline-end:10px;font-size:14px}
#favorite-browse-results .who-results:not(:empty){background:var(--card);border:1px solid var(--border);border-radius:var(--radius-lg);padding-inline:12px;margin-block:10px 16px}
#favorite-browse-results .who-empty{margin-block:18px;font-size:15px;line-height:1.45}
#favorite-browse-results .who-refresh{display:flex;align-items:center;flex-wrap:wrap;gap:10px 16px;padding-top:14px;margin-top:14px;border-top:1px solid var(--border)}
#favorite-browse-results .who-refresh button{min-height:44px;max-width:100%;gap:7px;white-space:normal}
#favorite-browse-results .who-refresh p{flex:1 1 240px;margin:0;color:var(--muted);font-size:13px;line-height:1.45;text-wrap:pretty}
#favorite-browse-results .who-refresh p[role=status]{color:var(--text);font-weight:600}
#favorite-browse-results .group-availability:empty{display:none}
#favorite-browse-results .group-availability li{display:block;padding:6px 0;font-size:13px;color:var(--muted);line-height:1.4;overflow-wrap:anywhere}
#favorite-browse-results .group-availability bdi{color:var(--text);font-weight:600}
#favorite-browse-results .who-interrupted{
  display:flex;align-items:center;flex-wrap:wrap;gap:8px 14px;margin:10px 0;padding:12px 14px;background:var(--accent-soft);
  border-radius:var(--radius-md);color:var(--text);font-size:14px;line-height:1.4;overflow-wrap:anywhere
}
#favorite-browse-results .who-interrupted span{flex:1 1 240px}
#favorite-browse-results .who-interrupted .btn{font-size:14px;min-height:44px;max-width:100%;white-space:normal}
#favorite-browse-results .who-results{display:grid;grid-template-columns:minmax(0,1fr)}
#favorite-browse-results .who-trainer{
  display:grid;grid-template-columns:minmax(0,34fr) minmax(0,66fr);align-items:center;gap:22px;
  padding:10px 0;border-block-end:1px solid var(--border);overflow-wrap:anywhere;font-size:14px
}
#favorite-browse-results .who-trainer:last-child{border-block-end:none}
#favorite-browse-results .favorite-browse-main{display:grid;align-items:center;gap:2px;min-width:0}
#favorite-browse-results .favorite-browse-main>button{
  max-width:100%;justify-self:start;justify-content:flex-start;min-height:44px;min-width:44px;white-space:normal;
  font-size:15px;font-weight:650;gap:6px;padding:0;text-align:start;color:var(--ac2);overflow-wrap:anywhere
}
#favorite-browse-results .favorite-browse-main>button svg{flex-shrink:0;color:var(--muted)}
#favorite-browse-results .favorite-browse-main .type-meta{font-size:13px;line-height:1.4}
#favorite-browse-results .who-trainer ul{list-style:none;padding:0;margin:0}
#favorite-browse-results .favorite-browse-row{
  display:grid;grid-template-columns:36px minmax(0,1fr) fit-content(35%);align-items:center;gap:10px;
  min-width:0;padding:4px 0;border:0;border-radius:0;background:none;line-height:1.4
}
#favorite-browse-results .favorite-browse-row strong{font-weight:550}
#favorite-browse-results .who-note{display:block;color:var(--muted);font-size:13px}
#favorite-browse-results .who-priority{justify-self:end;text-align:center;font-size:12px;font-weight:600;color:var(--ac2);background:var(--accent-soft);padding:4px 8px;border-radius:7px}
#favorite-browse-results .who-priority[data-priority=H]{color:var(--H);background:color-mix(in srgb,var(--H) 10%,var(--card))}
#favorite-browse-results .who-priority[data-priority=M]{color:var(--M);background:color-mix(in srgb,var(--M) 10%,var(--card))}
#favorite-browse-results .who-priority[data-priority=L]{color:var(--L);background:color-mix(in srgb,var(--L) 10%,var(--card))}
@media(min-width:761px){
 #favorite-browse-panel,#favorite-browse-results .who-filters{display:grid;grid-template-columns:minmax(0,3fr) minmax(300px,2fr);gap:12px;align-items:center}
 #favorite-browse-panel .favorite-scope-control{margin:0}
 #favorite-browse-results{grid-column:1/-1;display:block;width:100%;min-width:0;margin:0}
 #favorite-browse-results .who-summary{grid-area:1/1;margin:0}
 #favorite-browse-results .who-results:not(:empty){padding-inline:18px}
}
@media(max-width:760px){
 #favorite-browse-results .group-picker{margin-top:8px}
 #favorite-browse-results .who-trainer{grid-template-columns:minmax(0,1fr);padding:4px 0 9px;gap:3px}
 #favorite-browse-results .favorite-browse-main{grid-template-columns:fit-content(55%) minmax(0,1fr);gap:10px}
 #favorite-browse-results .favorite-browse-main>button{gap:4px}
 #favorite-browse-results .favorite-browse-main .type-meta{text-align:end;text-wrap:pretty}
 #favorite-browse-results .favorite-browse-main .type-meta,#favorite-browse-results .who-note{font-size:12px}
 #favorite-browse-results .favorite-browse-row{font-size:13px;gap:7px;grid-template-columns:36px minmax(0,1fr) fit-content(39%)}
 #favorite-browse-results .favorite-browse-row strong{text-wrap:balance}
 #favorite-browse-results .who-priority{padding:4px 6px}
}
@media(min-width:701px) and (max-width:959px){
 #tab-mylist .wants-list-tools .wants-list-menu{inset-inline-start:0;inset-inline-end:auto}
}
`;
  document.head.appendChild(style);
})();
