'use strict';

const {parseEventIndex,fingerprint}=require('./event-index.cjs');
const {readSource}=require('../assets/source.cjs');
const {parseNews}=require('../check-release-discovery.cjs');
const {SEREBII_URL,POKEMINERS_REPOSITORY,POKEMINERS_PATH,parseSerebiiCatalog,normalizeRows,validateCatalog,detectUpstreamChanges,sha256}=require('./background-catalog-lib.cjs');

const indexUrl='https://www.dittobase.com/pokemon-go/backgrounds';
const github='https://api.github.com/repos/'+POKEMINERS_REPOSITORY;
const filesUrl=github+'/contents/'+POKEMINERS_PATH;
const blob=/^[a-f0-9]{40}$/;
const sorted=values=>[...values].sort();

function parseIndex(html,expected){
 const ids=new Set(Array.from(html.matchAll(/href=["']\/pokemon-go\/backgrounds\/([a-z0-9-]+)["']/gi),m=>m[1]));
 if(ids.size<Math.max(100,expected*.90)||ids.size>2000)throw Error('Background index contracted or changed schema');
 return sorted(ids);
}

function metadata(bytes,registry,now){
 let html;
 try{html=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
 catch{html=new TextDecoder('windows-1252').decode(bytes);}
 const rows=parseSerebiiCatalog(html);
 if(rows.some(r=>!/^[-A-Za-z0-9_]+$/.test(r.assetKey)||!r.sourceTitle.trim()))throw Error('Malformed background source identity');
 const asOf=now.toISOString().slice(0,10);
 const candidate=normalizeRows(rows,{existingCatalog:registry,asOf});
 const result=validateCatalog(candidate);
 if(!result.ok)throw Error(result.errors.join(', '));
 const mapped=list=>list.filter(b=>b.pokemon.length).length;
 if(candidate.backgrounds.length<registry.backgrounds.length*.95||mapped(candidate.backgrounds)<mapped(registry.backgrounds)*.90)
  throw Error('Background table or mapped roster contracted');
 return {candidate,duplicates:rows.length-candidate.backgrounds.length};
}

function minedFiles(list,prior){
 if(!Array.isArray(list)||list.length>=1000)throw Error('Incomplete location card listing');
 const rows=list.filter(r=>r.type==='file'&&/^(?:lc|sb)_/i.test(r.name));
 if(rows.length<prior.files.length*.95||rows.some(r=>!blob.test(r.sha)||!/^(?:lc|sb)_[\w.-]+\.png$/i.test(r.name))||
    new Set(rows.map(r=>r.name)).size!==rows.length)throw Error('Invalid, duplicate or contracted location card listing');
 return rows.map(({name,sha})=>({name,sha})).sort((a,b)=>a.name.localeCompare(b.name));
}

// Keep sources independent. A failed observation may coexist with useful new
// leads, but can never produce a candidate snapshot or clear prior evidence.
async function observe(input,{now=new Date(),fetchImpl=fetch,wait}={}){
 const observation={receipts:[],issues:[],news:[]};
 const deadline=Date.now()+120000;
 const fetchBytes=async(url,html=false)=>{
  const {bytes,attempts,status}=await readSource(url,{fetchImpl,deadline,wait,expectHtml:html});
  observation.receipts.push({url,status,attempts,sha256:sha256(bytes),length:bytes.length});
  return bytes;
 };
 async function inspect(id,fn){
  try{await fn();}catch(error){observation.issues.push({source:id,error:error.message,attempts:error.attempts});}
 }
 await inspect('event and form roster',async()=>{
  observation.metadata=metadata(await fetchBytes(SEREBII_URL,true),input.registry,now);
 });
 await inspect('background index',async()=>{
  const html=new TextDecoder('utf-8',{fatal:true}).decode(await fetchBytes(indexUrl,true));
  const links=parseIndex(html,Object.keys(input.pins.index.rows).length);
  observation.events=parseEventIndex(html,links,input.pins.index);
  observation.index=links;
 });
 await inspect('mined artwork',async()=>{
  const commit=JSON.parse(await fetchBytes(github+'/commits/master')).sha;
  if(!blob.test(commit))throw Error('Invalid location card revision');
  const rows=minedFiles(JSON.parse(await fetchBytes(filesUrl+'?ref='+commit)),{files:Object.keys(input.pins.art.files)});
  observation.miner={commit,rows};
 });
 for(const url of ['https://pokemongo.com/news','https://pokemongo.com/ko/news']){
  await inspect(url,async()=>{
   const old=input.pins.news.find(n=>n.url===url);
   const links=parseNews((await fetchBytes(url,true)).toString(),url);
   if(!old?.links?.length||links.length<old.links.length/2)throw Error('News baseline missing or index contracted');
   observation.news.push({url,links});
  });
 }
 return observation;
}

function compare(input,seen){
 const changes=[];
 const add=(kind,key,source,extra={})=>changes.push({kind,key,source,...extra});
 if(seen.metadata){
  const before=new Map(input.registry.backgrounds.map(r=>[r.id,r]));
  const signature=r=>JSON.stringify([r.displayName,r.availability,sorted(r.pokemon)]);
  for(const row of seen.metadata.candidate.backgrounds){
   const old=before.get(row.id);
   if(!old||signature(old)!==signature(row)){
    add(old?'roster-changed':'roster-added',row.id,SEREBII_URL,{
     title:row.displayName,availability:row.availability,
     added:row.pokemon.filter(name=>!old?.pokemon.includes(name)),
     removed:old?.pokemon.filter(name=>!row.pokemon.includes(name))||[]
    });
   }
   before.delete(row.id);
  }
  // A corrected source spelling may change the derived ID. Surface the link
  // for review, but never rewrite the existing ID on a trainer's entry.
  for(const [id,old] of before){
   const related=changes.filter(c=>c.kind==='roster-added'&&c.title===old.displayName&&c.key.startsWith(old.type+'-'));
   if(related.length===1){
    related[0].kind='possible-rename';
    related[0].previousId=id;
   }else add('roster-removed',id,SEREBII_URL);
  }
 }
 if(seen.miner){
  const files=new Map(seen.miner.rows.map(row=>[row.name,row.sha]));
  const pins=new Map(Object.entries(input.pins.art.files));
  const source='https://github.com/'+POKEMINERS_REPOSITORY+'/tree/'+seen.miner.commit+'/'+POKEMINERS_PATH;
  const {added,removed}=detectUpstreamChanges({files:[...pins.keys()]},files.keys());
  for(const name of added)add('art-added',name,source,{sha:files.get(name)});
  for(const name of removed)add('art-removed',name,source);
  for(const [name,previous] of pins)if(files.has(name)&&files.get(name)!==previous)
   add('art-changed',name,source,{previous,sha:files.get(name)});
 }
 if(seen.events){
  const current=fingerprint(seen.events).rows,baseline=input.pins.index.rows;
  for(const row of seen.events.entries){
   const key=row.id,source=indexUrl+'/'+key;
   if(!Object.hasOwn(baseline,key))add('index-unmapped',key,source);
   else if(current[key]!==baseline[key])add('event-changed',key,source,{
    title:row.title,previous:baseline[key],sha:current[key],events:row.events
   });
  }
  for(const key of Object.keys(baseline))if(!Object.hasOwn(current,key))add('index-absent',key,indexUrl);
 }
 const announcements=new Map();
 for(const news of seen.news){
  const old=input.pins.news.find(n=>n.url===news.url);
  for(const url of news.links.filter(link=>!old.links.includes(link))){
   const slug=url.split('/').at(-1);
   if(!announcements.has(slug))announcements.set(slug,[]);
   announcements.get(slug).push(url);
  }
 }
 for(const [slug,links] of announcements)add('announcement',slug,links[0],{links});
 return changes.sort((a,b)=>a.kind.localeCompare(b.kind)||a.key.localeCompare(b.key));
}
module.exports={parseIndex,metadata,minedFiles,observe,compare};
