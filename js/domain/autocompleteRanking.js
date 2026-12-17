(function(global){
  const root=global.PogoDomain=global.PogoDomain||{};
  const {alphaCompare}=root.username||{};
  if(!alphaCompare)throw new Error('Username helpers failed to load');
  const {AC_RESULT_LIMIT,autocompleteScorer}=root.autocompleteMatching||{};
  if(!AC_RESULT_LIMIT||!autocompleteScorer)throw new Error('Autocomplete matching helpers failed to load');

  function autocompleteDexSortValue(e){
    return parseInt(e.no)||9999;
  }

  function compareAutocompleteMatches(a,b,opts={}){
    const alphaTieBreak=opts.alphaTieBreak!==false;
    return a.score-b.score||autocompleteDexSortValue(a.e)-autocompleteDexSortValue(b.e)||(alphaTieBreak?alphaCompare(a.e.dn,b.e.dn):0);
  }

  function rankAutocompleteItems(items,rawQuery,opts={}){
    const limit=opts.limit??AC_RESULT_LIMIT;
    const score=autocompleteScorer(rawQuery);
    const ranked=items.map(e=>({e,score:score(e)}))
      .filter(x=>x.score>=0)
      .sort((a,b)=>compareAutocompleteMatches(a,b,opts));
    const seen=new Set(),out=[];
    for(const match of ranked){
      const key=match.e.catalogId||match.e.name;
      if(seen.has(key))continue;
      seen.add(key);out.push(match.e);
      if(out.length>=limit)break;
    }
    return out;
  }

  root.autocompleteRanking=Object.freeze({
    autocompleteDexSortValue,
    compareAutocompleteMatches,
    rankAutocompleteItems
  });
})(window);
