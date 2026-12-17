// Fake only Firebase SDK/transport, never the application login or session code.
// Every credential and record here is synthetic; no production endpoint is used.
async function installLoginTransport(page,identity={uid:'audit-owner-uid',username:'AuditOwner'},{directory=[],lists={},publicShares,googlePopupErrors=[],directoryFailures=0,holdDirectory=false}={}){
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    // Preserve previously registered loopback emulator routes. Continuing
    // here would send their synthetic paths straight to the static server.
    if(['127.0.0.1','localhost'].includes(url.hostname))return route.fallback();
    return route.abort();
  });
  await page.route('**/sw.js*',route=>route.abort());
  await page.addInitScript(()=>{
    localStorage.setItem('pogoTourSeen',JSON.stringify(Date.now()));
    localStorage.setItem('pogoWhatsNewSeen',JSON.stringify(Date.now()));
  });
  const fulfill=(route,body)=>route.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body});
  await page.route('https://www.gstatic.com/firebasejs/12.14.0/firebase-app.js',route=>fulfill(route,'export function initializeApp(){return {name:"boot-qualification"}}'));
  await page.route('https://www.gstatic.com/firebasejs/12.14.0/firebase-auth.js',route=>fulfill(route,`
    const user={uid:${JSON.stringify(identity.uid)},providerData:[{providerId:'password'}]};
    const auth={currentUser:localStorage.getItem('__bootMockAuthenticated')?user:null},listeners=new Set();
    function emit(value){auth.currentUser=value;for(const listener of listeners)listener(value)}
    ${googlePopupErrors.length?`
    const popupErrors=${JSON.stringify(googlePopupErrors)};
    export class GoogleAuthProvider{}
    export function linkWithPopup(){throw Error('Account changes are outside this fixture')}
    export const reauthenticateWithPopup=linkWithPopup,unlink=linkWithPopup;
    export async function signInWithPopup(){
      globalThis.__bootPopupCount=(globalThis.__bootPopupCount||0)+1;
      throw Object.assign(Error('Synthetic popup response'),{code:popupErrors.shift()});
    }
    `:''}
    export function getAuth(){return auth}
    export function onAuthStateChanged(_auth,listener){listeners.add(listener);queueMicrotask(()=>listener(auth.currentUser));return()=>listeners.delete(listener)}
    export async function signInWithEmailAndPassword(_auth,email,pin){
      if(pin!=='123456')throw Object.assign(new Error('wrong synthetic PIN'),{code:'auth/wrong-password'});
      globalThis.__bootSignIns=(globalThis.__bootSignIns||0)+1;
      localStorage.setItem('__bootMockAuthenticated','true');user.email=email;emit(user);return{user};
    }
    export async function createUserWithEmailAndPassword(){throw new Error('Account creation is outside this fixture')}
    export async function signOut(){localStorage.removeItem('__bootMockAuthenticated');emit(null)}
    export async function updatePassword(){}export async function deleteUser(){}
  `));
  await page.route('https://www.gstatic.com/firebasejs/12.14.0/firebase-app-check.js',route=>fulfill(route,'export class ReCaptchaEnterpriseProvider{}export function initializeAppCheck(){return {}}'));
  const remote={
    loginDirectory:{[identity.username]:{authReady:true,authVersion:1}},
    authIndex:{[identity.uid]:{username:identity.username}},
    users:{[identity.username]:{authUid:identity.uid,authVersion:1,pinHashed:true}},
    wishlist:{[identity.username]:{Pikachu:'H'}},dynamax:{[identity.username]:{}},gmax:{[identity.username]:{}},costumes:{[identity.username]:{}}
  };
  if(publicShares)remote.publicShares=publicShares;
  for(const name of directory)remote.loginDirectory[name]={authReady:true,authVersion:1};
  for(const type of ['wishlist','dynamax','gmax','costumes','have']){
    if(lists[type])remote[type]={[identity.username]:lists[type]};
  }
  await page.route('https://www.gstatic.com/firebasejs/12.14.0/firebase-database.js',route=>fulfill(route,`
    const remote=JSON.parse(localStorage.getItem('__bootMockRemote')||${JSON.stringify(JSON.stringify(remote))}),listeners=new Set();
    const clone=value=>value==null?null:structuredClone(value);
    const read=path=>path?path.split('/').reduce((node,key)=>node?.[key],remote)??null:remote;
    const snapshot=path=>{const value=clone(read(path));return {exists:()=>value!=null,val:()=>clone(value)}};
    const put=(path,value)=>{const parts=path.split('/'),last=parts.pop();let node=remote;for(const part of parts)node=node[part]??={};node[last]=clone(value)};
    // The SDK sends onValue only when the subscribed data changes. A
    // public share write cannot redeliver an unrelated sync snapshot.
    function emit(item){
      const value=JSON.stringify(read(item.path));
      if(value===item.previous)return;
      item.previous=value;
      const next=snapshot(item.path);
      queueMicrotask(()=>{if(listeners.has(item))item.listener(next)});
    }
    function notify(){
      localStorage.setItem('__bootMockRemote',JSON.stringify(remote));
      listeners.forEach(emit);
    }
    globalThis.__bootReads=[];globalThis.__bootWrites=[];
    export function getDatabase(){return {}}export function ref(_db,path=''){return {path}}
    export async function get({path}){__bootReads.push(path);return snapshot(path)}
    globalThis.__directoryRequests=0;
    export function onValue({path},listener,reject){
      if(path==='loginDirectory'&&++globalThis.__directoryRequests<=${Number(directoryFailures)}){
        let active=true;
        queueMicrotask(()=>{if(active)reject(Object.assign(Error('Interrupted directory read'),{code:'unavailable'}))});
        return()=>{active=false};
      }
      const item={path,listener};listeners.add(item);
      if(path==='loginDirectory'&&${!!holdDirectory})globalThis.__deliverNames=()=>emit(item);
      else emit(item);
      return()=>listeners.delete(item);
    }
    export async function set({path},value){__bootWrites.push(path);put(path,value);notify()}
    export async function update({path},value){__bootWrites.push(path);for(const [key,item] of Object.entries(value))put([path,key].filter(Boolean).join('/'),item);notify()}
    export async function runTransaction({path},updater){const next=updater(clone(read(path)));if(next===undefined)return {committed:false,snapshot:snapshot(path)};__bootWrites.push(path);put(path,next);notify();return {committed:true,snapshot:snapshot(path)}}
    export function serverTimestamp(){return Date.now()}
  `));
  // Exercise the real readiness boundary instead of relying on local SDK speed.
  await page.route('https://www.gstatic.com/firebasejs/12.14.0/firebase-database.js',async route=>{
    await new Promise(resolve=>setTimeout(resolve,150));
    await route.fallback();
  });
}

// Submit the real form on the loopback origin. The mocked transport persists
// across reloads and is the only place these fixture credentials have meaning.
async function signInLocally(page,options){
  const {expect}=require('@playwright/test');
  await installLoginTransport(page,undefined,options);
  await page.goto('./?apri-review');
  await page.locator('#login-user').focus();
  await page.waitForFunction(()=>typeof managedLoginDirectory!=='undefined'&&firebaseDataProtectionReady&&managedLoginDirectory.snapshot().status==='loaded');
  await page.locator('#login-user').fill('AuditOwner');
  await page.locator('#login-pin').fill('123456');
  await page.locator('#login-btn').click();
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#login-pin')).toHaveValue('');
  expect(await page.evaluate(()=>[cur,window.__bootSignIns])).toEqual(['AuditOwner',1]);
}
module.exports={installLoginTransport,signInLocally};
