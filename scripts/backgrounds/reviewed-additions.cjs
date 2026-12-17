'use strict';

// Only an explicit decision can enter the runtime. A discovery candidate, a
// new image or a general species Shiny flag is never a release instruction.
const assert=require('node:assert/strict');
const {loadIdentities}=require('../reconcile-catalogue.cjs');
const {sha256}=require('./background-catalog-lib.cjs');
const source='data/background-event-qualifications.json';
const indexUrl='https://www.dittobase.com/pokemon-go/backgrounds';
const corroborators=new Set(['pokemongo.com','serebii.net','www.serebii.net','pokeradar.app','leekduck.com']);
const labSources=['https://shop.pokemon.co.jp/ja/shop/common/events/202610/000604.html?shop=pokemoncenter-megatokyo','https://pokemongo-raku.com/post164497'];
// Independently reviewed exceptions are tied to the exact event, source,
// and representation. Never trust an arbitrary new URL on one of these hosts.
const catchRepresentation='NFC post title, vertical bar and visible numeric CP. Trimmed UTF-8. The capture was reviewed visually.';
const specialSources={
 sunCatch:{event:2336,url:'https://www.reddit.com/r/pokemongo/comments/1vbm8l4/people_who_saved_the_background_solgaleo_for_over/',
  representation:catchRepresentation,
  sha256:'2351162eac9eb52351ab23b860a2526f5d094c1641c8d6aacf515ab22340fc06'},
 moonCatch:{event:2337,url:'https://www.reddit.com/r/TheSilphRoad/comments/1xxi6hv/shiny_bg_lunala/',
  representation:catchRepresentation,
  sha256:'d7de1395f6f5b95c911a01e2f62ab04e5e7936e7d76d657268c69c475856a9d7'},
 moonSecond:{event:2337,url:'https://www.reddit.com/r/pokemongobrag/comments/1xxh653/1_of_none_background_shiny/',
  representation:catchRepresentation,
  sha256:'3f5f69c54da6c1e908a3d8db3114ca4d68482b8a112a5c09db290f55319be44f'},
 oldTicket:{event:[2336,2337],url:'https://pokemongo.com/news/special-backgrounds?hl=en',
  sha256:'089b91667597ecc1165f1e55ae328841b9e850f2eeccf1ef70dd59ac98dc275b'},
 esaTasks:{event:[4330,4329,4328,4327,4326,4325],url:'https://www.nwtv.nl/322513/dit-zijn-de-european-space-agency-event-timed-en-field-research-tasks',
  sha256:'b4074c228f97060afdb0376910a62d12fb515fd55d52104db66aa4440c35a21f'},
 eventIndex:{event:[4330,4329,4328,4327,4326,4325,4332],url:'https://godex.site/changelog?from=9.20',
  sha256:'85d3575cd1f8d3834677249153b5cca821de421422af81281ca576012b2d774e'},
 releaseIndex:{event:[4310,4311,4312,2336,2337],url:'https://godex.site/changelog?from=9.5',
  sha256:'ec817ebd73d174125e0966d0b0ab3202acf614cd64c595fd4a8392ee40010bbe'},
 rewardIndex:{event:[4332,2336,2337],url:'https://pogokit.com/backgrounds/',
  sha256:'c68bf911734833b44df0a18fc0463c1cdff508986219b5dc9eeb72ea052f3290'},
 league:{event:4332,url:'https://pokemongo.com/news/mlb-2026',
  sha256:'3a77853df451aa7d5534defe2edb099a34dd91aa0af5e2bcdf7e8c781b4b1743'},
 valorIndex:{event:4310,url:'https://www.dittobase.com/pokemon-go/backgrounds/sb-team-leader-red',
  sha256:'0ad177ef238c4ace279b7561681dc346c17f073090345e05457b416930a56529'},
 valorCatch:{event:4310,url:'https://www.reddit.com/r/TheSilphRoad/comments/1v1ve6u/shadow_pokemon_can_have_team_background_for_ultra/',
  representation:'Archived text of the July 21 comment identifying the party hat Bulbasaur and Valor background, excluding date and vote count. Trimmed UTF-8.',
  sha256:'288af7fcee23369b1be31f899374a20e5dc4559f3ea5eea9a459d8ab322eb5d4'},
 chiIndex:{event:2225,url:'https://www.dittobase.com/pokemon-go/backgrounds/lc-go-fest-2026-chicago',
  sha256:'2db531fb252b8eb4bc3fe3f0d01fb69c0f734a4783f780ff33e2c10547d47c63'},
 chiWiki:{event:2225,url:'https://pokemongo.fandom.com/wiki/Pok%C3%A9mon_GO_Fest_2026%3A_Chicago',
  representation:'Archived web text of Chicago Complete from the Timed Research availability sentence through Spark Elekid. Omit images and render ordinal superscripts inline. NFC, whitespace collapsed to single spaces, trimmed UTF-8.',
  sha256:'ca656e6ff4524b01021505af897c0753bb0592bf34e1ed5ed829593de51aac1f'},
 chiCatch:{event:2225,url:'https://www.reddit.com/r/pokemongo/comments/1u16yz3/spark_hooked_me_up/',
  representation:'Archived web text of the June 9 reply about the guaranteed background and Shiny catch, excluding the date and vote count. NFC, whitespace collapsed to single spaces, trimmed UTF-8.',
  sha256:'a61d021ac678bbadaf00df372b3fb78558cf0ce3c08910672db9839e1dbc799c'},
 fukuokaReport:{event:2234,url:'https://ameblo.jp/katyan1114/entry-12880877371.html',
  sha256:'2d68f7e0d0142055cbf41eee24c17fbf8edd4c03d4296981875e37ee50361dfe'},
 fukuokaIndex:{event:2234,url:'https://www.dittobase.com/pokemon-go/backgrounds/lc-gowildarea-2024-fukuoka',
  sha256:'94ebfa9a96e61a6fd406a0b331ff4fc65e8677f075f89af28685359c53e6e1c3'},
 nycPress:{event:4278,url:'https://www.globenewswire.com/news-release/2026/07/10/3325448/0/en/Pok%C3%A9mon-GO-celebrates-its-10-year-anniversary-by-transforming-Times-Square-into-an-immersive-real-world-adventure.html',
  sha256:'82e3765d1ce6f74f38c6b3d90a5aaa0fa5e66456e96fb0363c2e525465ccc6fb'},
 nycIndex:{event:4278,url:'https://www.dittobase.com/pokemon-go/backgrounds/lc-times-square-2026',
  sha256:'5ae7ec03b866f853f35963798d5adca71e3e71310e2dfa77cb5ac80f1c86f897'},
 nycCatch:{event:4278,url:'https://www.comicsbeat.com/pokemon-go-lit-up-new-york-from-times-square-to-bryant-park/',
  representation:'Rendered text of the paragraph containing SHUNDO, NFC, whitespace collapsed to single spaces, trimmed UTF-8.',
  sha256:'ee43ef4fe328f5bcae579ee8099915324603c82d8e0968a9d099bd0fba3751bd'}
};
function validateSource(ref,receipt){
 const {url,sha256,representation}=receipt;
 if(Object.hasOwn(specialSources,ref)){
  const pin=specialSources[ref];
  assert.deepEqual([url,sha256,representation],[pin.url,pin.sha256,pin.representation],ref);
 }else assert(corroborators.has(new URL(url).hostname)||labSources.includes(url));
}
const pair=(id,catalogId,shiny)=>JSON.stringify([id,catalogId,shiny]);
const digest=/^[a-f0-9]{64}$/;
const date=/^\d{4}-\d{2}-\d{2}$/;
const lanes={normal:[false],shiny:[true],both:[false,true]};

