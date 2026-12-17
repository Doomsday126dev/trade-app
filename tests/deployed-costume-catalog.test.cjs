const {test}=require('node:test'),assert=require('node:assert/strict'),{compareCatalogs,reviewCandidate}=require('../scripts/check-deployed-costume-catalog.cjs');
test('main success cannot conceal an omitted Astronaut in deployed data',()=>{const old={entries:[]},current={entries:[{names:['Pikachu (Astronaut)'],status:'unavailable',identityStatus:'released'}]};assert.deepEqual(compareCatalogs(current,old),['Pikachu (Astronaut)']);assert.deepEqual(compareCatalogs(current,current),[])});
test('only verified released registry identities become no-art review candidates',()=>{const row={dex:25,catalogName:'Pikachu (Astronaut)',releaseDate:'2026-10-04',lifecycleStatus:'released',evidenceUrl:'https://pokemongo.com/news/world-space-week-2026'},c={entries:[]},now=new Date('2026-10-25');const proposed=reviewCandidate(c,{entries:[row]},now);assert.equal(proposed[0].status,'unavailable');assert.equal(proposed[0].asset,undefined);assert.equal(reviewCandidate(c,{entries:[{...row,lifecycleStatus:'announced'}]},now).length,0);assert.equal(reviewCandidate(c,{entries:[{...row,evidenceUrl:'https://example.com/fake'}]},now).length,0);assert.equal(reviewCandidate(c,{entries:[row]},new Date('2026-09-01')).length,0)});
test('deployed comparison reads the actual public runtime, never evaluates remote code',()=>{const {parseRuntime}=require('../scripts/check-deployed-costume-catalog.cjs');assert.deepEqual(parseRuntime('const rows=[{"names":["Pikachu"],"status":"exact","defaultUrl":"assets/a.png"}];\n').entries[0].names,['Pikachu']);assert.throws(()=>parseRuntime('<html>404</html>'),/unrecognized/);assert.deepEqual(compareCatalogs({entries:[{names:['Pikachu'],status:'exact',assets:{default:'assets/a.png'}}]},parseRuntime('const rows=[{"names":["Pikachu"],"status":"exact","defaultUrl":"assets/a.png"}];\n')),[])});
test('known-only success cannot suppress missing source input or deployment mismatch',()=>{const {requiresReview}=require('../scripts/check-deployed-costume-catalog.cjs');const ok={coverage:{requiresReview:false},candidate:[],deployment:{differentIdentities:[]}};assert.equal(requiresReview(ok),false);for(const broken of [{...ok,inputError:'source unavailable'},{...ok,coverage:null},{...ok,coverage:{requiresReview:true}},{...ok,deployment:{error:'HTTP404'}},{...ok,deployment:{differentIdentities:['Astronaut']}},{...ok,deployment:null},{...ok,candidate:[{identity:'Astronaut'}]}])assert.equal(Boolean(requiresReview(broken)),true);assert.equal(requiresReview({...ok,deployment:null},{candidateOnly:true}),false);assert.equal(requiresReview({...ok,inputError:'source unavailable'},{candidateOnly:true}),true)});

const fs=require('node:fs'),path=require('node:path');
const reviewed=require('../data/costume-sprite-catalog.json');
function artifact(){
 const source=fs.readFileSync(path.join(__dirname,'../js/domain/costumeSpriteCatalog.js'),'utf8');
 return require('../scripts/check-deployed-costume-catalog.cjs').parseRuntime(source);
}

test('all four shipped variants, their availability and exact Dex identity participate in drift checks',()=>{
 const current=artifact();
 assert.deepEqual(compareCatalogs(reviewed,current),[]);
 const index=current.entries.findIndex(e=>e.shinyUrl&&e.femaleShinyUrl&&e.femaleUrl);
 assert.notEqual(index,-1);
 const row=current.entries[index];
 for(const key of ['defaultUrl','femaleUrl','shinyUrl','femaleShinyUrl','no','shinyAvailability','availableGenders','femaleArtworkUnavailable']){
  const copy=structuredClone(current);
  copy.entries[index][key]=({no:0,shinyAvailability:'withheld',availableGenders:['unrecognized'],femaleArtworkUnavailable:true})[key]??'';
  assert.deepEqual(compareCatalogs(reviewed,copy),row.names,key);
 }
});

test('extra live identities and ambiguous aliases cannot pass as a successful deployment',()=>{
 const copy=artifact(),old=copy.entries[0];
 copy.entries.push({...old,names:['Extra offline fixture']});
 assert.deepEqual(compareCatalogs(reviewed,copy),['Extra offline fixture']);
 copy.entries.push({...old,names:[old.names[0].toUpperCase()]});
 assert.throws(()=>compareCatalogs(reviewed,copy),/duplicate/i);
 assert.throws(()=>compareCatalogs(reviewed,{entries:[{names:[] }]}),/identity/i);
});

test('official candidates deduplicate repeat evidence and leave a wrong-species name unresolved',()=>{
 const row={dex:25,catalogName:'Pikachu (Astronaut)',releaseDate:'2026-10-04',lifecycleStatus:'released',evidenceUrl:'https://pokemongo.com/news/world-space-week-2026'};
 const now=new Date('2026-10-25'),existing={no:25,names:[row.catalogName]};
 assert.equal(reviewCandidate({entries:[]},{entries:[row,{...row}]},now).length,1);
 assert.equal(reviewCandidate({entries:[existing]},{entries:[row]},now).length,0);
 assert.throws(()=>reviewCandidate({entries:[{...existing,no:26}]},{entries:[row]},now),/identity/i);
});

test('deployed genderless restrictions must be explicit, even when local evidence derives them',()=>{
 for(const name of ['Mewtwo (Armored)','Minior (Green Core)']){
  const current=artifact(),row=current.entries.find(entry=>entry.names[0]===name);
  assert.deepEqual(row.availableGenders,[]);
  delete row.availableGenders;
  assert.deepEqual(compareCatalogs(reviewed,current),row.names);
  row.variantArtworkReview=name;
  assert.deepEqual(compareCatalogs(reviewed,current),row.names);
  row.availableGenders=['f','m'];
  assert.deepEqual(compareCatalogs(reviewed,current),row.names);
 }
});
