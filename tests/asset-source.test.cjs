'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readSource}=require('../scripts/assets/source.cjs');
const {observeInventories}=require('../scripts/catalogue-source-observation.cjs');
const {loadSources}=require('../scripts/reconcile-catalogue.cjs');
const endpoint='https://example.test/observations';
const instant=async()=>{};

test('GET retries an interrupted body or transient status once, inside the observation budget',async()=>{
 for(const first of [
  ()=>new Response(null,{status:503}),
  ()=>new Response(null,{status:429,headers:{'retry-after':'1'}}),
  ()=>new Response(new ReadableStream({start(c){c.error(Error('interrupted'));}}))
 ]){
  const delays=[],calls=[];
  const read=await readSource(endpoint,{wait:async ms=>delays.push(ms),fetchImpl:async(url,opts)=>{
   calls.push(url);
   assert.equal(opts.method,'GET');
   assert.equal(opts.credentials,'omit');
   assert.equal(opts.redirect,'error');
   assert.equal(opts.cache,'no-store');
   return calls.length===1?first():new Response('complete');
  }});
  assert.equal(String(read.bytes),'complete');
  assert.equal(read.attempts,2);
  assert.deepEqual(calls,[endpoint,endpoint]);
  assert.equal(delays.length,1);
  assert.ok(delays[0]>=300&&delays[0]<=1000);
 }
});

test('denial, exhausted budgets, oversized responses and deferred retries never become fresh data',async()=>{
 for(const [first,reason] of [
  [new Response(null,{status:403}),/HTTP 403/],
  [new Response(null,{status:404}),/HTTP 404/],
  [new Response(null,{status:429,headers:{'retry-after':'30'}}),/HTTP 429/],
  [new Response('abcdefgh'),/exceeds bound/],
  [new Response('a',{headers:{'content-length':'100'}}),/exceeds bound/]
 ]){
  let calls=0;
  await assert.rejects(readSource(endpoint,{wait:instant,limit:4,fetchImpl:async()=>{calls++;return first;}}),reason);
  assert.equal(calls,1);
 }
 await assert.rejects(readSource(endpoint,{deadline:0,fetchImpl:async()=>assert.fail('called after deadline')}),/deadline/);
});

test('a successful pinned tree retry retains known assets despite a different source outage',async()=>{
 const now=new Date('2026-12-14T06:00:00Z'),input=loadSources(now),copy=structuredClone(input);
 const calls=new Map(),prefix='https://api.github.com/repos/The-Pokemod-Group/pogo_assets/';
 const root='1'.repeat(40),images='2'.repeat(40),rev='3'.repeat(40),pokemon=input.data.pokemod.sha;
 const fixture=new Map([
  ['commits/master',{sha:rev,commit:{tree:{sha:root},committer:{date:'2026-12-14T01:00:00Z'}}}],
  ['git/trees/'+root,{sha:root,tree:[{path:'Images',type:'tree',sha:images}]}],
  ['git/trees/'+images,{sha:images,tree:[{path:'Pokemon',type:'tree',sha:pokemon}]}],
  ['git/trees/'+pokemon,{sha:pokemon,tree:[{path:'Known',type:'tree',sha:images}]}]
 ]);
 const run=async()=>observeInventories(input,{now,wait:instant,fetchImpl:async url=>{
  calls.set(url,1+(calls.get(url)||0));
  const item=fixture.get(url.slice(prefix.length));
  if(!url.startsWith(prefix)||!item)return new Response(null,{status:403});
  if(url.endsWith('commits/master')&&calls.get(url)===1)return new Response(null,{status:502});
  return Response.json(item);
 }});
 const result=await run();
 assert.equal(calls.get(prefix+'commits/master'),2);
 assert.equal(result.observations.find(o=>o.url===prefix+'commits/master').attempts,2);
 assert.equal(result.manifest.sources.find(s=>s.id==='pokemod').commit,rev);
 assert.deepEqual(result.assetChanges,[]);
 assert.ok(result.issues.some(i=>i.source==='normal-inventory'&&i.kind==='live-source-failed'));
 assert.equal(result.issues.some(i=>i.source==='pokemod'),false);
 assert.deepEqual(input,copy);
 fixture.get('git/trees/'+root).truncated=true;
 const damaged=await run();
 assert.ok(damaged.issues.some(i=>i.source==='pokemod'&&i.kind==='live-source-failed'));
 assert.deepEqual(damaged.data.pokemod,input.data.pokemod);
 assert.deepEqual(damaged.assetChanges,[]);
});
