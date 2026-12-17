const {test,expect}=require('@playwright/test');
const http=require('node:http');
const {installLoginTransport}=require('./helpers/usability-fixture.cjs');

test.use({serviceWorkers:'block'});
for(const fail of [true,false])test('local startup '+(fail?'recovers from HTTP 503 on next sign-in':'clean first entry'),async({page,baseURL})=>{
  const origin=new URL(baseURL);
  expect(['localhost','127.0.0.1']).toContain(origin.hostname);
  const requests=[],warnings=[];
  let unavailable=fail;
  // Real HTTP responses for both speculative preload and script consumption.
  const server=http.createServer((req,res)=>{
    if(req.url.split('?')[0].endsWith('/firebaseClient.js')){
      requests.push([req.url,unavailable?503:200]);
      if(unavailable){res.writeHead(503,{'Cache-Control':'no-store'});return res.end('Temporarily unavailable');}
    }
    http.get({hostname:origin.hostname,port:origin.port,path:req.url},up=>{
      res.writeHead(up.statusCode,up.headers);up.pipe(res);
    }).on('error',()=>{res.writeHead(502);res.end();});
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{
    await installLoginTransport(page);
    page.on('console',m=>{if(m.text().includes('shell initialization failed'))warnings.push(m.text())});
    await page.goto('http://127.0.0.1:'+server.address().port+origin.pathname);
    const user=page.locator('#login-user'),pin=page.locator('#login-pin');
    await user.focus();
    if(!fail)await page.waitForFunction(()=>window.__pogoStartup.firebaseStartupSettledAt!=null&&managedLoginDirectory.snapshot().status==='loaded');
    await user.fill('AuditOwner');await pin.fill('123456');
    if(fail){
      await expect(page.locator('#login-err')).toContainText('temporarily unavailable');
      expect(warnings).toEqual(['Signed-out shell initialization failed startup/script-load-failed']);
      expect(await page.evaluate(()=>typeof window.__pogoAppReadyPromise)).toBe('undefined');
      await expect(user).toHaveValue('AuditOwner');await expect(pin).toHaveValue('123456');
      unavailable=false;
    }
    await page.locator('#login-btn').click();
    await expect(page.locator('#app')).toBeVisible({timeout:6000});
    expect(await page.evaluate(()=>[cur,__bootSignIns,document.querySelectorAll('script[src*="/application.js"]').length])).toEqual(['AuditOwner',1,1]);
    expect(requests.map(r=>r[1])).toEqual(fail?[503,200]:[200]);
  }finally{
    console.log('startup transport',test.info().project.name,JSON.stringify({requests,warnings}));
    server.close();server.closeAllConnections();
  }
});

test('editing a pending sign-in cancels it until deliberate resubmission',async({page})=>{
  await installLoginTransport(page);
  let resume;
  const hold=new Promise(resolve=>{resume=resolve;});
  await page.route('**/firebase-database.js',async route=>{await hold;await route.fallback();});
  try{
    await page.goto('/',{waitUntil:'domcontentloaded'});
    const user=page.locator('#login-user'),pin=page.locator('#login-pin');
    await user.fill('AuditOwner');await pin.fill('123456');
    await page.locator('#login-btn').click();
    await page.waitForFunction(()=>typeof loginReadiness==='function');
    await user.fill('DifferentName');
    expect(await page.evaluate(()=>loginReadiness)).toBeNull();
    resume();
    await page.waitForFunction(()=>window.__pogoStartup.firebaseStartupSettledAt!=null&&managedLoginDirectory.snapshot().status==='loaded');
    await expect(user).toHaveValue('DifferentName');await expect(pin).toHaveValue('123456');
    expect(await page.evaluate(()=>window.__bootSignIns||0)).toBe(0);
    await user.fill('AuditOwner');await page.locator('#login-btn').click();
    await expect(page.locator('#app')).toBeVisible();
    expect(await page.evaluate(()=>window.__bootSignIns)).toBe(1);
  }finally{resume();}
});
