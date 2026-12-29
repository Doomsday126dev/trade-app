const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const {appFunction}=require('./helpers/application-source.cjs');

test('a superseded trainer read skips projection while the new selection and copy are fully verified',async()=>{
  const window={};
  const context=vm.createContext({window,AbortController,AbortSignal});
  for(const file of ['safeTransferRestoration','publicSharePublication','pokemonGoSearchSyntax']){
    vm.runInContext(readFileSync('js/domain/'+file+'.js','utf8'),context);
  }
  const {safeTransferRestoration:safe,publicSharePublication:publication,pokemonGoSearchSyntax:syntax}=window.PogoDomain;
  const catalog=safe.createCatalog([{no:1,name:'Bulbasaur'},{no:25,name:'Pikachu'}]);
  const held=Promise.withResolvers(),reads=[],validated=[],copied=[];
  Object.assign(context,{
    SAFE_TRANSFER_GENERATION_ENABLED:true,_safeTransferSelected:new Set(['first','second']),
    _safeTransferController:null,_safeTransferLiveSourceVersions:{},_safeTransferLoadGeneration:0,
    safeTransferRestorationDomain:safe,pokemonGoSearchSyntaxDomain:syntax,
    publicSharePublicationDomain:{...publication,publicShareProjectionStatus(value,options){
      validated.push(options.username);
      return publication.publicShareProjectionStatus(value,options);
    }},
    document:{getElementById:()=>null},renderSafeTransferTrainers(){},toast(){},
    i18nCore:{t:key=>key,formatNumber:String},resolveBackgroundConsumerResult:value=>value,
    copyText:async value=>copied.push(value),
    managedPublicShareRepository:{async readFresh(username,{operationId}){
      reads.push(username);
      if(username==='First')await held.promise;
      return {ok:true,value:{username,version:1,profile:{},lists:{wishlist:{Pikachu:'H'}},updatedAt:10},
        evidence:{kind:'server-confirmed-public-share',scope:'whole-projection',completed:true,transport:'rtdb-rest',operationId}};
    }},
    _safeTransferOwnerRequest(){
      const selection=Array.from(context._safeTransferSelected,key=>({id:key,displayName:key==='first'?'First':'Second'}));
      const version=selection.map(item=>item.id).join(',');
      return {selection,ownerFingerprint:version,gameLocale:'en',account:{id:'owner',version:'session-1'},
        scope:{id:'favorites',version,kind:'trainers',selected:selection.map(item=>({id:item.id,label:item.displayName}))},
        universe:{version:'catalog',species:[1,25],excludedSpecies:[]}};
    },
    _safeTransferPlan:snapshot=>safe.commandPlan(safe.evaluate(snapshot,{catalog}),{syntax,locale:'en'})
  });
  const functions=['_safeTransferCurrentBinding','_safeTransferReadPublicShare','_safeTransferLoadSnapshot',
    '_ensureSafeTransferController','_refreshSafeTransferCandidate','renderSafeTransferOutput','toggleSafeTransferTrainer','copySafeTransferString'];
  vm.runInContext(functions.map(appFunction).join('\n'),context);

  const previous=context._refreshSafeTransferCandidate();
  context.toggleSafeTransferTrainer('first');
  await new Promise(setImmediate);
  const current=context._safeTransferController.snapshot();
  assert.equal(current.phase,'ready');
  assert.equal(current.plan.scope.selected[0].id,'second');
  held.resolve();
  await previous;
  assert.equal(context._safeTransferController.snapshot(),current);
  assert.ok(!validated.includes('First'));
  const result=await context.copySafeTransferString();
  assert.equal(result.status,'copied');
  assert.deepEqual(copied,[current.plan.commands[0].value]);
  assert.deepEqual(reads,['First','Second','Second','Second']);
  assert.equal(validated.filter(name=>name==='Second').length,2);
});
