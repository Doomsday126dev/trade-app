'use strict';
const assert=require('node:assert/strict');

// Only the opt-in request tests run with the future approval policy. Keep the
// release HTML untouched for the existing-trainer and paused-enrollment tests.
async function useGoogleReviewPage(page){
  await page.route(url=>['/','/index.html','/trade-app/','/trade-app/index.html'].includes(url.pathname),async route=>{
    const req=route.request();
    if(req.resourceType()!=='document'||req.method()!=='GET')return route.fallback();
    const url=new URL(req.url());
    assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname),'Google review fixture requires local test hosting');
    const response=await route.fetch({maxRedirects:0});
    assert.equal(response.status(),200);
    const html=await response.text();
    const paused="window.__APRI_SIGN_IN_AUTHORITY__='existing-accounts-v1';";
    assert.equal(html.split(paused).length,2,'Expected one existing-trainer policy in the release shell');
    await route.fulfill({response,body:html.replace(paused,"window.__APRI_SIGN_IN_AUTHORITY__='google-reviewed-rtdb-v1';")});
  });
}
module.exports={useGoogleReviewPage};
