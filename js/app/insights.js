// Uses only the active group and Apri's existing local "checked" baseline.
(function(){
  const element=(tag,label,cls='')=>{
    const node=document.createElement(tag);
    node.textContent=label;node.className=cls;
    return node;
  };
  function disclosure(label){
    const node=element('details','','contextual-details');
    node.append(element('summary',label));return node;
  }
  function demand(entries){
    const species=new Map();
    for(const entry of entries){
      const id=Number(entry.no);
      if(!Number.isSafeInteger(id)||id<=0)continue;
      if(!species.has(id))species.set(id,{id,people:new Set(),high:new Set(),rows:[]});
      const bucket=species.get(id);
      bucket.rows.push(entry);
      for(const m of entry.members){
        bucket.people.add(m.key);
        if(m.p==='H'||m.priorities?.includes('H'))bucket.high.add(m.key);
      }
    }
    return [...species.values()].sort((a,b)=>b.people.size-a.people.size||b.high.size-a.high.size||a.id-b.id);
  }
  function differences(before,after,identity){
    if(!before)return [];
    const unique=rows=>new Map(rows.filter(e=>e.intent==='lf').map(e=>[JSON.stringify([identity(e),e.p,e.note||'']),e]));
    const old=unique(before),next=unique(after);
    for(const k of next.keys())if(old.delete(k))next.delete(k);
    const changes=[];
    for(const [k,e] of next){
      const prior=[...old].filter(([,p])=>identity(p)===identity(e));
      if(prior.length===1&&[...next.values()].filter(p=>identity(p)===identity(e)).length===1){
        changes.push([prior[0][1],e]);old.delete(prior[0][0]);
      }else changes.push([null,e]);
    }
    for(const e of old.values())changes.push([e,null]);
    return changes;
  }
  const normalize=s=>s.normalize('NFKC').toLowerCase().trim();
  function identify(text,catalog){
    const dictionary=new Map();
    for(const item of catalog){
      const n=Number(item.no);
      if(!Number.isSafeInteger(n)||n<=0)continue;
      for(const label of item.labels.filter(Boolean)){
        const key=normalize(label);
        if(!dictionary.has(key))dictionary.set(key,new Set());
        dictionary.get(key).add(n);
      }
    }
    const ids=new Set(),unknown=[];
    for(const line of text.split(/[\n,;|]+/).map(normalize).filter(Boolean)){
      const match=dictionary.get(line);
      if(match?.size===1)ids.add([...match][0]);else unknown.push(line);
    }
    return {ids:[...ids],unknown};
  }
  if(typeof document==='undefined'){module.exports={demand,differences,identify};return;}
  function mount(host){
    if(!host||host.querySelector('[data-insights]')||!host.querySelector('.group-review'))return;
    const panel=disclosure('Group demand & changes');
    panel.dataset.insights='1';
    host.querySelector('.group-review').after(panel);
    panel.addEventListener('toggle',()=>{
      panel.replaceChildren(panel.firstChild);
      if(!panel.open||!panel.isConnected)return;
      const model=trainerGroupModel(),members=model.members.filter(m=>m.status==='available');
      const buckets=demand(model.entries);
      const info=s=>element('p',s,'type-meta');
      panel.append(info(members.length+' / '+model.members.length+' lists available · '+members.filter(m=>m.aged).length+' older or undated. Counts reflect the current filter. Check exact variants in GO.'));
      const events=new Map();
      for(const event of currentEvents(_eventData?.stale?null:_eventData)){
        for(const id of eventLabelsI18n.recurringParts(event)?.speciesIds||[]){
          events.set(Number(id),event.name||event.heading||'Live event');
        }
      }
      const own=new Set(productDeclarations().entries.filter(e=>e.intent==='lf').map(e=>Number(e.no)));
      const name=id=>pokemonNamesI18n.speciesName({no:id},i18nCore.getLocale())||'#'+id;
      for(const [id,title] of events){
        const count=buckets.find(b=>b.id===id)?.people.size||0;
        if(own.has(id)||count)panel.append(element('p',title+' · '+name(id)+(own.has(id)?' · on your list':'')+' · group '+count));
      }
      if(!events.size)panel.append(info('No verified live event species loaded.'));
      const changes=disclosure('Since checked · all priorities');
      let count=0;
      const format=e=>[favoriteVariantLabel(e),e.backgroundId,e.p,e.note].filter(Boolean).join(' · ');
      for(const member of members){
        if(!member.previous||!member.listSnapshot)continue;
        const current=groupSnapshotEntries(member.displayName,member.listSnapshot);
        const key=e=>JSON.stringify([combinedKey({...e,p:'',note:''}),e.backgroundId||'']);
        for(const [a,b] of differences(member.previous,current,key)){
          count++;
          changes.append(info(member.displayName+' · '+(a&&b?format(a)+' → '+format(b):a?'Removed '+format(a):'Added '+format(b))));
        }
      }
      if(!count)changes.append(info('No differences found in checked lists. Mark a list checked to establish a baseline.'));
      panel.append(changes);
      for(const b of buckets){
        const row=disclosure(name(b.id)+' · '+b.people.size+' total · '+b.high.size+' high');
        for(const entry of b.rows)row.append(info(favoriteVariantLabel(entry)+' — '+entry.members.map(m=>m.displayName).join(', ')));
        panel.append(row);
      }
    });
  }
  const group=document.getElementById('trainer-groups');
  if(group)new MutationObserver(()=>mount(group.querySelector('#trainer-group-results'))).observe(group,{subtree:true,childList:true});
  const input=document.getElementById('import-str-input');
  if(!input)return;
  const panel=disclosure('Screenshot or pasted names · beta');
  input.before(panel);
  const image=element('input',''),text=element('textarea','','import-textarea'),status=element('p','','type-meta');
  image.type='file';image.accept='image/png,image/jpeg,image/webp';image.setAttribute('aria-label','Choose a screenshot');
  text.placeholder='One species name per line';text.setAttribute('aria-label','Review recognized names');text.maxLength=16000;
  const review=element('button','Find species','btn btn-secondary');review.type='button';
  panel.append(element('p','Reads English text locally. Icons, nicknames and variants need manual review. Paste names if scanning is unavailable.','type-meta'),image,text,review,status);
  let generation=0,worker;
  function reset(){generation++;worker?.terminate();worker=null;text.value=image.value=status.textContent='';panel.open=false;}
  const modal=document.getElementById('import-modal');
  new MutationObserver(reset).observe(modal,{attributes:true,attributeFilter:['class','hidden','aria-hidden']});
  document.getElementById('import-category').addEventListener('change',reset);
  let engine;
  function load(){
    if(!engine)engine=new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.src='assets/apri-ocr/tesseract.min.js';
      script.onload=resolve;script.onerror=()=>{engine=null;reject(new Error('OCR unavailable'));};
      document.head.append(script);
    });
    return engine;
  }
  image.onchange=async()=>{
    const file=image.files[0];if(!file)return;
    const token=++generation,session=importSession,original=text.value;
    const valid=()=>token===generation&&session===importSession&&_modalActiveId==='import-modal';
    worker?.terminate();worker=null;
    if(file.size>10000000||!/^image\/(png|jpeg|webp)$/.test(file.type)){status.textContent='Use a PNG, JPEG or WebP under 10 MB.';return;}
    status.textContent='Reading on this device…';
    let local;
    try{
      const bitmap=await createImageBitmap(file);
      const large=bitmap.width*bitmap.height>16000000;bitmap.close();
      if(large)throw Error('Image too large');
      await load();if(!valid())return;
      const base=new URL('assets/apri-ocr/',document.baseURI).href;
      local=await window.Tesseract.createWorker('eng',1,{workerPath:base+'worker.min.js',corePath:base+'tesseract-core-lstm.wasm.js',langPath:base.slice(0,-1),workerBlobURL:false,cacheMethod:'none'});
      if(!valid())return;
      worker=local;
      const result=await local.recognize(file);
      if(!valid())return;
      if(text.value!==original){status.textContent='Your edits were preserved. Select the image again to retry.';return;}
      text.value=result.data.text.slice(0,16000);status.textContent='Check the text before finding species.';
    }catch{if(valid())status.textContent='Scan unavailable. Paste names from your device’s text recognition.';}
    finally{local?.terminate();if(worker===local)worker=null;}
  };
  review.onclick=()=>{
    const catalog=listSource(myListType).map(e=>({no:e.no,labels:[e.name,pokemonDisplayName(e)]}));
    const {ids,unknown}=identify(text.value,catalog);
    status.textContent=ids.length+' species. '+(unknown.length?'Unmatched: '+unknown.slice(0,10).join(', '):'')+' Review forms and priorities in Preview.';
    if(ids.length&&!input.value.trim())input.value=ids.join(',');
    else if(ids.length)status.textContent+=' Existing search preserved. Clear it to use '+ids.join(',');
  };
})();
