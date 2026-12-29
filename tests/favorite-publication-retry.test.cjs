const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const app=fs.readFileSync('js/app/application.js','utf8');
const favorite={key:'retryfixture',displayName:'RetryFixture',targetUid:''};
const share=()=>({version:1,username:favorite.displayName,profile:{},lists:{wishlist:{Pikachu:'H'},dynamax:{},gmax:{},costumes:{}},publishedListTypes:['wishlist','dynamax','gmax','costumes'],updatedAt:100});
const flush=()=>new Promise(setImmediate);
function harness(read){
 const window={},c=vm.createContext({window,console,setTimeout,clearTimeout,queueMicrotask,AbortController});
 for(const f of ['js/services/favoriteResolverClient.js','js/domain/productLimits.js','js/domain/publicSharePublication.js','js/data/favoriteShareSessionCache.js'])vm.runInContext(fs.readFileSync(f,'utf8'),c,{filename:f});
 const timers=new Map();let timerId=0;
 const cache=window.PogoData.favoriteShareSessionCache.createFavoriteShareSessionCache({repository:{read},validateProjection:window.PogoDomain.publicSharePublication.publicShareProjectionStatus,projectSnapshot:()=>[],setTimer:fn=>{timers.set(++timerId,fn);return timerId;},clearTimer:id=>timers.delete(id)});cache.activate({uid:'owner',username:'Owner'});
 const field={outerHTML:'field'},card={dataset:{trainer:favorite.displayName},isConnected:true,querySelector:()=>field};
 Object.assign(c,{auth:{currentUser:{uid:'owner'}},cur:'Owner',trainerDiscoveryMode:'favorites',activeTabName:()=> 'find',favoriteShareSessionCache:cache,ensureFavoriteShareSessionCache:()=>cache,ensureTrainerHistoryStore:()=>({read:()=>({favorites:[favorite]})}),favoritePublicationObserver:null,favoritePublicationRetries:new WeakMap(),document:{querySelectorAll:()=>[card],activeElement:null},favoritePublicationHtml:()=> 'field',scheduleFavoritePublicationOrder:()=>{}});
 c.IntersectionObserver=function(callback){this.disconnect=()=>{};this.unobserve=()=>{};this.observe=target=>queueMicrotask(()=>callback([{isIntersecting:true,target}]));};
 vm.runInContext(app.slice(app.indexOf('function observeFavoritePublications('),app.indexOf('async function renderTrainerQuickLists(')),c);
 return{c,cache,enter:async()=>{c.observeFavoritePublications();await flush();},expire:async()=>{const values=[...timers.values()];timers.clear();values.forEach(fn=>fn());await flush();},used:()=>c.favoritePublicationRetries.get(cache)?.has(favorite.displayName)===true};
}
test('favorite/unavailable is already a transient retryable cache error',()=>{const h=harness(async()=>({ok:true,value:share()}));assert.equal(h.c.window.PogoData.favoriteShareSessionCache.retryableReadError({code:'favorite/unavailable'}),true);});
test('joining a pending physical request must not consume the one new-read retry',async()=>{
 let reads=0,finish;const h=harness(async()=>{reads++;if(reads===1)return new Promise(resolve=>finish=resolve);return{ok:true,value:share()};});
 await h.enter();assert.equal(reads,1);await h.expire();assert.equal(h.cache.peek(favorite).error.code,'favorite-cache/deadline-exceeded');
 await h.enter();assert.equal(reads,1);assert.equal(h.used(),false,'joining the first unresolved request is not a fresh request');
 finish({ok:false,error:{code:'favorite/unavailable'}});await flush();assert.equal(h.cache.peek(favorite).retryable,true);assert.equal(h.cache.snapshot().physicalReferences,0);
 await h.enter();assert.equal(reads,2);assert.equal(h.cache.peek(favorite).status,'published');assert.equal(h.cache.peek(favorite).updatedAt,100);
 await h.enter();assert.equal(reads,2);assert.equal(h.used(),true);
});
test('a completed service failure gets only one fresh retry, even after repeated re-entry',async()=>{let reads=0;const h=harness(async()=>{reads++;return{ok:false,error:{code:'favorite/unavailable'}};});await h.enter();await h.enter();for(let i=0;i<5;i++)await h.enter();assert.equal(reads,2);assert.equal(h.cache.peek(favorite).status,'transport_error');assert.equal(h.cache.peek(favorite).updatedAt,null);assert.equal(h.used(),true);});

