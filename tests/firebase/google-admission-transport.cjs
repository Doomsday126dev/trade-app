'use strict';
// Native Firebase web SDK & Auth emulator popup. Every HTTP and websocket
// route is closed by default. Only the verified SDK modules, current artifact
// files, and the two loopback emulators can respond.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto'),{walk}=require('../../scripts/pages/build-artifact.cjs');
const {guard,project,auth,database}=require('./google-admission-fixture.cjs');
const sdk='https://www.gstatic.com/firebasejs/12.14.0/';
const base='https://apri-offline-review.github.io/trade-app/';
const firebaseDomain=project+'-default-rtdb.firebaseio.com',popupOrigin='https://'+project+'-auth.firebaseio.com';
const hashes={app:'3d947b539df97591cd478b451803bfe09c12678f317d848fcd1090896c52ab2a',
  auth:'50262de3ec9ff3d058bf895161495dc758eecf061d96819ac7175334af028046',
  database:'8b4bb545f3c3b6d5745cc9c3cbb66d0ebeb47e5a16f46cf814c81f8c88bf1c10'};
const publicHashes={app:'08b83f02859328aabb9acea9370d600ffe739d9e2c251b6668b6f6ff56a2e1d1',
  database:'8609d30b5b601ec20a2960d0db73819717b7aac002b9308aee3197e7ecb9fa81'};
