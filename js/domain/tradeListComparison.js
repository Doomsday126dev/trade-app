(function(global){
  const root=global.PogoDomain=global.PogoDomain||{};
  const FLAG_KEYS=Object.freeze(['lucky','shiny','xxl','xxs']);

  function cleanEntry(entry){
    return Object.freeze({
      key:String(entry?.key||''),
      name:String(entry?.name||''),
      dn:String(entry?.dn||entry?.name||''),
      no:Number(entry?.no)||null,
      type:String(entry?.type||''),
      p:String(entry?.p||''),
      mod:String(entry?.mod||''),
      gender:String(entry?.gender||''),
      backgroundId:String(entry?.backgroundId||''),
      lucky:entry?.lucky===true,
      shiny:entry?.shiny===true,
      xxl:entry?.xxl===true,
      xxs:entry?.xxs===true
    });
  }
  function defaultNameKey(value){return String(value||'').trim().toLocaleLowerCase('en-US');}
  function qualifierKey(entry,normalizeQualifier=value=>String(value||'').trim().toLocaleLowerCase('en-US')){
    const item=cleanEntry(entry);
    return JSON.stringify([
      item.backgroundId,item.gender,normalizeQualifier(item.mod),
      ...FLAG_KEYS.map(flag=>item[flag])
    ]);
  }
  function wantedIntentKey(entry,{nameKey=defaultNameKey,normalizeQualifier}={}){
    return cleanWantedIntentKey(cleanEntry(entry),nameKey,normalizeQualifier);
  }
  function cleanWantedIntentKey(item,nameKey,normalizeQualifier){
    return JSON.stringify([
      nameKey(item.name),item.type,item.backgroundId,item.gender,
      normalizeQualifier?normalizeQualifier(item.mod):defaultNameKey(item.mod),
      ...FLAG_KEYS.map(flag=>item[flag])
    ]);
  }
  function uniqueWants(entries,options){
    const unique=new Map();
    entries.forEach(entry=>{
      const clean=cleanEntry(entry),key=cleanWantedIntentKey(clean,options.nameKey,options.normalizeQualifier);
      if(!unique.has(key))unique.set(key,clean);
    });
    return unique;
  }
  function compareWantedLists({myWants=[],theirWants=[]}={},options={}){
    const nameKey=typeof options.nameKey==='function'?options.nameKey:defaultNameKey;
    const normalizeQualifier=typeof options.normalizeQualifier==='function'?options.normalizeQualifier:undefined;
    const compareOptions={nameKey,normalizeQualifier};
    const mine=uniqueWants(myWants,compareOptions),theirs=uniqueWants(theirWants,compareOptions);
    const both=[],onlyMine=[],onlyTheirs=[];
    mine.forEach((entry,key)=>{
      if(theirs.has(key))both.push(Object.freeze({...entry,counterpart:theirs.get(key)}));
      else onlyMine.push(entry);
    });
    theirs.forEach((entry,key)=>{if(!mine.has(key))onlyTheirs.push(entry);});
    return Object.freeze({
      both:Object.freeze(both),
      onlyMine:Object.freeze(onlyMine),
      onlyTheirs:Object.freeze(onlyTheirs)
    });
  }

  // Compatibility is referential: no new Pokemon records or inferred offers.
  // Board rows come first to retain the owner's existing board order.
  function declarationKey(entry,options={}){
    return JSON.stringify([entry.intent||'lf',wantedIntentKey(entry,options),
      entry.p||'',entry.note||'',entry.mirror===true,entry.qty??1]);
  }
  function unifyDeclarations(entries=[],options={}){
    const exact=new Map(),catalog=new Map(),duplicates=[],reviews=[];
    const sourceRank=entry=>entry.ref?.surface==='my-list'?(entry.ref.managed?1:0):2;
    for(const entry of entries){
      const key=declarationKey(entry,options),prior=exact.get(key);
      if(prior){
        if(sourceRank(entry)<sourceRank(prior)){
          const original={...prior,aliases:[]};
          Object.assign(prior,entry,{aliases:[...prior.aliases,original],declarationKey:key});
          duplicates.push({survivor:prior,duplicate:original});
        }else{prior.aliases.push(entry);duplicates.push({survivor:prior,duplicate:entry});}
        continue;
      }
      const record={...entry,aliases:[],declarationKey:key};exact.set(key,record);
      const name=(options.nameKey||defaultNameKey)(entry.name);
      const collisionKey=JSON.stringify([entry.intent||'lf',name,entry.type||'wishlist']);
      const group=catalog.get(collisionKey)||[];group.push(record);catalog.set(collisionKey,group);
    }
    for(const group of catalog.values())if(group.length>1)reviews.push(group);
    return{entries:[...exact.values()],duplicates,reviews};
  }
  function compareDeclarations({mine=[],theirs=[],offersAvailable=false}={},options={}){
    const myWants=mine.filter(e=>e.intent==='lf'),theirWants=theirs.filter(e=>e.intent==='lf');
    const overlap=compareWantedLists({myWants,theirWants},options);
    const intersection=(wants,offers)=>compareWantedLists({myWants:wants,theirWants:offers},options).both;
    return{...overlap,offersAvailable,
      theyOffer:offersAvailable?intersection(myWants,theirs.filter(e=>e.intent==='ft')):[],
      iOffer:offersAvailable?intersection(theirWants,mine.filter(e=>e.intent==='ft')):[]};
  }

  function wantsChanges(current=[],previous=null,options={}){
    // A first visit establishes no changes. A saved empty list is a baseline.
    if(previous===null)return{first:true,added:[],newTop:[],changed:[],removed:0,updated:false};
    const key=entry=>wantedIntentKey(entry.isBackgroundV2===true?entry:{...entry,backgroundId:''},options);
    const signature=entry=>JSON.stringify([entry.p||'',entry.note||'']);
    if(options.membersOnly===true&&options.updateBadgeOnly===true){
      // An overview update means an exact signature was added or removed.
      // Duplicate rows and order do not affect the result.
      const signatures=rows=>{
        const result=new Set();
        // Both keys are complete JSON arrays, so their boundary is unambiguous.
        for(const entry of rows)if(entry.intent==='lf')result.add(key(entry)+signature(entry));
        return result;
      };
      const before=signatures(previous||[]),after=signatures(current);
      if(before.size!==after.size)return {first:false,updated:true};
      for(const value of after)if(!before.has(value))return {first:false,updated:true};
      return {first:false,updated:false};
    }
    const unique=(rows=[])=>{
      const exact=new Map(),counts=new Map();
      for(const entry of rows)if(entry.intent==='lf'){
        const id=key(entry),semantic=signature(entry),exactKey=JSON.stringify([id,semantic]);
        if(exact.has(exactKey))continue;
        exact.set(exactKey,{entry,id});
        counts.set(id,(counts.get(id)||0)+1);
      }
      return{exact,counts};
    };
    const before=unique(previous||[]),after=unique(current);
    // Read priorities after both scans, since a key callback can update a prior row.
    const beforeTopIds=new Set();
    for(const {id,entry} of before.exact.values())if(entry.p==='H')beforeTopIds.add(id);
    const added=[],newTop=[],changed=[];
    for(const [exactKey,{id,entry}] of after.exact){
      if(!before.counts.has(id))added.push(entry);
      if(entry.p==='H'&&!beforeTopIds.has(id))newTop.push(entry);
      if(!before.exact.has(exactKey))changed.push(entry);
    }
    // Shared signatures cancel from both counts within each identity.
    let removed=0;
    for(const [id,count] of before.counts){
      removed+=Math.max(0,count-(after.counts.get(id)||0));
    }
    return{first:false,added,newTop,changed,removed,updated:changed.length>0||removed>0};
  }
  function isFreshPublication(member,now){
    const fresh=Number(member.fetchedAt)>0&&member.fetchedAt<=now&&now-member.fetchedAt<=300000;
    return ['published','published_empty'].includes(member.status)&&fresh;
  }
  function validCopyRows(rows){
    if(rows===undefined)return true;
    if(!Array.isArray(rows))return false;
    const scalar=value=>value==null||typeof value==='string'||typeof value==='number'||typeof value==='boolean';
    for(const row of rows)if(!row||typeof row.name!=='string'||!scalar(row.key)||!scalar(row.dn)||
      !scalar(row.no)||!scalar(row.type)||!scalar(row.p)||!scalar(row.mod)||!scalar(row.gender)||
      !scalar(row.backgroundId)||!scalar(row.note))return false;
    return true;
  }
  const COPY_ALL=Symbol('copy-all'),COPY_TOP=Symbol('copy-top');
  function groupCopyScope(scope){
    if(scope==='all')return COPY_ALL;
    if(scope==='top')return COPY_TOP;
    return scope;
  }
  function groupWants(members=[],{scope='all',now=Date.now(),...options}={}){
    const rows=new Map();
    const copyEntriesOnly=scope===COPY_ALL||scope===COPY_TOP;
    if(copyEntriesOnly)scope=scope===COPY_ALL?'all':'top';
    const states=members.map(member=>{
      const available=isFreshPublication(member,now);
      const aged=!(Number(member.updatedAt)>0&&member.updatedAt<=now)||now-member.updatedAt>30*86400000;
      const status=available?'available':['published','published_empty'].includes(member.status)?'stale':member.status==='loading'?'loading':'unavailable';
      // Only the trainer view opts in with already projected rows. Other
      // callers keep the existing validation and comparison callbacks.
      // Whole-group copy compares only aggregate rows. Keep the full comparison
      // for changed scopes and unexpected rows, including errors on excluded wants.
      const skipChanges=!available&&options.skipUnavailableChanges===true||
        copyEntriesOnly&&validCopyRows(member.entries)&&validCopyRows(member.previous??undefined);
      const changes=skipChanges?null:wantsChanges(member.entries,member.previous??null,options);
      if(available&&options.membersOnly!==true)for(const raw of member.entries||[]){
        if(raw.intent!=='lf'||scope==='top'&&raw.p!=='H')continue;
        if(scope==='new'&&!changes.changed.includes(raw)||scope==='newTop'&&!changes.newTop.includes(raw))continue;
        const entry={...raw,backgroundId:raw.isBackgroundV2===true?raw.backgroundId:''},key=wantedIntentKey(entry,options)+'|'+JSON.stringify(entry.note||'');
        if(!rows.has(key))rows.set(key,{...entry,key,members:[]});
        const row=rows.get(key);
        const previous=row.members.find(item=>item.key===member.key);
        if(!previous)row.members.push({key:member.key,displayName:member.displayName,p:entry.p||'',priorities:[entry.p||'']});
        else if(!previous.priorities.includes(entry.p||''))previous.priorities.push(entry.p||'');
      }
      return{...member,status,aged,changes:available?changes:null,entries:undefined};
    });
    return{members:states,entries:[...rows.values()]};
  }
  function whoWants(entries=[],{selected=null,variantKey=''}={},options={}){
    const nameKey=options.nameKey||defaultNameKey;
    const candidates=selected?entries.filter(entry=>entry.intent==='lf'&&(Number(selected.no)>0?Number(entry.no)===Number(selected.no):nameKey(entry.name)===nameKey(selected.name))):[];
    const variants=new Map();
    for(const entry of candidates){const key=wantedIntentKey(entry,options);if(!variants.has(key))variants.set(key,entry);}
    return{variants:[...variants].map(([key,entry])=>({key,entry})),entries:variantKey?candidates.filter(entry=>wantedIntentKey(entry,options)===variantKey):candidates,exact:!!variantKey};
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
    const unique=rows=>{
      const entries=new Map();
      for(const entry of rows){
        if(entry.intent!=='lf')continue;
        const id=identity(entry);
        entries.set(JSON.stringify([id,entry.p,entry.note||'']),{id,entry});
      }
      return entries;
    };
    const old=unique(before),next=unique(after);
    for(const k of next.keys())if(old.delete(k))next.delete(k);
    // Only pair changes when exactly one unmatched row remains on each side.
    const unmatchedKeys=entries=>{
      const keys=new Map();
      for(const [key,{id}] of entries){
        if(!Number.isNaN(id))keys.set(id,keys.has(id)?null:key);
      }
      return keys;
    };
    const priorKeys=unmatchedKeys(old),currentKeys=unmatchedKeys(next);
    const changes=[];
    for(const {id,entry} of next.values()){
      const priorKey=priorKeys.get(id);
      if(priorKey&&currentKeys.get(id)){
        changes.push([old.get(priorKey).entry,entry]);
        old.delete(priorKey);
      }else changes.push([null,entry]);
    }
    for(const {entry} of old.values())changes.push([entry,null]);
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
  root.tradeListComparison=Object.freeze({demand,differences,identify,FLAG_KEYS,cleanEntry,qualifierKey,wantedIntentKey,compareWantedLists,declarationKey,unifyDeclarations,compareDeclarations,wantsChanges,isFreshPublication,groupWants,groupCopyScope,whoWants});
})(window);
