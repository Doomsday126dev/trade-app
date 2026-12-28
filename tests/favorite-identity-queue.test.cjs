const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function queue(resolve,current=()=>true){const window={};vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../js/services/favoriteResolverClient.js'),'utf8'),{window,Map,Promise,Object,Array,Number,String,TypeError,Error,AbortSignal});return window.PogoServices.favoriteResolverClient.createSessionIdentityQueue({resolve,sessionCurrent:current});}
const row=handle=>({handle,status:'resolved',targetUid:'uid-'+handle,canonicalHandle:handle});
const flush=()=>new Promise(r=>setImmediate(r));
test('simultaneous identity requests batch, deduplicate, and revalidate after settlement',async()=>{let calls=[];const q=queue(async names=>{calls.push([...names]);return names.map(row);});const a=q.resolve('A'),again=q.resolve('A'),b=q.resolve('B');assert.equal(a,again);await Promise.all([a,b]);assert.deepEqual(calls,[['A','B']]);await q.resolve('A');assert.deepEqual(calls,[['A','B'],['A']]);});
test('identity batches serialize and preserve per-request mapping',async()=>{let active=0,max=0,calls=[],releases=[];const q=queue(names=>{active++;max=Math.max(max,active);calls.push([...names]);return new Promise(r=>releases.push(()=>{active--;r(names.map(row));}));});const a=q.resolve('A');await flush();const b=q.resolve('B');await flush();assert.equal(calls.length,1);releases.shift()();await a;await flush();assert.equal(calls.length,2);releases.shift()();assert.equal((await b).canonicalHandle,'B');assert.equal(max,1);});
test('changed session rejects late and queued identity results without a second request',async()=>{let current=true,calls=0,release;const q=queue(names=>{calls++;return new Promise(r=>release=()=>r(names.map(row)));},()=>current);const a=q.resolve('A');await flush();const b=q.resolve('B');const assertions=[assert.rejects(a,e=>e.code==='favorite/session-changed'),assert.rejects(b,e=>e.code==='favorite/session-changed')];current=false;release();await Promise.all(assertions);assert.equal(calls,1);});
test('batch errors remain retryable through a later explicit call, with no automatic loop',async()=>{let calls=0;const q=queue(async()=>{calls++;throw Object.assign(Error('offline'),{code:'favorite/network-failed'});});await assert.rejects(q.resolve('A'),e=>e.code==='favorite/network-failed');await flush();assert.equal(calls,1);await assert.rejects(q.resolve('A'));assert.equal(calls,2);});

test('aborted queued handles settle without a second request and allow a fresh retry',async()=>{
  const batches=[],controller=new AbortController();
  let release;
  const q=queue(async names=>{
    batches.push([...names]);
    if(batches.length===1)await new Promise(resolve=>{release=resolve;});
    return names.map(row);
  });
  const requests=Array.from({length:100},(_,i)=>q.resolve('Trainer'+i,controller.signal));
  const settled=Promise.allSettled(requests);
  await flush();
  controller.abort();
  release();
  const results=await settled;
  assert.deepEqual(batches.map(batch=>batch.length),[50]);
  assert.ok(results.slice(0,50).every(result=>result.status==='fulfilled'));
  assert.ok(results.slice(50).every(result=>result.reason?.code==='favorite/cancelled'));
  assert.equal((await q.resolve('Trainer99')).handle,'Trainer99');
  assert.deepEqual(batches[1],['Trainer99']);
});

test('an ordinary join and a live replacement keep only their own shared handles',async()=>{
  const batches=[],old=new AbortController(),active=new AbortController();
  const q=queue(async names=>{batches.push([...names]);return names.map(row);});
  const ordinary=q.resolve('A',old.signal),replacement=q.resolve('B',old.signal);
  const abandoned=assert.rejects(q.resolve('C',old.signal),{code:'favorite/cancelled'});
  old.abort();
  assert.equal(q.resolve('A'),ordinary);
  assert.equal(q.resolve('B',active.signal),replacement);
  assert.equal(q.resolve('B',active.signal),replacement);
  await Promise.all([ordinary,replacement,abandoned]);
  assert.deepEqual(batches,[['A','B']]);
});

test('unsupported signal values cannot cancel or strand a pending identity',async()=>{
  const q=queue(async names=>names.map(row));
  const malformed={get aborted(){throw Error('unsupported signal');}};
  assert.equal((await q.resolve('A',malformed)).handle,'A');
  assert.equal((await q.resolve('B',{aborted:true})).handle,'B');
  assert.equal((await q.resolve('C',()=>{throw Error('predicate must not run');})).handle,'C');
});
