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
      // On phones native focus can leave the manual-copy field behind a sticky action bar.
      if(field && panel.closest('#share-view .share-want-section,#trade-match-modal .aw-go')){
        field.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
      }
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
  // Keep the signed-out shell lean. This module is feature-loaded by both
  // recipient paths; mount their static sheet before loading/error or list UI.
  function ensureWantsStyles(){
    if(document.getElementById('apri-wants-styles'))return;
    const style=document.createElement('style');
    style.id='apri-wants-styles';
    style.textContent=String.raw`/* Shared Wants • Stage H (legacy public and signed-in share markup). */
#share-view {
  --as-edge:14px;
  --as-shell:1202px;
  --as-row:66px;
  --as-high:#a53017;
  --as-medium:#795900;
  --as-low:#286347;
  --as-note:#684705;
  --as-avatar:#eeebe3;
  --as-dock-left:min(115px,33vw);
  position:relative;
  padding:0 var(--as-edge) max(30px,env(safe-area-inset-bottom));
  max-width:none;
  min-height:100dvh;
  background:var(--aw-bg,var(--bg));
  color:var(--aw-ink,var(--text));
  overflow:visible;
}
html[data-theme="dark"] #share-view {
  --as-high:#ffa891;
  --as-medium:#ffd57c;
  --as-low:#a6ddbe;
  --as-note:#ffecad;
  --as-avatar:#303a48;
}
@media (prefers-color-scheme:dark) {
  html:not([data-theme]) #share-view {
    --as-high:#ffa891;
    --as-medium:#ffd57c;
    --as-low:#a6ddbe;
    --as-note:#ffecad;
    --as-avatar:#303a48;
  }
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
#share-view .share-meta-banner:has(.aw-brand) #share-language-trigger {
  display:inline-grid;
  place-content:center;
  width:44px;
  min-width:44px;
  padding:0;
}
#share-view .share-meta-banner:has(.aw-brand) #share-language-trigger > span {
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
#share-view .aw-select { margin-top:5px; }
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
  font-size:.6875rem;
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
#share-view .share-want-section .contextual-search:has(details[open]) {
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
  #share-view .share-section-toggle .share-section-count { font-size:.6875rem; }
  #share-view .share-pcard.card-row { grid-template-columns:36px minmax(0,1fr); }
  #share-view .share-pcard.card-row > :is(.share-pcard-sprite-wrap,.share-pcard-sprite) { width:36px;height:36px; }
}
@media (max-width:899px) {
  #share-view:has(.aw-dock) {
    padding-bottom:calc(122px + env(safe-area-inset-bottom));
    scroll-padding-bottom:calc(122px + env(safe-area-inset-bottom));
  }
  #share-view:has(.aw-dock) .aw-dock {
    position:fixed;
    z-index:70;
    inset:auto 0 0;
    border:0;
    border-top:1px solid var(--aw-line);
    border-radius:0;
    padding:8px max(10px,env(safe-area-inset-right)) calc(8px + env(safe-area-inset-bottom))
      calc(var(--as-dock-left) + max(18px,env(safe-area-inset-left)));
  }
  #share-view:has(.aw-dock) .share-back-link {
    position:fixed;
    z-index:71;
    inset-inline-start:max(10px,env(safe-area-inset-left));
    bottom:calc(8px + env(safe-area-inset-bottom));
    width:var(--as-dock-left);
    min-height:46px;
    margin:0;
  }
  #share-view:has(.aw-dock) .aw-dock small {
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
  #share-view .share-hdr { margin-top:31px; }
  #share-view:has(.aw-dock) { --as-rail:calc(min(var(--as-shell),100vw - 48px) * .362); }
  #share-view:has(.aw-dock) :is(.share-hdr,.share-body,#public-updates-status) {
    width:calc(100% - var(--as-rail) - 30px);
    margin-inline:0 auto;
  }
  #share-view:has(.aw-dock) .aw-dock,
  #share-view:has(.aw-dock) .share-back-link {
    position:absolute;
    inset-inline-end:var(--as-edge);
    width:var(--as-rail);
  }
  #share-view:has(.aw-dock) .aw-dock { top:98px; padding:18px; }
  #share-view:has(.aw-dock) .share-back-link { top:222px; }
}
@media (max-height:410px) and (max-width:899px) {
  /* Do not cover a landscape keyboard or the list's own actions. */
  #share-view:has(.aw-dock) .aw-dock,
  #share-view:has(.aw-dock) .share-back-link {
    position:static;
    width:100%;
  }
  #share-view:has(.aw-dock) .aw-dock { padding:8px; border:1px solid var(--aw-line); border-radius:12px; }
  #share-view:has(.aw-dock) .aw-dock small { position:static; border:0; padding:3px 2px 0; }
  #share-view:has(.aw-dock) { padding-bottom:18px; }
}
@media (prefers-reduced-motion:reduce) {
  #share-view :is(.share-pcard-sprite,.public-share-spinner) { transition:none;animation:none; }
}
/* Wants: shared navigation and comparison, scoped to the two recipient views. */
:is(#share-view,#trade-match-modal){
  --aw-bg:#f8f7f2;--aw-ink:#1c2632;--aw-dim:#535f70;--aw-panel:#fff;
  --aw-control:#fff;--aw-line:#dfded7;--aw-stroke:#848d98;--aw-focus:#275cad;
  --aw-action:#ffd04a;--aw-accent:#946701;--aw-chip:#fff2c6;
  --aw-high:#99321b;--aw-hbg:#ffe7df;--aw-med:#804909;--aw-mbg:#fff1cb;
  --aw-low:#234f82;--aw-lbg:#e6effb;
  font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
  color:var(--aw-ink);line-height:1.35;letter-spacing:normal;overflow-wrap:anywhere
}
:root[data-theme="dark"] :is(#share-view,#trade-match-modal){
  --aw-bg:#14181f;--aw-panel:#1c222c;--aw-control:#252d39;--aw-ink:#f3f5f9;
  --aw-dim:#becad9;--aw-line:#343e4c;--aw-stroke:#687b90;--aw-focus:#93cafa;
  --aw-accent:#ffd04a;--aw-chip:#443923;--aw-high:#ffab92;--aw-hbg:#4a2b28;
  --aw-med:#ffd37f;--aw-mbg:#433421;--aw-low:#a9d2ff;--aw-lbg:#243750
}
@media(prefers-color-scheme:dark){:root:not([data-theme]) :is(#share-view,#trade-match-modal){
  --aw-bg:#14181f;--aw-panel:#1c222c;--aw-control:#252d39;--aw-ink:#f3f5f9;
  --aw-dim:#becad9;--aw-line:#343e4c;--aw-stroke:#687b90;--aw-focus:#93cafa;
  --aw-accent:#ffd04a;--aw-chip:#443923;--aw-high:#ffab92;--aw-hbg:#4a2b28;
  --aw-med:#ffd37f;--aw-mbg:#433421;--aw-low:#a9d2ff;--aw-lbg:#243750
}}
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
#trade-match-modal :is(.diff-hdr-close,.aw-return button,.aw-empty button,.aw-toggle,.diff-match-more){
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
  #trade-match-modal .trade-match-search:has(details[open]){width:min(100%,450px)}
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
  #trade-match-modal .aw-top>div{padding-right:calc(11px + 136px)}
  #trade-match-modal .aw-return{position:absolute;top:11px;bottom:auto;right:max(14px,calc(50% - 601px));padding:0;background:none;border:0;max-width:130px}
  #trade-match-modal .aw-return button:first-child{display:none}
  #trade-match-modal .trade-match-modal{position:relative}
  #trade-match-modal .aw-return button:last-child{flex:none}
}
@media(max-height:500px){
  #trade-match-modal :is(.aw-lookup,.aw-group-tabs){position:static}
  @media(max-width:999px){#trade-match-modal .aw-return{position:static}}
  #trade-match-modal .trade-match-modal{scroll-padding-block:15px}
}
@media(hover:hover){
  #aw-options .aw-filters button:hover,#trade-match-modal .aw-return button:hover{background:var(--aw-chip)}
}

#share-view .share-hdr .av{height:46px!important;width:46px!important;font-size:17px!important}
#share-view .share-hdr .av img{max-width:46px;max-height:46px}
#share-view .share-hdr-info{min-width:0}
#share-view .share-list-tabs:has(.ltab:only-child.active){display:none}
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
#share-view .share-body #aw-browse .aw-tabs{grid-template-columns:1fr 1fr 1.26fr 1fr}
#trade-match-modal .aw-group-tabs .aw-tabs button{font-size:12px}
@media(min-width:600px){#trade-match-modal .aw-group-tabs .aw-tabs button{font-size:14px}}
#trade-match-modal [data-aw-clear-facet]{
  background:var(--aw-chip);color:var(--aw-ink);padding:5px 12px;font-size:13px;border:1px solid var(--aw-accent);border-radius:12px;margin:5px 0
}
@media(min-width:1000px){#trade-match-modal [data-aw-clear-facet]{display:none}}
@media(max-width:899px){body:has(#share-view.active .aw-dock) #toast{bottom:calc(100px + env(safe-area-inset-bottom))}}
#update-banner{background:var(--card);color:var(--text);border:1px solid var(--border)}
#update-banner .update-banner-btn{background:var(--accent);color:#201905}
#update-banner .update-banner-dismiss{color:var(--text)}
@media(max-width:700px){
  body:has(#app > .tabs):not(:has(.ov.open)) #feedback-stack{bottom:calc(var(--product-nav-height) + 10px + env(safe-area-inset-bottom))}
}
body:has(.ov.open) #feedback-stack{top:calc(8px + env(safe-area-inset-top));bottom:auto}
#feedback-stack #toast{pointer-events:none}
.wants-feedback:not([hidden]){display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 0;font-size:14px}
.wants-feedback span{flex:1 1 160px;overflow-wrap:anywhere}
.wants-feedback .btn{min-height:44px}

#safe-transfer-modal .ov-x{float:inline-end;display:grid;place-items:center;min-width:44px;min-height:44px;margin:0 0 8px 8px;border:1px solid var(--border);border-radius:10px;font-size:1.4rem;color:var(--text)}
#safe-transfer-modal .ov-x:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
#safe-transfer-modal .stb-modal-body{clear:both}
#safe-transfer-modal #stb-title{min-height:44px;overflow-wrap:anywhere}
#event-detail-body .event-source-action{margin-block:12px;min-height:44px;max-width:100%;white-space:normal;text-align:center}
#event-detail-body .event-unknown{margin-block:12px;line-height:1.45}
`;
    document.head.append(style);
  }
  function initTheme(apply){
    ensureWantsStyles();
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
