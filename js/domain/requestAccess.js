(function(global){
  const root=global.PogoDomain=global.PogoDomain||{};
  const REQUEST_ID_PATTERN=/^req_[0-9]+_[a-z0-9]{1,5}$/;
  const CONTROL_CHARACTER_PATTERN=/[\u0000-\u001f\u007f]/;
  const USERNAME_MIN_LENGTH=2;
  const USERNAME_MAX_LENGTH=32;
  const NOTE_MAX_LENGTH=280;

  function textLength(value){return value.length;}

  function normalizedText(value,{optional=false}={}){
    if(value===undefined&&optional)return{ok:true,value:''};
    if(typeof value!=='string')return{ok:false,code:'invalid-type'};
    const normalized=value.trim();
    if(CONTROL_CHARACTER_PATTERN.test(normalized))return{ok:false,code:'invalid-characters'};
    return{ok:true,value:normalized};
  }

  function requestKey(timestamp,randomValue=Math.random()){
    const time=Number(timestamp);
    if(!Number.isSafeInteger(time)||time<0)return'';
    const numericRandom=Number(randomValue);
    if(!Number.isFinite(numericRandom)||numericRandom<0||numericRandom>=1)return'';
    const suffix=numericRandom.toString(36).slice(2,7)||'0';
    return`req_${time}_${suffix}`;
  }

  function build({rawUsername,rawNote,now,randomValue=Math.random(),canonicalize=value=>value}={}){
    const usernameResult=normalizedText(rawUsername);
    if(!usernameResult.ok)return usernameResult;
    if(!usernameResult.value)return{ok:false,code:'username-required'};
    const canonical=canonicalize(usernameResult.value);
    if(typeof canonical!=='string'||!canonical.trim())return{ok:false,code:'invalid-username'};
    const username=canonical.trim();
    if(CONTROL_CHARACTER_PATTERN.test(username))return{ok:false,code:'invalid-characters'};
    const usernameLength=textLength(username);
    if(usernameLength<USERNAME_MIN_LENGTH)return{ok:false,code:'username-too-short'};
    if(usernameLength>USERNAME_MAX_LENGTH)return{ok:false,code:'username-too-long'};

    const noteResult=normalizedText(rawNote,{optional:true});
    if(!noteResult.ok)return noteResult;
    if(textLength(noteResult.value)>NOTE_MAX_LENGTH)return{ok:false,code:'note-too-long'};
    const capturedNow=typeof now==='function'?now():now===undefined?Date.now():now;
    const requestedAt=Number(capturedNow);
    const id=requestKey(requestedAt,randomValue);
    if(!id)return{ok:false,code:'invalid-request-metadata'};
    return{
      ok:true,
      id,
      payload:Object.freeze({
        username,
        note:noteResult.value,
        requestedAt,
        status:'pending'
      })
    };
  }


  // A reference helps the owner identify the right request. It is never
  // exchanged for access. Only the requesting Google UID can use the grant.
  const AUTHORITY='google-reviewed-rtdb-v1';
  const reserved=new Set(['constructor','prototype','tostring','valueof','hasownproperty','tolocalestring','isprototypeof','propertyisenumerable']);
  function acceptsName(name){
    return typeof name==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{1,31}$/.test(name)&&!reserved.has(name.toLowerCase());
  }
  function validUid(uid){
    return typeof uid==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(uid)&&!reserved.has(uid.toLowerCase());
  }
  function reference(){
    const bytes=global.crypto.getRandomValues(new Uint8Array(6));
    return Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
  }
  function reviewed(value){
    if(!value||typeof value!=='object'||Array.isArray(value)||!acceptsName(value.username)||
       !['pending','denied','approved'].includes(value.status)||typeof value.reference!=='string'||
       !/^[a-f0-9]{12}$/.test(value.reference)||!Number.isSafeInteger(value.requestedAt)||value.requestedAt<1||
       typeof value.note!=='string'||value.note.length>NOTE_MAX_LENGTH||CONTROL_CHARACTER_PATTERN.test(value.note))return null;
    const {username,note,status,reference,requestedAt}=value;
    return Object.freeze({username,note,status,reference,requestedAt});
  }
  function decision(uid,value,status,timestamp){
    const row=reviewed(value);
    if(!validUid(uid)||!row||row.status!=='pending'||!['approved','denied'].includes(status))throw Error('Invalid request decision');
    const result={['googleAdmission/requests/'+uid]:{...row,status}};
    if(status==='approved'){
      const name=row.username;
      result['users/'+name]={authUid:uid,loginMethod:'google',joined:timestamp,isAdmin:false,isOwner:false};
      result['authIndex/'+uid]={username:name,isAdmin:false,isOwner:false};
      result['googleAdmission/names/'+name.toLowerCase()]=uid;
    }
    return result;
  }
  root.googleAdmission=Object.freeze({AUTHORITY,acceptsName,validUid,reference,reviewed,decision});

  root.requestAccess=Object.freeze({
    REQUEST_ID_PATTERN,
    CONTROL_CHARACTER_PATTERN,
    USERNAME_MIN_LENGTH,
    USERNAME_MAX_LENGTH,
    NOTE_MAX_LENGTH,
    textLength,
    normalizedText,
    requestKey,
    build
  });
})(window);