// Crosswalk only forms absent from the archived review. Legacy display
// identities for costumes are intentional and must not be migrated on read.
const exactForms={
 'machamp-modern-jacket':'pokemon:68:costume:modern-jacket-2026',
 'pikachu-tshirt-03':'pokemon:25:standard:legacy:Pikachu%20(Batik%20Shirt)',
 'grimer-anniversary-2024':'pokemon:88:standard:legacy:Grimer%20(Party%20Hat)',
 'ninetales-alola':'pokemon:38:standard:legacy:A-Ninetales'
};
const additionalParents={
 'ivysaur-jan-2020':['bulbasaur-jan-2020'],'venusaur-jan-2020':['ivysaur-jan-2020'],
 'charmeleon-jan-2020':['charmander-jan-2020'],'charizard-jan-2020':['charmeleon-jan-2020'],
 'wartortle-jan-2020':['squirtle-jan-2020'],'blastoise-jan-2020':['wartortle-jan-2020'],
 'dusclops-fall-2022':['duskull-fall-2022'],'dusknoir-fall-2022':['dusclops-fall-2022'],
 'muk-anniversary-2024':['grimer-anniversary-2024'],
 'rapidash-spring-2023-valor':['ponyta-spring-2023-valor'],
 'electabuzz-spring-2023-instinct':['elekid-spring-2023-instinct'],
 'electivire-spring-2023-instinct':['electabuzz-spring-2023-instinct'],
 zweilous:['deino'],hydreigon:['zweilous']
};

