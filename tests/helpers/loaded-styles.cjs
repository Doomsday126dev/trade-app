'use strict';
const {expect}=require('@playwright/test');

// WebKit trapped in its :has() matcher during unrelated text updates in
// both Privacy and Events. A successful navigation alone misses intermittent
// failures. Check all loaded app rules including inactive media queries.
async function expectLocalStyles(page,...required){
  const {base,missing,relational}=await page.evaluate(required=>{
    const selectors=[];
    function visit(rules){
      for(const rule of rules){
        if(rule.selectorText)selectors.push(rule.selectorText);
        if(rule.cssRules)visit(rule.cssRules);
      }
    }
    for(const sheet of document.styleSheets){
      if(!sheet.href||new URL(sheet.href).origin===location.origin)visit(sheet.cssRules);
    }
    return {
      base:selectors.includes('.ov.open'),
      missing:required.filter(name=>!selectors.some(s=>s.includes(name))),
      relational:selectors.filter(s=>s.includes(':has(')),
    };
  },required);
  expect(base).toBe(true);
  expect(missing).toEqual([]);
  expect(relational).toEqual([]);
}

module.exports={expectLocalStyles};