for(const recover of [true,false])test(`normal Favorites re-entry after HTML503 ${recover?'recovers on HTTP200':'exhausts one fresh retry without looping'}`,async()=>{
 let requests=0,client;
 const h=harness(async()=>{try{await client.resolve([favorite.displayName]);return{ok:true,value:share()};}catch(error){return{ok:false,error};}});
 const user={uid:'owner',getIdToken:async()=> 'synthetic-token'};
 client=h.c.window.PogoServices.favoriteResolverClient.createFavoriteResolverClient({auth:{currentUser:user},enabled:true,sessionCurrent:()=>true,
 appCheckReady:async()=>({ok:true,instance:{}}),loadAppCheckSdk:async()=>({getLimitedUseToken:async()=>({token:'synthetic-app-token'})}),
 fetch:async()=>{requests++;const success=recover&&requests>1;return{ok:success,status:success?200:503,text:async()=>success?JSON.stringify({version:1,results:[{handle:favorite.displayName,status:'resolved',targetUid:'target',canonicalHandle:favorite.displayName}]}):'<html>Service Unavailable</html>',headers:{get:()=>null}};}});
 await h.enter();assert.equal(requests,1);assert.equal(h.cache.peek(favorite).error.code,'favorite/unavailable');assert.equal(h.cache.peek(favorite).retryable,true);
 await h.enter();assert.equal(requests,2);assert.equal(h.used(),true);
 assert.equal(h.cache.peek(favorite).status,recover?'published':'transport_error');assert.equal(h.cache.peek(favorite).updatedAt,recover?100:null);
 for(let n=0;n<5;n++)await h.enter();assert.equal(requests,2,'repeated normal navigation must not add requests');
});

test('publication observation resolves exact card names from a single history snapshot',async()=>{
 const reads=[],h=harness(async(name,{targetUid})=>{reads.push([name,targetUid]);return{ok:false,error:{code:'offline'}};});
 const favorites=[favorite,{key:'trainer2',displayName:'Trainer2',targetUid:'target-2'}];
 let historyReads=0;
 h.c.ensureTrainerHistoryStore=()=>({
  read(){historyReads++;return{favorites};},
  favoriteFor(){throw new Error('unexpected per-card history lookup');}
 });
 h.c.document.querySelectorAll=()=>['Trainer2','trainer2','Removed',favorite.displayName].map(trainer=>({
  dataset:{trainer},isConnected:true,querySelector:()=>({outerHTML:'field'})
 }));
 await h.enter();
 assert.equal(historyReads,1);
 assert.deepEqual(reads,[['Trainer2','target-2'],[favorite.displayName,'']]);
});

test('publication dates share formatters within one delivery and release them before the next',async()=>{
 const h=harness(async name=>({ok:true,value:{...share(),username:name,updatedAt:1700000000000}}));
 const favorites=['Alpha','Beta','Gamma','Delta'].map(displayName=>({displayName,key:displayName.toLowerCase()}));
 await h.cache.hydrate(favorites);
 const list={classList:{toggle(){}},querySelector:()=>null};
 const cards=favorites.map(({displayName})=>{
  const field={outerHTML:'',parentElement:list};
  return{
   dataset:{trainer:displayName},isConnected:true,querySelector:()=>field,closest:()=>list,
   getBoundingClientRect:()=>({top:0,bottom:40})
  };
 });
 let deliver,constructions=0;
 Object.assign(h.c,{
  ensureTrainerHistoryStore:()=>({read:()=>({favorites})}),
  document:{querySelectorAll:()=>cards,activeElement:null},
  i18nCore:{getLocale:()=>'en',t:key=>key},escHtml:String,escAttr:String,innerHeight:600,
  Intl:{DateTimeFormat:function(...args){constructions++;return new Intl.DateTimeFormat(...args);}},
  IntersectionObserver:class{
   constructor(callback){deliver=items=>callback(items.map(target=>({target,isIntersecting:true})));}
   observe(){}
   unobserve(){}
   disconnect(){}
  }
 });
 vm.runInContext(app.slice(app.indexOf('function favoritePublicationTimestamp('),app.indexOf('function orderFavoritesByPublication('))+
  app.slice(app.indexOf('function favoritePublicationHtml('),app.indexOf('function observeFavoritePublications(')),h.c);
 h.c.observeFavoritePublications();
 deliver(cards.slice(0,2));
 await flush();
 assert.equal(constructions,2);
 deliver(cards.slice(2));
 await flush();
 assert.equal(constructions,4);
 const labels=cards.map(card=>card.querySelector().outerHTML);
 for(const label of labels)assert.match(label,/datetime="2023-11-14T22:13:20.000Z"/);

 // Separate deliveries may arrive before the first batch's microtasks finish.
 deliver(cards.slice(0,2));
 deliver(cards.slice(2));
 await flush();
 assert.equal(constructions,8);
 h.c.queueMicrotask=undefined;
 deliver(cards);
 await flush();
 assert.equal(constructions,16);
 h.c.queueMicrotask=queueMicrotask;
 h.c.IntersectionObserver=undefined;
 await h.enter();
 assert.equal(constructions,24);
 assert.deepEqual(cards.map(card=>card.querySelector().outerHTML),labels);
});