// Recheck a new review against its exact captured observation. Do not
// reinterpret an old decision from whatever the providers return today.
function verifyObservation(review,observation){
 const rows=new Map(observation.entries.map(row=>[row.id,row]));
 for(const group of review.groups){
  const event=rows.get(group.id)?.events.find(e=>e.id===group.event);
  assert(event&&event.title===group.eventName&&event.start.slice(0,10)===group.sourceDate,group.id);
  const forms=new Map(event.pokemon.map(([slug,...flags])=>[slug,flags]));
  for(const entry of group.entries){
   const {slug,speciesId,costume,providerShiny,providerEvolved,parent,replacesSourceForm}=entry;
   if(replacesSourceForm){
    assert.equal(forms.get(replacesSourceForm)?.[0],speciesId);
    assert(!forms.has(slug));
   }else assert.deepEqual(forms.get(slug),[speciesId,providerShiny,providerEvolved,costume],group.id+' '+slug);
   if(parent)assert(forms.has(parent)&&(entry.variant==='normal'||forms.get(parent)[1]),'Missing source parent '+parent);
  }
 }
}

// These independent indexes qualify only the exact event-form pairs below.
// The three older normal Valor choices keep their original catch evidence.
const museums=[
 'lc-esa-cite-de-espace','lc-esa-ciudaddelasartes','esa-euro-space-center',
 'lc-esa-space-center-germany','lc-esa-science-museum-london','lc-esa-spaceexpo-nl'
];
const partyHats=['bulbasaur','ivysaur','venusaur','charmander','charmeleon','charizard',
 'squirtle','wartortle','blastoise'].map(name=>name+'-jan-2020');
function checkIndexedRewards({id,event,eventName,sourceDate,entries,sources:refs},sources){
 const rows=entries.filter(e=>e.record>=3946&&e.record<=4022);
 const shape=rows.map(e=>[e.slug,e.parent,e.variant,e.record]);
 const museum=4330-event,team=event-4310;
 if(museums[museum]){
  assert.deepEqual([id,sourceDate],[museums[museum],'2026-10-04']);
  assert.equal(eventName,event===4325?'Netherlands Space Expo':'European Space Agency and Pokémon GO');
  assert.deepEqual(refs,['esa','serebii','esaTasks','eventIndex']);
  assert.equal(sources.esa.url,'https://pokemongo.com/news/european-space-agency-event');
  const start=3946+4*museum;
  assert.deepEqual(shape,[['elgyem',undefined,'both',start],['beheeyem','elgyem','both',start+2]]);
  assert(rows.every(e=>!e.costume));
 }else if(team>=0&&team<=2){
  assert.deepEqual([id,eventName,sourceDate],['sb-team-leader-'+['red','blue','yellow'][team],
   'Ultra Unlock: 10th Anniversary Edition','2026-07-21']);
  assert.deepEqual(refs,['ultra','eighth','serebii','ninth',...(team===0?['valorIndex','valorCatch']:[]),'releaseIndex']);
  assert.equal(sources.ultra.url,'https://pokemongo.com/news/ultraunlock-10th-anniversary-edition');
  assert.equal(sources.eighth.url,'https://pokemongo.com/news/pokemongo-8th-anniversary');
  assert.equal(sources.ninth.url,'https://pokemongo.com/news/pokemongo-9th-anniversary');
  let record=[3970,3985,4003][team];
  const expected=partyHats.map((slug,i)=>{
   const shinyOnly=team===0&&i<3;
   const row=[slug,i%3?partyHats[i-1]:undefined,shinyOnly?'shiny':'both',record];
   record+=shinyOnly?1:2;
   return row;
  });
  assert.deepEqual(shape,expected);
  assert(rows.every(e=>e.costume));
 }else if(event===4332){
  assert.deepEqual([id,eventName,sourceDate],['lc-mlb-tampabayrays2','Pokémon GO Night 2026','2026-09-13']);
  assert.deepEqual(refs,['league','rewardIndex','eventIndex']);
  assert.deepEqual(shape,[['pikachu',undefined,'shiny',4021],['raichu','pikachu','shiny',4022]]);
  assert(rows.every(e=>!e.costume));
 }else assert.equal(rows.length,0,'Event does not authorize these choices');
}

