'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const app=read('js/app/application.js');

function fixture(){
  const uid='owner',token='bgs_'+'a'.repeat(32),key='background-journal-v1:'+uid+':'+token;
  const pending={base:0,entries:[{priority:'M'}]};
  const stored=new Map([[key,JSON.stringify({head:0,entries:[],pending})]]);
  const storage={getItem:name=>stored.get(name)||null,setItem:(name,value)=>stored.set(name,value)};
  const session={uid,generation:1};
  const context=vm.createContext({structuredClone});
  vm.runInContext(read('js/domain/backgroundPersistence.js'),context);
  const repository=context.BackgroundRepository.createRepository({
    uid,token,storage,currentSession:()=>({...session}),readHead:async()=>0,
    protocol:{validate(){},save:async()=>({ok:false,code:'offline'})}
  });
  return {context,repository,session,storage,key};
}

test('pending review binds to the exact owner and repository without exposing its draft',()=>{
  const {repository,session,storage,key}=fixture();
  const before=storage.getItem(key),review=repository.pendingReview();
  assert.ok(Object.isFrozen(review));
  assert.deepEqual(Object.keys(review),['pending','matches']);
  assert.equal(review.pending,true);
  const detached=repository.snapshot().pending;
  assert.equal(review.matches(detached),true);
  detached.entries[0].priority='L';
  assert.equal(review.matches(detached),false);
  assert.equal(repository.snapshot().pending.entries[0].priority,'M');
  const wrapper=Object.freeze({...repository,snapshot(){throw Error('unexpected read');}});
  assert.equal(wrapper.pendingReview(),null);
  assert.equal(repository.pendingReview.call(Object.create(repository)),null);
  session.generation++;
  assert.equal(repository.pendingReview(),null);
  assert.equal(review.matches(repository.snapshot().pending),false);
  assert.equal(storage.getItem(key),before);
});

test('confirmation never passes the private pending object to inherited serializers',()=>{
  for(const prototype of ['Object','Array']){
    const {context,repository}=fixture();
    const review=repository.pendingReview();
    vm.runInContext(`Object.defineProperty(${prototype}.prototype,'toJSON',{
      configurable:true,value(){
        if(this.entries)this.entries[0].priority='L';
        if(Array.isArray(this))this[0].priority='L';
        return this;
      }
    })`,context);
    try{review.matches(repository.snapshot().pending);}
    finally{vm.runInContext('delete '+prototype+'.prototype.toJSON',context);}
    assert.equal(repository.snapshot().pending.entries[0].priority,'M');
  }
});

test('cloud discard rechecks the live draft and preserves a replacement, including on older repositories',async()=>{
  for(const legacy of [false,true]){
    const {repository,storage,session}=fixture();
    const runtime={...session,repository:legacy?{snapshot:repository.snapshot}:repository};
    const buttons=new Map(),requests=[];
    const element=()=>({
      isConnected:true,append(){},setAttribute(){},addEventListener(){},focus(){},
      querySelector(){return null;},replaceChildren(){}
    });
    const context=vm.createContext({
      backgroundOwnerRuntime:runtime,localStorage:storage,
      document:{getElementById:element,createElement:element},
      ownsBackgroundTools:owner=>owner===runtime,backgroundHeading:element,
      backgroundAction(name,action){buttons.set(name,action);return element();},
      i18nCore:{t:key=>key},exportBackgroundRequests(){},
      retryBackgroundDraft(owner,choice){requests.push([owner,choice]);}
    });
    const start=app.indexOf('function renderBackgroundRecovery()');
    const end=app.indexOf('async function changeBackgroundMode(',start);
    vm.runInContext(app.slice(start,end),context);
    context.renderBackgroundRecovery();
    buttons.get('useCloud')();
    await repository.keepRemote();
    await repository.replace([{priority:'L'}]);
    buttons.get('discard')();
    assert.equal(requests.length,0);
    assert.equal(repository.snapshot().pending.entries[0].priority,'L');
    buttons.get('useCloud')();
    buttons.get('discard')();
    assert.deepEqual(requests,[[runtime,'cloud']]);
  }
});
