'use strict';
const {spawn}=require('node:child_process');
const {readFileSync}=require('node:fs');
const {createServer}=require('node:http');
const {once}=require('node:events');
const path=require('node:path');

// Serve only the five real browser modules exercised here. The production
// page intentionally forbids emulator reads. WebKit also reserves port 4190.
const modules=[
  'js/domain/pokemonGoSearchSyntax.js',
  'js/domain/safeTransferRestoration.js',
  'js/domain/publicSharePublication.js',
  'js/services/firebaseClient.js',
  'js/data/publicShareRepository.js'
];
const scripts=new Map(modules.map(name=>['/'+name,readFileSync(name)]));
const shell='<!doctype html><html lang="en"><meta charset="utf-8"><title>Local transfer freshness check</title>'
  +modules.map(name=>`<script src="/${name}"></script>`).join('')+'<body></body></html>';
const policy="default-src 'none'; script-src 'self' https://www.gstatic.com/firebasejs/12.14.0/ http://127.0.0.1:9600; connect-src http://127.0.0.1:9600 ws://127.0.0.1:9600; frame-src 'self'; base-uri 'none'; form-action 'none'";
const server=createServer((req,res)=>{
  if(req.method==='GET'&&req.url==='/'){
    res.writeHead(200,{'content-type':'text/html; charset=utf-8','content-security-policy':policy});
    return res.end(shell);
  }
  if(req.method==='GET'&&scripts.has(req.url)){
    res.writeHead(200,{'content-type':'text/javascript; charset=utf-8'});
    return res.end(scripts.get(req.url));
  }
  res.writeHead(404);
  res.end();
});

(async()=>{
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  try{
    const baseURL=`http://127.0.0.1:${server.address().port}`;
    const cli=path.join(path.dirname(require.resolve('@playwright/test/package.json')),'cli.js');
    const child=spawn(process.execPath,[cli,'test','tests/safe-transfer-freshness-emulator.spec.js','--project=desktop','--workers=1','--reporter=line'],{
      stdio:'inherit',env:{...process.env,POGO_SAFE_TRANSFER_EMULATOR:'1',PLAYWRIGHT_BASE_URL:baseURL}
    });
    const [code,signal]=await once(child,'exit');
    if(code!==0)throw new Error(`Transfer freshness check failed (${signal||code})`);
  }finally{server.close();}
})().catch(error=>{console.error(error.message);process.exitCode=1;});
