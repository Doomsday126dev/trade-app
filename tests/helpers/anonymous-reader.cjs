const {expect}=require('@playwright/test');

const path=require('node:path');
const publicProjection=Object.freeze({
  version:1,
  username:'PublicTrainer',
  profile:Object.freeze({friendCode:'1234 5678 9012',bio:'Public trade notes only.',discord:'public-trainer',avatarPokemon:'',lastUpdated:1_788_000_000_000}),
  lists:Object.freeze({
    wishlist:Object.freeze({
      Pikachu:Object.freeze({p:'H',mod:'female',shiny:true,backgroundId:'location-gofest2026chicago'}),
      Eevee:Object.freeze({p:'M'})
    }),
    dynamax:Object.freeze({}),
    gmax:Object.freeze({}),
    costumes:Object.freeze({})
  }),
  publishedListTypes:Object.freeze(['wishlist','dynamax','gmax','costumes']),
  updatedAt:1_788_000_000_000
});

const paddedSpritePath=path.join(__dirname,'..','..','assets','sprites','go','pikachu-world-champs-2025.png');
const regularSprite='<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle cx="16" cy="16" r="12" fill="#8b7cf6"/></svg>';

async function installPublicFirebase(page,{exists=true,projection=publicProjection,backgroundSnapshot=null,realSprites=false,live=false,deferredFirst=false}={}){
  const requests=[];
  page.on('request',request=>requests.push(request.url()));
  await page.route('**/sw.js*',route=>route.abort());
  await page.route('https://static.cloudflareinsights.com/**',route=>route.abort());
  const spriteResponse=route=>{
    if(realSprites)return route.continue();
    const padded=route.request().url().includes('snom.png')||route.request().url().includes('/872.png');
    if(padded)return route.fulfill({path:paddedSpritePath,contentType:'image/png',headers:{'access-control-allow-origin':'*','cross-origin-resource-policy':'cross-origin'}});
    return route.fulfill({contentType:'image/svg+xml',headers:{'access-control-allow-origin':'*','cross-origin-resource-policy':'cross-origin'},body:regularSprite});
  };
  await page.route('https://img.pokemondb.net/**',spriteResponse);
  await page.route('https://images.weserv.nl/**',spriteResponse);
  await page.route('https://raw.githubusercontent.com/PokeAPI/sprites/**',route=>realSprites?route.continue():route.fulfill({
    contentType:'image/svg+xml',
    headers:{'access-control-allow-origin':'*','cross-origin-resource-policy':'cross-origin'},
    body:regularSprite
  }));
  await page.route('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js',route=>route.fulfill({
    contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},
    body:"export function initializeApp(config,name){globalThis.__publicFirebaseApp={config,name};return globalThis.__publicFirebaseApp}"
  }));
  await page.route('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-check.js',route=>route.fulfill({
    contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},
    body:`export class ReCaptchaEnterpriseProvider{constructor(siteKey){this.siteKey=siteKey}}
      export function initializeAppCheck(){globalThis.__publicShareOrder=['app-check-init'];return{kind:'public-app-check'}}
      export async function getToken(){globalThis.__publicShareOrder.push('app-check-token');globalThis.__publicShareTokenReady=true;return{token:'test-only'}}`
  }));
  await page.route('https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js',route=>route.fulfill({
    contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},
    body:`const projection=${JSON.stringify(projection)},backgroundSnapshot=${JSON.stringify(backgroundSnapshot)};
      ${live?`export function onValue(target,onData,onError){globalThis.__livePublicPath=target.path;globalThis.__livePublicData=onData;globalThis.__livePublicError=onError;globalThis.__livePublicSubscriptions=(globalThis.__livePublicSubscriptions||0)+1;return()=>{globalThis.__livePublicSubscriptions--;};}`:''}
      export function getDatabase(){return{kind:'public-database'}}
      export function ref(_database,path){return{path}}
      export async function get(target){
        globalThis.__publicGetCount=(globalThis.__publicGetCount||0)+1;
        if(target.path.startsWith('backgroundStores/')){
          globalThis.__publicShareReads=(globalThis.__publicShareReads||[]).concat(target.path);
          if(globalThis.__pendingBackgroundRead)await globalThis.__pendingBackgroundRead;
          return{exists:()=>backgroundSnapshot!==null,val:()=>backgroundSnapshot};
        }
        if(${deferredFirst?'true':'false'}&&globalThis.__publicGetCount===1)return new Promise((_resolve,reject)=>{globalThis.__rejectFirstPublic=reject;});
        globalThis.__publicShareOrder.push('database-read');
        globalThis.__publicShareReads=(globalThis.__publicShareReads||[]).concat(target.path);
        if(!globalThis.__publicShareTokenReady)throw new Error('read-before-app-check');
        return{exists:()=>${exists?'true':'false'},val:()=>${exists?'projection':'null'}};
      }`
  }));
  return requests;
}

async function assertPublicPrivacy(page,expectedReads=['publicShares/PublicTrainer']){
  await expect(page.locator('#share-view')).toBeVisible();
  await expect(page.locator('#login-pg')).toBeHidden();
  await expect(page.locator('#app')).toBeHidden();
  await expect(page.locator('#share-language-trigger')).toBeVisible();
  await expect(page.locator('#share-list-out')).not.toContainText(/sync|favorite|journal|recovery|admin/i);
  const evidence=await page.evaluate(()=>({
    diagnostics:window.__pogoPublicShareDiagnostics,
    reads:window.__publicShareReads,
    order:window.__publicShareOrder,
    authLoaded:performance.getEntriesByType('resource').some(entry=>/firebase-auth\.js/.test(entry.name)),
    privateModules:performance.getEntriesByType('resource').filter(entry=>/accountSync|trainerTagPanel|application\.js/.test(entry.name)).map(entry=>entry.name)
  }));
  expect(evidence.diagnostics.authSdkRequested).toBe(false);
  expect(evidence.diagnostics.privateReads).toBe(0);
  expect(evidence.reads).toEqual(expectedReads);
  expect(evidence.order).toEqual(['app-check-init','app-check-token','database-read']);
  expect(evidence.authLoaded).toBe(false);
  expect(evidence.privateModules).toEqual([]);
}

module.exports={publicProjection,installPublicFirebase,assertPublicPrivacy};
