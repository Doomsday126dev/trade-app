(function(global){
  'use strict';
  const root=global.PogoDomain=global.PogoDomain||{};
  const fold=value=>String(value||'').normalize('NFKC').toLocaleLowerCase('en-US');
  const checkErrors=new Set(['favorite/network-failed','favorite/rate-limited','favorite/busy','favorite/unavailable','favorite/quota-unavailable','favorite/auth-required','favorite/app-check-required','favorite/caller-unavailable','favorite/not-enabled','favorite/response-invalid','favorite/request-invalid','favorite/session-changed']);
  function failureKind(intent){
    if(intent?.state!=='unsuccessful')return '';
    if(intent.code==='favorite/identity-unavailable')return 'notVerified';
    return checkErrors.has(intent.code)?'checkFailed':'saveFailed';
  }
  function createFavoritePickerModel({names,self,existing=[],preserved=[],intents=[],remaining=100,pageSize=20}={}){
    const selected=new Set();let query='',page=0;
    const selfKey=fold(self),foldedNames=new Map();
    for(const name of names||[]){
      if(typeof name!=='string'||!name||foldedNames.has(name))continue;
      const key=fold(name);
      if(key!==selfKey)foldedNames.set(name,key);
    }
    const candidates=[...foldedNames.keys()].sort(new Intl.Collator('en',{numeric:true}).compare);
    // Saved handles match exactly, while preserved evidence matches by folded name.
    let savedNames=new Set(existing),preservedKeys=new Set(preserved.map(fold));
    const indexIntents=rows=>new Map(rows.map(row=>[row.handle,row]));
    let latestIntents=indexIntents(intents);
    const latestIntent=name=>latestIntents.get(name);
    function status(name){
      const intent=latestIntent(name);
      if(intent&&['pending','selected','resolving','ready','unsuccessful'].includes(intent.state))return intent.state==='unsuccessful'?'unsuccessful':'pending';
      if(savedNames.has(name)||intent&&['confirmed','already-present'].includes(intent.state))return 'already-present';
      if(preservedKeys.has(foldedNames.get(name)))return 'preserved';
      return 'candidate';
    }
    const selectable=name=>['candidate','preserved','unsuccessful'].includes(status(name));
    const bulkSelectable=name=>['candidate','unsuccessful'].includes(status(name))&&failureKind(latestIntent(name))!=='notVerified';
    function snapshot(){
      const queryKey=fold(query);
      const results=candidates.filter(name=>foldedNames.get(name).includes(queryKey)),eligible=results.filter(bulkSelectable);
      page=Math.max(0,Math.min(page,Math.max(0,Math.ceil(results.length/pageSize)-1)));
      const newCount=[...selected].filter(selectable).length;
      return {query,page,pageCount:Math.ceil(results.length/pageSize),resultCount:results.length,selectAllCount:eligible.length,selected:[...selected],newCount,remaining,overCapacity:newCount>remaining,
        rows:results.slice(page*pageSize,(page+1)*pageSize).map(name=>({name,status:status(name),failure:failureKind(latestIntent(name)),selected:selected.has(name),selectable:selectable(name)}))};
    }
    return Object.freeze({
      snapshot,
      search(value){query=String(value);page=0;return snapshot();},
      go(value){page=value;return snapshot();},
      toggle(name){if(foldedNames.has(name)&&selectable(name))selected.has(name)?selected.delete(name):selected.add(name);return snapshot();},
      selectAll(){
        const queryKey=fold(query);
        for(const name of candidates)if(foldedNames.get(name).includes(queryKey)&&bulkSelectable(name))selected.add(name);
        return snapshot();
      },
      clear(){selected.clear();return snapshot();},
      unselectUnverified(rows){for(const row of rows)if(failureKind(row)==='notVerified')selected.delete(row.handle);return snapshot();},
      update(value){
        if(value.existing!==undefined)savedNames=new Set(value.existing);
        if(value.preserved!==undefined)preservedKeys=new Set(value.preserved.map(fold));
        if(value.remaining!==undefined)remaining=value.remaining;
        if(value.intents!==undefined)latestIntents=indexIntents(value.intents);
        for(const name of selected)if(status(name)==='already-present')selected.delete(name);
        return snapshot();
      }
    });
  }
  root.favoritePickerModel=Object.freeze({fold,failureKind,createFavoritePickerModel});
})(window);
