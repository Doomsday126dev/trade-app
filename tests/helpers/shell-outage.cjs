const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path');
async function shellOutage(){
  // WebKit's automation offline switch fails navigation even for a minimal SW.
  // Closing local request sockets exercises actual fetch rejection in all engines.
  let networkDown=false,refusedRequests=0;
  const root=path.resolve(__dirname,'../..'),types={'.js':'application/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
  const server=http.createServer(async(request,response)=>{
    if(networkDown){refusedRequests++;request.socket.destroy();return;}
    const requested=new URL(request.url,'http://local.test').pathname,file=path.resolve(root,'.'+(requested==='/'?'/index.html':requested));
    if(!file.startsWith(root+path.sep)){response.writeHead(403);response.end();return;}
    try{const body=await fs.readFile(file);response.writeHead(200,{
      'content-type':types[path.extname(file)]||'application/octet-stream','cache-control':'no-store',
      // Test-server policy, not production CSP: a controlling worker must not
      // bypass page routes and start external Auth/attestation while offline.
      'content-security-policy':"default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; worker-src 'self'"
    });response.end(body);}
    catch{response.writeHead(404);response.end();}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const origin=`http://127.0.0.1:${server.address().port}`;
  return {origin,setOffline(value){networkDown=value;},get refusedRequests(){return refusedRequests;},
    async close(){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}};
}
module.exports={shellOutage};
