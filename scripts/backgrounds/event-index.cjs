'use strict';

// The visible links do not change when a new event reuses an existing card.
// Read only the JSON data in the public index. No scripts run in this process.
const {sha256}=require('./background-catalog-lib.cjs');
const slug=/^[a-z0-9-]+$/;
const plain=s=>typeof s==='string'&&s.length>0&&s.length<=256;
const key=s=>plain(s)&&slug.test(s);
const nat=n=>Number.isSafeInteger(n)&&n>0;
const order=(a,b)=>a<b?-1:a>b?1:0;

function readRows(html){
 const chunks=[];
 for(const [,chunk] of html.matchAll(/self\.__next_f\.push\((\[1,.*?\])\)<\/script>/g)){
  const [,text]=JSON.parse(chunk);
  if(typeof text!=='string')throw Error('Invalid background index chunk');
  chunks.push(text);
 }
 const results=[];
 function find(value){
  if(!value||typeof value!=='object')return;
  if(Array.isArray(value.data)&&value.data.some(row=>row?.backgroundType)){
   results.push(value.data);
   return;
  }
  for(const part of Object.values(value))find(part);
 }
 for(const line of chunks.join('').split('\n')){
  if(/^[a-f0-9]+:[\[{]/.test(line)&&line.includes('"backgroundType"')&&line.includes('"goPokemonSlug"')){
   find(JSON.parse(line.slice(line.indexOf(':')+1)));
  }
 }
 if(results.length!==1)throw Error('Missing or ambiguous event and form roster');
 return results[0];
}

function date(value){
 if(value===null)return null;
 if(!plain(value)||!value.startsWith('$D')||!Number.isFinite(Date.parse(value.slice(2))))
  throw Error('Invalid background event date');
 return new Date(value.slice(2)).toISOString();
}

function parseEventIndex(html,links,baseline){
 const rows=readRows(html);
 const seen=new Set(),events=new Set();
 let claims=0;
 const entries=rows.map(({slug:id,title,imageUrl,backgroundType,events:list})=>{
  if(!key(id)||!plain(title)||!/^\/[\w.-]+\.(?:png|webp|jpe?g)$/.test(imageUrl)||
    !['LOCATION_CARD','SPECIAL_BACKGROUND'].includes(backgroundType)||seen.has(id)||!Array.isArray(list))
   throw Error('Duplicate or malformed event index row');
  seen.add(id);
  const roster=list.map(e=>{
   if(!nat(e.id)||events.has(e.id)||!plain(e.title)||!Array.isArray(e.pokemon)||!e.pokemon.length)
    throw Error('Duplicate, malformed or incomplete background event');
   events.add(e.id);
   const names=new Set();
   const pokemon=e.pokemon.map(({goPokemonSlug:form,canBeShiny,manuallyEvolved,goPokemon:mon})=>{
    if(!key(form)||!nat(mon?.speciesId)||names.has(form)||
       [canBeShiny,manuallyEvolved,mon.isCostume].some(v=>typeof v!=='boolean'))
     throw Error('Duplicate or malformed background form');
    names.add(form);
    claims++;
    return [form,mon.speciesId,canBeShiny,manuallyEvolved,mon.isCostume];
   }).sort(([a],[b])=>order(a,b));
   return {id:e.id,title:e.title,start:date(e.startDate),end:date(e.endDate),pokemon};
  }).sort((a,b)=>a.id-b.id);
  return {id,title,imageUrl,backgroundType,events:roster};
 }).sort((a,b)=>order(a.id,b.id));
 if(links.length!==seen.size||links.some(link=>!seen.has(link)))throw Error('Event index and visible links disagree');
 if(baseline&&(events.size<baseline.events*.95||claims<baseline.claims*.95))throw Error('Event or form index contracted');
 return {entries,events:events.size,claims};
}

// Normalize event and form order before hashing. A flag, date, roster or
// artwork-name change must appear even when the number of rows is unchanged.
function fingerprint({entries,events,claims}){
 return {events,claims,rows:Object.fromEntries(entries.map(row=>[row.id,sha256(JSON.stringify(row))]))};
}

module.exports={parseEventIndex,fingerprint};
