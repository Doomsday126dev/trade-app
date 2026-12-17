'use strict';
const assert=require('node:assert/strict');
const project='demo-apri-membership',database='127.0.0.1:9497',auth='127.0.0.1:9498';
function guard(){
  assert.equal(process.env.GCLOUD_PROJECT,project);
  assert.equal(process.env.FIREBASE_DATABASE_EMULATOR_HOST,database);
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,auth);
}
async function authCall(op,params){
  guard();
  const res=await fetch('http://'+auth+'/identitytoolkit.googleapis.com/v1/accounts:'+op+'?key=demo',{
    method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({...params,returnSecureToken:true})
  });
  const {localId:uid,idToken:token,error}=await res.json();
  assert.equal(res.status,200,error?.message||op);
  assert.ok(uid&&token);
  return{uid,token};
}
const pin=(username,password='314159',op='signUp')=>authCall(op,{email:username+'@example.test',password});
function oauth(key,link){
  const claims=JSON.stringify({sub:key,email:key+'@example.test',email_verified:true});
  return authCall('signInWithIdp',{requestUri:'http://localhost',postBody:new URLSearchParams({providerId:'google.com',id_token:claims}).toString(),
    ...(link?{idToken:link.token}:{})});
}
async function databaseCall(actor,path,method='GET',value,filter={}){
  guard();
  const url=new URL('http://'+database+'/'+path+'.json');url.searchParams.set('ns',project+'-default-rtdb');
  for(const [key,match] of Object.entries(filter))url.searchParams.set(key,JSON.stringify(match));
  if(actor?.token)url.searchParams.set('auth',actor.token);
  const res=await fetch(url,{method,redirect:'error',headers:{'Content-Type':'application/json',...(actor==='fixture'?{authorization:'Bearer owner'}:{})},
    body:value===undefined?undefined:JSON.stringify(value)});
  return{status:res.status,data:await res.json()};
}
const now={'.sv':'timestamp'};
async function ok(result){
  const {status,data}=await result;
  assert.equal(status,200,'demo operation should succeed, HTTP '+status);
  return data;
}
async function denied(result){
  const {status}=await result;
  assert.ok([401,403].includes(status),'expected a rule denial, got HTTP '+status);
}
module.exports={guard,project,database,auth,authCall,oauth,pin,db:databaseCall,now,ok,denied};
