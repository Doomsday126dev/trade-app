'use strict';

const {setTimeout:pause}=require('node:timers/promises');
const retryable=new Set([408,429,500,502,503,504]);

// Read public data only. Callers constrain each source path. Redirects must be
// explicitly resolved by the caller (only the current GO season changes URL).
async function content(response,limit){
 const oversized=()=>Object.assign(Error('Source response exceeds bound'),{permanent:true});
 if(Number(response.headers?.get('content-length'))>limit){
  await response.body?.cancel();
  throw oversized();
 }
 if(response.body){
  const chunks=[];
  let size=0;
  for await(const chunk of response.body){
   size+=chunk.byteLength;
   if(size>limit)throw oversized();
   chunks.push(chunk);
  }
  return Buffer.concat(chunks,size);
 }
 const bytes=Buffer.from(response.arrayBuffer?await response.arrayBuffer():await response.text());
 if(bytes.length>limit)throw oversized();
 return bytes;
}

function backoff(value){
 if(!value)return 300;
 const seconds=Number(value);
 return Math.max(300,Number.isFinite(seconds)?seconds*1000:Date.parse(value)-Date.now());
}

async function readSource(url,{
 fetchImpl=fetch,timeoutMs=15000,deadline=Infinity,limit=8000000,
 acceptRedirect=false,expectHtml=false,wait=pause
}={}){
 const target=new URL(url);
 if(target.protocol!=='https:'||target.username||target.password||target.port)throw Error('Invalid public source URL');
 for(let attempt=1;attempt<=2;attempt++){
  const remaining=deadline-Date.now();
  if(remaining<=0)throw Error('Overall source-check deadline exceeded');
  let delay=300;
  try{
   const response=await fetchImpl(url,{
    method:'GET',redirect:acceptRedirect?'manual':'error',credentials:'omit',cache:'no-store',
    signal:AbortSignal.timeout(Math.min(timeoutMs,remaining)),
    headers:{'user-agent':'Apri read-only catalog review'}
   });
   if(!response.ok){
    await response.body?.cancel();
    if(acceptRedirect&&[301,302,307,308].includes(response.status)){
     return {redirect:response.headers.get('location')||'',attempts:attempt};
    }
    delay=backoff(response.headers?.get('retry-after'));
    throw Object.assign(Error('HTTP '+response.status),{permanent:!retryable.has(response.status)});
   }
   if(expectHtml&&!/^text\/html(?:;|$)/i.test(response.headers?.get('content-type')||'')){
    await response.body?.cancel();
    throw Object.assign(Error('Unexpected content type'),{permanent:true});
   }
   return {bytes:await content(response,limit),status:response.status,attempts:attempt};
  }catch(error){
   // Never retry denial or a schema problem. Do not shorten long Retry-After
   // windows to fit this run. A failed second read must remain a failed source.
   if(error.permanent||attempt===2||!Number.isFinite(delay)||delay>2000||Date.now()+delay>=deadline){
    error.attempts=attempt;
    throw error;
   }
   await wait(delay);
  }
 }
}

module.exports={readSource};
