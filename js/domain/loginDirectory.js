(function(global){
  const root=global.PogoDomain=global.PogoDomain||{};
  const STATES=Object.freeze({IDLE:'idle',LOADING:'loading',LOADED:'loaded',ERROR:'error'});

  function plainObject(value){return value&&typeof value==='object'&&!Array.isArray(value)?value:{}}
  function cloneDirectory(value){return JSON.parse(JSON.stringify(plainObject(value)))}
  function fold(value){return String(value||'').trim().toLocaleLowerCase('en-US')}
  function discoverableRecord(value){return value===true||!!(value&&typeof value==='object'&&!Array.isArray(value))}
  function readyRecord(value){
    return value===true||!!(value&&typeof value==='object'&&!Array.isArray(value)&&(value.authReady===true||value.approved===true||value.ready===true));
  }
  function usernames(value){
    return Object.entries(plainObject(value))
      .filter(([,record])=>discoverableRecord(record))
      .map(([username])=>username)
      .filter(Boolean);
  }
  function rankSuggestions(directory,query,{limit=12,compare=(a,b)=>a.localeCompare(b)}={}){
    const q=fold(query);
    return usernames(directory).map(name=>{
      const normalized=fold(name);
      let score=-1;
      if(!q)score=5;
      else if(normalized===q)score=0;
      else if(normalized.startsWith(q))score=1;
      else if(normalized.includes(q))score=2;
      return{name,score,ready:readyRecord(directory[name])};
    }).filter(item=>item.score>=0)
      .sort((a,b)=>a.score-b.score||compare(a.name,b.name))
      .slice(0,limit);
  }
  function createLoginDirectoryState(){
    const alphaCompare=root.username?.alphaCompare;
    let generation=0;
    let sortedNames=null;
    let state={status:STATES.IDLE,directory:{},errorCode:null,generation};
    function suggestions(query,options={}){
      const {compare,limit=12}=options;
      if(!alphaCompare||compare!==alphaCompare||!Number.isInteger(limit)||limit<1||limit>12||typeof query!=='string'){
        return rankSuggestions(state.directory,query,options);
      }
      const q=fold(query);
      // Only an empty query needs the full ordering on a cold directory.
      if(!sortedNames&&q)return rankSuggestions(state.directory,query,options);
      if(!sortedNames)sortedNames=usernames(state.directory).sort(alphaCompare);
      if(!q)return sortedNames.slice(0,limit).map(name=>({name,score:5,ready:readyRecord(state.directory[name])}));

      // Stable sorting preserves each score's locale order, including ties.
      const groups=[[],[],[]];
      for(const name of sortedNames){
        const normalized=fold(name);
        const score=normalized===q?0:normalized.startsWith(q)?1:normalized.includes(q)?2:-1;
        if(score<0||groups[score].length>=limit)continue;
        groups[score].push({name,score,ready:readyRecord(state.directory[name])});
        if(groups[0].length===limit)break;
      }
      return groups.flat().slice(0,limit);
    }
    function snapshot(){return Object.freeze({...state,directory:cloneDirectory(state.directory)})}
    function begin(){
      generation++;
      state={status:STATES.LOADING,directory:{},errorCode:null,generation};
      sortedNames=null;
      return Object.freeze({generation});
    }
    function succeed(token,value){
      if(token?.generation!==generation)return{ok:false,status:'stale'};
      state={status:STATES.LOADED,directory:cloneDirectory(value),errorCode:null,generation};
      sortedNames=null;
      return{ok:true,status:STATES.LOADED,count:usernames(state.directory).length};
    }
    function fail(token,error){
      if(token?.generation!==generation)return{ok:false,status:'stale'};
      state={status:STATES.ERROR,directory:{},errorCode:String(error?.code||'login-directory/read-failed'),generation};
      sortedNames=null;
      return{ok:true,status:STATES.ERROR,errorCode:state.errorCode};
    }
    return Object.freeze({begin,succeed,fail,snapshot,status:()=>state.status,suggestions});
  }

  root.loginDirectory=Object.freeze({STATES,discoverableRecord,readyRecord,usernames,rankSuggestions,createLoginDirectoryState});
})(window);
