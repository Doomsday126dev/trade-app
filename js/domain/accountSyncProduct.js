(function(global){
  const root=global.PogoDomain=global.PogoDomain||{};
  const model=root.accountSyncModel;
  if(!model)throw new Error('Account sync model must load before the product adapter');

  const MY_LIST_LANES=Object.freeze(['wishlist','dynamax','gmax','costumes']);
  const SPECIAL_BOARD_LANES=Object.freeze({lf:'looking-for',ft:'for-trade'});
  const DEVICE_LOCAL_STATE=Object.freeze([
    'priority-collapse','recent-trainers','viewed-list-history','language','theme','search-locale',
    'export-style','temporary-filters','dialog-state','community-view','cache'
  ]);
  const TRADE_DEFAULTS=Object.freeze({
    priority:'',variant:'',gender:'',lucky:false,xxl:false,xxs:false,shiny:false,
    backgroundId:'',sortOrder:0,quantity:1,note:'',mirror:false
  });
  const LIST_QUALIFIER_FIELDS=Object.freeze(['priority','variant','lucky','xxl','xxs','shiny','backgroundId']);

  function plain(value){return model.plainObject(value)?value:{};}
  function normalSyncEligibility({authenticatedUid,username,indexRecord,userAuthUid,account,enrollmentEnabled=true}={}){
    const reject=code=>model.failure(`account-sync/${code}`,'Normal account sync evidence is not valid');
    if(typeof authenticatedUid!=='string'||!authenticatedUid||model.firebaseKey(authenticatedUid,128)!==authenticatedUid)return reject('identity-auth-required');
    if(typeof username!=='string'||!username||model.firebaseKey(username,64)!==username||model.exactText(username,64)!==username)return reject('identity-name-invalid');
    if(!model.plainObject(indexRecord)||typeof indexRecord.username!=='string'||indexRecord.username!==username||typeof userAuthUid!=='string'||userAuthUid!==authenticatedUid)return reject('identity-pair-invalid');
    const state=canonicalSyncState(account,authenticatedUid);
    if(!state.ok)return state;
    if(!state.initialized&&enrollmentEnabled!==true)return reject('enrollment-disabled');
    return Object.freeze({ok:true,initialized:state.initialized,kind:state.initialized?'resume':'legacy-migration'});
  }
  function canonicalSyncState(account,ownerUid){
    const reject=()=>model.failure('account-sync/schema-owner-invalid','Canonical account metadata is incompatible');
    if(account!=null&&!model.plainObject(account))return reject();
    const meta=account?.meta;
    if(meta==null)return Object.freeze({ok:true,initialized:false});
    if(!model.plainObject(meta)||Object.keys(meta).sort().join(',')!=='featureVersion,initialized,initializedAt,ownerUid,schemaVersion,updatedAt'||meta.ownerUid!==ownerUid||meta.schemaVersion!==model.SCHEMA_VERSION||meta.featureVersion!==model.SCHEMA_VERSION||meta.initialized!==true||model.integer(meta.initializedAt)===null||model.integer(meta.updatedAt)===null||meta.updatedAt<meta.initializedAt)return reject();
    return Object.freeze({ok:true,initialized:true});
  }
  function safeInteger(value,fallback=0,min=0,max=100000){
    return Number.isSafeInteger(value)&&value>=min&&value<=max?value:fallback;
  }
  function tradeValues(value={}){
    const values={
      priority:['H','M','L'].includes(value.priority||value.p)?value.priority||value.p:'',
      variant:String(value.variant??value.mod??'').normalize('NFC').trim().slice(0,160),
      gender:['m','f'].includes(value.gender)?value.gender:'',
      lucky:value.lucky===true,xxl:value.xxl===true,xxs:value.xxs===true,shiny:value.shiny===true,
      backgroundId:String(value.backgroundId||'').trim().slice(0,160),
      sortOrder:safeInteger(value.sortOrder),quantity:safeInteger(value.quantity??value.qty,1,1,999),
      note:String(value.note||'').normalize('NFC').trim().slice(0,160),mirror:value.mirror===true
    };
    for(const [field,fieldValue] of Object.entries(values))if(!model.fieldValueValid('tradeEntry',field,fieldValue))throw new TypeError(`Invalid trade sync field: ${field}`);
    return Object.freeze(values);
  }
  function listQualifierValues(value={}){
    return Object.freeze({
      priority:['H','M','L'].includes(value.priority||value.p)?value.priority||value.p:'',
      variant:String(value.variant??value.mod??'').normalize('NFC').trim().slice(0,160),
      lucky:value.lucky===true,xxl:value.xxl===true,xxs:value.xxs===true,shiny:value.shiny===true,
      backgroundId:String(value.backgroundId||'').trim().slice(0,160)
    });
  }
  function rebaseListEdit({base={},current={},desired={},decode,encode}={}){
    if(typeof decode!=='function'||typeof encode!=='function')throw new TypeError('My List rebase adapters are incomplete');
    const before=plain(base),latest=plain(current),requested=plain(desired),next={...latest};
    for(const name of new Set([...Object.keys(before),...Object.keys(requested)])){
      const beforeHas=Object.hasOwn(before,name),requestedHas=Object.hasOwn(requested,name);
      if(beforeHas===requestedHas&&model.canonicalJson(before[name])===model.canonicalJson(requested[name]))continue;
      if(!requestedHas){delete next[name];continue;}
      if(!beforeHas||!Object.hasOwn(latest,name)){next[name]=requested[name];continue;}
      const prior=listQualifierValues(decode(before[name],name)),wanted=listQualifierValues(decode(requested[name],name)),actual={...listQualifierValues(decode(latest[name],name))};let changed=false;
      for(const field of LIST_QUALIFIER_FIELDS)if(model.canonicalJson(prior[field])!==model.canonicalJson(wanted[field])){actual[field]=wanted[field];changed=true;}
      if(changed)next[name]=encode(actual,name);
    }
    return Object.freeze(next);
  }
  function priorityOrder(orders,lane,name,priority,fallback){
    const groups=orders?.[lane]?.priorities||orders?.[lane]||{};
    const group=Array.isArray(groups[priority||'U'])?groups[priority||'U']:[];
    const index=group.indexOf(name);
    return index>=0?index:fallback;
  }
  function listRows({lists={},orders={},parsePriority,catalogIdForListEntry,genderForVariant=()=>''}={}){
    if(typeof parsePriority!=='function'||typeof catalogIdForListEntry!=='function')throw new TypeError('My List sync adapters are incomplete');
    const rows=[],unresolved=[];
    for(const lane of MY_LIST_LANES){
      let fallback=0;
      for(const [name,encoded] of Object.entries(plain(lists[lane]))){
        const parsed=parsePriority(encoded,name,lane)||{},catalogId=String(catalogIdForListEntry({lane,name,encoded})||'').trim();
        if(!catalogId){unresolved.push(Object.freeze({surface:'my-list',lane,name,reason:'catalog-identity-unresolved'}));continue;}
        const identity={surface:'my-list',lane,catalogId},values=tradeValues({...parsed,gender:parsed.gender||genderForVariant(parsed.mod||parsed.variant||''),sortOrder:priorityOrder(orders,lane,name,parsed.p||parsed.priority,fallback++)});
        rows.push(Object.freeze({entityType:'tradeEntry',entityId:model.tradeEntryId(identity),identity,values,legacyName:name}));
      }
    }
    return Object.freeze({rows:Object.freeze(rows.sort((a,b)=>a.entityId.localeCompare(b.entityId))),unresolved:Object.freeze(unresolved)});
  }
  function specialBoardRows({board={},catalogIdForBoardEntry}={}){
    if(typeof catalogIdForBoardEntry!=='function')throw new TypeError('Special Trade Board sync adapter is incomplete');
    const rows=[],unresolved=[];
    for(const [side,lane] of Object.entries(SPECIAL_BOARD_LANES)){
      const entries=Array.isArray(board?.[side])?board[side]:[];
      entries.forEach((raw,index)=>{
        const catalogId=String(catalogIdForBoardEntry({side,lane,entry:raw,index})||'').trim();
        if(!catalogId){unresolved.push(Object.freeze({surface:'special-board',lane,name:String(raw?.name||''),reason:'catalog-identity-unresolved'}));return;}
        const identity={surface:'special-board',lane,catalogId},values=tradeValues({...raw,sortOrder:index,quantity:raw?.qty??raw?.quantity??1});
        rows.push(Object.freeze({entityType:'tradeEntry',entityId:model.tradeEntryId(identity),identity,values,legacyName:String(raw?.name||'')}));
      });
    }
    return Object.freeze({rows:Object.freeze(rows.sort((a,b)=>a.entityId.localeCompare(b.entityId))),unresolved:Object.freeze(unresolved)});
  }
  function changedFields(before={},after={}){
    const patch={};
    for(const field of model.TRADE_FIELDS){
      const previous=before[field];
      const primitive=previous===null||previous===undefined||typeof previous==='string'||typeof previous==='number'||typeof previous==='boolean';
      // Objects can run getters or serializers before the next value is read.
      let encoded;
      if(!primitive)encoded=model.canonicalJson(previous);
      const next=after[field];
      if(primitive){
        if(previous===next)continue;
        encoded=model.canonicalJson(previous);
      }
      if(encoded!==model.canonicalJson(next))patch[field]=after[field];
    }
    return patch;
  }
  function planTradeMutations({currentEntities=[],desiredRows=[],scope}={}){
    const inScope=row=>!scope||(row?.identity?.surface===scope.surface&&scope.lanes?.includes(row.identity?.lane));
    const scopedDesired=(desiredRows||[]).filter(inScope),wanted=new Map(scopedDesired.map(row=>[row.entityId,row])),current=new Map();
    for(const entity of currentEntities||[]){
      if(entity?.entityType!=='tradeEntry')continue;
      if(scope&&(entity.identity?.surface!==scope.surface||!scope.lanes?.includes(entity.identity?.lane)))continue;
      current.set(entity.entityId,entity);
    }
    const mutations=[];
    for(const row of scopedDesired){
      const existing=current.get(row.entityId);
      if(!existing||existing.deleted===true)mutations.push(Object.freeze({kind:'add',...row}));
      else{
        const patch=changedFields(existing.values,row.values);
        // Legacy lane rewrites must not renumber manually ordered requests.
        if(existing.values.sortOrder>=50000&&row.values.sortOrder<50000)delete patch.sortOrder;
        if(Object.keys(patch).length)mutations.push(Object.freeze({kind:'patch',entityType:'tradeEntry',entityId:row.entityId,patch}));
      }
    }
    for(const entity of current.values())if(entity.deleted!==true&&!wanted.has(entity.entityId))mutations.push(Object.freeze({kind:'delete',entityType:'tradeEntry',entityId:entity.entityId}));
    return Object.freeze(mutations.sort((a,b)=>a.entityId.localeCompare(b.entityId)||a.kind.localeCompare(b.kind)));
  }
  function projectTradeEntities(options){
    return projectTradeRows(options,false);
  }
  // The owner uses a stable catalog index for the entire synchronous projection.
  function projectOwnerTradeEntities(options){
    return projectTradeRows(options,true);
  }
  function projectTradeRows({entities=[],catalogEntryForId,encodePriority}={},ownerProjection){
    if(typeof catalogEntryForId!=='function'||typeof encodePriority!=='function')throw new TypeError('Trade projection adapters are incomplete');
    const lists=Object.fromEntries(MY_LIST_LANES.map(lane=>[lane,{}])),orders=Object.fromEntries(MY_LIST_LANES.map(lane=>[lane,{priorities:{H:[],M:[],L:[],U:[]}}]));
    const board={lf:[],ft:[]},intentDeclarations=[],unresolved=[],specialOrders={};
    // Editable copies use existing My List intent lanes; originals stay intact.
    for(const entity of entities||[])if(entity?.entityType==='tradeEntry'&&!entity.deleted&&entity.identity?.surface==='my-list'&&['looking-for','for-trade'].includes(entity.identity.lane)){
      const catalog=catalogEntryForId(entity.identity.catalogId,entity.identity);
      if(!catalog?.name){unresolved.push({entityId:entity.entityId,reason:'catalog-projection-unresolved'});continue;}
      const values=tradeValues(entity.values);
      intentDeclarations.push({name:catalog.name,no:catalog.no||null,side:entity.identity.lane==='looking-for'?'lf':'ft',entityId:entity.entityId,catalogId:entity.identity.catalogId,deleted:entity.deleted===true,p:values.priority,mod:values.variant,gender:values.gender,backgroundId:values.backgroundId,note:values.note,lucky:values.lucky,shiny:values.shiny,xxl:values.xxl,xxs:values.xxs,mirror:values.mirror,qty:values.quantity,sortOrder:values.sortOrder});
    }
    intentDeclarations.sort((a,b)=>a.sortOrder-b.sortOrder||a.entityId.localeCompare(b.entityId));
    let active=(entities||[]).filter(entity=>entity?.entityType==='tradeEntry'&&entity.deleted!==true);
    // Malformed pending values can affect the order of other rows in the full sort.
    if(ownerProjection&&intentDeclarations.length&&!unresolved.length&&
      intentDeclarations.every(row=>typeof row.name==='string'&&row.name.trim())&&
      active.every(entity=>typeof entity.entityId==='string'&&
        (entity.values?.sortOrder==null||model.fieldValueValid('tradeEntry','sortOrder',entity.values.sortOrder)))){
      active=active.filter(entity=>entity.deleted||entity.identity?.surface!=='my-list'||(entity.identity.lane!=='looking-for'&&entity.identity.lane!=='for-trade'));
    }
    active.sort((a,b)=>(a.values?.sortOrder??0)-(b.values?.sortOrder??0)||a.entityId.localeCompare(b.entityId));
    for(const entity of active){
      const catalog=catalogEntryForId(entity.identity.catalogId,entity.identity)||null;
      const name=String(catalog?.name||'').trim();
      if(!name){unresolved.push(Object.freeze({entityId:entity.entityId,catalogId:entity.identity.catalogId,reason:'catalog-projection-unresolved'}));continue;}
      const values=tradeValues(entity.values);
      if(entity.identity.surface==='my-list'&&MY_LIST_LANES.includes(entity.identity.lane)){
        if(values.sortOrder>=50000)specialOrders[JSON.stringify([entity.identity.lane,name])]=values.sortOrder;
        lists[entity.identity.lane][name]=encodePriority(values);
        orders[entity.identity.lane].priorities[values.priority||'U'].push(name);
      }else if(entity.identity.surface==='special-board'){
        const side=entity.identity.lane==='looking-for'?'lf':entity.identity.lane==='for-trade'?'ft':'';
        if(side)board[side].push({...(values.sortOrder>=50000?{sortOrder:values.sortOrder}:{}),name,dn:catalog.displayName||name,no:catalog.no||null,p:values.priority,mod:values.variant,gender:values.gender,lucky:values.lucky,xxl:values.xxl,xxs:values.xxs,shiny:values.shiny,mirror:values.mirror,backgroundId:values.backgroundId,note:values.note,...(side==='ft'?{qty:values.quantity}:{})});
      }
    }
    return Object.freeze({lists,orders,board,intentDeclarations,specialOrders,unresolved:Object.freeze(unresolved)});
  }
  function projectAcceptedPublicRows({rows=[],catalogEntryForId,encodePriority}={}){
    if(!Array.isArray(rows))throw new TypeError('Accepted public trade projection is invalid');
    const expectedKeys=['entryId','surface','lane','catalogId',...model.TRADE_FIELDS].sort().join(',');
    const entities=rows.map(row=>{
      if(!plain(row)||Object.keys(row).sort().join(',')!==expectedKeys)throw new TypeError('Accepted public trade row shape is invalid');
      const identity={surface:row.surface,lane:row.lane,catalogId:row.catalogId},entityId=String(row.entryId||'');
      if(!model.identityValid('tradeEntry',entityId,identity))throw new TypeError('Accepted public trade row identity is invalid');
      const values=tradeValues(Object.fromEntries(model.TRADE_FIELDS.map(field=>[field,row[field]])));
      return Object.freeze({entityType:'tradeEntry',entityId,identity,deleted:false,values});
    });
    return projectTradeEntities({entities,catalogEntryForId,encodePriority});
  }
  function organizerProjection(entities=[]){
    const tags={},favorites=[];
    for(const entity of entities||[])if(entity?.entityType==='tag'&&entity.deleted!==true)tags[entity.entityId]={id:entity.entityId,label:entity.values.label,createdAt:entity.createdAt,updatedAt:entity.updatedAt};
    for(const entity of entities||[])if(entity?.entityType==='favorite'&&entity.deleted!==true){
      const tagIds=Object.entries(plain(entity.values.tagIds)).filter(([,selected])=>selected===true).map(([id])=>id).filter(id=>tags[id]).sort();
      favorites.push({targetUid:entity.entityId,displayName:entity.values.displayName,tagIds,createdAt:entity.createdAt,updatedAt:entity.updatedAt});
    }
    // Reuse the name comparator for this sort, keeping UID ties in the default locale.
    const canCollate=typeof Intl!=='undefined'&&typeof Intl?.Collator==='function';
    let collator;
    favorites.sort((a,b)=>{
      const stringPair=typeof a.displayName==='string'&&typeof b.displayName==='string';
      if(stringPair&&canCollate&&collator===undefined){
        try{collator=new Intl.Collator('en',{sensitivity:'base'});}
        catch{collator=null;} // Use localeCompare for the rest of this sort.
      }
      const byName=stringPair&&collator
        ?collator.compare(a.displayName,b.displayName)
        :a.displayName.localeCompare(b.displayName,'en',{sensitivity:'base'});
      return byName||a.targetUid.localeCompare(b.targetUid);
    });
    return Object.freeze({tags:Object.freeze(tags),favorites:Object.freeze(favorites)});
  }
  function favoritePatch({displayName,tagIds=[]}={}){
    const patch={displayName:String(displayName||'').normalize('NFC').trim()};
    for(const tagId of [...new Set(tagIds.map(String))].sort())patch[`tagIds/${tagId}`]=true;
    return patch;
  }
  function favoriteTagPatch(before=[],after=[]){
    const oldSet=new Set(before.map(String)),nextSet=new Set(after.map(String)),patch={};
    for(const id of new Set([...oldSet,...nextSet]))if(oldSet.has(id)!==nextSet.has(id))patch[`tagIds/${id}`]=nextSet.has(id);
    return patch;
  }
  function exactFavoriteTargetUid(username,{users={},authIndex={}}={}){
    const name=String(username||'').normalize('NFC').trim(),uid=model.firebaseKey(users?.[name]?.authUid,128);
    return uid&&String(authIndex?.[uid]?.username||'')===name?uid:'';
  }

  const CLARIFICATION_CHOICES=Object.freeze({
    pattern:Object.freeze([...Array.from({length:8},(_,i)=>`Spinda (Form ${i+1})`),'Spinda (Heart)']),
    style:Object.freeze(['Urshifu (Single Strike Style) (Gigantamax)','Urshifu (Rapid Strike Style) (Gigantamax)']),
    year:Object.freeze(['Pikachu (Detective Hat 2019)','Pikachu (Detective 2023)'])
  });
  function clarificationFamily(name,shiny=false){
    return name==='Spinda'?'pattern':name==='Urshifu (Gigantamax)'?'style':name==='Pikachu (Detective)'&&shiny===true?'year':'';
  }
  function clarificationPlan({source,sourceName,targetName,targetCatalogId,existing}={}){
    const family=clarificationFamily(sourceName,source?.values?.shiny);
    if(!source||source.deleted||source.entityType!=='tradeEntry'||!family||!CLARIFICATION_CHOICES[family].includes(targetName)||!targetCatalogId)return{ok:false,code:'identity'};
    if(Object.entries(source.values||{}).some(([field,value])=>!model.TRADE_FIELDS.includes(field)||!model.fieldValueValid('tradeEntry',field,value)))return{ok:false,code:'preferences'};
    const identity={...source.identity,catalogId:targetCatalogId},entityId=model.tradeEntryId(identity);
    // Existing active records and tombstones require owner review, never merge/re-add.
    if(existing||entityId===source.entityId)return{ok:false,code:'collision'};
    return{ok:true,sourceId:source.entityId,sourceBefore:model.canonicalJson(source),targetName,
      mutation:{kind:'add',entityType:'tradeEntry',entityId,identity,expectedGeneration:0,values:JSON.parse(JSON.stringify(source.values))}};
  }
  function clarificationConfirmed({plan,source,target,state,operationId}={}){
    return!!(plan?.ok&&state?.state==='saved'&&state.listenerHealthy&&state.controllerHealthy&&!state.pendingCount&&!state.blockedCount&&!state.conflictCount&&
      source&&!source.deleted&&model.canonicalJson(source)===plan.sourceBefore&&target&&!target.deleted&&target.generation===1&&target.revision===1&&target.lifecycleMutation===operationId&&
      model.canonicalJson(target.identity)===model.canonicalJson(plan.mutation.identity)&&model.canonicalJson(target.values)===model.canonicalJson(plan.mutation.values));
  }

  root.accountSyncProduct=Object.freeze({
    CLARIFICATION_CHOICES,clarificationFamily,clarificationPlan,clarificationConfirmed,MY_LIST_LANES,SPECIAL_BOARD_LANES,DEVICE_LOCAL_STATE,TRADE_DEFAULTS,LIST_QUALIFIER_FIELDS,tradeValues,listQualifierValues,rebaseListEdit,listRows,specialBoardRows,
    changedFields,planTradeMutations,projectTradeEntities,projectOwnerTradeEntities,projectAcceptedPublicRows,organizerProjection,favoritePatch,favoriteTagPatch,exactFavoriteTargetUid,normalSyncEligibility,canonicalSyncState
  });
})(window);
