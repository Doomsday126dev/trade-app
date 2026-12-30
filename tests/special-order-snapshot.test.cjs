const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {appFunction}=require('./helpers/application-source.cjs');

function fixture(count){
  const entries=Array.from({length:count},(_,i)=>({
    name:'trade'+i,shiny:true,ref:{managed:true,entityId:'trade'+i}
  }));
  const entities=entries.map(({name},revision)=>({entityId:name,revision}));
  const context=vm.createContext({
    accountSyncCanonicalEntities:entities,
    productDeclarations:()=>({entries}),
    priorityValueDomain:{isSpecialTradeWant:entry=>entry.shiny},
    accountSyncCatalogIdentity:(type,name)=>({catalogId:name}),
    accountSyncModel:{tradeEntryId:identity=>identity.catalogId}
  });
  vm.runInContext([appFunction('combinedSourceEntity'),appFunction('specialOrderSnapshot')].join('\n'),context);
  return {entries,entities,snapshot:context.specialOrderSnapshot,lookup:context.combinedSourceEntity};
}

test('special snapshots switch lookup paths at 512 special rows and read fresh revisions',()=>{
  for(const count of [511,512]){
    const {entries,entities,snapshot}=fixture(count);
    entries.push({name:'ordinary',ref:{managed:true,entityId:'ordinary'}});
    let scans=0;
    entities.find=function(predicate){
      scans++;
      return Array.prototype.find.call(this,predicate);
    };
    const before=snapshot();
    assert.equal(scans,count===511?count:0);
    assert.equal(before,JSON.stringify(entries.slice(0,count).map((entry,i)=>[entry,i])));
    entities[0].revision=1000;
    assert.equal(JSON.parse(snapshot())[0][1],1000);
    assert.equal(scans,count===511?count*2:0);
  }
});

test('indexed snapshots preserve first live matches, missing sources and background revisions',()=>{
  const {entries,entities,snapshot,lookup}=fixture(512);
  entities.unshift({entityId:'trade0',deleted:true,revision:50});
  entities.push({entityId:'trade0',revision:51});
  entries[1].ref={surface:'my-list',type:'wishlist'};
  entries[2].ref.entityId='missing';
  entries[3].isBackgroundV2=true;
  entries[3].revision=42;
  const rows=JSON.parse(snapshot());
  assert.deepEqual(rows.slice(0,4).map(row=>row[1]),[0,1,null,42]);
  assert.equal(rows[4][1],4);
  const sources=entries.slice(0,4).map(lookup);
  assert.equal(sources[0].revision,0);
  assert.equal(sources[1].revision,1);
  assert.equal(sources[2],undefined);
  entities[1].deleted=true;
  assert.equal(JSON.parse(snapshot())[0][1],51);
});
