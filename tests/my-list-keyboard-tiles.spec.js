const {test,expect}=require('@playwright/test');
const {installPriorityReviewFixture}=require('./helpers/my-list-priority-fixture.cjs');

test('Tab keeps the whole active card clear of navigation on a small screen',async({page,browserName})=>{
  await page.setViewportSize({width:320,height:640});
  await installPriorityReviewFixture(page,{large:true});
  const names=page.locator('#combined-list .wants-row .wants-name');
  await expect(names).toHaveCount(120);
  const tab=browserName==='webkit'?'Alt+Tab':'Tab';
  await names.first().evaluate(el=>{
    el.focus();
    el.closest('.wants-row').scrollIntoView({block:'center',behavior:'instant'});
  });
  for(const direction of [1,-1]){
    for(let step=1;step<=14;step++){
      const index=direction===1?step:14-step;
      await page.keyboard.press((direction<0?'Shift+':'')+tab);
      await expect(names.nth(index)).toBeFocused();
      await expect.poll(()=>names.nth(index).evaluate(el=>{
        const tile=el.closest('.wants-row'),r=tile.getBoundingClientRect();
        return [r.top+3,r.bottom-3].every(y=>document.elementFromPoint(r.left+r.width/2,y)?.closest('.wants-row')===tile);
      }),{message:'Both the artwork and the bottom of the focused tile must remain visible'}).toBe(true);
    }
  }
  await page.keyboard.press('Enter');
  await expect(page.locator('#combined-editor-modal')).toBeVisible();
  await page.locator('#combined-close').click();
  await expect(names.first()).toBeFocused();
});
