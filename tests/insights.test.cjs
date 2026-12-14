const test=require('node:test'),assert=require('node:assert/strict');
const {demand,identify,differences}=require('../js/app/insights.js');
test('a trainer only counts once across variants and priorities',()=>{
 const a={key:'a',p:'M'},b={key:'b',p:'L'};
 const [row]=demand([{no:'0443',members:[a,b]},{no:443,members:[{...a,priorities:['M','H']}]}]);
 assert.equal(row.people.size,2); assert.equal(row.high.size,1);
});
test('first check, changed priority, removed and added wants',()=>{
 const a={intent:'lf',name:'Gible',p:'H'},b={...a,name:'Flittle'},c={...a,name:'Snom'},key=e=>e.name;
 assert.deepEqual(differences(null,[a],key),[]);
 assert.deepEqual(differences([a,a,b],[{...a,p:'L'},c],key),[[a,{...a,p:'L'}],[null,c],[b,null]]);
});
test('only unambiguous names yield candidate IDs',()=>{
 assert.deepEqual(identify('Gible\nＧｉｂｌｅ\n123\nUnknown\nX',[{no:443,labels:['Gible','X']},{no:955,labels:['X']}]),{ids:[443],unknown:['123','unknown','x']});
});
