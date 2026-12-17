'use strict';
const {spawn}=require('node:child_process');
const path=require('node:path'),http=require('node:http'),fs=require('node:fs/promises');

// Launch one server for the complete module graph, including fresh persistent
// contexts. Bind before starting the browser and expose only client assets.
function serveApp(){
 const root=path.resolve(__dirname,'..');
 const types={'.js':'text/javascript','.html':'text/html','.json':'application/json','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp'};
 return http.createServer(async(request,response)=>{
  try{
   const uri=new URL(request.url,'http://localhost').pathname;
   const name=uri==='/'?'/index.html':uri;
   const file=path.resolve(root,'.'+name),type=types[path.extname(file)];
   if(!type||request.method!=='GET'||!/^\/(?:(?:data\.js|sw\.js|index\.html|manifest\.json)$|(?:assets|js|css|data)\/)/.test(name)||!file.startsWith(root+path.sep))throw Error('unknown client file');
   const data=await fs.readFile(file);
   response.writeHead(200,{'content-type':type});response.end(data);
  }catch{response.writeHead(404);response.end();}
 });
}
const {createServer}=require('../tests/support/favoriteResolverEmulator.cjs');
async function command(args,env){return new Promise((resolve,reject)=>{const child=spawn(process.execPath,args,{stdio:'inherit',env:{...process.env,...env}});child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(new Error('Candidate qualification failed: '+code)));});}
(async()=>{
 if(process.env.GCLOUD_PROJECT!=='demo-pogo-saving-incident')throw new Error('Exact demo project is required');
 await command(['--test','tests/favorite-resolver-emulator.test.cjs'],{POGO_FAVORITES_EMULATORS:'1'});
 const handler=await createServer({port:4198});
 const server=serveApp();
 try{
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(4188,'127.0.0.1',resolve);});
  const specs=['tests/favorite-addition-emulator.spec.js','tests/favorite-picker-emulator.spec.js','tests/saving-favorites-emulator.spec.js'];
  await command([path.join(require.resolve('@playwright/test/package.json'),'../cli.js'),'test',...specs,'--project=desktop','--workers=1'],{POGO_SAVING_EMULATORS:'1',PLAYWRIGHT_BASE_URL:'http://localhost:4188'});
 }finally{server.close();await handler.close();}
})().catch(error=>{console.error(error.message);process.exitCode=1;});
