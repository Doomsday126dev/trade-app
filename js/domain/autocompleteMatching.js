(function(global){
  const root=global.PogoDomain=global.PogoDomain||{};
  const {normalizeAcText}=root.autocompleteText||{};
  if(!normalizeAcText)throw new Error('Autocomplete text helpers failed to load');

  const AC_RESULT_LIMIT=200;
  // Keep normalized strings only while the row is live. Picker labels and
  // aliases can change in place when the catalog or locale changes.
  const rowLabels=new WeakMap();
  function normalizedDisplay(row,value){
    if(typeof value!=='string')return normalizeAcText(value);
    const cached=rowLabels.get(row);
    if(cached?.value===value)return cached.display;
    const display=normalizeAcText(value);
    if(typeof row==='object'||typeof row==='function')rowLabels.set(row,{value,display});
    return display;
  }
  function normalizedAliases(row,labels){
    if(!labels.length)return labels;
    const cached=rowLabels.get(row);
    // A single alias is common. Avoid retaining two arrays for it.
    if(labels.length===1&&typeof labels[0]==='string'){
      const label=labels[0];
      if(cached?.value===label)return cached.display?[cached.display]:[];
      if(cached?.alias===label)return cached.normalizedAlias?[cached.normalizedAlias]:[];
      const normalized=normalizeAcText(label);
      if(cached){
        cached.alias=label;
        cached.normalizedAlias=normalized;
      }
      return normalized?[normalized]:[];
    }
    if(cached?.labels?.length===labels.length&&labels.every((label,index)=>label===cached.labels[index])){
      return cached.aliases;
    }
    const aliases=labels.map(normalizeAcText).filter(Boolean);
    if(cached&&labels.every(label=>typeof label==='string')){
      cached.labels=labels;
      cached.aliases=aliases;
    }
    return aliases;
  }
  function acItemSearchText(e){
    let aliases='';
    if(/\(\?\)/.test(e.name))aliases+=' question questionmark question-mark';
    if(/\(!\)/.test(e.name))aliases+=' exclamation exclamationmark exclamation-mark';
    const catalogAliases=[...(e.legacyAliases||[]),...(e.searchAliases||[]),...(e.aliases||[])].join(' ');
    return normalizeAcText(`${e.name} ${e.dn} ${e.no||''} #${e.no||''} ${catalogAliases}${aliases}`);
  }
  function wordPrefix(text,query){
    return text.split(' ').some(word=>word.startsWith(query));
  }
  // The combobox and the ranker use the same normalized number for e.g.
  // “#0025”. A digit in a name is not a standalone Dex search.
  function acDexNumber(query){
    const match=query.match(/^(?:(?:pokedex|dex|no|nr|n|図鑑(?:番号)?) ?)?(\d+)$/);
    return match?match[1].replace(/^0+(?=\d)/,''):'';
  }
  function searchTerms(query,tokens=query.split(' ')){
    return {query,tokens,numbers:tokens.filter(token=>/^\d+$/.test(token))};
  }
  function autocompleteScorer(rawQuery){
    const q=normalizeAcText(rawQuery);
    if(!q)return ()=>-1;
    const number=acDexNumber(q);
    const oneWord=/^[a-z]+$/.test(q);
    // Allow “25 Pikachu” and “Pikachu #25”, but still require the name.
    // For other species the number is part of the requested form or name.
    const pair=!number&&q.match(/^(\d+) ?([^\d ].*)$|^(.*?[^\d ]) ?(\d+)$/);
    const pairedNo=pair&&(pair[1]||pair[4]).replace(/^0+(?=\d)/,'');
    const named=pair&&searchTerms(pair[2]||pair[3]);
    const all=searchTerms(q,named?[...named.tokens,pairedNo]:undefined);
    return e=>{
      const no=String(e.no||'');
      if(number&&no){
        if(no===number)return 0;
        if(no.startsWith(number))return 1;
        return (e.search||acItemSearchText(e)).includes(number)?50:-1;
      }
      const {query,tokens,numbers}=no===pairedNo?named:all;
      const display=normalizedDisplay(e,e.dn||e.displayName||e.name)||e.search||acItemSearchText(e);
      if(display===query)return 1;
      const aliases=normalizedAliases(e,[...(e.legacyAliases||[]),...(e.searchAliases||[]),...(e.aliases||[])]);
      if(aliases.includes(query))return 2;
      if(display.startsWith(query))return 3;
      if(aliases.some(alias=>alias.startsWith(query)))return 4;
      if(wordPrefix(display,query)||aliases.some(alias=>wordPrefix(alias,query)))return 5;
      if(display.includes(query)||aliases.some(alias=>alias.includes(query)))return 6;
      const search=e.search;
      // A repeated label and decimal Dex number add no new word matches.
      // Keep the full search for endings that can join across labels (ph d, g max, d max).
      if(oneWord&&!search&&typeof e.name==='string'&&e.name===e.dn&&/^[A-Za-z0-9 ()-]+$/.test(e.name)&&!/(?:ph|g|d)[ -]*$/i.test(e.name)&&
        Array.isArray(e.legacyAliases)&&e.legacyAliases.length===1&&e.legacyAliases[0]===e.name&&!e.searchAliases&&!e.aliases&&
        (typeof e.no==='number'||typeof e.no==='string')&&/^\d+$/.test(no))return -1;
      const text=search||acItemSearchText(e);
      if(!tokens.every(t=>text.includes(t)))return -1;
      if(numbers.length){
        // “Spinda 2” must match Form 2, not every card indexed with #327.
        const values=text.match(/\d+/g)||[];
        if(!numbers.every(n=>values.includes(n)))return -1;
      }
      return 10+tokens.length;
    };
  }
  function acMatchScore(e,rawQuery){
    return autocompleteScorer(rawQuery)(e);
  }

  root.autocompleteMatching=Object.freeze({
    AC_RESULT_LIMIT,
    acItemSearchText,
    acDexNumber,
    autocompleteScorer,
    acMatchScore
  });
})(window);