// A later Shiny release cannot qualify a past raid, a different city or
// even another year's Special Research. Only these two retained rewards
// have a reviewed index AND a visual catch on the exact original design.
function checkRetainedResearch({id,event,eventName,sourceDate,entries,sources},reviewedAt){
 if(event!==2336&&event!==2337){
  assert(!entries.some(e=>e.jointShiny==='retained-ticket-research'));
  return false;
 }
 const moon=event===2337;
 assert.deepEqual([id,eventName,sourceDate],[
  moon?'sb-go-fest-2024-umbra':'sb-go-fest-2024-radiance','Pokémon GO Fest 2024: Global','2024-07-13'
 ]);
 assert(reviewedAt>='2026-12-16');
 assert.deepEqual(sources,['oldTicket','releaseIndex','rewardIndex',...(moon?['moonCatch','moonSecond']:['sunCatch'])]);
 assert.deepEqual(entries,[{
  slug:moon?'lunala':'solgaleo',speciesId:moon?792:791,costume:false,variant:'shiny',
  providerShiny:false,providerEvolved:false,record:moon?4024:4023,jointShiny:'retained-ticket-research'
 }]);
 return true;
}

function additions(read,base,withdrawn){
 const bytes=read(source),review=JSON.parse(bytes);
 const {groups,forms,sources,reviewedAt,index}=review;
 assert.equal(review.schemaVersion,1);
 assert.equal(review.coverageComplete,false);
 assert.equal(review.baseRecords,base.length);
 assert.equal(review.baseRecordsSha256,sha256(JSON.stringify(base)));
 assert(date.test(reviewedAt)&&digest.test(index.sha256)&&index.url===indexUrl);
 for(const [ref,receipt] of [[null,index],...Object.entries(sources)]){
  const url=new URL(receipt.url);
  assert(url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&digest.test(receipt.sha256));
  if(ref!==null)validateSource(ref,receipt);
  assert(new Date(receipt.at).toISOString().slice(0,10)<=reviewedAt);
 }
 const ids=new Set(loadIdentities().all.map(e=>e.catalogId));
 const holds=JSON.parse(read('data/background-review-holds.json'));
 const expected=new Map(holds.holds.filter(r=>r.catalogId).map(r=>[r.sourceVariant,r.catalogId]));
 const parents={...JSON.parse(read('data/background-evolution-joins.json')).explicit_parent_map,...additionalParents};
 for(const [slug,id] of Object.entries(forms)){
  assert.equal(id,expected.get(slug)||exactForms[slug],'Incorrect form '+slug);
  assert(ids.has(id),'Missing selectable form '+id);
 }
 const approved=new Map(base.map(r=>[pair(r.id,r.catalogId,r.shiny),null]));
 const artwork=new Map(base.map(r=>[r.id,r]));
 const events=new Set(),delta=[],followups=[];
 for(const group of groups){
  const {id,event,sourceDate,note,entries}=group;
  const pin=artwork.get(id);
  assert(pin&&pin.sha256===group.artSha256,'Unpinned background '+id);
  assert(Number.isSafeInteger(event)&&event>0&&!events.has(event)&&date.test(sourceDate)&&sourceDate<=reviewedAt);
  events.add(event);
  assert(note.trim()&&entries.length&&group.sources.length);
  for(const ref of group.sources){
   assert(Object.hasOwn(sources,ref),'No source '+ref);
   if(Object.hasOwn(specialSources,ref))assert([].concat(specialSources[ref].event).includes(event),ref);
  }
  checkIndexedRewards(group,sources);
  const retainedResearch=checkRetainedResearch(group,reviewedAt);
  if(id==='lc-gowildarea-2024-fukuoka'){
   // Only the photographed 13:23 encounter has the matching skyline.
   // The 13:16 catch, Dynamax variants and the global event are distinct.
   assert.deepEqual([event,sourceDate],[2234,'2024-11-16']);
   assert.deepEqual(group.sources,['fukuoka','radar','fukuokaReport','fukuokaIndex']);
   const match=entries.find(e=>e.slug==='toxtricity-gigantamax');
   assert(match&&!match.costume&&!match.providerEvolved);
   assert.deepEqual([match.variant,match.jointShiny,match.record],['shiny','max-battle-catch',3935]);
   assert.deepEqual(match.proof,{
    date:'2024-11-17',localTime:'13:23',cp:1424,
    card:'https://ameblo.jp/katyan1114/image-12880877371-15528768212.html',
    journal:'https://ameblo.jp/katyan1114/image-12880877371-15528905698.html'
   });
  }
  if(id==='lc-times-square-2026'){
   // The July raid qualifies its ordinary catch, never a Mega battle
   // form or the subsequent worldwide research design.
   assert.deepEqual([event,sourceDate,entries.length],[4278,'2026-07-09',1]);
   assert.deepEqual(group.sources,['nycPress','nycIndex','nycCatch']);
   const [{slug,variant,jointShiny,record,costume}]=entries;
   assert.deepEqual([slug,variant,jointShiny,record,costume],['mewtwo','shiny','times-square-catch',3936,false]);
  }
  if(id==='lc-go-fest-2026-chicago'){
   // A similarly timed GO Pass gave out the yellow team card. Chicago
   // Complete links the marked Elekid and both evolutions to the city.
   assert.deepEqual([event,sourceDate],[2225,'2026-06-04']);
   assert.deepEqual(group.sources,['chiIndex','chiWiki','chiCatch']);
   assert.deepEqual(entries.map(e=>[e.slug,e.record,e.parent]),[
    ['elekid-spring-2023-instinct',3937,undefined],
    ['electabuzz-spring-2023-instinct',3939,'elekid-spring-2023-instinct'],
    ['electivire-spring-2023-instinct',3941,'electabuzz-spring-2023-instinct']
   ]);
   assert.equal(entries[0].jointShiny,'chicago-complete');
   assert(entries.every(e=>e.costume&&e.variant==='both'));
  }
  if(id==='sb-team-leader-red'&&event===4310){
   // The Valor report names only the ordinary party hat Bulbasaur. A
   // provider Shiny flag is insufficient to copy this to another lane.
   assert.equal(sourceDate,'2026-07-21');
   const family=entries.filter(e=>e.slug.endsWith('-jan-2020')&&e.record<=3945);
   assert.deepEqual(family.map(e=>[e.slug,e.parent,e.record]),[
    ['bulbasaur-jan-2020',undefined,3943],
    ['ivysaur-jan-2020','bulbasaur-jan-2020',3944],
    ['venusaur-jan-2020','ivysaur-jan-2020',3945]
   ]);
   assert(family.every(e=>e.costume&&e.variant==='normal'));
  }
  if(id==='lc-pokecenter-golab'){
   // The provider dates the whole Japan series to July. Only the October
   // Timed Research guarantees this card on a potentially Shiny Assistant.
   assert.deepEqual([event,group.rewardDate,entries.length],[4265,'2026-10-09',1]);
   assert(group.rewardDate<=reviewedAt);
   assert.deepEqual(group.sources.map(ref=>sources[ref].url),labSources);
   const [{slug,variant,jointShiny}]=entries;
   assert.deepEqual([slug,variant,jointShiny],['pikachu-anniversary-2026','shiny','timed-research']);
  }
  const {url,sha256:artSha,label}=pin;
  for(const entry of entries){
   const {slug,speciesId,variant,parent,providerShiny,providerEvolved,costume,replacesSourceForm}=entry;
   assert(Object.hasOwn(forms,slug)&&Object.hasOwn(lanes,variant));
   const catalogId=forms[slug],lane=catalogId.split(':')[2];
   assert.equal(speciesId,Number(catalogId.split(':')[1]));
   assert(['standard','gmax','dynamax','costume'].includes(lane)&&typeof costume==='boolean');
   if(lane==='costume')assert(costume);
   if(replacesSourceForm){
    // The precise Timed Research form contradicts the coarse species
    // listing. Its ordinary Ninetales Shiny flag cannot cross this boundary.
    assert.deepEqual([id,event,slug,replacesSourceForm,variant,parent],
     ['lc-gowildarea-2025-nagasaki',2235,'ninetales-alola','ninetales','normal',undefined]);
    assert(group.sources.includes('nagaleek')&&group.sources.includes('radar'));
   }else{
    assert(typeof providerShiny==='boolean'&&typeof providerEvolved==='boolean');
    assert.equal(Boolean(parent),providerEvolved||(event===4273&&slug==='raichu'));
   }
   const category=lane==='costume'||lane==='standard'?'wishlist':lane;
   for(const [position,shiny] of lanes[variant].entries()){
    const k=pair(id,catalogId,shiny);
    assert(!approved.has(k)&&!withdrawn.has(k),'Duplicate or withdrawn '+k);
    if(shiny){
     assert(approved.has(pair(id,catalogId,false)),'No normal registration '+k);
     if(!retainedResearch)assert(providerShiny===true,'Unsupported Shiny '+k);
    }
    if(parent){
     assert(parents[slug]?.includes(parent)&&Object.hasOwn(forms,parent),'Wrong parent '+slug);
     const from=pair(id,forms[parent],shiny);
     assert(approved.has(from)&&(approved.get(from)===null||approved.get(from)===event),'Unqualified parent '+from);
    }
    const evidenceTier=parent?'reviewed-same-event-evolution':'reviewed-exact-event-variant';
    const row={id,label,category,catalogId,shiny,url,sha256:artSha,evidenceTier};
    if(entry.record===undefined)delta.push(row);
    else{
     assert(Number.isSafeInteger(entry.record));
     followups.push([entry.record+position,row]);
    }
    approved.set(k,event);
   }
  }
 }
 // Some events have a published route, exact art and a second roster
 // before they appear in the secondary form index. Require an explicit
 // publisher reward. Never copy a lane from similar art or another event.
 const assets=[];
 let publishedEnd=0;
 for(const {id,label,event,asset,sourceDate,endDate,sources:refs,entries,note,firstRecord} of review.publisherGroups){
  // Keep earlier publisher rewards at their original positions when an
  // indexed event gains a new qualification. Record numbers start at one.
  const offset=firstRecord-base.length-1,rows=[];
  assert(Number.isSafeInteger(firstRecord)&&offset>=publishedEnd&&offset<=delta.length);
  assert(/^serebii:[a-z0-9-]+$/.test(id)&&!artwork.has(id)&&label.trim()&&note.trim());
  assert(date.test(sourceDate)&&date.test(endDate)&&sourceDate<=endDate&&sourceDate<=reviewedAt);
  assert(/^[a-z0-9-]+$/.test(event)&&refs.includes('serebii')&&entries.length>0);
  assert(!refs.some(ref=>Object.hasOwn(specialSources,ref)));
  const receiptUrls=refs.map(ref=>sources[ref].url);
  assert(receiptUrls.includes('https://pokemongo.com/en/news/'+event));
  assert(receiptUrls.includes('https://www.serebii.net/pokemongo/backgrounds.shtml'));
  const {url,sha256:hash}=asset;
  assert.equal(asset.sourceUrl,'https://www.serebii.net/pokemongo/locationcard/'+id.slice(8)+'.jpg');
  assert(digest.test(hash)&&url==='assets/backgrounds/'+hash+'.jpg');
  const bytes=read(url);
  assert.equal(bytes.length,asset.bytes);
  assert.equal(sha256(bytes),hash);
  assert.equal(bytes.readUInt16BE(0),0xffd8);
  assert.equal(bytes.readUInt16BE(bytes.length-2),0xffd9);
  assert(![...artwork.values()].some(a=>a.sha256===hash));
  artwork.set(id,asset);
  assets.push(asset);
  for(const {catalogId,variant,jointShiny} of entries){
   assert(ids.has(catalogId)&&Object.hasOwn(lanes,variant));
   assert(['costume','standard'].includes(catalogId.split(':')[2]));
   for(const shiny of lanes[variant]){
    const k=pair(id,catalogId,shiny);
    assert(!approved.has(k)&&!withdrawn.has(k));
    if(shiny)assert(jointShiny==='timed-research'&&approved.get(pair(id,catalogId,false))===event);
    rows.push({id,label,category:'wishlist',catalogId,shiny,url,sha256:hash,evidenceTier:'reviewed-publisher-reward'});
    approved.set(k,event);
   }
  }
  delta.splice(offset,0,...rows);
  publishedEnd=offset+rows.length;
 }
 // A later qualification on an earlier event must keep every previous
 // record number intact, including the separately sourced publisher rows.
 for(const [record,row] of followups.sort(([a],[b])=>a-b)){
  assert.equal(record,base.length+delta.length+1);
  delta.push(row);
 }
 const eventReview={path:source,sha256:sha256(bytes),recordCount:delta.length,assetCount:assets.length,reviewedAsOf:reviewedAt};
 return {delta,eventReview,assets};
}
module.exports={additions,verifyObservation};
