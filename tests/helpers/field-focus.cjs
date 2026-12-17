'use strict';
const {expect}=require('@playwright/test');
const {contrast}=require('./contrast.cjs');

// Run the same keyboard-focus contract on real dialogs and isolated fields.
async function expectFieldFocus(field){
  await field.focus();
  await expect(field).toBeFocused();
  await expect(field).toHaveCSS('outline-width','2px');
  await expect(field).toHaveCSS('outline-style','solid');
  await expect(field).toHaveCSS('outline-offset','-1px');
  await expect(field).toHaveCSS('box-shadow','none');
  await expect.poll(async()=>{
    const [ring,background]=await field.evaluate(el=>{
      const s=getComputedStyle(el);
      return [s.outlineColor,s.backgroundColor];
    });
    return contrast(ring,background);
  }).toBeGreaterThanOrEqual(3);
}

// Observe focus after a real action. Never move it here or let a sticky
// header hide the focused control.
async function expectReachable(control){
  await expect(control).toBeFocused();
  await expect(control).toBeInViewport({ratio:1});
  await expect.poll(()=>control.evaluate(el=>{
    const {x,y,width,height}=el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(x+width/2,y+height/2));
  })).toBe(true);
}

module.exports={expectFieldFocus,expectReachable};
