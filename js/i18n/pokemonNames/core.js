(function(global){
  const root=global.PogoI18n=global.PogoI18n||{};
  const catalogs=global.PogoPokemonNameCatalogs||{};
  const variantCatalog=global.PogoPokemonVariantCatalog||{entries:{}};
  const structuredForms=global.PogoPokemonStructuredForms||{entries:{}};
  const structuredEntries=Object.freeze({...variantCatalog.entries,...structuredForms.entries});
  const supported=Object.freeze(['en','ja','es','de']);
  const formNames=Object.freeze({
    en:Object.freeze({A:'Alolan',G:'Galarian',H:'Hisuian',P:'Paldean'}),
    ja:Object.freeze({A:'アローラ',G:'ガラル',H:'ヒスイ',P:'パルデア'}),
    es:Object.freeze({A:'Alola',G:'Galar',H:'Hisui',P:'Paldea'}),
    de:Object.freeze({A:'Alola',G:'Galar',H:'Hisui',P:'Paldea'})
  });

  function localeKey(value){
    if(supported.includes(value))return value;
    const normalized=String(value||'en').trim().toLowerCase().replaceAll('_','-');
    const base=normalized.split('-')[0];
    return supported.includes(normalized)?normalized:supported.includes(base)?base:'en';
  }
  function originalLabel(entry){return String(entry?.displayName||entry?.dn||entry?.name||'').trim();}
  function identity(entry){
    return Object.freeze({speciesId:Number(entry?.no)||null,variantId:String(entry?.catalogId||entry?.name||'').trim()||null});
  }
  function speciesName(entry,locale){
    const id=String(Number(entry?.no)||'');
    const requested=localeKey(locale);
    return catalogs[requested]?.[id]||catalogs.en?.[id]||'';
  }
  const englishSpeciesIds={};
  const englishCatalog=catalogs.en||{};
  for(const id of Object.keys(englishCatalog)){
    const key=normalizeSpeciesLookup(englishCatalog[id]);
    // Match Object.fromEntries when an inherited key has a setter or is read-only.
    if(Object.prototype.hasOwnProperty.call(Object.prototype,key)){
      Object.defineProperty(englishSpeciesIds,key,{value:Number(id),enumerable:true,configurable:true,writable:true});
    }else{
      englishSpeciesIds[key]=Number(id);
    }
  }
  Object.freeze(englishSpeciesIds);
  function normalizeSpeciesLookup(value){return String(value||'').normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/[.'’]/g,'').replace(/[^\p{L}\p{N}♀♂]+/gu,' ').trim();}
  function speciesIdByEnglishName(value){return englishSpeciesIds[normalizeSpeciesLookup(value)]||null;}
  function regionalParts(entry){
    const canonical=String(entry?.name||'').trim();
    const match=canonical.match(/^([AGHP])[-_](.+)$/);
    return match?{code:match[1],base:match[2]}:null;
  }
  function variantKey(entry){return`${Number(entry?.no)||''}|${String(entry?.name||'').trim()}`;}
  function safeDescriptor(entry,englishSpecies){
    const original=originalLabel(entry),species=String(englishSpecies||'').trim();
    if(!original||!species)return null;
    const escaped=species.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    const match=original.match(new RegExp(`^${escaped}\\s*\\(([^)]+)\\)(.*)$`,'i'));
    return match?`${match[1]}${match[2]||''}`.trim():null;
  }
  function composedVariantLabel(species,descriptor,locale){
    const lang=localeKey(locale),clean=String(descriptor||'').trim();
    if(!clean)return species;
    if(normalizeSpeciesLookup(clean).includes(normalizeSpeciesLookup(species)))return clean;
    return lang==='ja'?`${species}（${clean}）`:`${species} (${clean})`;
  }
  function regionalDescriptor(entry,englishSpecies){
    const regional=regionalParts(entry);if(!regional)return null;
    const original=originalLabel(entry),match=original.match(/\(([^)]+)\)(.*)$/);
    if(match)return`${match[1]}${match[2]||''}`.trim();
    const base=String(regional.base||'').replaceAll('_',' ').trim();
    if(normalizeSpeciesLookup(base)===normalizeSpeciesLookup(englishSpecies))return'';
    return null;
  }
  let costumeLabels;
  function costumeDisplayName(entry,{locale='en'}={}){
    const catalog=global.PogoDomain?.costumeSpriteCatalog;
    const record=catalog?.resolve({names:[entry?.name,entry?.displayName]});
    if(!record||[201,327,666,774].includes(record.no)||record.names.some(name=>/\((?:Dynamax|Gigantamax)\)/i.test(name)))return null;
    const primary=record.names[0],english=String(catalogs.en?.[String(record.no)]||'');
    if(!english)return null;
    // Allocate slots only after sorting begins. A replaced catalog can be collected.
    if(costumeLabels&&!costumeLabels.has(catalog)){
      const rows=Array.isArray(catalog.records)?catalog.records.filter(row=>row&&typeof row==='object'&&Object.isFrozen(row)):[];
      const slots=new WeakMap(rows.map(row=>[row,{last:null}]));
      costumeLabels=new WeakMap([[catalog,slots]]);
    }
    const lang=localeKey(locale),known=structuredEntries[`${record.no}|${primary}`];
    const species=speciesName({no:record.no},lang)||english,candidate=known?.labels?.[lang];
    const slot=costumeLabels?.get(catalog)?.get(record),prior=slot?.last;
    if(prior?.lang===lang&&prior.primary===primary&&prior.english===english&&prior.species===species&&prior.candidate===candidate)
      return Object.freeze({text:prior.text,status:prior.status,category:'app-specific-costume'});
    const region=primary.match(/^([AGHP])[-_]/)?.[1]||(/^Galarian /.test(primary)?'G':'');
    const start=primary.indexOf('(');
    let descriptor=start>=0&&primary.endsWith(')')?primary.slice(start+1,-1):primary.replace(/^Galarian /,'').replace(/^([AGHP])[-_]\s*/,'');
    if(descriptor.toLowerCase().startsWith(english.toLowerCase()+' '))descriptor=descriptor.slice(english.length).trim();
    // Some canonical keys split a descriptor, e.g. “(Dapper) Goggles - Blue”.
    // The localized display supplies the outer parentheses.
    descriptor=descriptor.replace(/^\(([^()]+)\)\s+(.*)$/u,'$1 $2');
    if(record.no===163&&record.sourceLabel==='New Year Hat')descriptor=record.sourceLabel;
    if(!descriptor||descriptor===english)return null;
    const translated=lang!=='en'&&candidate?candidate:'';
    const base=region?regionalLabel(species,region,lang):species,detail=translated||descriptor;
    const fullTranslation=translated&&normalizeSpeciesLookup(translated).includes(normalizeSpeciesLookup(species));
    const text=fullTranslation?translated:composedVariantLabel(base,detail,lang);
    const status=lang==='en'||translated?'full':'partial';
    if(slot&&(candidate==null||typeof candidate==='string'))slot.last={lang,primary,english,species,candidate,text,status};
    return Object.freeze({text,status,category:'app-specific-costume'});
  }
  function isSpeciesLabel(entry,original,english){
    if(!english)return false;
    // Avoid repeated Unicode normalization for ordinary names in long lists.
    if(entry?.name===english||original===english)return true;
    const canonical=String(entry?.name||'').replaceAll('_',' ').replace(/\s+/g,' ').trim();
    if((entry?.no===29&&/^Nidoran[- ]?F$/i.test(canonical))||(entry?.no===32&&/^Nidoran[- ]?M$/i.test(canonical)))return true;
    const normalized=normalizeSpeciesLookup(english);
    return normalizeSpeciesLookup(canonical)===normalized||
      (original!==canonical&&normalizeSpeciesLookup(original)===normalized);
  }
  function resolveDisplayName(entry,{locale='en'}={}){
    const original=originalLabel(entry),lang=localeKey(locale);
    if(!original)return Object.freeze({text:'',status:'fallback',category:'unparseable'});
    const costume=costumeDisplayName(entry,{locale:lang});if(costume)return costume;
    if(lang==='en')return Object.freeze({text:original,status:'full',category:'canonical'});
    const localizedSpecies=speciesName(entry,lang);
    if(!localizedSpecies)return Object.freeze({text:original,status:'fallback',category:'unknown-species'});
    const englishSpecies=String(catalogs.en?.[String(Number(entry?.no)||'')]||'');
    if(isSpeciesLabel(entry,original,englishSpecies))return Object.freeze({text:localizedSpecies,status:'full',category:'ordinary-species'});
    const known=structuredEntries[variantKey(entry)];
    if(known){
      const descriptor=known.labels?.[lang];
      if(descriptor)return Object.freeze({text:composedVariantLabel(localizedSpecies,descriptor,lang),status:'full',category:known.category,formId:known.formId});
      return Object.freeze({text:composedVariantLabel(localizedSpecies,known.canonicalDescriptor,lang),status:'partial',category:known.category,formId:known.formId});
    }
    const regional=regionalParts(entry);
    if(regional){
      const descriptor=regionalDescriptor(entry,englishSpecies);
      if(descriptor==='')return Object.freeze({text:regionalLabel(localizedSpecies,regional.code,lang),status:'full',category:'regional-form'});
      if(descriptor)return Object.freeze({text:composedVariantLabel(regionalLabel(localizedSpecies,regional.code,lang),descriptor,lang),status:'partial',category:'regional-costume-or-subform'});
      return Object.freeze({text:original,status:'fallback',category:'unparseable-regional'});
    }
    const descriptor=safeDescriptor(entry,englishSpecies);
    if(descriptor)return Object.freeze({text:composedVariantLabel(localizedSpecies,descriptor,lang),status:'partial',category:'app-specific-costume'});
    return Object.freeze({text:original,status:'fallback',category:'unparseable'});
  }
  function regionalLabel(name,code,locale){
    const lang=localeKey(locale),form=formNames[lang]?.[code]||formNames.en[code];
    if(!form)return name;
    if(lang==='ja')return`${form}のすがた ${name}`;
    if(lang==='es')return`${name} (forma de ${form})`;
    if(lang==='de')return`${name} (${form}-Form)`;
    return`${name} (${form} Form)`;
  }
  function displayName(entry,{locale='en'}={}){
    return resolveDisplayName(entry,{locale}).text;
  }
  // Retain the breed or costume after a regional prefix, e.g. P-Tauros
  // (Aqua). This alias is for lookup only and never becomes a saved key.
  function regionalSearchName(entry){
    const region=regionalParts(entry);
    return region?formNames.en[region.code]+' '+region.base.replaceAll('_',' ').trim():'';
  }
  function searchLabels(entry,{locale='en'}={}){
    return Object.freeze([...new Set([
      displayName(entry,{locale}),speciesName(entry,locale),originalLabel(entry),String(entry?.name||'').replaceAll('_',' '),
      regionalSearchName(entry),...(entry?.legacyAliases||[]),...(entry?.searchAliases||[]),String(entry?.no||'')
    ].map(value=>String(value||'').trim()).filter(Boolean))]);
  }
  // Four immutable locale comparators; no per-comparison Intl allocation.
  const displayCollators=Object.freeze(Object.fromEntries(supported.map(lang=>[lang,new Intl.Collator(lang,{numeric:true,sensitivity:'base'})])));
  function compareDisplay(a,b,{locale='en'}={}){
    costumeLabels??=new WeakMap();
    return displayCollators[localeKey(locale)].compare(displayName(a,{locale}),displayName(b,{locale}));
  }

  function coverage(entries,locale){
    const ids=[...new Set((entries||[]).map(entry=>String(Number(entry?.no)||'')).filter(Boolean))];
    const lang=localeKey(locale),translated=ids.filter(id=>Object.prototype.hasOwnProperty.call(catalogs[lang]||{},id));
    return Object.freeze({locale:lang,translatedSpecies:translated.length,totalSpecies:ids.length,fallbackSpecies:ids.length-translated.length,complete:translated.length===ids.length});
  }
  function variantCoverage(entries,locale){
    const summary={locale:localeKey(locale),full:0,partial:0,fallback:0,total:0,categories:{}};
    for(const entry of entries||[]){
      const resolved=resolveDisplayName(entry,{locale});summary.total++;summary[resolved.status]++;
      const bucket=summary.categories[resolved.category]||(summary.categories[resolved.category]={full:0,partial:0,fallback:0,total:0});
      bucket.total++;bucket[resolved.status]++;
    }
    return Object.freeze(summary);
  }

  root.pokemonNames=Object.freeze({costumeDisplayName,localeKey,identity,originalLabel,speciesName,speciesIdByEnglishName,normalizeSpeciesLookup,displayName,resolveDisplayName,regionalSearchName,searchLabels,compareDisplay,coverage,variantCoverage,regionalParts,variantSource:variantCatalog.source||null,structuredFormSource:structuredForms.source||null});
})(window);
