(function(global){
  const root=global.PogoDomain=global.PogoDomain||{};

  const collator=new Intl.Collator(undefined,{sensitivity:'base',numeric:true});
  function alphaCompare(a,b){
    return collator.compare(String(a||''),String(b||''));
  }

  root.username=Object.freeze({
    alphaCompare
  });
})(window);
