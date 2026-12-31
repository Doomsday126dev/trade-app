(function(global){
  const root=global.PogoData=global.PogoData||{};
  const VERSION=3;
  const originalParse=JSON.parse,originalStringify=JSON.stringify;
  const PREFIX='pogoTrainerHistory_v1:';
  const MAX_TAGS=24;
  const MAX_TAGS_PER_FAVORITE=24;
  const MAX_TAG_LABEL_LENGTH=40;
  const MAX_SNAPSHOT_BYTES=512*1024;
  const MAX_HISTORY_BYTES=2*1024*1024;
  const MAX_FAVORITES=global.PogoDomain?.productLimits?.MAX_FAVORITES;
  if(!Number.isInteger(MAX_FAVORITES)||MAX_FAVORITES<1)throw new Error('Product Favorite limit is unavailable');

  function ownerKey(identity){
    const uid=String(identity?.uid||'').trim(),username=String(identity?.username||'').trim();
    if(!uid||!username)throw new TypeError('trainer history requires UID and username');
    return`${PREFIX}${encodeURIComponent(uid)}`;
  }
  function trainerRef(username){
    const displayName=String(username||'').normalize('NFKC').trim();
    return{key:displayName.toLocaleLowerCase('en-US'),displayName};
  }
  function normalizeLabel(value){return String(value??'').normalize('NFKC').trim().replace(/\s+/gu,' ');}
  function labelIdentity(value){return normalizeLabel(value).toLocaleLowerCase('en-US');}
  function codePointLength(value){return Array.from(String(value||'')).length;}
  function canReuseSnapshotBytes(){
    return JSON.parse===originalParse&&JSON.stringify===originalStringify&&
      !Object.prototype.toJSON&&!Array.prototype.toJSON;
  }
  function utf8ByteLength(value){
    const text=String(value);
    if(!/[^\x00-\x7f]/.test(text))return text.length;
    // Count bytes in bounded chunks without keeping a copy of the snapshot.
    // encodeInto reports the UTF-16 units consumed, including complete pairs.
    try{
      if(typeof TextEncoder==='function'&&typeof TextEncoder.prototype.encodeInto==='function'){
        const encoder=new TextEncoder(),buffer=new Uint8Array(4096);
        let offset=0,bytes=0;
        while(offset<text.length){
          const {read,written}=encoder.encodeInto(text.slice(offset),buffer);
          if(!Number.isInteger(read)||read<=0||read>text.length-offset||
            !Number.isInteger(written)||written<read||written>buffer.length)break;
          offset+=read;
          bytes+=written;
        }
        if(offset===text.length)return bytes;
      }
    }catch{
      // Restart the count when the native encoder fails partway through.
    }
    let length=0;
    for(const character of text){
      const point=character.codePointAt(0);
      length+=point<=0x7f?1:point<=0x7ff?2:point<=0xffff?3:4;
    }
    return length;
  }
  function timestamp(value,fallback=0){const parsed=Number(value);return Number.isFinite(parsed)&&parsed>=0?parsed:fallback;}
  function plainObject(value){return value&&typeof value==='object'&&!Array.isArray(value)?value:{};}
  function empty(identity){return{version:VERSION,schemaVersion:VERSION,migrationVersion:VERSION,owner:{uid:String(identity.uid),username:String(identity.username)},favorites:[],recent:[],snapshots:{},tags:{},syncState:'local-only',migration:{skippedFavorites:0,skippedRecents:0}};}
  function sortFavorites(favorites){
    if(favorites.length<2)return favorites;
    // Trainer references already contain normalized string names and keys.
    let compareNames;
    if(typeof Intl!=='undefined'&&typeof Intl?.Collator==='function'){
      try{
        compareNames=new Intl.Collator('en',{sensitivity:'base'}).compare;
      }catch{
        // A runtime can expose the constructor but refuse this locale.
      }
    }
    return favorites.sort((a,b)=>{
      const byName=compareNames
        ?compareNames(a.displayName,b.displayName)
        :a.displayName.localeCompare(b.displayName,'en',{sensitivity:'base'});
      return byName||a.key.localeCompare(b.key);
    });
  }
  function createTrainerHistoryStore({storage,identity,maxFavorites=MAX_FAVORITES,maxRecent=6,maxTags=MAX_TAGS,now=()=>Date.now()}={}){
    if(!storage)throw new TypeError('trainer history requires storage');
    const key=ownerKey(identity);
    const retainedKey=`${key}:before-canonical-v1`;
    function cleanFavorite(value,fallbackTime=0){
      const item=trainerRef(value?.displayName||value?.trainerName);
      if(!item.key)return null;
      const createdAt=timestamp(value?.createdAt||value?.addedAt||fallbackTime),updatedAt=timestamp(value?.updatedAt,createdAt);
      const targetUid=String(value?.targetUid||'').trim();
      return{...item,...(targetUid?{targetUid}:{}),tagIds:[...new Set((Array.isArray(value?.tagIds)?value.tagIds:[]).map(String).filter(Boolean))].sort().slice(0,MAX_TAGS_PER_FAVORITE),createdAt,updatedAt};
    }
    function cleanRecent(value){
      const item=trainerRef(value?.displayName||value?.trainerName);
      const openedAt=timestamp(value?.openedAt||value?.lastOpenedAt,-1);
      return item.key&&openedAt>=0?{...item,openedAt}:null;
    }
    function cleanTag(id,value){
      const label=normalizeLabel(value?.label||value?.displayLabel),normalizedLabel=labelIdentity(label);
      if(!/^tag_[a-z0-9_-]{1,80}$/.test(String(id))||!label||codePointLength(label)>MAX_TAG_LABEL_LENGTH)return null;
      return{id:String(id),label,normalizedLabel,createdAt:timestamp(value?.createdAt),updatedAt:timestamp(value?.updatedAt)};
    }
    function cleanSnapshot(value){
      const seenAt=timestamp(value?.seenAt,-1),snapshot=plainObject(value?.snapshot);
      if(seenAt<0||!Object.keys(snapshot).length)return null;
      let payloadBytes;
      try{payloadBytes=utf8ByteLength(JSON.stringify(snapshot));}catch{return null;}
      if(payloadBytes>MAX_SNAPSHOT_BYTES)return null;
      return{record:{seenAt,snapshot,targetUid:String(value?.targetUid||'')},payloadBytes};
    }
    function normalize(value,{parsed=false,organizationOnly=false,snapshotBytes}={}){
      const state=empty(identity),source=value&&typeof value==='object'?value:{};
      const sameOwner=source.owner?.uid===identity.uid&&source.owner?.username===identity.username;
      if(!sameOwner)return state;
      const seen=new Set();
      for(const raw of Array.isArray(source.favorites)?source.favorites:[]){
        const item=cleanFavorite(raw);if(!item||seen.has(item.key)){state.migration.skippedFavorites++;continue;}seen.add(item.key);state.favorites.push(item);
      }
      state.favorites=sortFavorites(state.favorites).slice(0,maxFavorites);
      const recentSeen=new Set();
      for(const raw of Array.isArray(source.recent)?source.recent:[]){
        const item=cleanRecent(raw);if(!item||recentSeen.has(item.key)){state.migration.skippedRecents++;continue;}recentSeen.add(item.key);state.recent.push(item);
      }
      state.recent=state.recent.sort((a,b)=>b.openedAt-a.openedAt||a.key.localeCompare(b.key)).slice(0,maxRecent);
      for(const [id,raw] of Object.entries(plainObject(source.tags))){
        if(Object.keys(state.tags).length>=maxTags)break;
        const tag=cleanTag(id,raw);if(tag)state.tags[id]=tag;
      }
      const activeIds=new Set(Object.keys(state.tags));
      state.favorites=state.favorites.map(item=>({...item,tagIds:item.tagIds.filter(id=>activeIds.has(id))}));
      // Full normalization handles legacy writes and malformed snapshot metadata.
      // Current organization reads only need favorites and tags.
      if(organizationOnly&&Object.values(plainObject(source.snapshots)).every(item=>
        item&&typeof item==='object'&&typeof item.seenAt==='number'&&typeof item.targetUid==='string'&&!Object.prototype.hasOwnProperty.call(item,'key')
      ))return state;
      // Storage reads and organization getters may have installed a serializer
      // since the projection began. Recheck before using any cached sizes.
      if(!parsed&&snapshotBytes&&!canReuseSnapshotBytes())snapshotBytes=undefined;
      let historyBytes=0;
      const retained=new Set([...state.favorites,...state.recent].map(item=>item.key));
      for(const item of Object.entries(plainObject(source.snapshots)).filter(([key])=>retained.has(key)).map(([key,value])=>({key,...value})).sort((a,b)=>b.seenAt-a.seenAt)){
        const sourceRecord=plainObject(source.snapshots)[item.key];
        const cachedBytes=parsed?undefined:snapshotBytes?.get(sourceRecord);
        const clean=cachedBytes===undefined?cleanSnapshot(sourceRecord):{record:sourceRecord,payloadBytes:cachedBytes};
        if(!clean)continue;
        const {record,payloadBytes}=clean;
        // Live inputs may have getters or toJSON hooks. Only reuse the size
        // of a record parsed during this same organization projection.
        const bytes=parsed||cachedBytes!==undefined
          ?payloadBytes+utf8ByteLength(JSON.stringify({...record,snapshot:null}))-'null'.length
          :utf8ByteLength(JSON.stringify(record));
        if(historyBytes+bytes<=MAX_HISTORY_BYTES){
          state.snapshots[item.key]=record;
          historyBytes+=bytes;
          if(parsed)snapshotBytes?.set(record,payloadBytes);
        }
      }
      return state;
    }
    function write(value,snapshotBytes){
      const clean=normalize({...value,version:VERSION,owner:{uid:identity.uid,username:identity.username}},{snapshotBytes});
      storage.setItem(key,JSON.stringify(clean));
      return clean;
    }
    function readState(organizationOnly,snapshotBytes){
      try{
        const raw=JSON.parse(storage.getItem(key)||'null');
        const versions=[raw?.version,raw?.schemaVersion,raw?.migrationVersion].filter(value=>Number.isFinite(Number(value))).map(Number);
        if(versions.some(version=>version>VERSION))return empty(identity);
        const migrationNeeded=raw&&raw.owner?.uid===identity.uid&&raw.owner?.username===identity.username&&(raw.version!==VERSION||raw.schemaVersion!==VERSION||raw.migrationVersion!==VERSION);
        // A storage adapter can install a temporary hook during getItem.
        // Do not record sizes measured under that hook for the later write.
        if(snapshotBytes&&!canReuseSnapshotBytes())snapshotBytes=undefined;
        const state=normalize(raw,{parsed:true,organizationOnly:organizationOnly&&!migrationNeeded,snapshotBytes});
        if(migrationNeeded){try{storage.setItem(key,JSON.stringify(state));}catch{} }
        return state;
      }catch{return empty(identity);}
    }
    function read(){return readState(false);}
    function readOrganization(){
      const {favorites,tags}=readState(true);
      return{favorites,tags};
    }
    function favoriteFor(username,options={}){
      const item=trainerRef(username);
      const state=readState(options?.organizationOnly===true);
      return state.favorites.find(value=>value.key===item.key)||null;
    }
    function rememberCheckedBatch(checks){
      if(!checks.length)return{ok:true};
      const state=read(),favorites=new Map(state.favorites.map(item=>[item.key,item]));
      const pending=new Map();
      let ok=true;
      for(const {username,snapshot,seenAt=Number(now()),targetUid=''} of checks){
        const {key}=trainerRef(username),favorite=favorites.get(key);
        if(!favorite||String(favorite.targetUid||'')!==String(targetUid)||state.snapshots[key]?.seenAt>seenAt||!cleanSnapshot({seenAt,snapshot})){
          ok=false;continue;
        }
        state.snapshots[key]={seenAt,snapshot,targetUid};
        pending.set(key,seenAt);
      }
      if(!pending.size)return{ok:false};
      try{
        write(state);
        // The history size cap can evict some of the checked snapshots.
        const saved=read().snapshots;
        for(const [key,seenAt] of pending)if(saved[key]?.seenAt!==seenAt)ok=false;
        return{ok};
      }catch{return{ok:false};}
    }
    function uniqueTagId(state){let suffix=Number(now()).toString(36),id=`tag_${suffix}`,index=1;while(state.tags[id])id=`tag_${suffix}_${index++}`;return id;}
    return Object.freeze({
      key,retainedKey,read,readOrganization,favoriteFor,
      isFavorite:username=>!!favoriteFor(username),
      toggleFavorite(username,{targetUid=''}={}){
        const state=read(),item=trainerRef(username),index=state.favorites.findIndex(value=>value.key===item.key),timestamp=Number(now());
        if(index>=0)state.favorites.splice(index,1);
        else state.favorites.push({...item,...(String(targetUid).trim()?{targetUid:String(targetUid).trim()}:{}),tagIds:[],createdAt:timestamp,updatedAt:timestamp});
        sortFavorites(state.favorites);
        write(state);return{ok:true,favorite:index<0,state:read()};
      },
      updateCanonicalName(username){
        const state=read(),item=trainerRef(username),current=state.favorites.find(value=>value.key===item.key);
        if(current&&current.displayName!==item.displayName){current.displayName=item.displayName;current.updatedAt=Number(now());write(state);return true;}return false;
      },
      rememberOpened(username,snapshot,openedAt=Number(now()),options){
        const state=read(),item={...trainerRef(username),openedAt};
        state.recent=[item,...state.recent.filter(value=>value.key!==item.key)].slice(0,maxRecent);
        // Favorite baselines advance only through the explicit checked action.
        if(!state.favorites.some(favorite=>favorite.key===item.key))state.snapshots[item.key]={seenAt:openedAt,snapshot};
        write(state);
        return options?.readBack===false?undefined:read();
      },
      rememberCheckedBatch,
      rememberChecked(username,snapshot,{seenAt,targetUid}={}){
        return rememberCheckedBatch([{username,snapshot,seenAt,targetUid}]);
      },
      snapshotFor:username=>read().snapshots[trainerRef(username).key]||null,
      createTag(label){
        const state=read(),display=normalizeLabel(label),normalizedLabel=labelIdentity(display);
        if(!display)return{ok:false,code:'tag-empty'};
        if(codePointLength(display)>MAX_TAG_LABEL_LENGTH)return{ok:false,code:'tag-too-long'};
        if(Object.keys(state.tags).length>=maxTags)return{ok:false,code:'tag-limit'};
        if(Object.values(state.tags).some(tag=>tag.normalizedLabel===normalizedLabel))return{ok:false,code:'tag-duplicate'};
        const timestamp=Number(now()),id=uniqueTagId(state);state.tags[id]={id,label:display,normalizedLabel,createdAt:timestamp,updatedAt:timestamp};write(state);return{ok:true,id,state:read()};
      },
      ensureTag(label){
        const state=read(),display=normalizeLabel(label),normalizedLabel=labelIdentity(display);
        if(!display)return{ok:false,code:'tag-empty'};
        if(codePointLength(display)>MAX_TAG_LABEL_LENGTH)return{ok:false,code:'tag-too-long'};
        const existing=Object.values(state.tags).find(tag=>tag.normalizedLabel===normalizedLabel);
        if(existing)return{ok:true,id:existing.id,created:false,state};
        if(Object.keys(state.tags).length>=maxTags)return{ok:false,code:'tag-limit'};
        const timestamp=Number(now()),id=uniqueTagId(state);state.tags[id]={id,label:display,normalizedLabel,createdAt:timestamp,updatedAt:timestamp};write(state);return{ok:true,id,created:true,state:read()};
      },
      renameTag(id,label){
        const state=read(),tag=state.tags[id],display=normalizeLabel(label),normalizedLabel=labelIdentity(display);
        if(!tag)return{ok:false,code:'tag-missing'};
        if(!display)return{ok:false,code:'tag-empty'};
        if(codePointLength(display)>MAX_TAG_LABEL_LENGTH)return{ok:false,code:'tag-too-long'};
        if(Object.values(state.tags).some(other=>other.id!==id&&other.normalizedLabel===normalizedLabel))return{ok:false,code:'tag-duplicate'};
        Object.assign(tag,{label:display,normalizedLabel,updatedAt:Number(now())});write(state);return{ok:true,state:read()};
      },
      deleteTag(id){
        const state=read();if(!state.tags[id])return{ok:false,code:'tag-missing'};
        delete state.tags[id];state.favorites.forEach(item=>{item.tagIds=item.tagIds.filter(value=>value!==id);});write(state);return{ok:true,state:read()};
      },
      setFavoriteTags(username,tagIds){
        const state=read(),item=state.favorites.find(value=>value.key===trainerRef(username).key),ids=[...new Set((tagIds||[]).map(String))].filter(id=>state.tags[id]).sort();
        if(!item)return{ok:false,code:'favorite-missing'};
        if(ids.length>MAX_TAGS_PER_FAVORITE)return{ok:false,code:'tag-limit'};
        item.tagIds=ids;item.updatedAt=Number(now());write(state);return{ok:true,state:read()};
      },
      updateFavoriteOrganization(username,{tagIds=[]}={}){
        const state=read(),item=state.favorites.find(value=>value.key===trainerRef(username).key),ids=[...new Set((tagIds||[]).map(String))].filter(id=>state.tags[id]).sort();
        if(!item)return{ok:false,code:'favorite-missing'};
        if(ids.length>MAX_TAGS_PER_FAVORITE)return{ok:false,code:'tag-limit'};
        item.tagIds=ids;
        item.updatedAt=Number(now());write(state);return{ok:true,state:read()};
      },
      saveFavoriteOrganization(username,{tagIds=[],targetUid=''}={}){
        const state=read(),ref=trainerRef(username),ids=[...new Set((tagIds||[]).map(String))].filter(id=>state.tags[id]).sort();
        if(!ref.key)return{ok:false,code:'favorite-missing'};
        if(ids.length>MAX_TAGS_PER_FAVORITE)return{ok:false,code:'tag-limit'};
        let item=state.favorites.find(entry=>entry.key===ref.key),created=false;
        if(!item){
          if(state.favorites.length>=maxFavorites)return{ok:false,code:'favorite-limit'};
          const timestamp=Number(now());item={...ref,...(String(targetUid).trim()?{targetUid:String(targetUid).trim()}:{}),tagIds:[],createdAt:timestamp,updatedAt:timestamp};state.favorites.push(item);created=true;
        }
        item.displayName=ref.displayName;if(String(targetUid).trim())item.targetUid=String(targetUid).trim();item.tagIds=ids;
        item.updatedAt=Number(now());sortFavorites(state.favorites);
        write(state);return{ok:true,created,state:read()};
      },
      replaceSyncedOrganization({favorites=[],tags={}}={}){
        const raw=storage.getItem(key);
        // Keep the exact bytes before normalization/projection can prune history.
        // Never merge this archive back: canonical tombstones remain authoritative.
        if(raw!==null&&storage.getItem(retainedKey)===null)storage.setItem(retainedKey,raw);
        // Only favorites and tags change here. Keep parsed snapshot sizes
        // within this call, and revalidate when serialization can be custom.
        const snapshotBytes=canReuseSnapshotBytes()?new Map():undefined;
        const state=readState(false,snapshotBytes),canonical=Array.isArray(favorites)?favorites:[];
        // Once the account-sync listener is authoritative, this device-local
        // projection must mirror it exactly. Older unresolved favorites remain
        // available through the migration/recovery evidence; merging them back
        // here would let a standalone PWA disagree with every other same-UID
        // client while still reporting a healthy sync state.
        state.tags=plainObject(tags);
        state.favorites=canonical;
        return{ok:true,state:write(state,snapshotBytes)};
      },
      filterFavorites({query='',tagIds=[]}={},history){
        const state=history?.owner?.uid===identity.uid&&history.owner.username===identity.username?history:read();
        const needle=labelIdentity(query),selected=[...new Set(tagIds.map(String))];
        return state.favorites.filter(item=>{
          const tagLabels=item.tagIds.map(id=>state.tags[id]?.label||'');
          const text=labelIdentity([item.displayName,...tagLabels].join(' '));
          return(!needle||text.includes(needle))&&(!selected.length||selected.every(id=>item.tagIds.includes(id)));
        });
      },
      clear(){storage.removeItem(key);}
    });
  }
  root.trainerHistoryStore=Object.freeze({VERSION,PREFIX,MAX_FAVORITES,MAX_TAGS,MAX_TAGS_PER_FAVORITE,MAX_TAG_LABEL_LENGTH,MAX_SNAPSHOT_BYTES,MAX_HISTORY_BYTES,createTrainerHistoryStore});
})(window);
