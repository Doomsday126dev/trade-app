const uid='want-editor-local-uid',username='LocalTrainer'
function original(){
 const wants={Mewtwo:'H',Rayquaza:'H',Pikachu:'M',Gengar:'H[shiny]',Groudon:'M',Unown:'H[shiny]',Dragonite:'H',Squirtle:'L',Articuno:'H','Ho-Oh':'M',Lugia:'L'}
 return {authIndex:{[uid]:{username}},users:{[username]:{authUid:uid,specialTradeBoard:{lf:[],ft:[]}}},wishlist:{[username]:wants},dynamax:{[username]:{}},gmax:{[username]:{}},costumes:{[username]:{}}}
}
async function hold(name){
 const draft=productDeclarations().entries.find(e=>e.name===name)
 const entity=combinedSourceEntity(draft)
 if(!entity)throw Error('Missing '+name)
 const {entityId,identity,values}=entity
 const runtime=managedAccountSyncRuntime
 await runtime.recordRecoveryCandidate({reason:'stale-device-cache',entityType:'tradeEntry',entityId,identity,values:{...values,note:'Meet near the fountain on Sunday'},source:'legacy-remote'})
 return {name,state:(await runtime.snapshot()).state,held:(await runtime.listRecoveryCandidates()).length}
}
module.exports={original,hold}
