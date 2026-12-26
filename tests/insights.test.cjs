const test=require('node:test'),assert=require('node:assert/strict');
const window={};
require('node:vm').runInNewContext(require('node:fs').readFileSync('js/domain/tradeListComparison.js','utf8'),{window});
const {demand,identify,differences}=window.PogoDomain.tradeListComparison;
const plain=value=>JSON.parse(JSON.stringify(value));
test('a trainer only counts once across variants and priorities',()=>{
 const a={key:'a',p:'M'},b={key:'b',p:'L'};
 const [row]=demand([{no:'0443',members:[a,b]},{no:443,members:[{...a,priorities:['M','H']}]}]);
 assert.equal(row.people.size,2); assert.equal(row.high.size,1);
});
test('first check, changed priority, removed and added wants',()=>{
 const a={intent:'lf',name:'Gible',p:'H'},b={...a,name:'Flittle'},c={...a,name:'Snom'},key=e=>e.name;
 assert.equal(differences(null,[a],key).length,0);
 assert.deepEqual(plain(differences([a,a,b],[{...a,p:'L'},c],key)),[[a,{...a,p:'L'}],[null,c],[b,null]]);
});
test('only pair unambiguous changes after exact matches and duplicates are removed',()=>{
 const want=(name,p,note='')=>({intent:'lf',name,p,note});
 const keep=want('Gible','H'),old=want('Gible','M'),updated=want('Gible','L');
 const a=want('Snom','H'),b=want('Snom','M'),c=want('Snom','L');
 const d=want('Flittle','L'),e=want('Flittle','H'),f=want('Flittle','H','note');
 const before=[a,keep,b,old,d,{...old}],after=[c,e,keep,updated,f,{...updated},{...a,intent:'ft'}];
 let calls=0;
 const changes=differences(before,after,entry=>{calls++;return entry.name;});
 assert.deepEqual(plain(changes),[[null,c],[null,e],[old,updated],[null,f],[a,null],[b,null],[d,null]]);
 assert.equal(changes[2][0],before[5]);
 assert.equal(changes[2][1],after[5]);
 assert.equal(calls,12);
});
test('only unambiguous names yield candidate IDs',()=>{
 assert.deepEqual(plain(identify('Gible\nＧｉｂｌｅ\n123\nUnknown\nX',[{no:443,labels:['Gible','X']},{no:955,labels:['X']}])),{ids:[443],unknown:['123','unknown','x']});
});