const pictures={
  "1": "c7cb8e9545e13ab399506fb5fb1f68112be9fff2b68d0ac3ff3b1f531b9c5c38",
  "12": "3a64582f885c2268efd1723cbbbf4e5aa8befc02695acb58d43eaf6dc5e7991d",
  "133": "78febefb2aba3614b96528455e9c90242cc025d0eb392ee3a43256671962655f"
};
function sdkFiles(sdk,manifest,directory){
  const files=new Map();
  for(const [key,sha] of Object.entries(manifest)){
    const name='firebase-'+key+'.js';
    const content=fs.readFileSync(path.join(process.env.APRI_ADMISSION_SDK,directory,name));
    assert.equal(createHash('sha256').update(content).digest('hex'),sha,name+' must be pinned');
    files.set(sdk+'exact-'+name,content);
    const source=JSON.stringify(sdk+'exact-'+name);
    const setup={
      app:`export function initializeApp(_options,name){
        return impl.initializeApp({projectId:'${project}',apiKey:'demo',appId:'1:999:web:local',authDomain:'${project}.firebaseapp.com',databaseURL:'https://${firebaseDomain}'},name);
      }`,
      auth:`export function getAuth(app){
        const auth=impl.getAuth(app);
        if(!auth.emulatorConfig)impl.connectAuthEmulator(auth,'${popupOrigin}',{disableWarnings:true});
        return auth;
      }`,
      database:`export function getDatabase(app){
        impl.forceWebSockets();
        return impl.getDatabase(app);
      }`
    };
    files.set(sdk+name,`export * from ${source};import * as impl from ${source};${setup[key]}`);
  }
  // App Check at Google is intentionally outside the demo boundary.
  files.set(sdk+'firebase-app-check.js',`export class ReCaptchaEnterpriseProvider{}
    export const initializeAppCheck=()=>({}),getToken=async()=>({token:'local-fixture'}),getLimitedUseToken=getToken;`);
  return files;
}
function artifact(dir){
  const root=path.resolve(dir);
  assert.ok(fs.existsSync(path.join(root,'index.html')));
  const files=new Set(walk(root));
  assert.ok(!files.has('package.json')&&!files.has('tests')&&files.has('sw.js'));
  return {root,files};
}
async function transport(browser,release,options){
  guard();
  const modules=sdkFiles(sdk,hashes,'.');
  // The existing-account build uses the same read-only authority as .194.
  // Use a synthetic callable result, including an outage, without contacting
  // live Functions. No create or migration call can succeed here.
  if(process.env.APRI_LINKING_WINDOW==='1'){
    modules.set(sdk+'firebase-functions.js',`export function getFunctions(app,region){
      if(region!=='us-central1')throw Error('Wrong region');
      return {};
    }
    export function httpsCallable(client,name){
      if(name!=='readE1AccountFoundation')throw Error('Unexpected callable');
      return async data=>{
        if(data.schemaVersion!==1||Object.keys(data).length!==1)throw Error('Unexpected request');
        globalThis.__foundationReads=(globalThis.__foundationReads||0)+1;
        if(globalThis.__foundationOffline)throw Error('Offline');
        return {data:{code:'FOUNDATION_NOT_INITIALIZED'}};
      };
    }`);
  }
  for(const [url,data] of sdkFiles('https://www.gstatic.com/firebasejs/10.12.2/',publicHashes,'public-share'))modules.set(url,data);
  const context=await browser.newContext({serviceWorkers:'block',...options});
  const interrupt={dropped:0,applications:0,pauseReceipt:false};
  // Hold an actual emulator request until a user interaction releases it.
  // Never manufacture responses or expose payloads to logs or screenshots.
  const held=[];
  interrupt.pauseList=false;
  interrupt.delayed=()=>held.length;
  interrupt.release=()=>{
    interrupt.pauseList=false;interrupt.pauseReceipt=false;
    for(const send of held.splice(0))send();
  };
  const unexpected=[],requests={},errors=[];
  const record=kind=>requests[kind]=(requests[kind]||0)+1;
  const headers={'access-control-allow-origin':'*','cache-control':'no-store'};
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.href.startsWith(base)){
      const relative=decodeURIComponent(url.pathname.slice('/trade-app/'.length))||'index.html';
      if(!release.files.has(relative))return route.fulfill({status:404,body:''});
      record('build');
      // Only the separate admission suite opts into the future approval
      // fixture. Release tests always use the exact, unmodified artifact.
      if(relative==='index.html'&&process.env.APRI_ADMISSION_FIXTURE==='1'){
        assert.notEqual(process.env.APRI_LINKING_WINDOW,'1');
        const html=fs.readFileSync(path.join(release.root,relative),'utf8');
        const selected="window.__APRI_SIGN_IN_AUTHORITY__='existing-accounts-v1';";
        assert.ok(html.includes(selected));
        return route.fulfill({headers,contentType:'text/html',body:html.replace(selected,"window.__APRI_SIGN_IN_AUTHORITY__='google-reviewed-rtdb-v1';")});
      }
      return route.fulfill({path:path.join(release.root,relative),headers});
    }
    if(modules.has(url.href)){
      record('sdk');
      return route.fulfill({headers,body:modules.get(url.href),contentType:'application/javascript'});
    }
    if(url.origin===popupOrigin){
      record('auth');
      const local='http://'+auth+url.pathname+url.search;
      const forwarded=await route.fetch({url:local,maxRedirects:0});
      if(interrupt.response&&url.pathname.endsWith('accounts:signInWithIdp')&&forwarded.status()===200){
        interrupt.response=false;interrupt.dropped++;
        return route.abort('failed');
      }
      return route.fulfill({response:forwarded});
    }
    if(url.hostname.endsWith('.googleapis.com')&&!url.hostname.startsWith('fonts.')||
        url.hostname.endsWith('cloudfunctions.net')||url.hostname.endsWith('firebaseio.com')){
      unexpected.push(url.hostname);
    }
    if(url.hostname==='apis.google.com'&&url.pathname==='/js/api.js'){
      const src=fs.readFileSync(path.join(process.env.APRI_ADMISSION_SDK,'api.js'));
      assert.equal(createHash('sha256').update(src).digest('hex'),'dc27473a61643569fff9a551d7c9ccc76733a9e40651f8daaa0cee20e169a119');
      const cb=url.searchParams.get('onload')||'gapi_onload';
      assert.match(cb,/^[a-zA-Z_$][a-zA-Z0-9_$]{0,96}$/);
      // The public API endpoint substitutes this script callback by query.
      return route.fulfill({headers,body:src.toString().replace('window["gapi_onload"]','window['+JSON.stringify(cb)+']'),contentType:'application/javascript'});
    }
    if(url.href.split('?')[0]==='https://apis.google.com/_/scs/abc-static/_/js/k=gapi.lb.en.smUXTMp7CeY.O/m=gapi_iframes/rt=j/sv=1/d=1/ed=1/rs=AHpOoo_-UMASGI-dbLvJPxfO6N46l3l46A/cb=gapi.loaded_0'){
      const src=fs.readFileSync(path.join(process.env.APRI_ADMISSION_SDK,'iframe.js'));
      assert.equal(createHash('sha256').update(src).digest('hex'),'450cc5c67c136da997869a18fc8a66c938753f390c1ee8eb86644daf02c5598c');
      return route.fulfill({headers,body:src,contentType:'application/javascript'});
    }
    if(url.hostname==='unpkg.com'&&/^\/material-components-web@10\/dist\/material-components-web\.min\.(js|css)$/.test(url.pathname)){
      const js=url.pathname.endsWith('.js'),file=js?'material.min.js':'material.min.css';
      const src=fs.readFileSync(path.join(process.env.APRI_ADMISSION_SDK,file));
      assert.equal(createHash('sha256').update(src).digest('hex'),js?'f381ebbeac4655ca51f6cbf2fdc383c3c3dc1c1eb4dd8b7ffdc60ef7aac0e175':'1039c7ae5dbcb011e8416745947574102def335a0f5fc5ef556abd0788274a69');
      return route.fulfill({headers,body:src,contentType:js?'application/javascript':'text/css'});
    }
    if(url.hostname==='raw.githubusercontent.com'){
      const hit=/^\/PokeAPI\/sprites\/(?:master|[0-9a-f]{40})\/sprites\/pokemon\/other\/home\/(1|12|133)\.png$/.exec(url.pathname);
      if(hit&&process.env.APRI_ADMISSION_ART){
        const dir=process.env.APRI_ADMISSION_ART,name=hit[1]+'.png';
        const body=fs.readFileSync(path.join(dir,name));
        assert.equal(createHash('sha256').update(body).digest('hex'),pictures[hit[1]],name);
        record('sprites');return route.fulfill({body,headers,contentType:'image/png'});
      }
    }
    record('blocked');
    return route.abort();
  });
  await context.routeWebSocket('**',socket=>{
    const url=new URL(socket.url());
    // The emulator identifies itself by its literal loopback host in the
    // first handshake. Allow only that same exact guarded host and port on
    // reconnect. Both cases still forward solely to the demo database below.
    const reconnect=requests.db>0&&url.host===database;
    if((url.host!==firebaseDomain&&!reconnect)||url.pathname!=='/.ws'||url.protocol!=='wss:'||
      url.username||url.password){
      unexpected.push('ws-'+url.hostname);return socket.close();
    }
    record('db');
    const target=new URL('ws://'+database+'/.ws');
    target.searchParams.set('v','5');
    target.searchParams.set('ns',project+'-default-rtdb');
    const local=new WebSocket(target),queue=[];
    local.onopen=()=>{for(const data of queue)local.send(data);queue.length=0;};
    // Hold the reply to this context's own admission writes only.
    // Server data, permissions and acknowledgments remain emulator-owned.
    const receipts=new Set();
    local.onmessage=event=>{
      const data=event.data;
      if(receipts.size&&typeof data==='string'&&data.startsWith('{')){
        const reply=JSON.parse(data).d;
        if(receipts.delete(reply?.r)&&interrupt.pauseReceipt){
          held.push(()=>socket.send(data));return;
        }
      }
      socket.send(data);
    };
    local.onclose=()=>socket.close().catch(()=>{});
    local.onerror=()=>errors.push('loopback socket');
    let loginWritten=false;
    socket.onMessage(data=>{
      const send=()=>{if(local.readyState===0)queue.push(data);else if(local.readyState===1)local.send(data);};
      if((interrupt.pauseList||interrupt.pauseReceipt||interrupt.applications>0)&&typeof data==='string'&&data.startsWith('{')){
        const {a,b,r}=JSON.parse(data).d||{};
        if(a==='p'&&b?.p?.startsWith('/googleAdmission/requests/')){
          interrupt.applications++;
          if(interrupt.pauseReceipt)receipts.add(r);
        }
        if(!interrupt.pauseList)return send();
        if(a==='m'&&b?.p?.startsWith('/users/'))loginWritten=true;
        if(loginWritten&&(a==='g'||a==='q')&&b?.p?.startsWith('/accountSync/')){held.push(send);return;}
      }
      send();
    });
    socket.onClose(()=>{if(local.readyState<=1)local.close();});
  });
  // Playwright injects mock socket messages via synchronous evaluation.
  // Chromium can dispatch them while window.open suspends the page, in
  // which case no listener runs. Deliver on the next browser task like
  // a network socket. Neither the frames nor the Firebase SDK are changed.
  if(browser.browserType().name()==='chromium')await context.addInitScript(host=>{
    if(window.top!==window)return;
    const dispatch=WebSocket.prototype.dispatchEvent;
    WebSocket.prototype.dispatchEvent=function(event){
      if(event.type!=='message'||new URL(this.url).hostname!==host)return dispatch.call(this,event);
      setTimeout(()=>dispatch.call(this,event),0);
      return true;
    };
  },firebaseDomain);
  context.on('page',p=>{
    p.setDefaultTimeout(12000);
    p.on('pageerror',e=>errors.push(e.name));
  });
  return {context,unexpected,requests,errors,interrupt};
}
module.exports={base,popupOrigin,artifact,transport};
